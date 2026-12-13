
## ShipStory features and Netlify setup

ShipStory reads public GitHub profile, repository, and recent public event data. Its activity timeline is limited to the most recent 90 days of events available from GitHub; it is not a complete annual contribution history. Language counts describe repository primary languages, not line-by-line code totals.

### AI storytelling

The `/api/story` function uses Netlify AI Gateway through the OpenAI-compatible runtime variables. Deploy the site to production at least once and keep Netlify AI Features enabled. The function validates its input, requests a constrained JSON response, validates the returned fields, and falls back to deterministic copy derived from verified metrics when the gateway is unavailable. No AI key belongs in a `VITE_*` variable.

### Saved and shareable reports

The `/api/report` function stores public recap data in Netlify Database. The `@netlify/database` dependency and committed SQL migration provision the table on deploy. Netlify Database requires a credit-based plan; enable it for the site and redeploy if the database is not provisioned automatically. Shared reports contain only public GitHub profile and repository information plus derived metrics and story copy. Do not add private user data to this payload without adding authentication and access controls.

A shared report is addressed by a random 32-character identifier. The app also supports downloading a JSON data export and a standalone SVG social card. The SVG is editable in vector design tools and can be converted to PNG for social platforms.

### Local development

`npm run dev` serves the Vite frontend. Netlify Functions, AI Gateway, and Netlify Database require a Netlify runtime; use the Netlify CLI in a separate local tool installation or validate these routes in a deploy preview. The project intentionally does not bundle the Netlify CLI as an application dependency.

## Deploying to Render

This repository includes a Render Blueprint (`render.yaml`). Create a Blueprint in the Render Dashboard and connect the GitHub repository, or create a Node.js Web Service manually with build command `npm install && npm run build`, start command `npm start`, and health check path `/api/health`. The service listens on `0.0.0.0` and Render's `PORT`.

Render does not run Netlify Functions or provide Netlify AI Gateway/Netlify Database. The Render server exposes equivalent `/api/github` and `/api/story` routes and serves the Vite build. AI storytelling uses the verified local fallback unless you configure an OpenAI-compatible `OPENAI_BASE_URL` and `OPENAI_API_KEY` in the Render service environment. Do not expose these as `VITE_*` variables.

Persistent share links require a Render PostgreSQL database. Create one in the same region as the web service, then add its **Internal Database URL** as `DATABASE_URL` in the service Environment settings. The server creates the `shared_reports` table and index automatically on first use. Without `DATABASE_URL`, profile analysis, recap generation, and downloads work, but saved share links return HTTP 503. Keep the database URL secret.
