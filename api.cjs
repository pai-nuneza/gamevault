const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const ui = require('swagger-ui-dist').getAbsoluteFSPath()

const feeds = {
  ...require('./feeds.cjs'),
  games: {
    summary: 'Free-to-play PC games, newest releases first',
    source: 'https://www.freetogame.com/',
    url: 'https://www.freetogame.com/api/games?platform=pc&sort-by=release-date',
    fields: ['releaseDate', 'image', 'genre', 'description'],
    parse: rows => rows.map(g => ({ title: g.title, url: g.game_url, image: g.thumbnail, genre: g.genre, description: g.short_description, releaseDate: g.release_date }))
  },
  giveaways: {
    summary: 'Active PC game giveaways listed by GamerPower',
    source: 'https://www.gamerpower.com/',
    url: 'https://www.gamerpower.com/api/giveaways?platform=pc&type=game',
    fields: ['platforms', 'endDate', 'image'],
    parse: rows => rows.map(g => ({ title: g.title, url: g.open_giveaway_url,
      image: g.image, platforms: g.platforms, endDate: g.end_date || 'N/A' }))
  },
  upcoming: {
    summary: 'Steam featured Coming Soon selection for the Philippines (unofficial feed, no dates)',
    source: 'https://store.steampowered.com/',
    url: 'https://store.steampowered.com/api/featuredcategories/?cc=ph&l=english',
    fields: ['image'],
    parse: data => data.coming_soon.items.filter(g => g.type === 0).map(g => ({
      image: g.header_image, title: g.name, url: 'https://store.steampowered.com/app/' + g.id + '/'
    }))
  },
  news: {
    summary: 'Recent headlines for one Steam game',
    source: 'https://store.steampowered.com/news/',
    url: 'https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?count=10&maxlength=1&appid=',
    fields: ['publishedAt'],
    parse: data => data.appnews.newsitems.map(n => ({
      title: n.title, url: n.url, publishedAt: new Date(n.date * 1000).toISOString()
    }))
  }
}

const string = { type: 'string' }
function object(properties) {
  return { type: 'object', required: Object.keys(properties), properties }
}
function response(description, schema) {
  return { description, content: { 'application/json': { schema } } }
}
const error = object({ error: string })
const spec = {
  openapi: '3.0.3',
  info: { title: 'GameVault API', version: '1.0.0',
    description: 'Public read-only feeds cached for 15 minutes. Display an active link to the returned source when using FreeToGame or GamerPower data. Giveaway dates use the original provider format and may be N/A.' },
  paths: {}
}
for (const [name, feed] of Object.entries(feeds)) {
  const item = object(Object.fromEntries(['title', 'url', ...feed.fields].map(k => [k, string])))
  spec.paths['/api/v1/' + name] = { get: {
    operationId: 'list_' + name, summary: feed.summary,
    parameters: name === 'news' ? [{ name: 'appId', in: 'query', required: true,
      schema: { type: 'integer', minimum: 1, maximum: 4294967295 }, example: 570 }] : [],
    responses: {
      200: response('Feed', object({ source: string, fetchedAt: string, items: { type: 'array', items: item } })),
      400: response('Invalid query', error),
      502: response('Provider unavailable', error)
    }
  } }
}

const html = `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>GameVault API</title><link rel="stylesheet" href="/docs/swagger-ui.css">
<div id="swagger"></div><script src="/docs/swagger-ui-bundle.js"></script>
<script>SwaggerUIBundle({url:'/openapi.json',dom_id:'#swagger',validatorUrl:null,tryItOutEnabled:true})</script></html>`

function createServer(request = fetch) {
  const cache = new Map()
  async function load(feed, url) {
    const result = await request(url, { signal: AbortSignal.timeout(10000) })
    if (!result.ok) throw new Error('Provider failed')
    const items = result.status === 201 && feed === feeds.giveaways ? [] : feed.parse(feed.html ? await result.text() : await result.json())
    for (const item of items) {
      if (!/^https?:\/\//.test(item.url) || Object.values(item).some(v => typeof v !== 'string')) {
        throw new Error('Unexpected provider data')
      }
    }
    return { source: feed.source, fetchedAt: new Date().toISOString(), items }
  }
  return http.createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
    function send(status, data, type = 'application/json') {
      res.writeHead(status, { 'Content-Type': type + '; charset=utf-8' })
      res.end(type === 'application/json' ? JSON.stringify(data) : data)
    }
    if (req.method === 'OPTIONS') return send(204)
    if (req.method !== 'GET') return send(405, { error: 'Use GET' })
    let parsed
    try { parsed = new URL(req.url, 'http://localhost') }
    catch { return send(400, { error: 'Invalid URL' }) }
    const { pathname, searchParams } = parsed
    const asset = pathname === '/' ? '/index.html' : pathname
    if (/^\/(index\.html|vault\.svg|js\/[\w.-]+\.js|css\/[\w.-]+\.css)$/.test(asset)) {
      const file = path.join(__dirname, 'dist', asset)
      const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' }
      if (fs.existsSync(file)) return send(200, fs.readFileSync(file), mime[path.extname(file)])
    }
    if (['/', '/docs', '/docs/'].includes(pathname)) return send(200, html, 'text/html')
    if (pathname === '/openapi.json') return send(200, spec)
    if (['/docs/swagger-ui.css', '/docs/swagger-ui-bundle.js'].includes(pathname)) {
      return send(200, fs.readFileSync(path.join(ui, path.basename(pathname))),
        pathname.endsWith('.css') ? 'text/css' : 'text/javascript')
    }
    const name = pathname.match(/^\/api\/v1\/(games|giveaways|upcoming|news|calendar|epic|blizzard)$/)?.[1]
    if (!name) return send(404, { error: 'Unknown endpoint' })
    const id = searchParams.get('appId')
    if (name === 'news' && (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 4294967295 || searchParams.size !== 1)) {
      return send(400, { error: 'Provide one valid Steam appId' })
    }
    const feed = feeds[name]
    const url = feed.url + (name === 'news' ? id : '')
    let entry = cache.get(url)
    if (!entry || entry.expires <= Date.now()) {
      if (cache.size >= 256) cache.delete(cache.keys().next().value)
      entry = { data: load(feed, url), expires: Date.now() + 900000 }
      cache.set(url, entry)
    }
    try { return send(200, await entry.data) }
    catch {
      cache.delete(url)
      return send(502, { error: 'Provider unavailable', source: feed.source })
    }
  })
}
module.exports = { createServer }
if (require.main === module) {
  const port = Number(process.env.PORT || 3000)
  createServer().listen(port, process.env.HOST || '127.0.0.1', () => console.log('GameVault API listening on port ' + port))
}
