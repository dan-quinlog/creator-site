# creator-site

A social-feed style site for a local business: business info on the left, a contact call-to-action on the right, and an endless-scroll project feed in the center. The owner logs in to manage posts and read contact requests. Shared rules in `../CLAUDE.md` and `~/.claude/CLAUDE.md` also apply.

## Project facts
- AWS profile: `nee` (pass `--profile nee` on every `ampx`/AWS command). Requires an MFA/SSO login before use; if commands fail with expired or missing credentials, ask me to re-authenticate.
- AWS region: `us-east-1`
- IaC: Amplify Gen 2 (`amplify/`) for each backend; CDK (`infra/hosting/`) for the Amplify Hosting app and its `staging`/`main` branches. Runbook: `docs/hosting.md`.
- Sandbox deploy with alerts: `set -a; . <(grep '^ALERT_' .env.local | tr -d '\r'); set +a; npx ampx sandbox --once --profile nee` (Git Bash). Without the vars, alerts deploy switched off and the SES identity is removed.
- Narrow tests: `npm run test:changed`. Full suite (promotions only): `npm run test:full`
- Hosting model: **one deployment per business.** Each new client gets a personalized copy with its own backend. No multi-tenancy in the code.

## Personalizing for a business
- The project name lives in `amplify/project.config.ts` (`projectName`, lowercase-dash). It names the Amplify Hosting app and prefixes resource names: the Cognito user pool is `<projectName>-<environment>` (`creator-site-main`, `creator-site-staging`, `creator-site-sandbox-<id>`). The environment comes from Amplify's `amplify-backend-type` / `amplify-backend-name` CDK context (`amplify/naming.ts`). Renaming a user pool updates it in place (same id, users kept).
- Business info, branding images, copy, and reaction emotes live in `src/config/business.ts`.
- Reaction emotes: each has a stable `id`, a `label`, an `emoji`, and an optional custom `image` (square SVG/PNG in `public/emotes/`) that replaces the emoji. Never rename an `id` once reactions exist; counts are stored under it.
- Email alert addresses come from env vars read by `amplify/alerts.config.ts` at deploy time (`ALERT_FROM_ADDRESS`, `ALERT_SANDBOX_RECIPIENTS` comma-separated, optional `ALERT_ADMIN_URL`, `ALERT_FROM_NAME`), so they stay out of the public repo. Locally they live in `.env.local`; hosted branches set them as build env vars. No `ALERT_FROM_ADDRESS` = alerts off.
- Colors are CSS variables in `src/styles/theme.css`.
- Placeholder images: top banner, left-column image, right-column CTA image.

## Architecture
- Auth: Cognito with self-signup disabled. The owner account belongs to the `Owner` group. Visitors use guest (identity pool) access.
- Authorization is group-based, not `allow.owner()`: posts are public and contact requests are written by anonymous visitors.
- Images go to Amplify Storage under `posts/*` (guest/auth read, `Owner` write).
- Images are resized in the browser before upload (longest edge ≤ 1600px, re-encoded as WebP or JPEG), and the gallery uses fixed aspect-ratio frames with `object-fit: cover`. This way a huge upload can't break the layout.
- Reactions (Facebook-style): one reaction per visitor per post; choosing another switches it, choosing the same one removes it. Visitors are identified by their Cognito guest identity id (per browser, so clearing storage allows a re-vote; acceptable at this scale). A `react` custom mutation backed by a Lambda writes the visitor's `PostReaction` and adjusts `Post.reactionCounts` in one DynamoDB transaction, so counts can't drift. Clients never write counts directly.
- Email alerts: `contactAlert` Lambda on the ContactRequest stream (INSERT only, 3 retries, bisect on error) reads `SiteSettings` (id `SITE`) and, if alerts are on, sends a plain-text email via SES v2 with Reply-To set to the visitor. Deploying creates SES email identities for the sender and any `sandboxRecipients` (each gets a verification link). `ses:SendEmail` is scoped to those identities. While the account's SES is in sandbox mode, recipients must be verified too; production needs SES production access (per account and region) and ideally a domain identity with DKIM.
- Owner Settings tab: alerts on/off and the alert address (pre-filled with the sign-in email).

