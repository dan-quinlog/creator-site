# Hosting runbook (Amplify Hosting)

How a copy of this site goes live, end to end. Each business gets its own copy: its own repo (or fork),
its own Amplify app, and its own backend per branch.

## How it fits together

| Piece | Where it's defined | Who deploys it |
|---|---|---|
| Dev backend (personal sandbox) | `amplify/` | Developer: `npx ampx sandbox --once --profile <profile>` |
| Amplify Hosting app + `staging` and `main` branches | `infra/hosting/` (CDK) | Owner of the AWS account (see step 3) |
| Each branch's backend (Cognito, AppSync, DynamoDB, S3, Lambdas, SES) | `amplify/`, built by `amplify.yml` | Amplify Hosting, on every push to that branch |
| The site itself | `src/`, built by `amplify.yml` | Amplify Hosting, after the branch's backend |

Every branch gets **separate** users, data, and images. Nothing is shared between staging, main,
or anyone's sandbox.

Branch flow: `feature/*` → `dev` → `staging` → `main`, all through pull requests. Merging into
`staging` or `main` triggers that environment's build.

## One-time setup per AWS account and region

1. **CDK bootstrap** (once per account and region; already done for this account in `us-east-1`):
   ```
   npx cdk bootstrap aws://<account-id>/us-east-1 --profile <profile>
   ```
2. **Amplify app quota.** Each business adds one Amplify app to the account and region. Some accounts
   start with a low limit (this one allowed 5). Check or raise it in Service Quotas → AWS Amplify → Apps
   before standing up more businesses.
3. **SES production access** (only if the site will send email alerts to unverified addresses).
   New accounts start in the SES sandbox, which only sends to verified addresses. Request production
   access in the SES console (Account dashboard → Request production access). This is a support
   request, not infrastructure.

## Standing up hosting

### 1. Install the Amplify GitHub App on the repository

In GitHub, install **AWS Amplify (us-east-1)** and grant it access to **only** this repository:
<https://github.com/apps/aws-amplify-us-east-1/installations/new>

### 2. Create a short-lived GitHub token

CloudFormation needs a token once, to connect the app through the GitHub App. Amplify doesn't keep it.

GitHub → Settings → Developer settings → Personal access tokens → **Tokens (classic)** → Generate new token:
- **Expiration:** 1 day
- **Scopes:** `repo`, `admin:repo_hook`

Revoke it after step 3 succeeds.

### 3. Deploy the hosting stack

Run from Git Bash, signed in to the AWS profile (`aws sso login --profile <profile>`). The token is
read without echoing, so it stays out of your shell history:

```
cd infra/hosting
read -rs GITHUB_TOKEN && export GITHUB_TOKEN
npx cdk deploy --profile <profile> --parameters GitHubAccessToken="$GITHUB_TOKEN"
unset GITHUB_TOKEN
```

To turn on email alerts for a branch at the same time, export its variables before deploying
(leave them unset for alerts off):

```
export MAIN_ALERT_FROM_ADDRESS=alerts@business-domain.com
export MAIN_ALERT_ADMIN_URL=https://main.<app-domain>/admin
# Only while the account's SES is in sandbox mode:
export MAIN_ALERT_SANDBOX_RECIPIENTS=owner@business-domain.com
# If another stack in this account already manages these SES identities (for example main manages
# them and staging sends from the same address), set this on the second one:
export STAGING_ALERT_MANAGE_IDENTITIES=false
# Same names with STAGING_ for the staging branch.
```

The stack outputs the **AppId** and each branch's URL (`https://main.<id>.amplifyapp.com`,
`https://staging.<id>.amplifyapp.com`).

Later runs of `cdk deploy` (for example to change alert addresses) reuse the stored token parameter,
so you don't need a new token. Pass `--parameters GitHubAccessToken=...` only when connecting again.

### 4. First build

Branches build automatically on every push. To build right away without a push:

```
aws amplify start-job --app-id <AppId> --branch-name staging --job-type RELEASE --profile <profile> --region us-east-1
aws amplify start-job --app-id <AppId> --branch-name main --job-type RELEASE --profile <profile> --region us-east-1
```

