# creator-site

A template for small project and portfolio sites, built as a social feed. Business or personal info
sits on the left, a contact call-to-action on the right, and an endless-scroll feed of posts runs
down the middle. The owner signs in at `/admin` to publish posts with photos and tags, read contact
messages, and manage settings.

**Stack:** Vite + React + TypeScript, AWS Amplify Gen 2 (Cognito, AppSync, DynamoDB, S3, Lambda,
SES), Amplify Hosting, Vitest.

## Features

- **Feed:** posts with up to 4 photos (resized in the browser before upload) and a photo viewer.
  Tags can be filtered, and the filter goes in the URL. Endless scroll.
- **Reactions:** custom emotes, one per visitor per post, with counts kept consistent server-side.
- **Contact form:** a pop-up with validation shared with the server, a honeypot for spam, and
  optional email alerts to the owner.
- **Owner tools:** posts (drafts, publish, backdating), tags, inbox, and alert settings.
- **Per-environment backends:** each copy, branch, and developer sandbox gets its own isolated AWS
  resources.

## Using the template

- **New site:** [`docs/new-site.md`](docs/new-site.md)
- **Hosting (staging/main):** [`docs/hosting.md`](docs/hosting.md)
- **Architecture, conventions, and gotchas:** [`CLAUDE.md`](CLAUDE.md)

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Local dev server (needs `amplify_outputs.json` from a sandbox deploy) |
| `npm run test:changed` | Tests related to changes since `dev` |
| `npm run test:full` | Type-check (app, backend, hosting) and the full test suite |
| `npm run lint` / `npm run build` | Lint / production build |
