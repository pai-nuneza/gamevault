# GameVault

GameVault helps PC players answer three questions at a glance. **What can I play for free today? Which giveaways are ending soon? What's coming next?**

Checking several stores and news sites takes time. A giveaway can expire between visits, and a listing that says only "PC" leaves you guessing where to claim it.

GameVault brings free-to-play games, limited-time offers, release dates and gaming news into one dashboard. You can check offer deadlines when available, see the store on each card when known, and follow the link to claim a game. Save games and articles to your watchlist to find them again later.

The Vue 3 dashboard uses a Node.js API that other apps can also use. You can browse GameVault and try the API without signing in or getting an API key.

## Quick start

Use Node.js 22 and npm. From the repository root, run these commands in order.

```sh
npm ci
npm run build
npm run api
```

Open [GameVault](http://127.0.0.1:3000/) or [Swagger UI](http://127.0.0.1:3000/docs). The server hosts both the built frontend and the API. Without a build, the root URL opens Swagger UI. Live feeds require internet access.

## Explore GameVault

| Page | What you can do |
| --- | --- |
| Dashboard | Browse featured releases, new free games, Epic offers, giveaways, release dates and Blizzard headlines. |
| Free to play | Browse the newest releases first and filter by genre. |
| Giveaways | Check active giveaways and announced Epic offers. Filter by store. |
| Gaming news | Read Blizzard headlines, select a Steam game for news or follow the link to Epic Games news. |
| Coming soon | Preview Steam's featured selection, including paid games, and Epic promotions. |
| Release calendar | Check dated releases from Steam's Philippine storefront. Dates can change. |
| Watchlist | Bookmark games and articles in this browser. Older offers may have expired. |
| Notifications | Catch up on recent offers and headlines. The page refreshes while open and does not send push alerts. |

Search applies to the current page. Try a game title or a store name such as `Steam` or `Battle.net`.

### Reading a game card

The **lower-right badge** identifies a store where you can play or redeem the game. For example, a giveaway from GamerPower might show **Epic Games**. The link may take you through the provider's claim instructions first.

- **Store** means a storefront such as Steam, Battle.net or Xbox Store. A badge shows one known option. A game may also be available elsewhere.
- **Device** means compatible hardware such as PC or Xbox Series X|S. Device names stay out of store badges.
- **Source** identifies the service supplying the listing, such as FreeToGame or GamerPower. Source links appear in the footer and API responses.
- **View details** appears when GameVault cannot identify a store. Open the listing to check where to get the game.

The frontend derives badges from the feed, recognized giveaway titles and store names. FreeToGame supplies redirect links, so [src/stores.js](src/stores.js) maintains a short list of known stores for individual games. Battle.net coverage is limited to mapped titles and Blizzard headlines.

## Use the API

Try requests in [Swagger UI](http://127.0.0.1:3000/docs) or import [openapi.json](http://127.0.0.1:3000/openapi.json) into an API client. All seven endpoints accept cross-origin GET requests.

| Endpoint | Data |
| --- | --- |
| `/api/v1/games` | FreeToGame PC catalog sorted by release date |
| `/api/v1/giveaways` | Active GamerPower PC game giveaways with original platform and expiry fields |
| `/api/v1/epic` | Current and announced free Epic promotions in the Philippines |
| `/api/v1/news?appId=570` | Up to 10 Steam headlines for a positive numeric Steam app ID, here Dota 2 |
| `/api/v1/blizzard` | Blizzard news headlines and article links |
| `/api/v1/upcoming` | Steam's featured Coming Soon selection for the Philippines, without dates |
| `/api/v1/calendar` | Listings with exact dates from the first 100 results of Steam's Philippine coming-soon search |

```js
const response = await fetch('http://127.0.0.1:3000/api/v1/giveaways')
if (!response.ok) throw new Error(`GameVault returned HTTP ${response.status}`)
const { items, source, fetchedAt } = await response.json()
console.log(source, fetchedAt)
console.table(items.map(({ title, platforms, endDate }) => ({ title, platforms, endDate })))
```

The API caches successful feeds in memory for 15 minutes on demand. The frontend checks every 15 minutes. A manual refresh can return cached data. Check `fetchedAt` for the provider fetch time. An invalid Steam app ID returns HTTP 400. Provider failures return HTTP 502.

Giveaway expiry values use the provider's format and can be `N/A`. Store badges are a frontend feature. API consumers receive the original giveaway platform text, which can include devices.

**Attribution** is required when displaying data from [FreeToGame](https://www.freetogame.com/) or [GamerPower](https://www.gamerpower.com/). Include an active link to the relevant provider. Steam storefront listings, Epic promotions and Blizzard headlines depend on unofficial feeds or public HTML that may change.

## Development and testing

For hot reload, run `npm run api` in one terminal and `npm run serve` in another. Open the URL printed by the Vue development server. Its proxy forwards API and documentation requests to port 3000.

| Setting | Default | Purpose |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | API server bind address |
| `PORT` | `3000` | API server port |
| `VUE_APP_API_URL` | Same origin | Set before starting Vue or building to use a separate API origin |

| Command | Purpose |
| --- | --- |
| `npm test` | Run offline API tests with simulated provider responses. |
| `npm run build` | Rebuild the frontend in `dist/` after changes. |
| `node smoke.cjs` | Test the built pages and Swagger with installed Chrome and live feeds. Run after building. |
| `npm run lint` | Check frontend code and apply automatic fixes. |

Before public deployment, review provider terms, treat provider content as untrusted and configure HTTPS and request limits at the reverse proxy.
