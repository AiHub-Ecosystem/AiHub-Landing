# AIHUB Landing

The public homepage at `https://aihubproduction.com/`. The AIHUB application,
product pages and demos live under `/app` and are maintained in
`AiHub-Ecosystem/AiHub-Frontend`.

## Development

Run `npm ci`, then `npm run dev` to serve the homepage on port 3102.
Run `npm test`, `npm run lint`, `npm run typecheck` and `npm run build` for
local checks. After a build, `npm run test:e2e` verifies the production server,
homepage assets and compatibility redirects. Install Chromium with
`npx playwright install chromium` before the first browser test.

Build the production image with `docker build -t aihub-landing:local .`.
The image serves port 3000 and includes its own assets.

## Releases

Pushes to `dev` deploy after CI succeeds. Manual runs execute the same checks.
Deployment uses the shared workflow in `AiHub-Frontend`, pinned to a full
commit SHA. The caller's `production` environment supplies the VPS connection
secrets. `PRODUCTION_DEPLOYMENT_READY=true` enables production releases after
the initial cutover.

The shared workflow serializes VPS updates with a host lock and deploys and
rolls back the `landing` service independently. The reverse proxy serves `/`
from Landing and `/app` from Customer Web.

## Extraction history

The first five commits retain the history of `apps/landing` from
`AiHub-Frontend` through source commit
`3b34912d2d451b84a7b2b27e86960b7c8c25eca6`. Subsequent migration commits add
the standalone tooling, tests and homepage assets from Customer Web.
