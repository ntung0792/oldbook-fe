# Old Book: website

The customer and owner screens of a small used-book store. Built with React, TypeScript and Vite.
The server is in [oldbook-be](https://github.com/ntung0792/oldbook-be).

## Run it locally

You need Node.js 24.

```sh
npm ci
npm run dev
```

Open <http://localhost:5173>. Requests to `/api` go to the server on port 8080, so start
[oldbook-be](https://github.com/ntung0792/oldbook-be) as well when a page needs data.

## Commands

| Command | What it does |
|---|---|
| `npm run lint` | Checks the code for common mistakes |
| `npm test` | Runs the tests |
| `npm run build` | Checks the types and builds the site into `dist/` |
| `npm run e2e` | Runs the browser tests, see below |
| `npm run api:types` | Updates `src/api/schema.d.ts` from the API description of the running server |

## Browser tests

The tests in `e2e/` use a complete store: the website, the server and the database. They check the main journeys in
Chromium, Firefox and WebKit at desktop and phone size, the automated WCAG 2.1 AA rules, use without a mouse, and speed.
Google is never asked: `e2e/google.ts` stands in for its button, and `start.sh` makes a new test key that the server
trusts instead of Google's keys. Emails about orders go to a mailbox in the store of the tests. Open it at
<http://localhost:8089>.
GitHub Actions runs them on every pull request.

You need Docker, and [oldbook-be](https://github.com/ntung0792/oldbook-be) in the folder next to this one. On Windows,
run the script in Git Bash.

```sh
npx playwright install    # once, downloads the browsers
sh e2e/start.sh           # builds and starts the store, and fills it with sample books
npm run e2e
sh e2e/stop.sh            # removes the store: containers, network and images
```

Run `start.sh` again after changing the website or the server. It starts with a new, empty store each time. The
data of the tests is only in memory. Run `stop.sh` when you are finished, so nothing stays in Docker. `npm run e2e` also
signs out the owner everywhere, so it does that in a test of its own, after the others.

### Page speed

The target is 3 seconds until the largest text or photo appears, on a typical 4G connection. Measured
with a phone-sized window, a 4 times slower processor, and nothing saved from an earlier visit. Each number is the
slowest of 3 visits. "Large photos" means that every photo was replaced by one of 84 KB (small) and 516 KB (large).

| Page | Typical 4G, sample books | Typical 4G, large photos | Slow 4G, large photos |
|---|---|---|---|
| Catalogue | 1.6 s | 2.4 s | 7.3 s, text after 1.5 s |
| Book | 1.5 s | 2.2 s | 3.8 s, text after 1.4 s |

Typical 4G is 9 Mbit/s with a delay of 165 ms. Slow 4G is 1.6 Mbit/s with a delay of 150 ms, and is not part of the
target. The sample books were measured on 2027-01-01, the large photos on 2026-12-27 with the earlier design.

## Where things are

| Folder | Contents |
|---|---|
| `src/pages` | One component per screen. Owner screens are in `owner/` and load separately. |
| `src/layouts` | The frame around customer pages and owner pages |
| `src/components` | Shared parts, such as fields, messages and dialogs |
| `src/lib` | Calling the server, Vietnamese messages and labels, and formatting |
| `src/styles.css` | All styles, based on the approved mockups |
| `src/test-server.ts` | Stands in for the server in tests |
| `e2e` | Tests in real browsers with a complete store |

`Dockerfile` and `Caddyfile` build the web server that serves the site and photos and passes `/api` to the server.

`monitor` adds a second address for the dashboards of the monitoring, protected by a password. It exists only with
`MONITOR=on`; see the comments in `monitor/on/site.caddy`.

`redirect` adds a second address that only leads to the store, such as the one with `www`. It exists only with
`REDIRECT=on`; see `redirect/on/site.caddy`.

This repository is public. Never commit secrets, real personal details or production settings.
