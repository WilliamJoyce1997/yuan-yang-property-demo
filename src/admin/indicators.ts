import { type DB, type Job, type Asset, day, overdue, money } from '../shared/domain'
import { scope, metrics, sum } from '../mock/scope'
import { directory } from '../mock/grid'

export function summary(d: DB, assets: Asset[], period = '', now = Date.now()) {
  const ids = new Set(assets.map((a) => a.id))
  const view = scope(d, '总管理员')
  const m = metrics({ ...view, assets }, '', period, now)
  const bills = d.bills.filter((b) => ids.has(b.a))
  const posted = new Set(
    d.payments.filter((p) => p.channel?.startsWith('线下') && !p.refunded).flatMap((p) => p.ids),
  )
  const offline = sum(bills.filter((b) => b.paid && b.month.startsWith(period) && posted.has(b.id)))
  const past = sum(
    bills.filter((b) => overdue(b, day(now)) && b.month < (period || day(now).slice(0, 7))),
  )
  const problems = d.issues.filter((i) => ids.has(i.a) && i.time.startsWith(period))
  const devices = directory(d).devices.filter(
    (u) => !u.disabled && assets.some((a) => a.estate === u.estate),
  )
  return {
    ...m,
    online: m.received - offline,
    offline,
    past,
    waiting: problems.filter((i) => i.state !== '已解决').length,
    solved: problems.filter((i) => i.state === '已解决').length,
    devices: devices.length,
    faults: devices.filter((u) => u.state !== '在线').length,
  }
}
export function comparison(d: DB, assets: Asset[], month: string, now: number) {
  const m = summary(d, assets, month, now)
  return {
    资产: String(m.total),
    应收: money(m.due),
    实收: money(m.received),
    欠费: money(m.debt),
    收缴率: m.ratio,
    待处理: String(m.waiting),
    在办工单: String(m.open),
    线上缴费: money(m.online),
    线下收款: money(m.offline),
    已销项: String(m.solved),
    通行核验: String(m.checks),
    异常设备: String(m.faults),
    访客: String(m.requests),
    空置: String(m.empty),
    已完成率: m.finish,
    工单总数: String(m.repair),
    平均处理: m.hours,
    异常核验: String(m.errors),
    设备数: String(m.devices),
    催缴记录: String(m.notes),
    催缴销项: String(m.closed),
    逾期笔数: String(m.late),
  }
}
const parse = (s: string) => Date.parse(s.replace(' ', 'T'))
export const delayed = (j: Job, now: number) => j.stage === '处理中' && !!j.eta && parse(j.eta) < now
export function responseTime(jobs: Job[]) {
  const mins = jobs.flatMap((j) => {
    const accepted = j.history.map((h) => h.action).lastIndexOf('已接单')
    if (j.history.map((h) => h.to).lastIndexOf('待接单') > accepted) return []
    const sent = j.history
      .slice(0, accepted)
      .reverse()
      .find((h) => h.to === '待接单')
    if (accepted < 0 || !sent) return []
    return [(parse(j.history[accepted].time) - parse(sent.time)) / 60000]
  })
  return mins.length ? Math.round(mins.reduce((x, y) => x + y, 0) / mins.length) + ' 分钟' : '暂无样本'
}
export function processing(jobs: Job[]) {
  const hours = jobs
    .filter((j) => j.stage === '已完成')
    .map((j) => (parse(j.history.at(-1)!.time) - parse(j.history[0].time)) / 3600000)
  return hours.length
    ? (hours.reduce((x, y) => x + y, 0) / hours.length).toFixed(1) + ' 小时'
    : '暂无样本'
}
