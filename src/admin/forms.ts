import { type DB, address, day, canServe, requireId, kinds } from '../shared/domain'
import { directory } from '../mock/grid'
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
  const { grids, devices } = directory(d)
  const g = grids.find((x) => x.id === id)
  const device = devices.find((x) => x.id === id)
  if (action === '详情' || !action) return result
  if (action === '划网' || action === '批量划网') {
    const a = requireId(d.assets, id.split(',')[0])
    select(
      '目标网格',
      grids
        .filter(
          (x) =>
            x.active &&
            x.community === a.community &&
            x.town === a.town &&
            (action === '批量划网' || x.id !== a.grid),
        )
        .map((x) => [x.id, x.name + ' · ' + x.id]),
    )
    add('调整原因', '', 'textarea')
  } else if (key === 'grids') {
    if (['新增网格', '编辑'].includes(action)) {
      if (!g)
        select(
          '管理区域',
          tree
            .filter(
              (o) =>
                o.kind === 'communities' &&
                trail(tree, o.id).every((p) => p.enabled) &&
                d.users.some(
                  (u) => u.role === '乡镇管理员' && !u.disabled && u.zone === trail(tree, o.id)[0].name,
                ),
            )
            .map((o) => [
              o.id,
              trail(tree, o.id)
                .map((t) => t.name)
                .join(' / '),
            ]),
        )
      add('网格名称', g?.name)
      add('管理范围', g?.note, 'textarea')
    } else if (action === '协管授权' && g) {
      add(
        '协管人员',
        g.members.join('、'),
        'multiple',
        true,
        d.users
          .filter((u) => u.role === '社区管理员' && u.zone === g.community && !u.disabled)
          .map((u) => [u.id, u.name + ' · ' + u.id]),
      )
      add('变更说明')
    }
  } else if (key === 'leaders') {
    select(
      '接任人',
      d.users
        .filter((u) => u.role === '乡镇管理员' && !u.disabled && !u.zone)
        .map((u) => [u.id, u.name + ' · ' + u.id]),
    )
    add('交接说明', '', 'textarea')
  } else if (key === 'staff') {
    const u = d.users.find((u) => u.id === id)
    if (action === '新增人员' || action === '编辑') {
      if (!u) choices('岗位', ['乡镇管理员', '社区管理员'])
      add('姓名', u?.name)
      add('联系电话', u?.phone, 'tel')
      if (!u)
        add('协管社区', '', 'select', true, [
          ['', '乡镇岗位待交接'],
          ...zones('communities').map((z): [string, string] => [z, z]),
        ])
    } else if (action === '调整辖区') choices('管理范围', zones('communities'), u?.zone)
  } else if (key === 'devices') {
    if (['新增设备', '编辑'].includes(action)) {
      if (!device)
        choices('小区或园区', [...new Set(d.assets.filter((a) => a.grid).map((a) => a.estate))])
      add('设备名称', device?.name)
      add('门区名称', device?.gate)
      add('安装位置', device?.location)
      add('设备类型', device?.kind || '访客终端')
      add('厂商', device?.maker || '模拟厂商')
      add('型号', device?.model || 'DEMO-01')
      add('支持凭证', device?.methods.join('、') || '二维码通行', 'multiple', false, [
        ['二维码通行', '二维码通行'],
        ['随机密码', '随机密码'],
      ])
    } else if (action === '登记故障' && device) {
      select(
        '责任网格',
        grids.filter((g) => device.grids.includes(g.id)).map((g) => [g.id, g.name]),
      )
      add('故障描述', device.name + ' · ' + device.state, 'textarea')
    } else if (action === '模拟状态') choices('运行状态', ['在线', '离线', '异常'], device?.state)
  } else if (key === 'issues') {
    if (action !== '转维修' && action !== '县级受理') {
      if (action === '转交属地') {
        const a = requireId(d.assets, requireId(d.issues, id).a)
        select(
          '处理人',
          d.users
            .filter(
              (u) =>
                !u.disabled &&
                ((u.role === '乡镇管理员' && u.zone === a.town) ||
                  grids.find((g) => g.id === a.grid)?.members.includes(u.id)),
            )
            .map((u) => [u.id, u.name + ' · ' + u.role]),
        )
      }
      add('处理意见', '', 'textarea')
    }
  } else if (action === '模拟同步') {
    const a = requireId(d.assets, id)
    choices('变更状态', ['已出租', '已入住', '空置'], a.state)
    select(
      '收费对象',
      d.users.filter((u) => u.role === '群众').map((u) => [u.id, u.name + ' · ' + u.id]),
      a.owner,
    )
    add('责任期间', a.lease)
    add('事件编号', 'EV' + Date.now())
  } else if (action === '催缴' || action === '批量催缴') {
    choices('处理结果', ['已提醒', '未触达', '待回访'])
    add('下次跟进', day(Date.now() + 86400000), 'date')
  } else if (action === '模拟核验') {
    const v = d.visits.find((x) => x.id === id)
    add('凭证', v?.code)
    choices(
      '门区',
      devices.filter((x) => !x.disabled).map((x) => x.gate),
      v?.gate,
    )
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
  else if (action === '登记收款') {
    add('收款凭据', '', 'text')
    add('收款备注', '', 'text', true)
  } else if (action === '对账')
    add('渠道金额', (requireId(d.payments, id).amount / 100).toFixed(2), 'number')
  else if (action === '调整辖区') {
    const u = requireId(d.users, id)
    choices('管理范围', zones(u.role === '乡镇管理员' ? 'towns' : 'communities'), u.zone)
  } else if (action === '新增规则') {
    choices('物业类型', ['公租房', '商铺', '园区'])
    add('计费周期', '月', 'select', true, [
      ['月', '月'],
      ['季度', '季度'],
      ['年', '年'],
    ])
    add('演示单价', '', 'number')
    add('空置系数', '', 'number')
    add('生效账期', month, 'month')
  } else if (action === '批量出账' || action === '新增账单') {
    if (action === '新增账单')
      select(
        '收费房屋',
        d.assets.filter((a) => !a.disabled).map((a) => [a.id, address(a)]),
      )
    else
      choices('出账范围', [
        '全县',
        ...zones('estates'),
        ...grids.filter((g) => g.active).map((g) => '网格 · ' + g.name),
      ])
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
