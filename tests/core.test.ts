import { it, expect, beforeEach } from 'vitest'
import { seed } from '../src/mock/seed'
import { execute, type Command } from '../src/mock/actions'
import { scope, metrics } from '../src/mock/scope'
import { charge, roles, type Role, visitState, stamp, day, credential } from '../src/shared/domain'
const [R, C, T, P] = roles,
  now = +new Date(2026, 11, 14, 12)
let d = seed(now)
beforeEach(() => {
  d = seed(now)
})
function run(r: Role, c: Command) {
  const res = execute(d, r, c, now)
  d = res.d
  return res
}
const stats = () => metrics(scope(d, C), '', '', now)
it('每张快照以分为单位回算，未到期不算欠费', () => {
  for (const b of d.bills) expect(charge(b.rule)).toBe(b.amount)
  expect(d.bills[0].amount).toBe(16800)
  expect(metrics(scope(d, C), '', '2026-12', now).debt).toBe(0)
  expect(metrics(scope(d, T), '月湾社区', '', now).ratio).toBe('暂无数据')
})
it('辖区、本人及服务商隔离，拒绝越权操作', () => {
  expect(scope(d, C).assets.length).toBe(8)
  expect(scope(d, T).assets.length).toBe(16)
  expect(scope(d, P).assets).toEqual([])
  expect(scope(d, P).bills).toEqual([])
  for (const [r, id] of [
    [C, 'A09'],
    [T, 'A17'],
    [R, 'A01'],
    [P, 'A01'],
  ] as const)
    expect(() => run(r, { op: '维护', id, text: '覆盖' })).toThrow()
  expect(() => run(C, { op: '上报', id: 'EX4', text: '异常' })).toThrow()
  run(T, { op: '复核', id: 'EX4', text: '核对' })
  run(T, { op: '上报', id: 'EX4', text: '存在冲突' })
  expect(d.issues[0].state).toBe('已上报县级')
})
it('绑定核验和解除改变账单范围，解除时撤销有效访客', () => {
  run(R, { op: '申请绑定', id: 'A03' })
  expect(scope(d, R).assets).toHaveLength(2)
  run(C, { op: '通过绑定', id: d.bindings[0].id })
  expect(scope(d, R).bills).toHaveLength(9)
  run(R, { op: '解除绑定', id: 'BD0' })
  expect(scope(d, R).visits.some((x) => x.a === 'A01')).toBe(false)
  expect(d.visits[0].status).toBe('已撤销')
  expect(() => run(R, { op: '申请绑定', id: 'A04' })).toThrow()
})
it('失败取消不核销，催缴及合并支付销项并联动统计，重复请求失败', () => {
  const ids = d.bills.slice(0, 2).map((b) => b.id),
    base = stats()
  run(C, { op: '催缴', ids: [ids[1]], next: day(now), result: '待回访' })
  expect(scope(d, R).messages[0].title).toContain('催缴')
  for (const outcome of ['失败', '取消'] as const) run(R, { op: '支付', ids, outcome })
  expect(stats().received).toBe(base.received)
  run(R, { op: '支付', ids, outcome: '成功' })
  expect(stats().received).toBe(base.received + 33600)
  expect(stats().debt).toBe(base.debt - 16800)
  expect(stats().closed).toBe(1)
  expect(d.payments[0].amount).toBe(33600)
  expect(() => run(R, { op: '支付', ids, outcome: '成功' })).toThrow()
})
it('争议账单、跨资产、重复选择与批量越权必须完整拒绝', () => {
  const id = d.bills[1].id
  for (const ids of [
    [id, id],
    [id, d.bills[3].id],
    [id, d.bills[10].id],
  ])
    expect(() => run(R, { op: '支付', ids, outcome: '成功' })).toThrow()
  run(C, { op: '争议', id, text: '面积异常' })
  expect(() => run(C, { op: '催缴', ids: [id], next: day(now), result: '已提醒' })).toThrow()
  expect(() => run(R, { op: '支付', ids: [id], outcome: '成功' })).toThrow()
})
it('核验检查门区、有效时间、撤销、重复及异常状态', () => {
  function verify(i: number, gate = d.visits[i].gate, fault = false) {
    return run(C, { op: '核验', code: d.visits[i].code, gate, fault }).result
  }
  expect(verify(0, '云创园区南门')).toBe('门区不匹配')
  expect(verify(0)).toBe('核验通过')
  expect(verify(0)).toBe('已使用')
  expect(verify(2)).toBe('已过期')
  expect(verify(3)).toBe('已撤销')
  expect(verify(6)).toBe('已授权待生效')
  run(C, { op: '通过预约', id: 'FK1' })
  expect(verify(1, undefined, true)).toBe('通信异常')
  expect(verify(1)).toBe('异常')
  expect(stats().errors).toBe(8)
})
it('需审核的申请先拒绝后重约，授权前无凭证，撤销不可复用', () => {
  run(R, { op: '审核模式', enabled: true })
  const data = {
    a: 'A01',
    name: '测试',
    phone: '13800000000',
    num: 1,
    start: now,
    end: now + 3600000,
    method: '随机密码' as const,
    reason: '来访',
  }
  const { id } = run(R, { op: '预约', data })
  expect(d.visits[0].code).toBe('')
  expect(() => run(R, { op: '通过预约', id })).toThrow()
  run(C, { op: '拒绝预约', id })
  expect(visitState(d.visits[0], now)).toBe('审核拒绝')
  const x = run(R, { op: '预约', data })
  run(C, { op: '通过预约', id: x.id })
  const v = d.visits[0]
  expect(v.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/)
  expect(run(C, { op: '核验', gate: v.gate, code: v.code }).result).toBe('核验通过')
  expect(credential('二维码通行')).toMatch(/^YY-DEMO-/)
  expect(() => run(R, { op: '预约', data: { ...data, end: now } })).toThrow()
  expect(() => run(R, { op: '预约', data: { ...data, a: 'A10' } })).toThrow()
})
it('工单拒单、改派、返工、确认评价与履约统计', () => {
  const { id } = run(R, {
    op: '报修',
    data: {
      a: 'A01',
      kind: '水电问题',
      name: '测试',
      phone: '13800000000',
      photos: [],
      description: '漏水',
      appointment: stamp(now + 7200000),
    },
  })
  const act = (r: Role, act: Extract<Command, { op: '工单' }>['act'], pid = 'P1') =>
    run(r, {
      op: '工单',
      act,
      id,
      pid,
      note: '检查',
      rating: 4,
      after: ['tap.png'],
      eta: stamp(now + 3600000),
    })
  expect(() => act(P, '接单')).toThrow()
  act(C, '受理')
  act(C, '派单')
  act(P, '拒单')
  expect(d.jobs[0].stage).toBe('待派发')
  act(C, '派单', 'P2')
  expect(() => act(P, '接单')).toThrow()
  act(T, '改派')
  act(P, '接单')
  act(P, '更新进度')
  expect(() => run(P, { op: '工单', act: '提交完工', id, note: '完成' })).toThrow()
  act(P, '提交完工')
  act(C, '审核退回')
  act(P, '提交完工')
  act(C, '审核通过')
  act(R, '未解决')
  const count = stats().open
  act(P, '提交完工')
  act(T, '审核通过')
  act(R, '确认评价')
  expect(d.jobs[0].rating).toBe(4)
  expect(stats().open).toBe(count - 1)
  expect(d.jobs[0].history).toHaveLength(16)
  expect(() => act(R, '确认评价')).toThrow()
})
it('服务商不可自审或接收超出类别的工单', () => {
  run(P, { op: '资质', text: '新资料', files: ['tap.png'] })
  expect(d.vendors[0].update).toBeDefined()
  expect(() => run(C, { op: '工单', act: '派单', pid: 'P2', id: 'BX10005' })).toThrow()
})
