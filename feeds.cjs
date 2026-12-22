const cheerio = require('cheerio')
const steam = 'https://store.steampowered.com/'
const epic = 'https://store.epicgames.com/en-US/'
module.exports = {
  calendar: {
    summary: 'Upcoming Steam releases in the Philippines, as listed by Steam',
    source: steam,
    url: steam + 'search/results/?filter=comingsoon&category1=998&cc=ph&l=english&infinite=1&count=100',
    fields: ['releaseDate', 'image'],
    parse(data) {
      const $ = cheerio.load(data.results_html)
      const rows = []
      $('a[data-ds-appid]').each((i, a) => {
        const id = $(a).attr('data-ds-appid')
        const date = $(a).find('.search_released').text().trim()
        if (!/^\d+$/.test(id) || !/^\d{1,2} [A-Za-z]+,? \d{4}$/.test(date)) return
        const time = Date.parse(date + ' UTC')
        if (Number.isFinite(time)) rows.push({ title: $(a).find('.title').text().trim(),
          releaseDate: new Date(time).toISOString().slice(0,10), url: steam + 'app/' + id + '/',
          image: $(a).find('img').attr('src') || '' })
      })
      if (!$('a[data-ds-appid]').length && data.total_count !== 0) throw Error('Unexpected listings')
      return rows.sort((a,b) => a.releaseDate.localeCompare(b.releaseDate))
    }
  },
  blizzard: {
    summary: 'Latest articles from Blizzard News',
    source: 'https://news.blizzard.com/en-us',
    url: 'https://news.blizzard.com/en-us',
    html: true,
    fields: ['game','image'],
    parse(html) {
      const $ = cheerio.load(html)
      $('template,style').remove()
      const articles = new Map()
      $('a[href^="/en-us/article/"]').each((i,a) => {
        const url = 'https://news.blizzard.com' + $(a).attr('href')
        const title = $(a).find('[slot="heading"]').text().trim()
        if (title) articles.set(url, { url, title, game: $(a).find('[slot="subheading"]').text().trim(),
          image: $(a).find('blz-image').attr('src') || '' })
      })
      if (!articles.size) throw Error('Unexpected news page')
      return [...articles.values()]
    }
  },
  epic: {
    summary: 'Current and announced Epic Games Store free promotions (PH)',
    source: epic,
    url: 'https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=en-US&country=PH&allowCountries=PH',
    fields: ['image','startsAt','endsAt'],
    parse(data) {
      return data.data.Catalog.searchStore.elements.flatMap(g => {
        if (!g.promotions) return []
        const slug = g.productSlug || g.catalogNs?.mappings?.[0]?.pageSlug
        const groups = [...g.promotions.promotionalOffers, ...g.promotions.upcomingPromotionalOffers]
        return groups.flatMap(group => group.promotionalOffers.filter(o => o.discountSetting.discountPercentage === 0)
          .map(o => ({ title: g.title, startsAt: o.startDate, endsAt: o.endDate,
            image: (g.keyImages.find(x => x.type === 'OfferImageWide') || g.keyImages[0])?.url || '',
            url: epic + (/^[a-z0-9-]+$/i.test(slug) ? 'p/' + slug : 'free-games') })))
      })
    }
  }
}