## Data model and access patterns
The authoritative list is the comment at the top of `amplify/data/resource.ts`. Summary:
```
Post { id, title, body, images: string[] (max 4 S3 keys), status: draft|published,
       publishedAt (display date, owner may backdate), tagIds: string[], reactionCounts: AWSJSON }
  GSI byStatus: status + publishedAt
  Public reads go through the publicFeed query (Lambda on the byStatus index, status = published,
  newest first, optional tagId filter), which returns PublicPost. Visitors have no Post model
  access, so drafts never leak. Tag filtering reads ahead to fill each page (bounded per request);
  fine for hundreds to a few thousand posts. Past that, add a PostTag index table.

Tag { id, name }
  Owner-created labels: project types ("Welding"), projects ("A-Frame Automation"), series
  ("Billy's Corner"). Guests can list them; Owner CRUD. Posts reference tags by id; ids of deleted
  tags are ignored by the UI (owner tools strip them on delete, phase 3).
  Owner: model CRUD + listPostsByStatus. reactionCounts is read-only to clients.

PostReaction { postId (PK), visitorId (SK, Cognito identity id), emote }
  react / myReactions custom operations backed by the reactions Lambda (guest + identity pool auth).
  Owner can read; no client writes.

ContactRequest { id, name, email, phone?, message, status: new|read|archived, submittedAt }
  GSI byStatus: status + submittedAt
  Visitors submit through the submitContact Lambda mutation: validates with src/lib/contact.ts (the
  same rules as the form), answers honeypot hits with a normal success but stores nothing, forces
  status = new, and records the visitor's identity id. PutItem only. Owner: model CRUD + listContactRequestsByStatus.

SiteSettings { id: "SITE", emailAlertsEnabled, alertEmail }   (phase 7)
  Owner get/update; alert Lambda reads by id.
```

## Owner tools
- `/admin` (lazy-loaded; visitors never download it). Amplify UI `Authenticator` with sign-up hidden, then an Owner-group check.
- Layers: `OwnerBackend` (single Amplify calls, `src/admin/amplifyBackend.ts`) → `createOwnerApi` (multi-step operations: post delete removes reactions + images, tag delete strips posts) → pages get `OwnerApi` as a prop.
- Images: `prepareImage` resizes in the browser (≤1600px, WebP or JPEG) before `uploadData` to `posts/<uuid>.<ext>`. The editor deletes photos uploaded during an abandoned edit, and deletes removed originals only after the post saves.
- Inbox: New / Read / Archived tabs via `listContactRequestsByStatus` (newest first). Opening a new message marks it read (it stays in view until the tab changes). The Inbox tab shows the new-message count, refreshed after inbox actions.
- The admin post list shows reaction totals per post from `reactionCounts`.
- Hosting uses Amplify's SPA rewrite regex (`SPA_REWRITE` in `infra/hosting/hostingStack.ts`) so `/admin` works on refresh. A plain `/<*>` rule would also rewrite JS/CSS.

## Public feed
- `Root` creates `createAmplifyPublicApi()` once and passes it to `App` as a `PublicApi` prop (tests use `src/test/fakePublicApi.ts`).
- `useFeed` (reducer) loads pages when its status is `loading`; `LoadMore` requests the next page via an IntersectionObserver sentinel (800px early) with a button fallback.
- `LiveFeed` is rendered with `key={tagId}` so each tag gets a fresh feed. No cross-tag stale responses to guard against.
- The selected tag lives in the URL (`?tag=<id>`). A link to a deleted tag shows everything and cleans up the URL.
- Reactions are optimistic: local counts update at once, the server's counts replace them, and a failure rolls back with a notice. Only the latest request per post may apply.
- Image keys become signed URLs (1 hour) when a page loads.

## Contact form
- `ContactDialog` is a native modal `<dialog>` that stays mounted while closed, so a half-written message survives an accidental close; it resets after a successful send.
- Validation rules live in `src/lib/contact.ts` and are bundled into the Lambda, like the emote ids in `business.ts`. Keep it free of browser-only imports.
- Honeypot field `website` is off-screen, `aria-hidden`, and `tabIndex={-1}`.
- Copy: `business.cta.heading` / `text` / `successText`; the failure message offers `business.phone`.

## Calling the API from the frontend
- Default auth mode is `userPool` (owner). Public calls (`publicFeed`, `react`, `myReactions`, `submitContact`) must pass `authMode: "identityPool"`, so visitors and the signed-in owner alike are identified by their identity id.

