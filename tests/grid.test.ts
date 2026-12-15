import { it, expect, beforeEach } from 'vitest'
import { seed } from '../src/mock/seed'
import { roles, type Role, stamp, overdue, day } from '../src/shared/domain'
import { scope } from '../src/mock/scope'
import { execute, type Command } from '../src/mock/actions'
import { completeSnapshot } from '../src/mock/grid'
import { summary } from '../src/mobile/grid'
const [R, C, T, P] = roles,
  now = +new Date(2026, 11, 14, 12)
let d = seed(now)
beforeEach(() => {
  d = seed(now)
})
function run(r: Role, c: Command) {
  const next = execute(d, r, c, now)
  d = next.d
  return next
}
const data = {
  a: 'A01',
  location: '云景小区 · 过道',
  category: '公共设施故障',
  reason: '灯不亮',
  urgency: '紧急',
  photos: [],
}
it('旧版补全幂等，保留账单与历史照片，跨区或同社区未分配网格不可操作', () => {
  const history = JSON.stringify([d.bills, d.jobs])
  d.assets.forEach((a) => delete a.grid)
  d.logs.forEach((l) => delete l.device)
  delete d.gridMembers
  completeSnapshot(d)
  expect(d.logs.every((l) => l.device)).toBe(true)
  const copy = JSON.stringify(d)
  expect(JSON.stringify(completeSnapshot(d))).toBe(copy)
  expect(JSON.stringify([d.bills, d.jobs])).toBe(history)
  expect(scope(d, C).grids).toHaveLength(2)
  d.gridMembers!['WG-A02'] = []
  expect(scope(d, C).grids).toHaveLength(1)
  expect(summary(scope(d, C), 'WG-A02', now).total).toBe(0)
  expect(scope(d, C).bills.some((x) => x.a === 'A02')).toBe(false)
  expect(scope(d, C).devices.some((x) => x.estate === '云创园区')).toBe(false)
  for (const [r, a] of [
    [C, 'A02'],
    [T, 'A17'],
    [R, 'A01'],
    [P, 'A01'],
  ] as const)
    expect(() => run(r, { op: '问题登记', data: { ...data, a } })).toThrow()
  expect(scope(d, T).assets.some((x) => x.id === 'A02')).toBe(true)
})
it('催缴、群众支付与网格逾期同步销项', () => {
  const b = d.bills.find((b) => b.a === 'A01' && overdue(b, day(now)))!
  const stat = () => summary(scope(d, T), 'WG-A01', now)
  const debt = stat().debt
  run(T, { op: '催缴', ids: [b.id], result: '已提醒', next: day(now + 86400000) })
  expect(scope(d, R).messages.some((m) => m.path === '/bill/' + b.id)).toBe(true)
  run(R, { op: '支付', ids: [b.id], outcome: '成功' })
  expect(stat().debt).toBe(debt - b.amount)
  expect(stat().closed).toBe(1)
})
it('线下登记仅限乡镇、全额且凭据唯一，双端避免重复收款', () => {
  const [b, other] = d.bills.filter((x) => x.a === 'A01' && !x.paid)
  const c = {
    op: '线下收款' as const,
    id: b.id,
    amount: b.amount,
    channel: '现金',
    receipt: 'MOCK-1',
    remark: '模拟',
  }
  for (const r of [R, C, P]) expect(() => run(r, c)).toThrow()
  expect(() => run(T, { ...c, amount: 5 })).toThrow()
  run(T, c)
  expect(scope(d, R).payments[0].collector).toBe(scope(d, T).me.name)
  expect(scope(d, '总管理员').bills.find((x) => x.id === b.id)?.paid).toBeTruthy()
  expect(() => run(T, c)).toThrow()
  expect(() => run(T, { ...c, id: other.id, amount: other.amount })).toThrow()
  expect(() => run(R, { op: '支付', ids: [b.id], outcome: '成功' })).toThrow()
})
it('数据问题不得转维修，逐级流转后不可越级处理', () => {
  const id = run(C, { op: '问题登记', data: { ...data, category: '收费信息异常' } }).id
  expect(() => run(T, { op: '转维修', id })).toThrow()
  run(C, { op: '上报乡镇', id, text: '核查' })
  expect(() => run(C, { op: '处理完成', id, text: '完成' })).toThrow()
  run(T, { op: '复核', id, text: '已核查' })
  run(T, { op: '上报', id, text: '需县级处理' })
  expect(d.issues[0].state).toBe('已上报县级')
  expect(d.issues[0].trail).toHaveLength(4)
})
it('公共区域只转单一次，服务商执行并经管理确认销项', () => {
  const issue = run(C, { op: '问题登记', data }).id
  const id = run(T, { op: '转维修', id: issue }).id
  expect(() => run(C, { op: '转维修', id: issue })).toThrow()
  expect(scope(d, R).jobs.some((j) => j.id === id)).toBe(false)
  expect(scope(d, P).jobs.some((j) => j.id === id)).toBe(false)
  const cmd = { op: '工单' as const, id }
  run(C, { ...cmd, act: '受理' })
  run(C, { ...cmd, act: '派单', pid: 'P1' })
  run(P, { ...cmd, act: '接单', eta: stamp(now + 3600000).replace(' ', 'T') })
  run(P, { ...cmd, act: '提交完工', after: ['photo'], note: '已修复' })
  run(T, { ...cmd, act: '审核通过' })
  expect(() => run(P, { ...cmd, act: '管理确认' })).toThrow()
  run(C, { ...cmd, act: '管理确认' })
  expect(d.issues[0].state).toBe('已解决')
  expect(d.jobs[0].stage).toBe('已完成')
})
it('设备离线、授权失败与重试，通信故障、门区、重放和过期校验', () => {
  const device = scope(d, C).devices[0],
    id = device.id
  const input = {
    a: 'A01',
    name: '演示',
    num: 1,
    phone: '13800000001',
    start: now - 10000,
    end: now + 3600000,
    reason: '探访',
    method: '随机密码' as const,
  }
  run(C, { op: '设备状态', id, state: '离线' })
  const visit = run(R, { op: '预约', data: input }).id
  const verify = { op: '核验' as const, gate: device.gate, code: d.visits[0].code }
  expect(d.visits[0].grant).toBe('授权失败')
  expect(run(C, verify).result).not.toBe('核验通过')
  run(T, { op: '设备状态', id, state: '在线' })
  run(C, { op: '重试授权', id: visit })
  expect(run(C, { ...verify, gate: '云创园区南门' }).result).toBe('门区不匹配')
  run(C, { op: '设备状态', id, state: '离线' })
  expect(run(C, verify).result).toBe('设备离线')
  run(C, { op: '设备状态', id, state: '在线' })
  expect(run(C, { ...verify, fault: true }).result).toBe('通信异常')
  run(C, { op: '重试授权', id: visit })
  expect(execute(d, C, verify, now + 3600001).result).toBe('已过期')
  expect(run(C, verify).result).toBe('核验通过')
  expect(run(C, verify).result).toBe('已使用')
  expect(d.logs[0].device).toBe(id)
  run(R, { op: '申请绑定', id: 'A03' })
  run(C, { op: '通过绑定', id: d.bindings[0].id })
  expect(() => run(R, { op: '预约', data: { ...input, a: 'A03' } })).toThrow()
})
