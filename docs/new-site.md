# Standing up a new site from this template

Each site is its own copy: its own GitHub repo, its own AWS resources, its own owner account. Work
through these steps in order. Hosting (staging/main) has its own runbook: `docs/hosting.md`.

## 1. Create the repo and bring in the template

Create an empty repository on GitHub (no README or license, so the first push is clean). Then seed it
with the template's history and keep the template as a remote, so later template improvements can be
merged in:

```
git clone https://github.com/<owner>/<new-repo>.git <folder>
cd <folder>
git remote add template https://github.com/dan-quinlog/creator-site.git
git fetch template
git checkout -b main template/main
git push -u origin main
git checkout -b staging && git push -u origin staging
git checkout -b dev && git push -u origin dev
```

Day-to-day work then follows the usual flow: `feature/*` → `dev` → `staging` → `main`, through PRs.

## 2. Give the copy its own identity

All of these must change together. `npm run test:changed` fails until `package.json` and
`project.config.ts` agree.

| Where | What | Why |
|---|---|---|
| `amplify/project.config.ts` | `projectName` (lowercase-dash), `repository` | Names the Amplify app, its stack, and resources such as user pools (`<projectName>-main`) |
| `package.json` | `name` = `projectName` (then `npm install --package-lock-only` to update the lock file) | Amplify names sandbox stacks after it; two copies sharing a name overwrite each other's sandbox |
| `CLAUDE.md` → **This copy** | Project name, AWS profile and region, anything else specific to this site | Instructions for whoever works on this copy |
| `index.html` | `<title>` | Browser tab |
| `README.md` | Describe this site | |

## 3. Personalize the site

- `src/config/business.ts`: name, tagline, about, hours, contact details, socials, CTA copy, and
  reaction emotes (pick the emote `id`s now; never rename one after reactions exist).
- `src/styles/theme.css`: colors.
- Branding images: banner, logo/photo, CTA image (`business.images`). Until set, labeled placeholders
  show the recommended sizes.

## 4. Local setup

```
npm ci
```

Create `.env.local` (gitignored, never commit it):

```
# Sandbox test owner, used by smoke-test scripts
OWNER_EMAIL=...
OWNER_PASSWORD=...
# Optional: contact email alerts in your sandbox
ALERT_FROM_ADDRESS=...
ALERT_SANDBOX_RECIPIENTS=...
# Only if another stack in the account already manages these SES identities:
# ALERT_MANAGE_IDENTITIES=false
```

An email address can be a CloudFormation-managed SES identity in only **one stack per account and
region**. If another copy, sandbox, or branch already manages your alert address, set
`ALERT_MANAGE_IDENTITIES=false` here; your stack then sends from the existing verified identity.

## 5. AWS: first sandbox

1. Pick the AWS profile and region and record them in `CLAUDE.md` → **This copy**.
2. Check the account: CDK bootstrap in the region, and the Amplify app quota (see `docs/hosting.md`,
   one-time setup). Each hosted site uses one Amplify app.
3. Deploy your sandbox (Git Bash):
   ```
   npx ampx sandbox --once --profile <profile>
   ```
   Check that `amplify_outputs.json` is several KB. A ~20-byte file means the deploy failed. The user
   pool is named `<projectName>-sandbox-<you>`.
4. Create the sandbox owner account with an admin-capable profile, then put its credentials in
   `.env.local`:
   ```
   aws cognito-idp admin-create-user --user-pool-id <pool-id> --username <email> --profile <admin> --region <region>
   aws cognito-idp admin-set-user-password --user-pool-id <pool-id> --username <email> --password '<password>' --permanent --profile <admin> --region <region>
   aws cognito-idp admin-add-user-to-group --user-pool-id <pool-id> --username <email> --group-name Owner --profile <admin> --region <region>
   ```
   The pool id is `auth.user_pool_id` in `amplify_outputs.json`.
5. `npm run dev`, sign in at `/admin`, and create a first post.

## 6. Hosting

Follow `docs/hosting.md` to create the Amplify Hosting app with `staging` and `main` branches.

## 7. Staying in sync with the template

- **Pulling template improvements into the copy:**
  ```
  git fetch template
  git checkout -b feature/template-sync dev
  git merge template/main
  ```
  Resolve conflicts in the files you personalized (`business.ts`, `theme.css`, `project.config.ts`,
  `package.json`, `CLAUDE.md`), then open a PR into `dev`.
- **Sending improvements back:** keep `docs/template-backlog.md` in the copy. When something you
  build is generic (useful to any site, not just this one), note it there, then port it to the
  template through a normal PR in the template repo.
