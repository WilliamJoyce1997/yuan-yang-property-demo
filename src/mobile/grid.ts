import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useApp } from '../stores/app'
import { type View, metrics } from '../mock/scope'
import { byId } from '../shared/domain'
export function subset(v: View, id: string) {
  const assets = v.assets.filter((a) => !id || a.grid === id)
  const within = (x: { a: string }) => !id || assets.some((a) => a.id === x.a)
  return {
    ...v,
    assets,
    bills: v.bills.filter(within),
    issues: v.issues.filter(within),
    jobs: v.jobs.filter(within),
    visits: v.visits.filter(within),
    logs: v.logs.filter(within),
    bindings: v.bindings.filter(within),
    payments: v.payments.filter(within),
    reminders: v.reminders.filter(within),
    devices: v.devices.filter((d) => !id || d.grids.includes(id)),
  }
}
export function summary(v: View, id = '', now = Date.now()) {
  const part = subset(v, id)
  const m = metrics(part, '', '', now)
  const faults = part.devices.filter((u) => u.state !== '在线').length
  const pending = part.issues.filter((i) => i.state !== '已解决')
  return {
    ...m,
    faults,
    pending: pending.length,
    alerts: pending.filter((i) => !i.job).length + faults,
    people: new Set(part.assets.map((a) => a.owner)).size,
    homesCount: part.assets.filter((a) => a.type === '公租房').length,
    shops: part.assets.filter((a) => a.type === '商铺').length,
    parks: part.assets.filter((a) => a.type === '园区').length,
    occupied: part.assets.filter((a) => a.state === '已入住').length,
  }
}
export function useGrid() {
  const s = useApp(),
    r = useRoute()
  const id = s.v.admin ? String(r.query.grid || '') : ''
  const part = computed(() => subset(s.v, id))
  const url = (path: string) =>
    id ? path + (path.includes('?') ? '&' : '?') + 'grid=' + encodeURIComponent(id) : path
  function gridOf(a: string) {
    return byId(s.v.grids, s.v.addresses.find((x) => x.id === a)?.grid || '')
  }
  return { part, url, gridOf }
}
