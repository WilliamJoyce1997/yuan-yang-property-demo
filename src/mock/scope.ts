import { type DB, type Actor, roles, requireId, isAdmin, overdue, day } from '../shared/domain'
import { directory } from './grid'
export function scope(d: DB, r: Actor, account?: string) {
  const county = r === '总管理员'
  const me = county
      ? { id: 'admin', role: r, name: r, phone: '', zone: '元阳县' }
      : requireId(
          d.users,
          (account &&
          d.users.some(
            (u) =>
              u.id === account &&
              u.role === r &&
              [roles[1], roles[2], roles[3]].some((role) => role === r),
          )
            ? account
            : '') || ['U1', 'C1', 'T1', 'P1'][roles.indexOf(r)],
        ),
    admin = isAdmin(r),
    resident = r === roles[0],
    provider = r === roles[3]
  const bound = (id: string) =>
    d.bindings.some((b) => b.a === id && b.user === me.id && b.state === '已绑定')
  const catalog = directory(d)
  const allowed = catalog.grids.filter(
    (g) =>
      county ||
      (!('disabled' in me && me.disabled) &&
        g.active &&
        ((r === roles[2] && g.town === me.zone) ||
          (r === roles[1] && g.community === me.zone && g.members.includes(me.id)))),
  )
  const assets = catalog.assets.filter(
    (a) => county || (resident ? bound(a.id) : allowed.some((g) => g.id === a.grid)),
  )
  const has = (x: { a: string }) => assets.some((a) => a.id === x.a)
  const mine = (x: { a: string; user: string }) => has(x) && (admin || x.user === me.id)
  const jobs = d.jobs.filter((j) => (provider ? j.provider === me.id : mine(j)))
  const visits = d.visits.filter(mine),
    bills = d.bills.filter(mine)
  const current = assets.find((a) => a.id === d.current) || assets[0]
  const notices = d.notices.filter(
    (n) =>
      (!n.status || n.status === '已发布') &&
      (!n.zone || assets.some((a) => [a.community, a.town, a.estate].includes(n.zone))),
  )
  const messages = d.messages.filter(
    (m) =>
      m.receiver === me.id &&
      (!m.a || has(m) || (provider && jobs.some((j) => m.path === '/job/' + j.id))) &&
      (!m.path.startsWith('/notice/') || notices.some((n) => m.path === '/notice/' + n.id)),
  )
  const related = catalog.assets.filter((a) =>
    provider ? jobs.some((j) => j.a === a.id) : assets.includes(a),
  )
  const grids = catalog.grids
    .filter((g) => (admin ? allowed.includes(g) : related.some((a) => a.grid === g.id)))
    .map((g) => (admin ? g : { ...g, members: [] }))
  const devices = catalog.devices
    .filter((dev) => !provider && !dev.disabled && assets.some((a) => a.estate === dev.estate))
    .map((dev) => ({ ...dev, grids: dev.grids.filter((id) => grids.some((g) => g.id === id)) }))
  return {
    grids,
    devices,
    grants: d.grants?.filter((g) => visits.some((x) => x.id === g.visit)) || [],
    me,
    admin,
    resident,
    provider,
    current,
    assets,
    visits,
    jobs,
    bills,
    notices,
    messages,
    addresses: provider
      ? catalog.assets
          .filter((a) => jobs.some((j) => j.a === a.id))
          .map(({ id, building, room, estate, grid }) => ({ id, building, room, estate, grid }))
      : assets,
    people: d.users.filter((u) => u.id === me.id || (admin && assets.some((a) => a.owner === u.id))),
    candidates: resident
      ? catalog.assets
          .filter((a) => !a.disabled && a.owner === me.id && !bound(a.id))
          .map(({ id, estate, room, building }) => ({ id, estate, room, building }))
      : [],
    bindings: d.bindings.filter((b) => (resident ? b.user === me.id : admin && has(b))),
    events: d.events.filter((e) => admin && has(e)),
    issues: d.issues.filter((e) => admin && has(e)),
    payments: d.payments.filter(mine),
    reminders: d.reminders.filter((x) => admin && has(x)),
    logs: d.logs.filter((l) => (admin ? has(l) : visits.some((v) => v.id === l.visit))),
    vendors: d.vendors.filter((p) =>
      provider
        ? p.id === me.id
        : admin
          ? assets.some((a) => p.zones.includes(a.community))
          : jobs.some((j) => j.provider === p.id),
    ),
    review: d.review,
    updated: d.updated,
  }
}
export type View = ReturnType<typeof scope>
export function percent(a: number, b: number) {
  return b ? ((a * 100) / b).toFixed(1) + '%' : '暂无数据'
}
export function sum<T extends { amount: number }>(bs: T[]) {
  return bs.reduce((n, b) => n + b.amount, 0)
}
export function metrics(v: View, community = '', month = '', now = Date.now()) {
  const list = v.assets.filter((a) => !community || a.community === community)
  const within = (x: { a: string }) => list.some((a) => a.id === x.a)
  const period = (s: string) => s.startsWith(month)
  const bs = v.bills.filter((b) => within(b) && period(b.month)),
    paid = bs.filter((b) => b.paid),
    owed = bs.filter((b) => overdue(b, day(now)))
  const jobs = v.jobs.filter((j) => within(j) && period(j.history[0].time)),
    done = jobs.filter((j) => j.stage === '已完成'),
    ratings = done.filter((j) => j.rating)
  const history = jobs.flatMap((j) => j.history),
    accepted = history.filter((h) => h.action === '已接单').length,
    dispatch = history.filter((h) => h.to === '待接单').length
  const logs = v.logs.filter((l) => within(l) && period(l.time)),
    issues = v.issues.filter((i) => within(i) && i.state !== '已解决')
  const notes = v.reminders.filter((x) => bs.some((b) => b.id === x.bill))
  return {
    total: list.length,
    rented: list.filter((a) => a.state !== '空置').length,
    empty: list.filter((a) => a.state === '空置').length,
    complete: percent(
      list.filter((a) => a.area && a.base && a.owner && a.external && a.room).length,
      list.length,
    ),
    issues: new Set(issues.map((x) => x.a)).size,
    due: sum(bs),
    received: sum(paid),
    debt: sum(owed),
    late: owed.length,
    ratio: percent(sum(paid), sum(bs)),
    homes: new Set(bs.filter((b) => !b.paid).map((b) => b.user)).size,
    requests: v.visits.filter((x) => within(x) && period(x.time)).length,
    checks: logs.length,
    errors: logs.filter((l) => l.result !== '核验通过').length,
    repair: jobs.length,
    open: jobs.length - done.length,
    accept: percent(accepted, dispatch),
    finish: percent(done.length, jobs.length),
    hours: done.length
      ? (
          done.reduce(
            (n, j) =>
              n +
              (Date.parse(j.history.at(-1)!.time.replace(' ', 'T')) -
                Date.parse(j.history[0].time.replace(' ', 'T'))),
            0,
          ) /
          3600000 /
          done.length
        ).toFixed(1) + ' 小时'
      : '暂无数据',
    rate: ratings.length
      ? (ratings.reduce((n, j) => n + j.rating, 0) / ratings.length).toFixed(1) +
        ' 星 · ' +
        ratings.length +
        ' 条'
      : '暂无数据',
    notes: notes.length,
    closed: notes.filter((n) => n.result === '已缴费销项').length,
    today:
      jobs.filter((j) => j.history[0].time.startsWith(day(now))).length +
      v.visits.filter((x) => within(x) && x.time.startsWith(day(now))).length +
      v.payments.filter((x) => within(x) && x.time.startsWith(day(now))).length,
  }
}
