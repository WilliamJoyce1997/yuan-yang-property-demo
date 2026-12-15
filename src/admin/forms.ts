import { type DB, address, day, canServe, requireId, kinds } from '../shared/domain'
import { hierarchy, orgs, trail, billPages } from './records'
export type Field = {
  name: string
  value: string
  options?: [string, string][]
  type: string
  optional: boolean
}
export function fields(d: DB, key: string, action: string, id: string) {
  const result: Field[] = [],
    tree = orgs(d),
    index = hierarchy.indexOf(key)
  function add(
    name: string,
    value: string | number = '',
    type = 'text',
    optional = false,
    options?: [string, string][],
  ) {
    result.push({ name, value: String(value), type, optional, options })
  }
  function select(label: string, options: [string, string][], value?: string) {
    add(label, value ?? options[0]?.[0] ?? '', 'select', false, options)
  }
  function choices(label: string, items: string[], value?: string) {
    select(
      label,
      items.map((x) => [x, x]),
      value,
    )
  }
  const next = new Date()
  next.setDate(1)
  next.setMonth(next.getMonth() + 1)
  const month = day(+next).slice(0, 7)
  const zones = (kind: string) =>
    tree.filter((o) => o.kind === kind && trail(tree, o.id).every((p) => p.enabled)).map((o) => o.name)
  if (action === '催缴' || action === '批量催缴') {
    choices('处理结果', ['已提醒', '未触达', '待回访'])
    add('下次跟进', day(Date.now() + 86400000), 'date')
  } else if (action === '模拟核验') {
    const v = d.visits.find((x) => x.id === id)
    add('凭证', v?.code)
    choices('门区', [...new Set(d.assets.map((a) => a.estate + '南门'))], v?.gate)
    choices('设备回传', ['正常', '通信异常'])
  } else if (action === '派单' || action === '改派') {
    const j = requireId(d.jobs, id)
    select(
      '服务商',
      d.vendors
        .filter((v) => v.id !== j.provider && canServe(v, requireId(d.assets, j.a), j.kind))
        .map((v) => [v.id, v.name]),
    )
    add('说明', '', 'textarea', true)
  } else if (['审核退回', '退款', '解除挂起', '复核结案', '驳回资料'].includes(action))
    add('原因', '', 'textarea')
  else if (action === '登记收款') add('收款凭据', '', 'text')
  else if (action === '对账')
    add('渠道金额', (requireId(d.payments, id).amount / 100).toFixed(2), 'number')
  else if (action === '调整辖区') {
    const u = requireId(d.users, id)
    choices('管理范围', zones(u.role === '乡镇管理员' ? 'towns' : 'communities'), u.zone)
  } else if (action === '新增规则') {
    choices('物业类型', ['公租房', '商铺', '园区'])
    add('演示单价', '', 'number')
    add('空置系数', '', 'number')
    add('生效账期', month, 'month')
  } else if (action === '批量出账' || action === '新增账单') {
    if (action === '新增账单')
      select(
        '收费房屋',
        d.assets.filter((a) => !a.disabled).map((a) => [a.id, address(a)]),
      )
    else choices('出账范围', ['全县', ...zones('estates')])
    add('账期', month, 'month')
  } else if (action === '编辑' && billPages.includes(key)) {
    const b = requireId(d.bills, id)
    add('计费面积', b.rule.base, 'number')
    add('单价', b.rule.rate, 'number')
    add('状态系数', b.rule.factor, 'number')
    add('到期日', b.due, 'date')
    add('调整原因')
  } else if (action === '编辑' || action.startsWith('新增')) {
    if (index >= 0) {
      const org = tree.find((o) => o.id === id)
      if (index && !org)
        select(
          '上级组织',
          tree
            .filter((o) => o.kind === hierarchy[index - 1] && trail(tree, o.id).every((p) => p.enabled))
            .map((o) => [
              o.id,
              trail(tree, o.id)
                .map((x) => x.name)
                .join(' / '),
            ]),
        )
      add('组织名称', org?.name)
    } else if (key === 'assets') {
      const a = d.assets.find((x) => x.id === id)
      if (!a) {
        select(
          '所属位置',
          tree
            .filter(
              (o) =>
                ['estates', 'buildings'].includes(o.kind) && trail(tree, o.id).every((p) => p.enabled),
            )
            .map((o) => [
              o.id,
              trail(tree, o.id)
                .map((p) => p.name)
                .join(' / '),
            ]),
        )
        choices('物业类型', ['公租房', '商铺', '园区'])
        add('房号')
        select(
          '责任人',
          d.users.filter((u) => u.role === '群众').map((u) => [u.id, u.name + ' · ' + u.id]),
        )
        choices('责任关系', ['租客', '业主', '商户', '园区单位代表', '产权单位联系人'])
        choices('状态', ['已入住', '已出租', '空置'])
      }
      add('建筑面积', a?.area, 'number')
      add('计费面积', a?.base, 'number')
      add('备注', a?.note, 'textarea', true)
    } else if (key === 'people') {
      const u = d.users.find((x) => x.id === id)
      add('姓名', u?.name)
      add('演示电话', u?.phone, 'tel')
    } else if (key === 'notices') {
      const n = d.notices.find((x) => x.id === id)
      add('标题', n?.title)
      choices(
        '发布范围',
        ['全县', ...zones('towns'), ...zones('communities'), ...zones('estates')],
        n?.zone || '全县',
      )
      add('正文', n?.text, 'textarea')
    } else if (key === 'vendors') {
      const v = d.vendors.find((x) => x.id === id)
      add('单位名称', v?.name)
      add('联系人', v?.person)
      add('演示电话', v?.phone, 'tel')
      add('资质说明', v?.cert)
      add(
        '服务范围',
        v?.zones.join('、'),
        'multiple',
        false,
        zones('communities').map((z) => [z, z]),
      )
      add(
        '承接类别',
        v?.kinds.join('、'),
        'multiple',
        false,
        kinds.map((k) => [k, k]),
      )
    }
  }
  return result
}
