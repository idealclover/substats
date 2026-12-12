<div align="center">
  <img src="../docs/public/assets/icons/256.png" alt="substats-icon" width="100" />
  <p><strong><em>Worker - substats</em></strong></p>
</div>

## Run locally

Use Node 24 and pnpm 7.33.7 (the repository uses the pnpm 7 lockfile). From the repository root:

```sh
pnpm --filter ./worker install --frozen-lockfile
cd worker
pnpm run types:check
pnpm run lint
pnpm test  # builds the Worker and runs offline regression tests
npx wrangler@4 dev --local --port 8787
```

Check live counts from another terminal. These routes need no secrets:

```sh
for profile in zhihu/cuicuijiang bilibili/5044093 github/idealclover neteasemusic/78983390; do
  curl -fsS "http://localhost:8787/stats/$profile"; echo
done
```

Check `failed`, not just the HTTP status. A successful response has a `count`, including a legitimate `0`. Missing or private values, upstream errors and sign-in pages return `failed: true` without `count`. Keep the previous display value in that case.

## Deploy to your own Cloudflare account

CI runs checks only. No upstream account, custom domain or KV namespace is required. From `worker/`, review the Worker name in `wrangler.toml` before deploying:

```sh
npx wrangler@4 deploy --dry-run --env production
npx wrangler@4 login
npx wrangler@4 deploy --env production
```

Verify the same four paths against the printed `workers.dev` URL before replacing `https://api.swo.moe` in your client. The Worker allows cross-origin reads. For a homepage-only deployment, restrict allowed paths and rate-limit requests at the edge, especially before adding any paid credentials. The inherited `/stats/common` endpoint accepts arbitrary external URLs; do not put credentials in query strings.

In production a successful response is fresh for five minutes. If a profile refresh fails, the same edge location can serve its last successful snapshot for up to 24 hours after it was saved, with `X-Substats-Stale: true` and `X-Substats-Saved-At` (Unix milliseconds). Cache eviction is possible. Errors are never cached, and `/stats/common` does not serve stale values.

## Provider notes

- Zhihu uses its public member endpoint. Bilibili tries relation statistics and then the live profile. If necessary, both can query Shields.io for the same public counter; this shares the public profile URL and can return an older count. Only numeric badge values are accepted.
- Yuque accepts account names and numeric IDs. Instagram and Inoreader set `approximate: true` for rounded public counts. Inoreader may require sign-in. Coolapk, Feeds.Pub and Medium did not return usable data in the latest local checks. Availability varies by network and account.
- Steam games and friends require `STEAM_API_KEY`; Unsplash requires `UNSPLASH_ACCESS_TOKEN`. Telegram can use a public channel page or `TG_BOT_TOKEN`.
- Reddit and Weibo may require `REDDIT_ACCESS_TOKEN` and `WEIBO_COOKIE`, respectively. For X, `X_BEARER_TOKEN` selects the official API; the unauthenticated FxTwitter endpoint may return 404 even for existing users. These authenticated paths require your own access and were not live-tested.

Keep local secrets in an ignored `.dev.vars` file. For production use `npx wrangler@4 secret put NAME --env production` with the appropriate name from [bindings.d.ts](bindings.d.ts). Never commit tokens or cookies.
