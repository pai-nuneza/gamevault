<script setup>
import { computed, ref, watch, onUnmounted } from 'vue'
import { LayoutGrid, Gamepad2, Gift, Newspaper, CalendarDays, Bookmark, Code2, Search, ArrowUpRight, ArrowRight, ChevronRight, ChevronLeft, RefreshCw, Rocket, Bell, Star } from 'lucide-vue-next'
import { api, useFeeds } from './services'
import { cardTitle, storeLabel } from './stores'
import './style.css'

const { rows, errors, busy, appId, updated, load, refresh } = useFeeds()
const pages = {
  home: ['Dashboard', LayoutGrid, ['games','giveaways','calendar','blizzard','epic']],
  games: ['Free to play', Gamepad2, ['games']],
  giveaways: ['Giveaways', Gift, ['epic','giveaways']],
  news: ['Gaming news', Newspaper, ['blizzard','news']],
  upcoming: ['Coming soon', Rocket, ['upcoming','epic']],
  calendar: ['Release calendar', CalendarDays, ['calendar']],
  saved: ['Watchlist', Bookmark, []],
  alerts: ['Notifications', Bell, []]
}
const page = ref('home')
const query = ref('')
const filter = ref('')
const limit = ref(24)
const slide = ref(0)
const saved = ref([])
try { saved.value = JSON.parse(localStorage.getItem('vault-saved') || '[]') } catch { /* private browser */ }
const storageWarning = ref(false)
const key = g => g.url + (g.startsAt || '')
const has = g => saved.value.some(s => key(s) === key(g))
function toggle(g) {
  saved.value = has(g) ? saved.value.filter(s => key(s) !== key(g)) : [g,...saved.value]
  try { localStorage.setItem('vault-saved', JSON.stringify(saved.value)) }
  catch { storageWarning.value = true }
}
function navigate() {
  const route = location.hash.slice(1)
  page.value = Object.hasOwn(pages, route) ? route : 'home'
  query.value = filter.value = ''
  window.scrollTo(0,0)
}
navigate()
window.addEventListener('hashchange', navigate)
onUnmounted(() => window.removeEventListener('hashchange', navigate))
watch([query,filter,page], () => { limit.value = 24 })
const now = ref(Date.now())
const timer = setInterval(() => { now.value = Date.now() }, 60000)
onUnmounted(() => clearInterval(timer))
const future = g => Date.parse(g.startsAt) > now.value
const epic = computed(() => (rows.epic || []).filter(g => Date.parse(g.endsAt) > now.value))
const feature = computed(() => rows.games?.[slide.value])
const labels = { games:'Free to play', giveaways:'Giveaway', epic:'Epic Games', calendar:'Steam', upcoming:'Steam', news:'Steam news', blizzard:'Blizzard' }
const date = value => new Date(value.length === 10 ? value + 'T00:00:00Z' : value).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric', timeZone:'Asia/Manila' })
function detail(g) {
  if (g.startsAt) return future(g) ? 'Free from ' + date(g.startsAt) : 'Ends ' + date(g.endsAt)
  if (g.publishedAt) return date(g.publishedAt)
  if (g.releaseDate) return date(g.releaseDate)
  if (g.endDate && g.endDate !== 'N/A') return 'Ends ' + g.endDate.split(' ')[0]
  if (g.platforms) return 'Giveaway'
  return g.game || 'Coming soon'
}
const all = computed(() => Object.values(rows).flat())
const alerts = computed(() => [...epic.value,...(rows.news || []).slice(0,3),...(rows.blizzard || []).slice(0,3)])
const sections = computed(() => {
  const groups = {
    games: rows.games, giveaways: rows.giveaways, epic: epic.value, news: rows.news,
    blizzard: rows.blizzard, upcoming: rows.upcoming, calendar: rows.calendar,
    saved: saved.value.map(s => all.value.find(g => key(g) === key(s)) || s), alerts: alerts.value
  }
  const titles = { games:'New free-to-play games', giveaways:'Active giveaways', epic:'Epic Games offers', calendar:'Release calendar',
    news:'Steam headlines', blizzard:'Blizzard news', upcoming:'Featured on Steam', saved:'Saved games & articles', alerts:'Latest offers & headlines' }
  const keys = page.value === 'home' ? ['games','epic','giveaways','calendar','blizzard'] : ['saved','alerts'].includes(page.value) ? [page.value] : pages[page.value][2]
  return keys.map(name => {
    const matches = (groups[name] || []).filter(g => [g.title,g.game,g.genre,storeLabel(g),labels[g.feed]].join(' ').toLowerCase().includes(query.value.trim().toLowerCase()) &&
      (!filter.value || g.genre === filter.value || storeLabel(g) === filter.value))
    const count = page.value === 'home' ? 4 : limit.value
    return { name, title:titles[name], items:matches.slice(0,count), more:matches.length > count, total:matches.length }
  })
})
const options = computed(() => page.value === 'games' ? [...new Set(rows.games?.map(g => g.genre))].sort() :
  page.value === 'giveaways' ? [...new Set([...epic.value, ...(rows.giveaways || [])].map(storeLabel).filter(Boolean))].sort() : [])
</script>

