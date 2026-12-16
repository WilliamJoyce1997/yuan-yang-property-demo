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
    if (a.grid == null) {
      a.grid = zones.get(key) || 'WG-' + a.id
      zones.set(key, a.grid)
    }
  }
  // Missing grid IDs belong to v1. An explicit empty ID marks a newly created, unallocated asset.
  const areas = (d.areas ??= []),
    terminals = (d.terminals ??= [])
  const gates = new Map<string, string>()
  for (const a of ordered) {
    if (a.grid && !areas.some((g) => g.id === a.grid)) {
      areas.push({
        id: a.grid,
        name: a.community.replace(/社区$/, '') + (a.type === '公租房' ? '住宅网格' : '商园网格'),
        town: a.town,
        community: a.community,
        note: '初始按物业用途划分，可通过资产划网调整。',
        active: true,
      })
    }
    if (!terminals.some((u) => u.estate === a.estate)) {
      terminals.push({
        id: 'MJ-' + a.id,
        town: a.town,
        estate: a.estate,
        gate: a.estate + '南门',
        location: '南门 · 入口侧',
        name: a.estate + '访客终端',
        methods: a.type === '园区' ? ['二维码通行'] : ['随机密码', '二维码通行'],
        kind: '访客终端',
        maker: '模拟厂商',
        model: 'DEMO-01',
      })
    }
  }
  for (const u of terminals) gates.set(u.gate, u.id)
  for (const v of d.vendors) {
    if (!d.users.some((u) => u.id === v.id))
      d.users.push({ id: v.id, role: '维修服务商', name: v.person, phone: v.phone, zone: v.name })
  }
  if (!d.changes) {
    d.changes = []
    const towns = [...new Set(ordered.map((a) => a.town))]
    for (const [i, zone] of towns.entries()) {
      if (!d.users.some((u) => u.role === '乡镇管理员' && u.zone === zone))
        d.users.push({
          id: 'LT' + i,
          name: '示例负责人' + (i + 1),
          phone: '1381000000' + i,
          role: '乡镇管理员',
          zone,
        })
    }
    if (!d.users.some((u) => u.id === 'LTB'))
      d.users.push({ id: 'LTB', name: '小程', phone: '13810000100', role: '乡镇管理员', zone: '' })
    if (!d.users.some((u) => u.id === 'LCB'))
      d.users.push({
        id: 'LCB',
        name: '小周',
        phone: '13810000101',
        role: '社区管理员',
        zone: requireId(d.users, 'C1').zone,
      })
  }
  for (const g of areas)
    d.gridMembers[g.id] ??= d.users
      .filter((u) => u.id === 'C1' && u.zone === g.community)
      .map((u) => u.id)
  for (const i of d.issues)
    if (!i.category)
      i.category = i.reason.includes('租期')
        ? '租赁数据异常'
        : i.reason.includes('账单')
          ? '收费信息异常'
          : '物业资产信息异常'
  for (const log of d.logs) log.device ??= gates.get(log.gate)
  for (const v of d.visits) {
    v.device ??= gates.get(v.gate)
    if (!v.grant && v.status === '已授权') v.grant = '授权成功'
  }
  return d
}
export const headOf = (d: DB, town: string) =>
  d.users.find((u) => u.role === '乡镇管理员' && !u.disabled && u.zone === town)
export function directory(source: DB) {
  const d =
    source.areas && source.terminals && !source.assets.some((a) => a.grid == null)
      ? source
      : completeSnapshot(structuredClone(source))
  const assets = d.assets
  const grids: Grid[] = d.areas!.map((g) => {
    const head = headOf(d, g.town)
    const staff = d.users.filter(
      (u) =>
        !u.disabled &&
        u.role === '社区管理员' &&
        u.zone === g.community &&
        d.gridMembers?.[g.id]?.includes(u.id),
    )
    return {
      ...g,
      lead: head?.name || '待配置',
      phone: head?.phone || '',
      members: staff.map((u) => u.id),
      assistant: staff.map((u) => u.name).join('、') || '未分配',
    }
  })
  const devices: Device[] = d.terminals!.map((u) => {
    const saved = d.equipment?.[u.id]
    return {
      ...u,
      grids: [...new Set(assets.filter((a) => a.estate === u.estate && a.grid).map((a) => a.grid!))],
      state: saved?.state ?? (u.id === 'MJ-A09' ? '离线' : u.id === 'MJ-A13' ? '异常' : '在线'),
      last:
        saved?.last ||
        d.logs.find((l) => l.device === u.id && l.result === '核验通过')?.time ||
        '暂无通信',
    }
  })
  return { assets, grids, devices }
}
export function deviceFor(devices: Device[], a: Asset, id?: string) {
  const device = devices.find(
    (u) => !u.disabled && (!id || u.id === id) && u.estate === a.estate && u.grids.includes(a.grid!),
  )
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
  if (device.disabled) return '设备停用'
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
    kind &&
      !issue.job &&
      (['待复核', '待乡镇处理', '已复核待协调'].includes(issue.state) ||
        (r === '总管理员' && ['已上报县级', '县级处理中'].includes(issue.state))),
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
