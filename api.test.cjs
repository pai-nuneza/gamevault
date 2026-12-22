const test = require('node:test')
const assert = require('node:assert/strict')
const { createServer } = require('./api.cjs')

test('Swagger assets, validation, provider recovery and cache', async t => {
  let calls = 0
  const server = createServer(async url => {
    calls++
    if (calls === 1) throw new Error('offline')
    return Response.json({ appnews: { newsitems: [{ title: 'Update', url, date: 1 }] } })
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  const get = path => fetch('http://127.0.0.1:' + server.address().port + path)
  for (const path of ['/docs', '/docs/swagger-ui.css', '/docs/swagger-ui-bundle.js']) {
    const res = await get(path)
    assert.equal(res.status, 200)
    assert.ok((await res.text()).length)
  }
  const spec = await (await get('/openapi.json')).json()
  assert.equal(Object.keys(spec.paths).length, 7)
  const news = '/api/v1/news?appId='
  assert.equal((await get(news + 'bad')).status, 400)
  assert.equal((await get(news + 570)).status, 502)
  const res = await get(news + 570)
  assert.equal(res.headers.get('access-control-allow-origin'), '*')
  const data = await res.json()
  assert.equal(data.items[0].title, 'Update')
  assert.deepEqual(await (await get(news + 570)).json(), data)
  assert.equal(calls, 2)
})
