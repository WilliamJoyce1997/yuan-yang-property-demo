import {
  type DB,
  type Asset,
  type Grid,
  type Device,
  type Visit,
  type Actor,
  type Issue,
  type Job,
  requireId,
  visitState,
  check,
} from '../shared/domain'

const byAsset = (a: Asset, b: Asset) => a.id.length - b.id.length || a.id.localeCompare(b.id)
// Preserve stable asset IDs on v1 snapshots. A grid can span estates and an estate can span grids.
export function completeSnapshot(d: DB) {
  // Preserve v1 district transfers. Explicit lists (including []) override inherited assignments.
  d.gridMembers ??= { 'WG-A01': ['C1'], 'WG-A02': ['C1'] }
  const ordered = [...d.assets].sort(byAsset)
  const zones = new Map<string, string>()
  const group = (a: Asset) => [a.town, a.community, a.type === '公租房' ? '住宅' : '商园'].join('|')
  for (const a of ordered) if (a.grid) zones.set(group(a), a.grid)
  for (const a of ordered) {
    const key = group(a)
    if (!a.grid) {
      a.grid = zones.get(key) || 'WG-' + a.id
      zones.set(key, a.grid)
    }
  }
  const gates = new Map<string, string>()
  for (const a of ordered) if (!gates.has(a.estate + '南门')) gates.set(a.estate + '南门', 'MJ-' + a.id)
  for (const log of d.logs) log.device ??= gates.get(log.gate)
  for (const v of d.visits) {
    v.device ??= gates.get(v.gate)
    if (!v.grant && v.status === '已授权') v.grant = '授权成功'
  }
  return d
}
export function directory(d: DB) {
  const assets = d.assets.some((a) => !a.grid) ? completeSnapshot(structuredClone(d)).assets : d.assets
  const grids: Grid[] = [],
    devices: Device[] = []
  const list = [...assets].sort(byAsset)
  const mgr = requireId(d.users, 'C1'),
    town = requireId(d.users, 'T1')
  const towns = Array.from(new Set(list.map((a) => a.town)))
  for (const a of list) {
    const id = a.grid!
    if (!grids.some((g) => g.id === id)) {
      const n = towns.indexOf(a.town)
      const members = d.gridMembers?.[id] ?? (a.community === mgr.zone ? [mgr.id] : [])
      const staff = a.community === mgr.zone && members.includes(mgr.id)
      const head = a.town === town.zone
      grids.push({
        id,
        name: a.community.replace(/社区$/, '') + (a.type === '公租房' ? '住宅网格' : '商园网格'),
        town: a.town,
        community: a.community,
        lead: head ? town.name : '示例负责人' + (n + 1),
        phone: head ? town.phone : '1380000' + String(n + 10).padStart(4, '0'),
        assistant: staff ? mgr.name : '属地协管员',
        members,
        active: assets.some((x) => x.grid === id && !x.disabled),
        note: '按物业用途分组，示例管理范围以关联资产为准。',
      })
    }
    let unit = devices.find((u) => u.estate === a.estate)
    if (!unit) {
      const dev = 'MJ-' + a.id,
        saved = d.equipment?.[dev]
      unit = {
        id: dev,
        town: a.town,
        estate: a.estate,
        gate: a.estate + '南门',
        location: '南门 · 入口侧',
        name: a.estate + '访客终端',
        methods: a.type === '园区' ? ['二维码通行'] : ['随机密码', '二维码通行'],
        state: saved?.state ?? (a.id === 'A09' ? '离线' : a.id === 'A13' ? '异常' : '在线'),
        last:
          saved?.last ||
          d.logs.find((l) => l.device === dev && l.result === '核验通过')?.time ||
          '暂无通信',
        grids: [],
      }
      devices.push(unit)
    }
    if (!unit.grids.includes(id)) unit.grids.push(id)
  }
  return { assets, grids, devices }
}
export function deviceFor(devices: Device[], a: Asset) {
  const device = devices.find((u) => u.estate === a.estate && u.grids.includes(a.grid!))
  check(device, '所属门区没有可用设备')
  return device
}
export function grantState(v: Visit) {
  if (['已撤销', '审核拒绝', '已使用', '待审核'].includes(v.status)) return v.status
  return v.grant || (v.status === '异常' ? '授权失败' : '授权成功')
}
export function grant(d: DB, v: Visit, device: Device, time: string) {
  check(device.gate === v.gate && device.methods.includes(v.method), '设备不支持该凭证或门区')
  v.device = device.id
  if (device.state === '在线') (d.equipment ??= {})[device.id] = { state: '在线', last: time }
  v.grantTime = time
  v.grant = device.state === '在线' ? '授权成功' : '授权失败'
  v.status = v.grant === '授权失败' ? '异常' : '已授权'
  ;(d.grants ??= []).unshift({ device: device.id, time, visit: v.id, result: v.grant })
  return v.grant
}
// Adapter for local simulations only. No vendor-specific transport or device commands.
export function inspect(v: Visit | undefined, device: Device, now: number, fault = false) {
  if (!v) return '无效凭证'
  const state = visitState(v, now)
  if (state !== '生效及可核验') return state
  if (v.gate !== device.gate || (v.device && v.device !== device.id)) return '门区不匹配'
  if (!device.methods.includes(v.method)) return '设备不支持'
  if (grantState(v) !== '授权成功') return '授权失败'
  if (device.state === '离线') return '设备离线'
  if (fault || device.state === '异常') return '通信异常'
  return '核验通过'
}
export const categories = [
  '房屋设施问题',
  '公共设施故障',
  '水电问题',
  '门禁设备故障',
  '物业资产信息异常',
  '租赁数据异常',
  '收费信息异常',
  '其他物业管理问题',
]
export const repairKinds: Record<string, string> = {
  房屋设施问题: '其他故障',
  公共设施故障: '公共设施',
  水电问题: '水电问题',
  门禁设备故障: '公共设施',
}
export function track(issue: Issue, by: string, time: string, action: string, note: string) {
  ;(issue.trail ??= []).push({ by, time, action, note })
}
export function linkRepair(
  issue: Issue,
  r: Actor,
  me: { id: string; name: string; phone: string },
  id: string,
  time: string,
): Job {
  const kind = repairKinds[issue.category || '']
  check(
    kind && !issue.job && ['待复核', '待乡镇处理', '已复核待协调'].includes(issue.state),
    '此问题不可转单',
  )
  issue.job = id
  issue.state = '维修中'
  track(issue, me.name, time, '转维修工单', id)
  return {
    id,
    issue: issue.id,
    location: issue.location,
    a: issue.a,
    user: me.id,
    kind,
    description: issue.reason,
    photos: issue.photos || [],
    name: me.name,
    phone: me.phone,
    appointment: '联系管理人员协调',
    stage: '待受理',
    provider: '',
    eta: '',
    before: [],
    after: [],
    result: '',
    rating: 0,
    comment: '',
    history: [
      { time, by: r, from: '', to: '待受理', action: '问题转单', note: issue.id + ' · ' + issue.reason },
    ],
  }
}
