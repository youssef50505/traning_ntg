# traning_ntg - responsive landing page practice

[![CI](https://github.com/youssef50505/traning_ntg/actions/workflows/ci.yml/badge.svg)](https://github.com/youssef50505/traning_ntg/actions/workflows/ci.yml)

A one-page site built during NTG training in February 2026 to practise plain HTML and CSS: no
framework, no build step, no JavaScript for the layout.

## Files

- `index.html` - navbar, hero, features section and portfolio section.
- `style.css` - layout, colours and the responsive rules.

## What it practises

- A mobile menu that opens with a hidden checkbox and a label, without JavaScript.
- Flexbox and grid layout for the hero and the feature cards.
- Media queries so the layout still works on a phone.
- Repeating one design language across sections (spacing, buttons, cards).

## View it

Open `index.html` in a browser, or serve the folder:

```bash
python -m http.server
```

MIT licensed, © 2026 Youssef Hassan. See `LICENSE`.

## Production build and deploy

Everything below was run on this commit.

```bash
npm ci            # no dependencies, this only writes the lockfile check
npm run lint      # syntax check every script
npm run build     # publish gates, then dist/
npm test          # 6 checks against the build and the running server
PORT=8080 npm start
```

`npm run build` refuses to publish a page that uses a pictographic character, loads anything from a third party, points at a file that is not in the tree, or links to a `#id` that no element carries. It strips HTML comments, stamps the commit into a `build` meta tag and prints the before/after size of every file. It writes `dist/`.

The server reads two variables, listed by name in `.env.example`:

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `8080` | port to listen on |
| `HOST` | `0.0.0.0` | interface to bind; `127.0.0.1` on a laptop |

Run proof:

```bash
curl -fsS http://localhost:8080/healthz        # {"status":"ok","version":"1.1.1",...}
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:8080/   # 200
```

`/healthz` is what a load balancer or a container health check should watch. Every response carries `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` and a strict Content-Security-Policy. Text is gzipped, pages are revalidated by ETag, and a path that climbs out of `dist/` is refused.

Container (base image pinned by tag):

```bash
docker build -t traning_ntg:1.1.1 .
docker run --rm -p 8080:8080 traning_ntg:1.1.1
curl -fsS http://localhost:8080/healthz
```

Any static host also works: publish `dist/`.

## Changelog

### 1.1.1

- Fixed: three of the four navbar links pointed at `#about`, `#services` and `#contact`, and nothing on the page carries those ids, so About, Services and Contact did nothing when clicked. The navbar now links the three sections the page has: Home, Features and Work.
- Added: a fourth publish gate. A link to a `#id` that no element carries now refuses the build, the way a missing file already did, so a dead nav item cannot ship again.
- Tests: 6 to 8. The new one builds a copy of the page with a dead anchor and expects the build to refuse it.

### 1.1.0

- Added a production build (`npm run build`) with three publish gates, a `dist/` artifact, a commit stamp and a size report.
- Added a zero-dependency server with `PORT`/`HOST`, gzip, ETag, security headers and `/healthz`, a multi-stage `Dockerfile` with a `HEALTHCHECK`, `.env.example`, and a CI workflow that builds, tests, serves the build and builds the image on Node 20 and 22.
- Added six tests: the build output and the running server.
- Removed every pictographic character from the interface.
- Replaced the three Unsplash hotlinks with local copies in assets/, so the page loads nothing from a third party.
