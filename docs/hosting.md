# Hosting Abyss Aglow on Cloudflare Free

**Decision · AA-129 · 24 December 2026 (UTC)**

Use one Cloudflare Worker with Static Assets and a SQLite-backed Durable
Object per guest. The public address will be `https://abyss.alivekiwi.com`.
The game uses simulated credits only. The development computer can be off
once the hosted version is running.

**[Release on hold](release.md#open-checks).** No Worker or DNS entry was
created in this review. The [practice archive](../README.md#package-the-practice-game)
includes a local Node.js 26 launcher and a separate Worker entry point.
The default launcher shares the `practice-a` session and keeps saves beside
the executable. Keep that mode local.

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
Check traffic and storage use in private preview before public deployment.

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

## How the hosting cards apply

The first plan assumed a Linux server. Keep Node.js 26 for local play,
building and testing. Use these targets for hosted work.

| Cards | Cloudflare target |
|---|---|
| AA-130–132 | Give guests private sessions, enforce ownership and limit requests before spending storage or CPU. Keep `practice-a` local. |
| AA-133 | Move the save operations behind the Durable Object storage API. Test guest recovery after the object leaves memory and after a code update. |
| AA-134–136 | Build and identify the Worker bundle and matching client together. Verify both digests, rehearse in private preview and check two independent browsers. Keep the local archive smoke tests. |
| AA-137–138 | Monitor availability, exceptions and quota use. Rehearse [database recovery](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/) on disposable hosted data separately from a [Worker rollback](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/). Test schema compatibility before reverting code. |
| AA-139–142 | Review the candidate, connect the approved hostname behind maintenance access, then open play and verify it externally. |

## Cost and limits

Budget **US$0 in added hosting fees** on Workers Free within the limits
below. The existing domain registration is separate. Check remaining
account usage before launch. Preview and other projects also use capacity.

| Free allowance | What to measure |
|---|---|
| [Static Assets](https://developers.cloudflare.com/workers/platform/limits/) · 20,000 files per version, 25 MiB per file | Build `9eb2e22` had 183 client files. The largest was 1,278,299 bytes. [Direct asset requests](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) are free. |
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

The Cloudflare administrator of the `alivekiwi.com` zone owns the DNS
change. A zone is the set of records Cloudflare manages for the domain.
Keep account IDs, tokens, sign-in details and player data outside the
repository. Use the Cloudflare account containing this zone.

The read-only review found an active full zone on Free Website.
Wrangler 4.175.0 was signed in. The session reported Worker script and
route write scopes, and Cloudflare returned Worker edit permission for
the zone. The Worker inventory and routes were readable. Neither proposed
Worker name was in use. General DNS edit access was unconfirmed and the
Pages project list denied access. This plan leaves the main site alone.

| Environment | Planned Worker | Storage and access |
|---|---|---|
| Private preview | `abyss-aglow-preview` | Separate Durable Object namespace with test saves only. Start without public routes. Protect all traffic with [Cloudflare Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/) before enabling a test URL. Verify signed-out requests cannot fetch the game, assets or API. |
| Production | `abyss-aglow` | Its own namespace and guest cookies. Disable the default workers.dev address and preview URLs. Attach only the approved hostname at launch. |

Use [Wrangler environments](https://developers.cloudflare.com/workers/wrangler/environments/)
with explicit bindings for each Worker. Initially the operator needs
[permission to create Workers](https://developers.cloudflare.com/workers/authorization/workers/).
Later releases need Worker edit access. Changing the domain also needs
Workers Routes Write for this zone. Verify those grants and the Workers
Free allocation before provisioning. The website plan alone does not
establish spare Workers capacity. Preview needs Zero Trust and permission
to manage Access. Until those are available, keep tests local.

## DNS baseline and reversal

The public resolver and both authoritative Cloudflare nameservers returned
`NXDOMAIN` for `abyss.alivekiwi.com` on 24 December 2026 UTC. No A, AAAA
or CNAME was published. No Worker Custom Domain or matching Worker route
was found. Repeat before any change. Stop if the destination has changed.

```sh
dig +short alivekiwi.com NS
for kind in A AAAA CNAME
do
  dig +noall +comments +answer +authority abyss.alivekiwi.com "$kind"
done
```

1. **AA-139 and AA-140** must clear the [release hold](release.md#open-checks).
   Build `9eb2e22` has zero accepted layout checks out of 48 because both
   reports name older builds. AA-118 still needs a passing 1,000-paid-spin
   run on the reference phone. Retest the final Worker and client together.
2. **AA-141** attaches `abyss.alivekiwi.com` to the production Worker in
   Workers & Pages → Settings → Domains & Routes → Add → Custom Domain.
   Cloudflare creates the [DNS record and certificate](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).
   Use managed [certificate renewal](https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/).
   Check HTTPS, HTTP redirection, health and the maintenance page before
   allowing play. Keep the root domain, www and mail records unchanged.
3. **AA-142** opens the approved game. On failure, close access first.
   Roll back to a compatible Worker version while retaining guest storage.
   To undo the first connection, detach only this Custom Domain and verify
   that its DNS entry is gone after caches expire. Restore the recorded
   absence. A generated certificate can remain after detachment. Check it
   separately and preserve any certificate used by other hostnames.