The first build of each branch takes roughly 10–15 minutes: it creates that branch's whole backend.

### 5. Create the owner account for each environment

Each branch has its own Cognito user pool, so each needs its own owner. Sign-up is disabled, so
an admin creates the account. Pools are named `<projectName>-<branch>` (e.g. `creator-site-main`),
so you can find the right one in the Cognito console, or get its id from the branch's backend
stack outputs:

```
aws cloudformation describe-stacks --profile <admin-profile> --region us-east-1 \
  --query "Stacks[?starts_with(StackName, 'amplify-<AppId>-main-branch')].Outputs[?OutputKey=='userPoolId'].OutputValue" --output text
```

Then:

```
aws cognito-idp admin-create-user --user-pool-id <pool-id> --username <owner-email> --profile <admin-profile> --region us-east-1
aws cognito-idp admin-add-user-to-group --user-pool-id <pool-id> --username <owner-email> --group-name Owner --profile <admin-profile> --region us-east-1
```

Cognito emails the owner a temporary password; they set their own on first sign-in at `/admin`.
(If the owner can't receive that email, set one with
`aws cognito-idp admin-set-user-password ... --permanent` and share it securely.)

### 6. Turn on alerts (optional)

1. Deploy with the branch's `*_ALERT_*` variables (step 3).
2. Click the SES verification link sent to the sender (and sandbox recipients).
3. Push or start a build so the branch's backend picks up the variables.
4. The owner switches on **Email me when someone sends a message** in `/admin` → Settings.

## Troubleshooting

- **A first `cdk deploy` failed and rolled back.** The stack is left in `ROLLBACK_COMPLETE`. Fix the
  cause and run the same deploy command again: CDK deletes the failed stack and creates it fresh. A
  failed first deploy creates nothing that lasts, so you need the GitHub token again.
- **`Policy arn:aws:iam::aws:policy/AmplifyBackendDeployFullAccess does not exist`.** The managed
  policy lives under `service-role/` (`arn:aws:iam::aws:policy/service-role/AmplifyBackendDeployFullAccess`).
  The stack uses that path.
- **`Limit exceeded for resource of type 'AWS::Amplify::App' ... maximum number of apps`.** The account
  is at its Amplify app quota for the region. Delete an unused app or request an increase (Service
  Quotas → AWS Amplify → Apps), then deploy again.
- **`... already exists` for an `AWS::SES::EmailIdentity`.** Another stack in the account (another
  copy, a sandbox, or the other branch) already manages that address. An address can be a managed
  identity in only one stack. Set `ALERT_MANAGE_IDENTITIES=false` (or the `MAIN_`/`STAGING_` variant)
  on this one so it sends from the existing verified identity.
- **Your SSO role can't `describe-stacks` on the hosting stack.** That's expected for a narrowly
  scoped role. `cdk deploy` works through the CDK bootstrap roles. Use the deploy output, or an admin
  profile, to read stack outputs.

## Checklist: standing up a new site

1. Copy the repo for the business.
2. Personalize `src/config/business.ts` (name, info, hours, emotes, CTA copy) and
   `src/styles/theme.css` (colors). Replace the placeholder images.
3. Set `projectName` and `repository` in `amplify/project.config.ts`, and `name` in `package.json` to
   match. They name the Amplify app, its stack (`<projectName>-hosting`), and resources such as user
   pools (`<projectName>-main`). See `docs/new-site.md` for the full kickoff.
4. Bootstrap the business's AWS account if it's new (one-time setup above).
5. Follow steps 1–6.
6. Optionally add a custom domain to the Amplify app.

## Tearing down

Deleting an environment deletes its users, posts, images, and messages. **This can't be undone.**

- **One branch's backend:** delete the branch's `amplify-<AppId>-<branch>-branch-*` stack.
- **The whole app:**
  ```
  cd infra/hosting
  npx cdk destroy --profile <profile>
  ```
  Then delete each branch's backend stack. Amplify doesn't remove them with the app.
