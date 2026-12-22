// FreeToGame supplies a redirect, not the store. Show one known option
// for these titles and omit the store label for unverified entries.
const knownStores = new Map([
  ['Battle.net', ['Overwatch', 'Diablo Immortal', 'Call of Duty: Warzone',
    'Heroes of the Storm', 'Hearthstone: Heroes of Warcraft']],
  ['Steam', ['Dota 2', 'Warframe', 'Counter-Strike 2', 'Apex Legends', 'Team Fortress 2']],
  ['Epic Games', ['Fortnite']]
])

const stores = {
  steam: 'Steam', 'epic games': 'Epic Games', 'epic games store': 'Epic Games',
  'battle.net': 'Battle.net', gog: 'GOG', 'gog.com': 'GOG', 'itch.io': 'itch.io',
  itchio: 'itch.io', indiegala: 'IndieGala', stove: 'STOVE', xbox: 'Xbox Store',
  'microsoft store': 'Microsoft Store', 'ubisoft connect': 'Ubisoft Connect'
}

const giveawaySuffix = /\s+\(([^()]+)\) (Key )?Giveaway$/i
function storeName(text) {
  const name = text.trim().toLowerCase()
  return Object.hasOwn(stores, name) ? stores[name] : ''
}

export function cardTitle(game) {
  if (game.feed !== 'giveaways') return game.title
  return game.title.replace(giveawaySuffix, (suffix, name, key) =>
    storeName(name) ? (key ? ' (Key giveaway)' : '') : suffix)
}

export function storeLabel(game) {
  if (game.feed === 'games') {
    for (const [store, titles] of knownStores) {
      if (titles.includes(game.title)) return store
    }
    return ''
  }
  if (game.feed === 'giveaways') {
    const match = game.title.match(giveawaySuffix)
    return (match && storeName(match[1])) ||
      (game.platforms || '').split(',').map(storeName).find(Boolean) || ''
  }
  return { calendar: 'Steam', upcoming: 'Steam', epic: 'Epic Games' }[game.feed]
}
