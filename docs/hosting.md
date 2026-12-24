# Hosting Abyss Aglow on Cloudflare Free

**[Play the game](https://abyss.alivekiwi.com)** · [Current release](release.md) · [Original feasibility review](qa/AA-129.md)

Cloudflare serves the client and runs the rules. Each guest has a separate SQLite-backed Durable Object, a small server-side store for that guest’s balance, replies and rounds. The game stays available when the development computer is off. The local [practice archive](../README.md#package-the-practice-game) uses a shared `practice-a` session and a Node.js 26 launcher. Keep that mode local.

## What gets deployed

```text
Browser → HTTPS on abyss.alivekiwi.com
            ├─ / and /assets/* → packaged client
            └─ /api/* → Worker
                          ├─ /api/health → service status
                          └─ game request → guest's Durable Object
                                               └─ rules + SQLite → saved reply
```

| Part | Decision |
|---|---|
| Browser | Publish only the verified archive's `client/` as [Static Assets](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/). It includes the practice label. Keep server code, tests, saves and source files out of that directory. |
| Requests | Send `/api/*` to the Worker first. Handle `GET /api/health` without opening a save. Route `init`, `spin`, `freespin`, `history` and `ack` to the verified guest. Never cache replies containing player data. |
| Game | The [Worker](../src/server/worker.ts) and [Node listener](../tools/start-practice.mjs) use the same [rules](../src/rules/) and [round operations](../src/server/rounds/). The server chooses the reel stops. |
| Save | Bind a Durable Object class with `new_sqlite_classes`. Give each server-issued guest identity one stable object in that environment. Keep a guest's balance, unfinished round, history and retry replies together. |

Cloudflare runs game code when a request arrives. The runtime can
[discard an idle object's memory](https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/).
Open the same object's SQLite storage on return. The shared
[transaction](../src/server/storage/transaction.ts) uses
[`storage.transactionSync`](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/#transactionsync)
in the object and an explicit SQLite transaction in Node.
For each action, look up the request ID first. If new, save the balance,
round, history entry and reply together before answering. If repeated,
return the saved reply. Keep the object identity and its storage binding
stable across releases. An empty database silently starts a new balance.

See the [local proof](qa/AA-129.md) for a simulated 50¢ win, a restart
and a retry. The trial tests one request.

### Test guest ownership locally

[AA-130](walkthroughs/AA-130.md) adds an explicit `hosted` mode to
`createGameServer(store, draw, 'hosted')`. Each browser gets a guest cookie
on its first successful `/api/init`. Clearing the cookie starts a fresh guest.
Keep the local demo on the default mode and its own store.

[AA-131](walkthroughs/AA-131.md) checks the browser's `Origin` on every
hosted game POST, including startup. The local HTTP preview preserves the
original `Host` and port. The Worker and the packaged hosted listener
compare against `AA_ORIGIN`. Ignore untrusted forwarding headers. Missing or
different origins receive HTTP 403 before the server opens a session.

For spin, free spin, acknowledgement and history, the guest cookie must
identify the session in the request. An absent, unrecognized or mismatched
cookie produces the game's `SESSION_EXPIRED` reply before any retry or
history lookup. Only startup can open another guest. The session cookie
has no fixed lifetime. The health check needs no cookie or save.

```sh
npm test -- tests/acceptance/hosted-session.test.ts tests/acceptance/hosted-ownership.test.ts
npm run e2e -- tests/browser/hosted-session.spec.ts --workers=1
```

### Limit hosted traffic

[AA-132](walkthroughs/AA-132.md) adds these initial settings for hosted
mode in [limits.ts](../src/server/http/limits.ts). The local practice
launcher keeps its previous behaviour.

| Check | Setting and effect |
|---|---|
| Game POSTs | 30 per address in 10 seconds, including startup, history and retries. The health check uses neither allowance. |
| New guest saves | Up to five attempts per address in 60 seconds. A recognized cookie resumes a save without using a new-guest slot. |
| JSON body | 4,096 bytes. Check the declared length and count incoming bytes before parsing. Excess data gets HTTP 413. |
| [Node listener](https://nodejs.org/api/http.html#serverrequesttimeout) | Five seconds for headers and ten for the full request. Node checks for overdue requests every second. |
| API replies | `Cache-Control: private, no-store`, including errors. Keep cookies, request bodies, session IDs and visitor addresses out of logs. |

Each window begins on the first counted request. A full window returns
[HTTP 429](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/429)
with `Retry-After` rounded up to whole seconds. Each counter table holds up to
4,096 addresses and drops expired entries when next used. At capacity, new
addresses wait for the oldest slot to expire. Hosts sharing one public IP
share the allowance. The [round client](../src/client/session/retry.ts)
accepts waits of 1–10 seconds for paid spins, free spins and acknowledgements.
It preserves the original request ID and allows at most three retries.

The Node listener uses the socket address and ignores forwarding headers.
At the Worker boundary pass the original incoming request to `clientAddress`.
It accepts one valid [CF-Connecting-IP](https://developers.cloudflare.com/fundamentals/reference/http-headers/#cf-connecting-ip)
with Cloudflare request metadata. Worker subrequests and missing or invalid
metadata use a shared fallback. Never derive the address from the JSON body.

Keep this test server private. The counters live in one running instance and
reset on restart. They cannot enforce an account-wide quota across Workers.
Review account usage before increasing traffic.

```sh
npm test -- src/server/http/limits.test.ts src/client/session/retry.test.ts
npm run e2e -- tests/browser/hosted-session.spec.ts --workers=1
```

### Keep a guest through an update

[AA-133](walkthroughs/AA-133.md) adds two ways to rehearse a release swap.
Both require the original guest cookie. Clearing it starts a new guest.
The two runtimes use separate data. Neither copies a local practice balance
to the hosted game.

**Cloudflare Workers Free.** The archive's [Wrangler configuration](../tools/wrangler.jsonc)
binds `SAVES` to `GameSave` with a [SQLite migration](https://developers.cloudflare.com/durable-objects/reference/durable-objects-migrations/).
The Worker uses a digest of the server-issued cookie to
[find the same object](https://developers.cloudflare.com/durable-objects/api/namespace/#getbyname)
across builds. Keep the Worker name, object class, namespace and key format
stable within each environment. Preserve migration history. Keep preview
and production separate. Only `client/` belongs in Static Assets.

Configure `AA_ORIGIN` per environment as the exact HTTPS origin with no path
or trailing slash. A missing or invalid setting makes the API unavailable.
The packaged configuration has no public route. Run the [package tests](../tools/package-release.test.ts)
with `npm test -- tools/package-release.test.ts`. They use
[Miniflare](https://developers.cloudflare.com/workers/testing/miniflare/storage/durable-objects/)
and disposable SQLite data. No account credentials are required.

To try two unpacked copies with Wrangler locally, create a scratch directory
outside both copies. Keep the same absolute `state` path, browser and origin.
Stop the first process before starting the second. Use the local development
certificate only for this rehearsal.

```sh
state=$(mktemp -d)
# Run from each unpacked release in the same shell.
node start.mjs --check
wrangler dev --local --ip 127.0.0.1 --port 19134 --local-protocol https \
  --var AA_ORIGIN:https://127.0.0.1:19134 --persist-to "$state"
```

**Node.js rehearsal on Linux.** Use a dedicated service account behind
a local HTTPS proxy. Give the account read access to the release and write
access only to its private save directory. Keep a single writer. Reuse the
same directory on each launch. The example hostname is a placeholder.

```sh
export AA_HOST=127.0.0.1 PORT=3000 AA_ORIGIN=https://abyss.example
export AA_DATA_DIR="$HOME/abyss-saves"
install -d -m 700 "$AA_DATA_DIR"
node start.mjs --hosted --check
node --permission --allow-net --allow-fs-read="$PWD" \
  --allow-fs-read="$AA_DATA_DIR" --allow-fs-write="$AA_DATA_DIR" start.mjs --hosted
```

`AA_HOST` must be IPv4 loopback. `PORT` must be a decimal number from 1 to
65535. `AA_DATA_DIR` must exist, be absolute and writable, and neither contain
the release nor sit inside it. Keep `abyss-aglow.sqlite` and its journal files
there. The launcher checks resolved paths and rejects linked database files.
Use Ctrl+C or SIGTERM and wait for exit so the listener and database close.
The plain `node start.mjs --check` still verifies files without creating saves.

## Cost and limits

Budget **US$0 in added hosting fees** on Workers Free within the limits
below. The existing domain registration is separate. Track account usage across releases. Preview and other projects also use capacity.

| Free allowance | What to measure |
|---|---|
| [Static Assets](https://developers.cloudflare.com/workers/platform/limits/) · 20,000 files per version, 25 MiB per file | Build `bb034d8` has 183 client files. The largest is 1,278,299 bytes. [Direct asset requests](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) are free. |
| [Workers](https://developers.cloudflare.com/workers/platform/limits/) · 100,000 requests per day, 10 ms of CPU per HTTP request | Count every API request, including health probes and retries. Measure the time spent executing code on the deployed preview. |
| [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/) · 100,000 requests and 13,000 GB-seconds per day | A visit can make several calls. Time billed depends on memory and how long objects stay active. |
| [SQLite](https://developers.cloudflare.com/durable-objects/platform/pricing/) · 5 million rows read and 100,000 written per day, 5 GB stored in total | Count index updates and cleanup too. A single spin can write several rows. |

For example, 1,000 visitors who each open the game, spin ten times and
read History once make 12,000 API requests before bonuses and retries.
Measure actual rows written before estimating how many players fit.
If a quota stops play, show an unavailable state and preserve the pending
request ID for recovery. Daily allowances reset at 00:00 UTC. Do not
enable paid services automatically.

## Access and isolation

Use Wrangler in the Cloudflare account that owns `alivekiwi.com`. Verify that Workers and Durable Objects use the intended Free allocation. The website plan alone does not establish spare capacity. Keep account IDs, guest cookies, tokens, saved versions and local usage logs outside Git. Worker deployments need [Worker permissions](https://developers.cloudflare.com/workers/authorization/workers/). Attaching the domain also requires zone routing permission.

| Service | How to reach it | Saves |
|---|---|---|
| `abyss-aglow-preview` | Authorized Wrangler [remote binding](https://developers.cloudflare.com/workers/local-development/#remote-bindings) via `https://127.0.0.1:19135`. No public hostname or preview URLs. | Disposable preview namespace |
| `abyss-aglow` | [Public HTTPS](https://abyss.alivekiwi.com) through a [Worker Custom Domain](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/). Default workers.dev and preview URLs disabled. | Dedicated production namespace |

Cloudflare Access credentials were unavailable during the rehearsal. The private Worker has no public route. The bridge accepts loopback traffic on this computer while it runs. Use a trusted workstation and stop it after review. The bridge checks the local origin and preserves the path including `/api/`. Its service binding is fixed to the preview.

## Prepare and verify a package

Run from a full, clean checkout with [dependencies and Chromium installed](../README.md#set-up). Start with the intended commit on the current branch. Cross-check the printed candidate digest before deployment. For a new candidate, use its recorded digest in place of the launch value below.

```sh
npm run prepare:release
build=$(git log -1 --first-parent --format=%h -- . ':(exclude)docs/**' ':(exclude)README.md')
sha=e7571a9cec6c5fc193b493bffcb80a9b8df6d97f5f1157838e3d98b797af9162
archive="releases/verified/$build/abyss-aglow-$build.tar.gz"
printf '%s  %s\n' "$sha" "$archive" | sha256sum -c -
```

[Preparation](../tools/prepare-release.ts) clones the revision, runs `npm ci`, `npm run check`, `npm run package:release` and `npm run smoke:release`, then verifies the archive. The [deployment command](../tools/deploy.ts) rechecks the snapshot, per-file manifest, Worker and client digests. A SQLite lock serializes deployments from this release directory. Use a single deployment workspace. Running this in separate clones would give each clone its own lock.

To rehearse without a Cloudflare account, run `npm run deploy:release -- local "$build" "$sha"`. Use the local HTTPS listener on `127.0.0.1:19134` and stop it with Ctrl+C. State stays in `releases/verified/local-state/`.

## Try the private Worker

Run `npx wrangler whoami` privately. Use `npx wrangler login` if necessary. Export `CLOUDFLARE_ACCOUNT_ID` and `PREVIEW_URL` in the current shell. The latter is the expected Worker origin, for example `https://abyss-aglow-preview.example.workers.dev` with the account’s subdomain replacing `example`. Keep the same account and origin through promotion. This value identifies requests inside the service binding. No public route needs to resolve it.

```sh
npm run deploy:release -- preview "$build" "$sha" --dry-run
npm run deploy:release -- preview "$build" "$sha"
sh tools/preview/private.sh
```

In a second terminal in the repository, check the temporary two-day certificate and play one round. Chromium accepts the private certificate only at this exact loopback address. Public runs require a trusted certificate.

```sh
bridge=https://127.0.0.1:19135
curl --cacert releases/preview-tls/cert.pem -fsS "$bridge/api/health"
AA_HOSTED_URL="$bridge" npx playwright test tests/browser/hosted.spec.ts --workers=1 --reporter=list
```

The bridge returns `{"ok":true}` for health. Expect the page, art and sound to revalidate and the game replies to be private with `no-store`. A preview deployment records its digest and account scope in `releases/verified/preview.json`. A dry run alone cannot approve a package. Keep the preview isolated throughout.

## Connect and open production

After the private playthrough, commit the [build-specific evidence](qa/release.json) and verify a clean checkout. The first two npm commands below only check readiness. The next two deploy the reviewed version behind maintenance, first without the hostname and then with it. They describe this first launch. On a subsequent deployment to the live service keep `AA_CUSTOM_DOMAIN` set and plan the maintenance window.

```sh
unset AA_OPEN_BUILD AA_CUSTOM_DOMAIN
npm run check:release -- "$build"
npm run deploy:release -- production "$build" "$sha" --promote --dry-run
npm run deploy:release -- production "$build" "$sha" --promote
export AA_CUSTOM_DOMAIN=abyss.alivekiwi.com
npm run deploy:release -- production "$build" "$sha" --promote
```

For first connection, verify that the name still has the expected [DNS baseline](qa/AA-129.md) **before** attaching it. The new subdomain had no record or matching Worker route. Cloudflare now serves A and AAAA answers with a 300-second TTL. Previously cached negative answers can last longer. Leave the apex, www, mail and unrelated records alone. Cloudflare manages the certificate and [renewal](https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/).

```sh
dig +short abyss.alivekiwi.com A
dig +short abyss.alivekiwi.com AAAA
curl -sS -D - -o /dev/null http://abyss.alivekiwi.com/
curl -sS -D - https://abyss.alivekiwi.com/
curl -fsS https://abyss.alivekiwi.com/api/health
```

Expect HTTP 308 to the same HTTPS host, a trusted certificate, HTTP 503 for the closed page and a 200 health response. Verify [the deployed settings](qa/AA-141.json), especially the separate save binding. Record the **maintenance version ID** from the deployment privately in `releases/verified/maintenance-version`. A Worker version ID differs from the Git build ID. Keep the same verified bytes through opening.

```sh
AA_OPEN_BUILD="$build" npm run deploy:release -- production "$build" "$sha" --promote
AA_HOSTED_URL=https://abyss.alivekiwi.com npx playwright test tests/browser/hosted.spec.ts --workers=1 --reporter=list
```

Verify the live tag and archive SHA-256, page and API status, practice label, one guest’s History and the second guest’s empty history. The [first launch record](qa/AA-142/launch.json) contains the observed results.

## Monitoring

The [monitor](../tools/monitor.ts) runs from the Linux user account with an authenticated Wrangler session. It reads the HTTPS page, API and certificate, then requests [aggregate analytics](https://developers.cloudflare.com/durable-objects/observability/metrics-and-analytics/) from Cloudflare. It logs durations in milliseconds. It neither starts a player nor spins. The build field is the configured expected version. Compare it with the live deployment tag and SHA-256 message in Workers & Pages before investigating a regression. Use the corrected installer in the main checkout. Set `build=bb034d8` for the launch deployment.

```sh
node --import tsx tools/monitor.ts production "$build"
sh tools/monitor/install.sh "$build"
systemctl --user status abyss-aglow-monitor.timer
tail -n 1 "releases/monitor/production/$(date -u +%F).jsonl"
```

Run the installer for each new live build. It creates a five-minute user timer and starts a check. The local owner gets desktop alerts through `notify-send` or a short Zenity dialog. No email or webhook is configured. The user session, working copy, Node installation and Wrangler sign-in must remain available for these checks. The game itself runs independently of this timer. To stop the checks, run `systemctl --user disable --now abyss-aglow-monitor.timer`.

| Signal | When it fires | First check |
|---|---|---|
| Page or API | Two consecutive failures for that route | Check DNS and certificate, then request `/` and `/api/health` separately. The page needs the Spin and balance elements. The API must return exactly `{"ok":true}`. Neither may issue a cookie. |
| Server errors | At least three Worker errors in the last 15 minutes | Compare the affected time and version with Workers analytics. Run a fresh guest smoke check if play is open. |
| Storage | Account SQLite usage reaches 4,000,000,000 bytes | Check per-namespace figures and cleanup alarms. The estimate sums 24-hour maximum sizes. Preserve current saves. |
| Telemetry | Two readings with missing storage or error data | Verify account selection, sign-in and whether Cloudflare has produced samples. Unknown usage stays unknown. |
| TLS | 14 whole days or less remaining | Check coverage and renewal in Cloudflare’s edge certificates view. |

An alert fires once at the threshold. A subsequent good reading clears it. Local daily logs under `releases/monitor/` expire after 14 days. They contain the build, time, routes, status, duration and aggregate readings. They omit player identities, bodies and credentials. Inactive hosted saves [expire after 90–91 days](../src/server/storage/retention.ts) using a Durable Object alarm. Losing the guest cookie can prevent access sooner.

For a private outage drill start the bridge, run `node --import tsx tools/monitor.ts preview "$build"` and then stop only the bridge. Repeat twice to see the outage and once after restart to see recovery. Append `--storage-drill` to the preview command to simulate 4 GB in a separate log without writing that much data.

## Close play or roll back

The launch archive is `bb034d8`. Its last clean release checkout was `fbaf13f`, before the desktop installer fix. If the maintenance version is unavailable, first verify the archive from this checkout. Start in the main repository with the account and preview variables exported. The following command sequence ends with a dry run. It leaves the live site unchanged.

```sh
export AA_RELEASE_DIR="$PWD/releases/verified"
checkout=$(mktemp -d)
git clone --no-hardlinks --no-checkout . "$checkout/review"
cd "$checkout/review"
git checkout --detach fbaf13f
npm ci
build=bb034d8
sha=e7571a9cec6c5fc193b493bffcb80a9b8df6d97f5f1157838e3d98b797af9162
export AA_CUSTOM_DOMAIN=abyss.alivekiwi.com
unset AA_OPEN_BUILD
npm run deploy:release -- production "$build" "$sha" --promote --dry-run
```

For an incident, start the following steps in the main repository with the original release directory.

1. Check the Worker name and deployed build. Close play with the saved, schema-compatible maintenance version. This command changes production. Use it during an incident. For later releases keep a compatible maintenance version current.

   ```sh
   version=$(cat releases/verified/maintenance-version)
   npx wrangler rollback "$version" --name abyss-aglow --message 'Return to maintenance' --yes
   curl -sS -D - https://abyss.alivekiwi.com/
   curl -fsS https://abyss.alivekiwi.com/api/health
   ```

2. Confirm maintenance 503, startup 503, health 200 and the expected version. If the saved version is unavailable, use the reviewed compatible package with `AA_CUSTOM_DOMAIN=abyss.alivekiwi.com` and `AA_OPEN_BUILD` unset. Verify its preview receipt, release evidence and storage compatibility first.
3. For a code regression, follow the [Worker rollback procedure](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/). Select the most recent known working version that can read today’s schema and static files. Preserve the Worker name, `SAVES` namespace, migration history and guest key format. Verify health, a fresh game and a returning guest. On the first launch there was no earlier playable release, so maintenance was the fallback.
4. To withdraw the first connection entirely, detach only `abyss.alivekiwi.com` under Workers & Pages → Settings → Domains & Routes. Recheck the two authoritative nameservers and public caches for the previous absence. Leave shared certificates and other hostnames intact.

## Recover a damaged save

A code rollback keeps recent saves. A restore rewinds the selected guest and may discard later rounds. Use [Cloudflare SQLite point-in-time recovery](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/) for confirmed data damage. The provider retains a rolling 30-day recovery window. This setup has no independent off-provider export.

The [recovery drill](walkthroughs/AA-138.md) used one disposable preview save with a bookmark taken **before** a later spin. An isolated restore recovered the original balance and History. A separate rollback kept a later round. The temporary recovery entry point is excluded from the release. Keep production closed during any data recovery. Confirm the exact guest, the chosen recovery time and the expected loss of newer activity before restoring. Save a current recovery point first. Verify balance, History, pending bonus and retry consistency before reopening.
