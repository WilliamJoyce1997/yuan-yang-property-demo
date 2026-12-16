import { expect, it } from 'vitest'
import { seed } from '../src/mock/seed'
import { scope } from '../src/mock/scope'
import { completeSnapshot, directory } from '../src/mock/grid'
import { execute } from '../src/mock/actions'
import { operate } from '../src/admin/operations'
import { summary } from '../src/admin/indicators'
import { records } from '../src/admin/records'
import { charge } from '../src/shared/domain'

it('同一乡镇仅有一名主责，交接、撤权保留经办与变更记录', () => {
  const a = seed(),
    t = '乡镇管理员',
    c = '社区管理员'
  const id = records(a, 'leaders').find((x) => x.data.乡镇 === '云梯镇')!.id
  const b = a.bills[1]
  const paid = execute(a, t, {
    op: '线下收款',
    id: b.id,
    amount: b.amount,
    channel: '现金',
    receipt: '0001',
    remark: '核对',
  }).d
  expect(() => operate(paid, 'staff', '停用', 'T1')).toThrow()
  const d = operate(paid, 'leaders', '责任交接', id, { 接任人: 'LTB', 交接说明: '交接测试' }).d
  expect(scope(d, t, 'LTB').grids).toHaveLength(6)
  expect(scope(d, t).assets).toHaveLength(0)
  expect(d.payments[0].collector).toBe('小何')
  expect(d.changes?.[0].after).toContain('小程')
  expect(() => operate(d, 'leaders', '责任交接', id, { 接任人: 'LTB', 交接说明: '重复交接' })).toThrow()
  const revoked = operate(d, 'grids', '协管授权', 'WG-A01', { 协管人员: 'LCB', 变更说明: '移交' }).d
  expect(scope(revoked, c, 'LCB').assets).toHaveLength(6)
  expect(scope(revoked, c).grids).toHaveLength(1)
  expect(() => execute(revoked, c, { op: '异常', id: 'A01', text: '跨网格' })).toThrow()
  expect(() => execute(revoked, t, { op: '异常', id: 'A01', text: '交接后越权' })).toThrow()
})
it('网格新增、同区批量调网、停用限制和原子拒绝', () => {
  const d = seed()
  const added = operate(d, 'grids', '新增网格', '', {
    管理区域: 'ORG2',
    网格名称: '云景综合网格',
    管理范围: '商铺与园区',
  })
  const f = { 目标网格: added.id, 调整原因: '范围优化' }
  expect(() => operate(added.d, 'allocation', '批量划网', 'A02,A09', f)).toThrow()
  expect(() => operate(added.d, 'allocation', '批量划网', 'A02,A01', f)).toThrow()
  expect(added.d.assets[1].grid).toBe('WG-A02')
  const x = operate(added.d, 'allocation', '批量划网', 'A02,A03', f).d
  expect(x.assets.filter((a) => a.grid === added.id)).toHaveLength(2)
  expect(() => operate(x, 'grids', '停用', added.id)).toThrow()
  expect(
    directory(operate(x, 'grids', '停用', 'WG-A02').d).grids.find((g) => g.id === 'WG-A02')?.active,
  ).toBe(false)
  expect(summary(d, d.assets).due).toBe(summary(x, x.assets).due)
})
it('季度出账拒绝重叠，收款和退款均按账单回溯', () => {
  const a = seed(+new Date(2026, 11, 5))
  const d = operate(a, 'rules', '新增规则', '', {
    物业类型: '公租房',
    计费周期: '季度',
    演示单价: '0.57',
    空置系数: '0.7',
    生效账期: '2027-01',
  }).d
  const x = operate(d, 'bills', '新增账单', '', { 账期: '2027-01', 收费房屋: 'A05' }).d
  const b = x.bills[0]
  expect(b.amount).toBe(Math.round(59 * 0.57 * 0.7 * 3 * 100))
  expect(charge(b.rule)).toBe(b.amount)
  expect(b.due).toBe('2027-03-31')
  expect(() => operate(x, 'bills', '新增账单', '', { 账期: '2027-02', 收费房屋: 'A05' })).toThrow()
  const y = operate(x, 'bills', '登记收款', b.id, { 收款凭据: 'X1' }).d
  expect(summary(y, y.assets, b.month).offline).toBe(b.amount)
  expect(() => operate(y, 'bills', '登记收款', b.id, { 收款凭据: 'X2' })).toThrow()
  const z = operate(y, 'payments', '退款', y.payments[0].id, { 原因: '冲销' }).d
  expect(summary(z, z.assets, b.month).received).toBe(0)
  expect(summary(z, z.assets, b.month).offline).toBe(0)
})
it('门禁在办授权保护、县级故障转单不可重复及提前销项', () => {
  const d = seed()
  expect(() => operate(d, 'devices', '停用', 'MJ-A01')).toThrow()
  const x = operate(d, 'devices', '登记故障', 'MJ-A01', { 责任网格: 'WG-A01', 故障描述: '模拟门禁异常' })
  const y = operate(x.d, 'issues', '转维修', x.id)
  expect(y.d.jobs[0].issue).toBe(x.id)
  expect(() => operate(y.d, 'issues', '转维修', x.id)).toThrow()
  expect(() => operate(y.d, 'issues', '确认销项', x.id, { 处理意见: '提前' })).toThrow()
  expect(() => operate(y.d, 'issues', '转维修', 'EX4')).toThrow()
  expect(() => operate(y.d, 'jobs', '管理确认', y.id)).toThrow()
})
it('旧版数据补全保持账单、处理历史、图片及授权，并可重复读取', () => {
  const d = seed()
  d.users = d.users.filter((u) => !['LTB', 'LT1', 'LCB', 'P2'].includes(u.id))
  delete d.areas
  delete d.terminals
  delete d.changes
  d.jobs[1].photos = ['indexed-key']
  d.grants = [{ visit: 'FK0', time: '2026-11-01 12:00', device: 'MJ-A01', result: '授权成功' }]
  const old = structuredClone(d)
  const x = completeSnapshot(d)
  expect(scope(x, '乡镇管理员').grids).toHaveLength(6)
  expect(scope(x, '社区管理员').grids).toHaveLength(2)
  for (const k of ['bills', 'payments', 'jobs', 'issues', 'grants'] as const)
    expect(x[k]).toEqual(old[k])
  const copy = structuredClone(x)
  expect(completeSnapshot(x)).toEqual(copy)
})
it('租赁事件去重和另一维修单位改派权限', () => {
  const d = seed()
  const f = { 变更状态: '空置', 收费对象: 'U1', 责任期间: '无有效租期', 事件编号: 'ZL0001' }
  const x = operate(d, 'leases', '模拟同步', 'A01', f).d
  expect(x.assets[0].state).toBe('空置')
  expect(x.bills).toEqual(d.bills)
  expect(() => operate(x, 'leases', '模拟同步', 'A01', f)).toThrow()
  const moved = operate(d, 'jobs', '改派', 'BX10002', { 服务商: 'P2' }).d
  expect(scope(moved, '维修服务商', 'P2').jobs.map((j) => j.id)).toEqual(['BX10002'])
  expect(() =>
    execute(moved, '维修服务商', { op: '工单', act: '拒单', id: 'BX10002', note: '原单位' }),
  ).toThrow()
})