<template>
<aside>
  <a class="logo" href="#home"><img src="/vault.svg" alt="">GameVault</a>
  <nav>
    <template v-for="([title,icon],name) in pages" :key="name">
      <small v-if="name==='home' || name==='saved'">{{ name==='home' ? 'Discover' : 'Personal' }}</small>
      <a :href="'#'+name" :class="{active: page===name}"><component :is="icon"/>{{ title }}<b v-if="name==='saved'">{{ saved.length }}</b></a>
    </template>
  </nav>
  <a class="docs" :href="api+'/docs'" target="_blank" rel="noopener"><Code2/> API docs <ArrowUpRight/></a>
</aside>
<main>
  <header>
    <label class="search"><Search/><input type="search" v-model="query" placeholder="Search this page…" aria-label="Search this page"></label>
    <span class="sync" v-if="updated">Checked {{ updated.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}) }}</span>
    <button title="Refresh feeds" @click="refresh" :disabled="Object.values(busy).some(Boolean)"><RefreshCw/></button>
    <a class="bell" href="#alerts" title="Notifications"><Bell/></a>
  </header>
  <div class="content" :data-page="page">
    <div class="heading"><h1>{{ pages[page][0] }}</h1>
      <select v-if="options.length" v-model="filter" aria-label="Filter results"><option value="">All {{ page==='games'?'genres':'stores' }}</option><option v-for="o in options" :key="o">{{ o }}</option></select>
    </div>
    <p v-if="storageWarning">Your browser could not save changes for the next visit.</p>
    <p v-if="page==='saved'">Saved on this device. Older offers may have expired.</p>
    <p v-if="page==='alerts'">Recent announcements and promotions while GameVault is open.</p>
    <p v-if="page==='news'"><a href="https://store.epicgames.com/en-US/news" target="_blank" rel="noopener">Visit Epic Games news ↗</a></p>
    <p v-if="page==='calendar'">Upcoming PC releases listed by Steam in the Philippines. Dates may change.</p>
    <section class="hero" v-if="page==='home' && feature && !query">
      <img :key="feature.url" :src="feature.image.replace('thumbnail.jpg','background.jpg')" @error="$event.target.src !== feature.image &amp;&amp; ($event.target.src = feature.image)" alt="">
      <div class="copy">
        <small><Star/> Featured release</small>
        <h2>{{ feature.title }}</h2>
        <p>{{ feature.description }}</p>
        <div class="actions"><a class="primary" :href="feature.url" target="_blank" rel="noopener">Play for free <ArrowUpRight/></a>
        <button :aria-pressed="has(feature)" title="Toggle watchlist" @click="toggle(feature)"><Bookmark/></button></div>
      </div>
      <div class="slides" v-if="rows.games.length >= 5"><button title="Previous game" @click="slide=(slide+4)%5"><ChevronLeft/></button><button title="Next game" @click="slide=(slide+1)%5"><ChevronRight/></button></div>
    </section>
    <section v-for="s in sections" :key="s.name">
      <div class="heading"><h2>{{ s.title }}</h2>
        <a v-if="page==='home'" :href="'#'+({epic:'giveaways',blizzard:'news'}[s.name] || s.name)">View all <ArrowRight/></a>
        <select v-if="s.name==='news'" v-model="appId" aria-label="Steam game"><option value="570">Dota 2</option><option value="730">Counter-Strike 2</option><option value="1172470">Apex Legends</option><option value="230410">Warframe</option></select>
      </div>
      <p v-if="errors[s.name]" role="alert">Couldn't refresh this feed. <button @click="load(s.name)">Retry</button></p>
      <p v-else-if="!s.items.length">{{ busy[s.name] ? 'Loading…' : s.name==='saved' && !saved.length ? 'Use the bookmark on any card to add it here.' : 'No matching items.' }}</p>
      <div class="grid" :class="{list:['calendar','news','alerts'].includes(s.name)}">
        <article v-for="g in s.items" :key="key(g)">
          <a :href="g.url" target="_blank" rel="noopener">
            <img v-if="g.image" :src="g.image" loading="lazy" alt="">
            <div class="card-copy">
              <small v-if="g.genre || g.feed === 'news' || g.feed === 'blizzard'">{{ g.genre || labels[g.feed] }}</small>
              <h3>{{ cardTitle(g) }}</h3>
              <span class="card-meta">
                {{ detail(g) }}
                <span v-if="storeLabel(g)" class="store-label" :data-store="storeLabel(g)">{{ storeLabel(g) }}</span>
                <span v-else-if="g.feed==='games' || g.feed==='giveaways'" class="view-game">View details ↗</span>
              </span>
            </div>
          </a>
          <button :title="has(g)?'Remove from watchlist':'Add to watchlist'" :aria-pressed="has(g)" @click="toggle(g)"><Bookmark/></button>
        </article>
      </div>
      <button class="more" v-if="s.more && page!=='home'" @click="limit+=24">Show more ({{ s.total-s.items.length }})</button>
    </section>
    <footer>Data from <a href="https://www.freetogame.com/">FreeToGame</a> · <a href="https://www.gamerpower.com/">GamerPower</a> · <a href="https://store.steampowered.com/">Steam</a> · <a href="https://news.blizzard.com/">Blizzard</a> · <a href="https://store.epicgames.com/">Epic Games</a></footer>
  </div>
</main>
</template>
