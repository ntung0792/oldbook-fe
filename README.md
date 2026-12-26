# Old Book Store: web app

Public site and administration screens. Next.js 16, TypeScript, Node 24.

## Run

Start the backend first (see `oldbook-be`), then:

| Command | What it does |
|---|---|
| `npm ci` | Installs packages |
| `npm run dev` | Site on http://localhost:3000 |
| `npm run build` | Production build |
| `npm start` | Runs the production build |
| `npx playwright install chromium webkit` | Installs the test browsers, once |
| `npm test` | Browser tests, after a build. Starts the backend from `../oldbook-be`, which needs Docker and `JAVA_HOME` |
| `npm run test:webkit` | The same tests in WebKit, the engine Safari uses, except three that move through links with Tab. It does not replace a try on a real iPhone |

| Setting | Meaning |
|---|---|
| `BACKEND_URL` | Backend address, default `http://localhost:8080` |
| `DEMO_MODE` | `false` removes the sample-data notice when the shop becomes real |
| `CONTACT_PHONE`, `CONTACT_ZALO`, `CONTACT_MESSENGER`, `CONTACT_EMAIL` | Contact links on book pages. Empty ones are not shown |
| `SITE_OWNER` | Who runs the site, shown on the About page when set |
