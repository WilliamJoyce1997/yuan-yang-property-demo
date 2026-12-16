import {
  type DB,
  type Asset,
  byId,
  charge,
  check,
  day,
  money,
  requireId,
  stamp,
  uid,
} from '../shared/domain'
import { countyAction } from './county'
import { completeSnapshot, headOf } from '../mock/grid'
import { cycleMonths } from '../shared/domain'
import { execute } from '../mock/actions'

import {
  type Fields,
  billPages,
  orgs,
  trail,
  hierarchy,
  locationKeys,
  tariffs,
  records,
  addActions,
} from './records'
import { fields } from './forms'
import { labels } from './menu'
const admin = '总管理员'
function positive(x: string) {
  check(Number.isFinite(+x) && +x > 0 && +x <= 10000000, '请输入合理的正数')
  return +x
}
function validAmount(n: number) {
  check(Number.isSafeInteger(n) && n > 0, '请核对金额，账单至少为一分')
  return n
}
function available(d: DB, a: Asset, month: string) {
  const index = (s: string) => Number(s.slice(0, 4)) * 12 + Number(s.slice(5))
  const rule = tariffs(d)
    .filter((t) => t.type === a.type && t.start <= month)
    .sort((a, b) => b.start.localeCompare(a.start))[0]
  const start = index(month),
    end = start + cycleMonths(rule?.cycle)
  return (
    !a.disabled &&
    !d.bills.some(
      (b) => b.a === a.id && index(b.month) < end && index(b.month) + cycleMonths(b.rule.cycle) > start,
    )
  )
}
function issue(d: DB, a: Asset, month: string) {
  check(available(d, a, month), '该资产已停用或本账期已出账')
  const t = tariffs(d)
    .filter((t) => t.type === a.type && t.start <= month)
    .sort((a, b) => b.start.localeCompare(a.start))[0]
  check(t && t.rate > 0, '该账期暂无可用规则')
  const rule = {
    version: t.id,
    base: a.base,
    rate: t.rate,
    factor: a.state === '空置' ? t.factor : 1,
    state: a.state,
    cycle: t.cycle || '月',
  }
  const due = day(+new Date(+month.slice(0, 4), +month.slice(5) + cycleMonths(rule.cycle) - 1, 0))
  const bill = {
    id: uid('WY'),
    month,
    rule,
    a: a.id,
    user: a.owner,
    created: month + '-01',
    due,
    amount: validAmount(charge(rule)),
    paid: '',
    hold: '',
  }
  d.bills.unshift(bill)
  return bill.id
}
export function operate(source: DB, key: string, action: string, id = '', f: Fields = {}) {
  const ids = id.split(','),
    time = stamp()
  const batch = action === '批量催缴'
  if (action === '批量划网')
    check(key === 'allocation' && ids.every((x) => source.assets.some((a) => a.id === x && !a.disabled)))
  if (action !== '批量划网' && !batch && !addActions[key]?.includes(action))
    check(
      records(source, key)
        .find((r) => r.id === id)
        ?.actions.includes(action),
      '当前记录不支持此操作',
    )
  if (batch) check(['debt', 'bills', 'unpaid'].includes(key))
  for (const field of fields(source, key, action, id)) {
    const x = f[field.name]?.trim()
    if (!x && field.optional) continue
    check(x, '请填写' + field.name)
    if (field.options)
      check(
        (field.type === 'multiple' ? x.split('、') : [x]).every((v) =>
          field.options!.some((o) => o[0] === v),
        ),
        '请选择有效的' + field.name,
      )
    if (field.type === 'tel') check(/^1[3-9]\d{9}$/.test(x), '请输入 11 位模拟手机号')
    if (field.type === 'month') check(/^20\d\d-(0[1-9]|1[0-2])$/.test(x), '请核对账期')
    if (field.type === 'date')
      check(/^20\d\d-\d\d-\d\d$/.test(x) && day(Date.parse(x + 'T00:00')) === x, '日期无效')
  }
  switch (action) {
    case '重试授权':
    case '通过绑定':
    case '拒绝绑定':
    case '通过预约':
    case '拒绝预约':
    case '撤销预约':
      return execute(source, admin, { op: action, id })
    case '模拟核验':
      return execute(source, admin, {
        op: '核验',
        code: f.凭证,
        gate: f.门区,
        fault: f.设备回传 === '通信异常',
      })
    case '受理':
    case '派单':
    case '改派':
    case '管理确认':
    case '审核通过':
    case '审核退回':
      return execute(source, admin, {
        op: '工单',
        act: action,
        id,
        pid: f.服务商,
        note: f.原因 || f.说明,
      })
    case '催缴':
    case '批量催缴':
      return execute(source, admin, { op: '催缴', ids, result: f.处理结果, next: f.下次跟进 })
  }
  const d: DB = completeSnapshot(structuredClone(source))
  d.orgs ??= orgs(d)
  d.tariffs ??= tariffs(d)
  if (
    ['grids', 'leaders', 'staff', 'allocation', 'devices', 'issues', 'accounts', 'leases'].includes(
      key,
    ) ||
    action === '划网'
  )
    return countyAction(d, key, action, id, f)
  let result = '操作成功',
    note = action + ' · ' + labels[key]
  const index = hierarchy.indexOf(key)
  function notify(
    receiver: string,
    title: string,
    text: string,
    path: string,
    a = '',
    type = '缴费提醒',
  ) {
    d.messages.unshift({ id: uid('M'), receiver, title, text, time, path, a, type, read: false })
  }
  if (index >= 0) {
    const tree = (d.orgs = orgs(d)),
      org = byId(tree, id),
      parent = org?.parent || f.上级组织 || ''
    const linked = d.assets.filter(
      (a) => org && trail(tree, id).every((o, i) => a[locationKeys[i]] === o.name),
    )
    if (action === '新增' || action === '编辑') {
      const name = f.组织名称
      check(
        !['全县', '元阳县'].includes(name) &&
          !name.includes('、') &&
          !tree.some((o) => o.id !== id && o.name === name && (index !== 3 || o.parent === parent)),
        '组织名称重复或不可用',
      )
      if (org) {
        const old = org.name
        for (const g of d.areas!) {
          if (index === 0 && g.town === old) g.town = name
          if (index === 1 && g.community === old) g.community = name
        }
        for (const u of d.terminals!) {
          if (index === 0 && u.town === old) u.town = name
          if (index === 2 && u.estate === old) {
            u.estate = name
            if (u.gate === old + '南门') u.gate = name + '南门'
          }
        }
        linked.forEach((a) => (a[locationKeys[index]] = name))
        if (index !== 3) {
          d.users.filter((u) => u.zone === old).forEach((u) => (u.zone = name))
          d.notices.filter((n) => n.zone === old).forEach((n) => (n.zone = name))
          d.vendors.forEach((v) => (v.zones = v.zones.map((z) => (z === old ? name : z))))
          if (index === 2)
            d.visits
              .filter((v) => v.gate === old + '南门' && v.end > Date.now())
              .forEach((v) => (v.gate = name + '南门'))
        }
        note += ' ' + old + ' → ' + name
        org.name = name
      } else {
        id = uid('ORG')
        tree.push({ id, kind: key, name, parent, enabled: index !== 0 })
      }
    } else if (org) {
      if (index === 0 && action === '启用') check(headOf(d, org.name), '请先配置乡镇负责人')
      if (action !== '启用')
        check(
          !d.areas!.some((x) => x.town === org.name || x.community === org.name) &&
            !linked.length &&
            !tree.some((o) => o.parent === id) &&
            (index === 3 ||
              (!d.users.some((u) => u.zone === org.name) &&
                !d.vendors.some((v) => v.zones.includes(org.name)) &&
                !d.notices.some((n) => n.zone === org.name))),
          '请先处理关联资产、下级组织、公告或授权',
        )
      if (action === '删除') d.orgs = tree.filter((o) => o.id !== id)
      else org.enabled = action === '启用'
    }
  } else if (key === 'assets') {
    let a = byId(d.assets, id)
    if (action === '新增资产') {
      const [town, community, estate, building] = trail(orgs(d), f.所属位置).map((o) => o.name)
      check(
        !d.assets.some(
          (x) => x.estate === estate && x.building === (building || '') && x.room === f.房号,
        ),
        '该位置已有同名资产',
      )
      id = uid('A')
      a = {
        town,
        community,
        estate,
        building: building || '',
        id,
        type: f.物业类型,
        room: f.房号,
        area: 0,
        base: 0,
        owner: f.责任人,
        relation: f.责任关系,
        state: f.状态,
        external: '',
        lease: '待同步',
        note: '',
      }
      a.grid = ''
      d.assets.unshift(a)
    }
    check(a)
    if (action === '停用' || action === '启用') {
      check(
        !d.bindings.some((b) => b.a === id && ['已绑定', '待核验'].includes(b.state)) &&
          !d.bills.some((b) => b.a === id && !b.paid) &&
          !d.jobs.some((j) => j.a === id && j.stage !== '已完成'),
        '仍有绑定、未结清账单或在办工单',
      )
      a.disabled = action === '停用'
    } else {
      a.area = positive(f.建筑面积)
      a.base = positive(f.计费面积)
      a.note = f.备注 || ''
    }
  } else if (key === 'people') {
    const u = byId(d.users, id)
    if (action === '删除') {
      check(
        !d.bills.some((b) => b.user === id) &&
          !d.bindings.some((b) => b.user === id) &&
          !d.assets.some((a) => a.owner === id),
      )
      d.users = d.users.filter((x) => x.id !== id)
    } else {
      check(!d.users.some((x) => x.id !== id && x.phone === f.演示电话), '手机号已存在')
      if (u) {
        u.name = f.姓名
        u.phone = f.演示电话
      } else {
        id = uid('U')
        d.users.unshift({ id, name: f.姓名, phone: f.演示电话, role: '群众', zone: '本人' })
      }
    }
  } else if (key === 'rules') {
    const ts = (d.tariffs = tariffs(d))
    check(!ts.some((t) => t.type === f.物业类型 && t.start === f.生效账期), '同类规则在该账期已存在')
    check(+f.空置系数 <= 1, '空置系数不得大于 1')
    id = uid('R')
    ts.unshift({
      id,
      type: f.物业类型,
      start: f.生效账期,
      cycle: f.计费周期 || '月',
      rate: positive(f.演示单价),
      factor: positive(f.空置系数),
    })
  } else if (billPages.includes(key)) {
    if (action === '新增账单') id = issue(d, requireId(d.assets, f.收费房屋), f.账期)
    else if (action === '批量出账') {
      const homes = d.assets.filter(
        (a) =>
          !a.disabled &&
          (f.出账范围 === '全县' ||
            a.estate === f.出账范围 ||
            d.areas!.some((g) => g.id === a.grid && '网格 · ' + g.name === f.出账范围)) &&
          available(d, a, f.账期),
      )
      check(homes.length, '该范围无可出账资产，请检查账期')
      id = homes.map((a) => issue(d, a, f.账期)).join(',')
      result = '已生成 ' + homes.length + ' 笔账单，已跳过重复或停用资产'
    } else {
      const b = requireId(d.bills, id)
      check(!b.paid)
      if (action === '登记收款') {
        check(!b.hold)
        check(!d.payments.some((p) => p.receipt === f.收款凭据.trim()), '凭据编号已登记')
        b.paid = time
        d.payments.unshift({
          id: uid('ZF'),
          a: b.a,
          user: b.user,
          ids: [b.id],
          time,
          amount: b.amount,
          channel: '线下登记',
          collector: admin,
          receipt: f.收款凭据.trim(),
          remark: f.收款备注,
        })
        for (const n of d.reminders.filter((n) => n.bill === id)) {
          n.result = '已缴费销项'
          n.next = ''
        }
        note += ' ' + money(b.amount) + ' · ' + f.收款凭据
        notify(b.user, '线下收款已登记', money(b.amount) + ' 已核销', '/payments', b.a)
      } else if (action === '解除挂起') {
        note += ' ' + b.hold + ' · ' + f.原因
        b.hold = ''
      } else {
        check(f.到期日 >= b.created, '到期日不得早于费用起始日')
        b.due = f.到期日
        check(+f.状态系数 <= 1, '状态系数不得大于 1')
        b.rule = {
          ...b.rule,
          version: uid('ADJ'),
          base: positive(f.计费面积),
          rate: positive(f.单价),
          factor: positive(f.状态系数),
        }
        const amount = validAmount(charge(b.rule))
        note += ' ' + money(b.amount) + ' → ' + money(amount) + ' · ' + f.调整原因
        b.amount = amount
        notify(b.user, '物业账单已调整', note, '/bill/' + id, b.a)
      }
    }
  } else if (key === 'payments') {
    const p = requireId(d.payments, id)
    check(!p.refunded)
    if (action === '退款') {
      p.refunded = time
      p.ids.forEach((i) => {
        const b = requireId(d.bills, i)
        check(b.paid)
        b.paid = ''
        for (const n of d.reminders.filter((n) => n.bill === i && n.result === '已缴费销项'))
          n.result = '退款待跟进'
      })
      note += ' ' + money(p.amount) + ' · ' + f.原因
      notify(p.user, '模拟退款完成', '关联账单已恢复待缴', '/payments', p.a)
    } else {
      check(Number.isFinite(+f.渠道金额) && +f.渠道金额 >= 0)
      p.checked = Math.round(+f.渠道金额 * 100) === p.amount ? '已核对' : '金额差异'
      note += ' ' + p.checked + ' · ' + f.渠道金额
      result = p.checked
    }
  } else if (key === 'notices') {
    let n = byId(d.notices, id)
    if (action === '删除') d.notices = d.notices.filter((a) => a.id !== id)
    else {
      if (!n) {
        id = uid('N')
        n = { id, zone: '', text: '', title: '', status: '草稿', time }
        d.notices.unshift(n)
      }
      n.time = time
      if (action === '撤回') n.status = '已撤回'
      else if (action === '发布') n.status = '已发布'
      else {
        n.title = f.标题
        n.text = f.正文
        n.zone = f.发布范围 === '全县' ? '' : f.发布范围
      }
      if (!n.status || n.status === '已发布') {
        const path = '/notice/' + id
        d.messages = d.messages.filter((m) => m.path !== path)
        for (const user of d.users) {
          const match = d.assets.some(
            (a) =>
              [a.town, a.community, a.estate].includes(n!.zone) &&
              (user.role === '群众'
                ? d.bindings.some((b) => b.a === a.id && b.user === user.id && b.state === '已绑定')
                : user.zone === a.town || user.zone === a.community),
          )
          if (!n.zone || match) notify(user.id, n.title, n.text, path, '', '通知公告')
        }
      }
    }
  } else if (key === 'vendors') {
    const v = byId(d.vendors, id)
    if (action === '编辑' || action === '新增服务商') {
      const data = {
        name: f.单位名称,
        person: f.联系人,
        phone: f.演示电话,
        cert: f.资质说明,
        zones: f.服务范围.split('、'),
        kinds: f.承接类别.split('、'),
      }
      check(!d.vendors.some((x) => x.id !== id && x.name === data.name), '服务商名称已存在')
      if (v) {
        check(
          !d.jobs.some(
            (j) =>
              j.provider === id &&
              j.stage !== '已完成' &&
              (!data.zones.includes(requireId(d.assets, j.a).community) || !data.kinds.includes(j.kind)),
          ),
          '调整后无法承接在办工单',
        )
        Object.assign(v, data)
        const u = byId(d.users, id)
        if (u) Object.assign(u, { zone: v.name, phone: v.phone, name: v.person })
      } else {
        id = uid('P')
        d.vendors.push({ ...data, id, approved: false })
        d.users.push({ id, name: data.person, phone: data.phone, role: '维修服务商', zone: data.name })
      }
    } else if (v) {
      if (action === '停用' || action === '启用') {
        check(!d.jobs.some((j) => j.provider === id && j.stage !== '已完成'), '仍有在办工单')
        v.approved = action === '启用'
      } else {
        check(v.update)
        if (action === '通过资料') v.cert = v.update.info
        note += ' ' + (f.原因 || v.update.info)
        notify(id, '资质审核结果', note, '/vendor', '', '系统消息')
        delete v.update
      }
    }
  } else throw Error('未授权操作')
  d.audit.unshift({ id: uid(), time, action: note, by: admin, object: id })
  d.updated = time
  return { d, result, id }
}
