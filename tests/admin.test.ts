import { it, expect } from 'vitest'
import { seed } from '../src/mock/seed'
import { scope, metrics } from '../src/mock/scope'
import { execute } from '../src/mock/actions'
import { day, charge, requireId } from '../src/shared/domain'
import { operate } from '../src/admin/operations'
import { records } from '../src/admin/records'
it('县级数据、辖区调整与越权保护', () => {
  const d = seed()
  expect(scope(d, '总管理员').assets).toHaveLength(18)
  const a = operate(d, 'accounts', '调整辖区', 'C1', { 管理范围: '月湾社区' }).d
  expect(scope(a, '社区管理员').assets).toHaveLength(2)
  expect(() => execute(a, '社区管理员', { op: '通过预约', id: 'FK1' })).toThrow()
  expect(() => operate(a, 'towns', '删除', 'ORG1')).toThrow()
})
it('规则、批量出账、重复阻止和金额快照', () => {
  const source = seed(new Date(2026, 11, 15).getTime())
  const rules = operate(source, 'rules', '新增规则', '', {
    物业类型: '公租房',
    演示单价: '3',
    空置系数: '0.5',
    生效账期: '2027-01',
  }).d
  const f = { 账期: '2027-01', 出账范围: '全县' }
  const d = operate(rules, 'bills', '批量出账', '', f).d
  expect(d.bills.length - source.bills.length).toBe(18)
  for (const b of d.bills) expect(charge(b.rule)).toBe(b.amount)
  expect(d.bills.find((b) => b.a === 'A01' && b.month === f.账期)?.amount).toBe(25200)
  expect(() => operate(d, 'bills', '批量出账', '', f)).toThrow()
  expect(() => operate(d, 'bills', '新增账单', '', { 账期: f.账期, 收费房屋: 'A01' })).toThrow()
})
it('PC 催缴、核销、对账、退款与移动视图一致', () => {
  const d = seed(),
    id = d.bills[1].id
  const a = operate(d, 'debt', '催缴', id, { 处理结果: '已提醒', 下次跟进: day() }).d
  expect(scope(a, '群众').messages[0].path).toBe('/bill/' + id)
  const b = operate(a, 'bills', '登记收款', id, { 收款凭据: '测试凭据' }).d
  expect(b.reminders[0].result).toBe('已缴费销项')
  expect(() => operate(b, 'bills', '登记收款', id, { 收款凭据: '重复' })).toThrow()
  const metric = (x: typeof d) => metrics(scope(x, '总管理员')).debt
  expect(metric(a) - metric(b)).toBe(d.bills[1].amount)
  const p = b.payments[0].id
  const c = operate(b, 'payments', '对账', p, { 渠道金额: '0' }).d
  expect(c.payments[0].checked).toBe('金额差异')
  expect(metric(operate(c, 'payments', '退款', p, { 原因: '模拟退款' }).d)).toBe(metric(a))
})
it('单次凭证跨端重复、过期、错误门区以及密码审批', () => {
  let d = seed()
  d = operate(d, 'visits', '通过预约', 'FK1').d
  for (const id of ['FK0', 'FK1', 'FK2']) {
    const v = requireId(d.visits, id)
    const run = (gate: string) => {
      const r = operate(d, 'visits', '模拟核验', id, { 门区: gate, 凭证: v.code, 设备回传: '正常' })
      d = r.d
      return r.result
    }
    if (id === 'FK2') {
      expect(run(v.gate)).toBe('已过期')
      continue
    }
    expect(run('禾田家园南门')).toBe('门区不匹配')
    expect(run(v.gate)).toBe('核验通过')
    expect(execute(d, '社区管理员', { op: '核验', code: v.code, gate: v.gate }).result).toBe('已使用')
  }
})
it('PC 受理派单与移动服务商接单、完工、退回及群众评价', () => {
  const id = 'BX10004'
  let d = operate(seed(), 'jobs', '受理', id).d
  d = operate(d, 'jobs', '派单', id, { 服务商: 'P1' }).d
  d = execute(d, '维修服务商', { op: '工单', id, act: '接单', eta: '2099-01-01 09:00' }).d
  for (const act of ['审核退回', '审核通过']) {
    d = execute(d, '维修服务商', {
      op: '工单',
      id,
      act: '提交完工',
      note: '已处理',
      after: ['tap.png'],
    }).d
    d = operate(d, 'jobs', act, id, { 原因: '需复查' }).d
  }
  d = execute(d, '群众', { op: '工单', id, act: '确认评价', rating: 5 }).d
  expect(records(d, 'ratings').some((x) => x.id === id)).toBe(true)
})
it('绑定核验、公告发布范围及撤回', () => {
  let d = execute(seed(), '群众', { op: '申请绑定', id: 'A03' }).d
  d = operate(d, 'bindings', '通过绑定', d.bindings[0].id).d
  expect(scope(d, '群众').assets).toHaveLength(3)
  const a = operate(d, 'notices', '新增公告', '', {
    标题: '园区通知',
    正文: '测试',
    发布范围: '云创园区',
  })
  expect(scope(a.d, '群众').notices).toHaveLength(2)
  d = operate(a.d, 'notices', '发布', a.id).d
  expect(scope(d, '群众').notices).toHaveLength(3)
  expect(scope(d, '群众').messages[0].title).toBe('园区通知')
  expect(scope(operate(d, 'notices', '撤回', a.id).d, '群众').notices).toHaveLength(2)
})
