export const roles = ['群众', '社区管理员', '乡镇管理员', '维修服务商'] as const
export type Role = (typeof roles)[number]
export const kinds = ['水电问题', '门窗问题', '公共设施', '其他故障']
export const steps = ['待受理', '待派发', '待接单', '处理中', '待审核', '待确认', '已完成'] as const
export type Stage = (typeof steps)[number]
export type Actor = Role | '总管理员'
export type Org = { id: string; kind: string; name: string; parent: string; enabled: boolean }
export type Tariff = {
  cycle?: string
  id: string
  type: string
  rate: number
  factor: number
  start: string
}
export type User = {
  disabled?: boolean
  id: string
  name: string
  phone: string
  role: Role
  zone: string
}
export type Grid = {
  id: string
  name: string
  town: string
  community: string
  lead: string
  phone: string
  assistant: string
  members: string[]
  active: boolean
  note: string
}
export type DeviceState = '在线' | '离线' | '异常'
export type Device = {
  disabled?: boolean
  maker?: string
  model?: string
  kind?: string
  id: string
  estate: string
  gate: string
  name: string
  methods: VisitInput['method'][]
  state: DeviceState
  last: string
  town: string
  grids: string[]
  location: string
}
export type Asset = {
  grid?: string
  id: string
  town: string
  community: string
  estate: string
  building: string
  room: string
  type: string
  area: number
  base: number
  state: string
  owner: string
  disabled?: boolean
  relation: string
  lease: string
  external: string
  note: string
}
export type Binding = {
  id: string
  a: string
  user: string
  state: '待核验' | '已绑定' | '已解除' | '已拒绝'
}
export type Bill = {
  id: string
  a: string
  user: string
  month: string
  created: string
  due: string
  rule: { version: string; rate: number; base: number; factor: number; state: string; cycle: string }
  amount: number
  paid: string
  hold: string
}
export type Payment = {
  id: string
  a: string
  channel?: string
  collector?: string
  receipt?: string
  remark?: string
  checked?: string
  refunded?: string
  ids: string[]
  time: string
  amount: number
  user: string
}
export type Reminder = {
  operator?: string
  id: string
  a: string
  bill: string
  time: string
  by: Actor
  result: string
  next: string
}
export type VisitInput = {
  device?: string
  a: string
  name: string
  phone: string
  num: number
  start: number
  end: number
  reason: string
  method: '随机密码' | '二维码通行'
}
export type Visit = VisitInput & {
  id: string
  user: string
  time: string
  status: '待审核' | '已授权' | '审核拒绝' | '已撤销' | '已使用' | '异常'
  device?: string
  grant?: '待授权' | '授权成功' | '授权失败' | '已撤销' | '已使用'
  grantTime?: string
  code: string
  gate: string
}
export type Log = {
  device?: string
  id: string
  a: string
  visit: string
  time: string
  result: string
  gate: string
}
export type History = {
  operator?: string
  time: string
  by: Actor
  from: Stage | ''
  to: Stage
  note: string
  action: string
  proof?: string[]
}
export type RepairInput = {
  a: string
  kind: string
  description: string
  photos: string[]
  name: string
  phone: string
  appointment: string
}
export type Job = RepairInput & {
  issue?: string
  location?: string
  id: string
  user: string
  stage: Stage
  provider: string
  eta: string
  before: string[]
  after: string[]
  result: string
  history: History[]
  rating: number
  comment: string
}
export type Vendor = {
  id: string
  name: string
  person: string
  phone: string
  zones: string[]
  kinds: string[]
  cert: string
  approved: boolean
  update?: { info: string; files: string[]; time: string }
}
export type Notice = {
  id: string
  title: string
  text: string
  time: string
  zone: string
  status?: string
}
export type Message = {
  id: string
  title: string
  text: string
  time: string
  receiver: string
  path: string
  type: string
  read: boolean
  a: string
}
export type Report = {
  a: string
  category: string
  urgency: string
  reason: string
  location: string
  photos: string[]
  device?: string
}
export type Issue = {
  handler?: string
  category?: string
  urgency?: string
  location?: string
  photos?: string[]
  device?: string
  source?: Actor
  author?: string
  job?: string
  trail?: { by: string; time: string; action: string; note: string }[]
  id: string
  a: string
  reason: string
  time: string
  state: string
  reply: string
}
export type DB = {
  areas?: Pick<Grid, 'id' | 'name' | 'town' | 'community' | 'note' | 'active'>[]
  terminals?: Omit<Device, 'state' | 'last' | 'grids'>[]
  changes?: {
    id: string
    time: string
    kind: string
    target: string
    before: string
    after: string
    note: string
  }[]

  orgs?: Org[]
  gridMembers?: Record<string, string[]>
  equipment?: Record<string, { state: DeviceState; last: string }>
  grants?: { visit: string; device: string; time: string; result: string }[]
  tariffs?: Tariff[]
  version: number
  updated: string
  current: string
  review: boolean
  users: User[]
  assets: Asset[]
  bindings: Binding[]
  events: { id: string; a: string; time: string; result: string }[]
  issues: Issue[]
  bills: Bill[]
  payments: Payment[]
  reminders: Reminder[]
  visits: Visit[]
  logs: Log[]
  jobs: Job[]
  vendors: Vendor[]
  notices: Notice[]
  messages: Message[]
  audit: { id: string; operator?: string; by: Actor; time: string; action: string; object: string }[]
}
const hex = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join('')
export const uid = (prefix = '') => prefix + hex().slice(0, 14).toUpperCase()
export function stamp(t = Date.now()) {
  const d = new Date(t)
  return new Date(t - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16).replace('T', ' ')
}
export const day = (t = Date.now()) => stamp(t).slice(0, 10)
export const money = (n: number) =>
  '¥' + (n / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const mask = (s: string) => s.slice(0, 3) + '****' + s.slice(-4)
export const address = (a?: Asset) => (a ? a.estate + ' ' + a.building + a.room : '暂无绑定房屋')
export const overdue = (b: Bill, date = day()) => !b.paid && b.due < date
export const charge = (r: Bill['rule']) =>
  Math.round(r.base * r.rate * r.factor * cycleMonths(r.cycle) * 100)
export const cycleMonths = (cycle?: string) => (cycle === '季度' ? 3 : cycle === '年' ? 12 : 1)
export const visitState = (v: Visit, t = Date.now()) =>
  ['已使用', '已撤销', '审核拒绝'].includes(v.status)
    ? v.status
    : t >= v.end
      ? '已过期'
      : v.status !== '已授权'
        ? v.status
        : t < v.start
          ? '已授权待生效'
          : '生效及可核验'
export function credential(method: string) {
  if (method === '二维码通行') return 'YY-DEMO-' + hex()
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let s = ''
  do {
    s = Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => chars[n % chars.length]).join('')
  } while (!/[A-Z]/.test(s) || !/[2-9]/.test(s))
  return s
}
export const canServe = (p: Vendor, a: Asset, kind: string) =>
  p.approved && p.zones.includes(a.community) && p.kinds.includes(kind)
export const isAdmin = (r: Actor) => r === '总管理员' || r === roles[1] || r === roles[2]
export const byId = <T extends { id: string }>(xs: T[], id: string) => xs.find((x) => x.id === id)
export function check(ok: unknown, msg = '无权访问或记录状态已变化'): asserts ok {
  if (!ok) throw Error(msg)
}
export function requireId<T extends { id: string }>(xs: T[], id: string) {
  const item = byId(xs, id)
  check(item)
  return item
}
