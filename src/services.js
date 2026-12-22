import { reactive, ref, onMounted, onUnmounted, watch } from 'vue'

export const api = (process.env.VUE_APP_API_URL || '').replace(/\/$/, '')
export function useFeeds() {
  const rows = reactive({})
  const errors = reactive({})
  const busy = reactive({})
  const appId = ref('570')
  const updated = ref(null)
  const controllers = {}
  const sources = ['games','giveaways','epic','calendar','blizzard','news','upcoming']
  async function load(name) {
    controllers[name]?.abort()
    const controller = controllers[name] = new AbortController()
    busy[name] = true
    errors[name] = false
    try {
      const query = name === 'news' ? '?appId=' + encodeURIComponent(appId.value) : ''
      const response = await fetch(api + '/api/v1/' + name + query, { signal: controller.signal })
      if (!response.ok) throw Error()
      const { items } = await response.json()
      rows[name] = items.map(item => ({ ...item, feed: name }))
      updated.value = new Date()
    } catch {
      if (!controller.signal.aborted) errors[name] = true
    } finally {
      if (controllers[name] === controller) busy[name] = false
    }
  }
  function refresh() { sources.forEach(load) }
  watch(appId, () => { rows.news = []; load('news') })
  let timer
  onMounted(() => {
    refresh()
    timer = setInterval(refresh, 900000)
  })
  onUnmounted(() => {
    clearInterval(timer)
    Object.values(controllers).forEach(c => c.abort())
  })
  return { rows, errors, busy, updated, appId, refresh, load }
}
