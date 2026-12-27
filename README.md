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
| `npm run api:types` | Updates `src/api/schema.d.ts` from the API description of the running server |

## Where things are

| Folder | Contents |
|---|---|
| `src/pages` | One component per screen. Owner screens are in `owner/` and load separately. |
| `src/layouts` | The frame around customer pages and owner pages |
| `src/components` | Shared parts, such as fields, messages and dialogs |
| `src/lib` | Calling the server, Vietnamese messages and labels, and formatting |
| `src/styles.css` | All styles, based on the approved mockups |
| `src/test-server.ts` | Stands in for the server in tests |

`Dockerfile` and `Caddyfile` build the web server that serves the site and photos and passes `/api` to the server.

This repository is public. Never commit secrets, real personal details or production settings.