## Build phases (one feature branch + PR into dev each)
Done: 0 setup · 1 layout shell (theme, grid, placeholders, reactions + tag UI on sample data) · 2 backend (auth, storage, data, publicFeed + reactions Lambdas, tags) · 3 owner tools · 4 live feed (plus photo viewer) · 5 contact form · 6 owner inbox · 7 email alerts (verified end to end in the sandbox; alerts are switched off in Settings during development).

Remaining, in order (owner tools moved ahead of the live feed so real content exists to display):
3. Owner tools: `/admin` route, sign-in (Owner group only), post list by status, create/edit/delete posts (delete also removes its reactions and images), draft/publish, display date, up to 4 images with client-side resize, pick tags on a post, create/rename/delete tags (delete strips the id from posts).
4. Live feed: infinite scroll (IntersectionObserver sentinel), loading/empty/end states, signed image URLs, live reactions with optimistic updates (reuse `applyReaction`, roll back on error), tag selector driving `publicFeed(tagId)` with the selected tag in the URL.
5. Contact modal: `<dialog>`, validation, honeypot, submitContact Lambda, success state.
6. Owner inbox: list contact requests, mark read/archived, "new" badge. Reaction totals per post in the admin post list.
7. Email alerts: SiteSettings toggle + alert email in admin; stream-triggered Lambda sends via SES.

## Hosting
- `amplify.yml` builds each branch: `ampx pipeline-deploy` (that branch's own backend, writes `amplify_outputs.json`), then `npm run build`. Node 22 via nvm.
- The hosting stack (`infra/hosting`) serves staging and main, so I don't deploy it. Give the user the `cdk deploy` command from `docs/hosting.md`.
- GitHub is connected through the Amplify GitHub App. The stack takes a one-time GitHub token as a NoEcho parameter; it is never stored in code.
- Per-branch alert addresses come from `MAIN_ALERT_*` / `STAGING_ALERT_*` env vars at `cdk deploy` time and become Amplify branch env vars.

## Gotchas
- TypeScript is pinned to 5.x: `create-amplify` downgraded it from the Vite template's 7.x because Amplify's tooling needs 5.x.
- `npm run typecheck` checks the app (`tsc -b`), the backend (`tsc -p amplify`), and the hosting stack (`tsc -p infra`).
- The reactions Lambda imports emote ids from `src/config/business.ts`, so the config is the single source of truth. Keep that file free of browser-only imports.
- Backend tests that need Node APIs start with `// @vitest-environment node`.
- Custom JS resolvers (`a.handler.custom`) can't use identity pool auth (`allow.guest()`), so public custom operations are Lambdas (`a.handler.function`).
- Amplify Gen 2 Lambda resolvers receive `fieldName` at the top level of the event, not under `info` like raw AppSync events.
- Lambdas return AWSJSON fields as plain objects. Returning `JSON.stringify(...)` gets double-encoded. Clients receive a JSON string either way and must `JSON.parse` it.
- A field-level auth rule without `delete` blocks deleting the whole record. Read-only fields the Owner must still be able to delete with (e.g. `reactionCounts`) need `to(['read', 'delete'])`.
- New posts have `reactionCounts: null` until their first reaction; treat it as `{}`.
- `.env.local` (gitignored) holds `OWNER_EMAIL` / `OWNER_PASSWORD` for the sandbox test owner. Never commit it or print it.
- The `nee` SSO role can deploy (via the CDK bootstrap roles) but can't read or write data directly: no DynamoDB, AppSync list, CloudFormation resource, or Cognito admin access. Find the API id in the root stack outputs (`aws cloudformation describe-stacks`, `awsAppsyncApiId`). Tables are named `<Model>-<apiId>-NONE`. Test data has to go through the API.
- `Stack.of(backend.data.resources.tables[X])` is that table's own nested stack. Constructs that reference a data-stack Lambda (event source mappings, SES identities) go in `Stack.of(lambda)` instead, or the deploy fails with a circular dependency.
- React StrictMode double-runs effects; guard effects that create records.
- Run Vitest from `C:\...` (uppercase drive). A lowercase `c:\` cwd loads Vitest twice and every suite fails with "Cannot read properties of undefined (reading 'config')".
- The same drive-letter issue hits Node scripts (`tsx`) that import project files: Amplify loads twice and `generateClient()` says Amplify isn't configured. Run them from `C:\...` too.
- Vitest globals are off, so `src/test/setup.ts` calls Testing Library's `cleanup()` after each test.
- Tests run with `css: true` but jsdom ignores media queries, so components render in the narrow (mobile) layout.
