import {
  type DB,
  type Actor,
  type VisitInput,
  type RepairInput,
  type Stage,
  roles,
  check,
  requireId,
  uid,
  stamp,
  day,
  credential,
  visitState,
  kinds,
  canServe,
  overdue,
  money,
} from '../shared/domain'
import { scope, sum } from './scope'
import type { Report, DeviceState, Visit } from '../shared/domain'
import { categories, deviceFor, grant, inspect, linkRepair, track, completeSnapshot } from './grid'
type JobAction =
  | '管理确认'
  | '受理'
  | '派单'
  | '改派'
  | '接单'
  | '拒单'
  | '更新进度'
  | '提交完工'
  | '审核通过'
  | '审核退回'
  | '未解决'
  | '确认评价'
export type Command =
  | {
      op:
        | '切换房屋'
        | '申请绑定'
        | '通过绑定'
        | '拒绝绑定'
        | '解除绑定'
        | '阅读'
        | '通过预约'
        | '拒绝预约'
        | '撤销预约'
      id: string
    }
  | { op: '线下收款'; id: string; amount: number; channel: string; receipt: string; remark: string }
  | { op: '问题登记'; data: Report }
  | { op: '转维修' | '上报乡镇' | '处理完成'; id: string; text?: string }
  | { op: '设备状态'; id: string; state: DeviceState }
  | { op: '重试授权'; id: string }
  | { op: '审核模式'; enabled: boolean }
  | { op: '支付'; ids: string[]; outcome: '成功' | '取消' | '失败' }
  | { op: '催缴'; ids: string[]; result: string; next: string }
  | { op: '维护' | '异常' | '争议' | '上报' | '复核'; id: string; text: string }
  | { op: '预约'; data: VisitInput }
  | { op: '核验'; code: string; gate: string; fault?: boolean }
  | { op: '报修'; data: RepairInput }
  | {
      op: '工单'
      id: string
      act: JobAction
      note?: string
      pid?: string
      eta?: string
      before?: string[]
      after?: string[]
      rating?: number
    }
  | { op: '资质'; text: string; files: string[] }

const phone = (s: string) => /^1[3-9]\d{9}$/.test(s)
const dateTime = (s: string) => Date.parse(s.replace(' ', 'T'))
function activeCode(d: DB, method: string) {
  let code = credential(method)
  while (d.visits.some((v) => v.code === code)) code = credential(method)
  return code
}
// Mutate a private draft only. A failed check discards the entire transaction.
export function execute(original: DB, r: Actor, c: Command, now = Date.now(), account?: string) {
  const d: DB = completeSnapshot(JSON.parse(JSON.stringify(original))),
    v = scope(d, r, account),
    time = stamp(now)
  const { me, resident, admin, provider } = v
  let result = '操作成功',
    id = 'id' in c ? c.id : ''
  function notify(receiver: string, type: string, title: string, text: string, path: string, a: string) {
    d.messages.unshift({ id: uid('M'), receiver, type, title, text, time, path, a, read: false })
  }
  function managers(type: string, title: string, path: string, a: string, location?: string) {
    const asset = requireId(d.assets, a)
    for (const u of d.users.filter(
      (u) =>
        (!u.disabled &&
          u.role === roles[1] &&
          u.zone === asset.community &&
          (d.gridMembers?.[asset.grid!]?.includes(u.id) ?? true)) ||
        (u.role === roles[2] && u.zone === asset.town),
    ))
      notify(u.id, type, title, location || asset.estate + ' ' + asset.building + asset.room, path, a)
  }
  function revoke(x: Visit) {
    x.status = '已撤销'
    x.grant = '已撤销'
    if (x.code)
      (d.grants ??= []).unshift({
        visit: x.id,
        device: x.device || v.devices.find((u) => u.gate === x.gate)?.id || '',
        time,
        result: '已撤销',
      })
  }
  const mobileManager = admin
  if (provider) check(v.vendors[0]?.approved, '服务商已停用')
  check(!('disabled' in me && me.disabled), '账号已停用')
  switch (c.op) {
    case '线下收款': {
      check(r === roles[2], '仅乡镇负责人可登记')
      const b = requireId(v.bills, id)
      check(!b.paid && !b.hold && b.amount === c.amount, '已收款、待核查或金额已变更')
      check(
        ['现金', '银行转账'].includes(c.channel) && c.receipt.trim() && c.remark.trim(),
        '请填写渠道、凭据编号和备注',
      )
      check(!d.payments.some((p) => p.receipt === c.receipt.trim()), '凭据编号已登记')
      b.paid = time
      d.payments.unshift({
        id: uid('ZF'),
        ids: [b.id],
        a: b.a,
        user: b.user,
        time,
        amount: b.amount,
        channel: '线下·' + c.channel,
        collector: me.name,
        receipt: c.receipt.trim(),
        remark: c.remark.trim(),
      })
      for (const n of d.reminders.filter((n) => n.bill === id)) {
        n.result = '已缴费销项'
        n.next = ''
      }
      notify(b.user, '缴费提醒', '线下收款已登记', money(b.amount) + ' 已核销', '/payments', b.a)
      result = '模拟收款登记成功'
      break
    }
    case '问题登记': {
      check(mobileManager)
      const x = c.data,
        a = requireId(v.assets, x.a)
      check(
        categories.includes(x.category) &&
          ['普通', '紧急'].includes(x.urgency) &&
          x.reason.trim() &&
          x.reason.length <= 300 &&
          x.photos.length <= 3,
        '请核对描述、类别、紧急程度和照片',
      )
      check(
        x.location.length <= 150 &&
          (!x.location ||
            (x.location.startsWith(a.estate + ' · ') && x.location.slice(a.estate.length + 3).trim())),
        '公共区域与所选物业不符',
      )
      if (x.device)
        check(requireId(v.devices, x.device).estate === a.estate && x.category === '门禁设备故障')
      check(
        !d.issues.some(
          (i) =>
            i.a === a.id && i.reason === x.reason && i.state !== '已解决' && i.location === x.location,
        ),
        '已有相同问题正在处理',
      )
      id = uid('WT')
      d.issues.unshift({
        id,
        a: a.id,
        reason: x.reason,
        urgency: x.urgency,
        category: x.category,
        photos: [...x.photos],
        location: x.location,
        device: x.device,
        time,
        state: '待复核',
        reply: '',
        source: r,
        author: me.name,
        trail: [{ by: me.name, action: '登记', note: x.category, time }],
      })
      managers('系统消息', '新问题待处理', '/issues?id=' + id, x.a, x.location)
      result = '问题已登记'
      break
    }
    case '转维修':
    case '上报乡镇':
    case '处理完成': {
      check(mobileManager)
      const x = requireId(v.issues, id)
      check(
        !x.job &&
          (x.state === '待复核' || (r === roles[2] && ['待乡镇处理', '已复核待协调'].includes(x.state))),
        '事项已流转，请由当前责任人处理',
      )
      if (c.op === '转维修') {
        id = uid('BX')
        d.jobs.unshift(linkRepair(x, r, me, id, time))
        managers('报修消息', '管理巡查工单待受理', '/job/' + id, x.a, x.location)
        result = '已转维修工单'
      } else {
        check(c.text?.trim(), '请填写处理或上报意见')
        if (c.op === '上报乡镇') {
          check(r === roles[1])
          x.handler = d.users.find(
            (u) => u.role === roles[2] && u.zone === requireId(v.assets, x.a).town && !u.disabled,
          )?.id
          x.state = '待乡镇处理'
          managers('系统消息', '社区上报待协调', '/issues?id=' + x.id, x.a, x.location)
        } else {
          x.state = '已解决'
          x.handler = me.id
        }
        x.reply = c.text!
        track(x, me.name, time, c.op, x.reply)
      }
      break
    }
    case '设备状态': {
      check(mobileManager && ['在线', '离线', '异常'].includes(c.state))
      const u = requireId(v.devices, id)
      ;(d.equipment ??= {})[id] = { state: c.state, last: c.state === '在线' ? time : u.last }
      result = '模拟设备已切换为' + c.state
      break
    }
    case '重试授权': {
      check(mobileManager)
      const x = requireId(v.visits, id)
      check(x.status === '异常' && x.code && x.end > now, '凭证不可重新授权')
      const u = deviceFor(v.devices, requireId(v.assets, x.a), x.device)
      result = grant(d, x, u, time)
      notify(x.user, '访客消息', '模拟门禁' + result, x.name, '/pass/' + id, x.a)
      break
    }
    case '阅读':
      requireId(v.messages, id).read = true
      break
    case '切换房屋':
      check(resident)
      d.current = requireId(v.assets, id).id
      break
    case '申请绑定': {
      check(resident && !v.bindings.some((x) => x.a === id && x.state === '待核验'), '请勿重复申请')
      requireId(v.candidates, id)
      d.bindings.unshift({ id: uid('BD'), a: id, user: me.id, state: '待核验' })
      managers('系统消息', '有新的房屋绑定申请', '/bindings', id)
      break
    }
    case '解除绑定':
    case '通过绑定':
    case '拒绝绑定': {
      const b = requireId(v.bindings, id),
        a = requireId(d.assets, b.a)
      if (c.op === '解除绑定') {
        check(resident && b.state === '已绑定')
        b.state = '已解除'
        for (const x of v.visits.filter(
          (x) => x.a === a.id && ['已授权', '待审核', '异常'].includes(x.status) && x.end > now,
        ))
          revoke(x)
        if (d.current === a.id) d.current = v.assets.find((o) => o.id !== a.id)?.id || ''
      } else {
        check(admin && a.owner === b.user && b.state === '待核验')
        b.state = c.op === '通过绑定' ? '已绑定' : '已拒绝'
        notify(b.user, '系统消息', '绑定申请' + b.state, a.estate + a.room, '/bindings', '')
      }
      break
    }
    case '维护':
    case '异常':
    case '争议': {
      check(admin && c.text.trim(), '请填写处理说明')
      let a = id
      if (c.op === '争议') {
        const b = requireId(v.bills, id)
        check(!b.paid && !b.hold)
        b.hold = '存在争议'
        a = b.a
        d.reminders.unshift({
          id: uid(),
          a,
          bill: id,
          time,
          by: r,
          operator: me.name,
          result: '存在争议',
          next: '',
        })
      }
      const asset = requireId(v.assets, a)
      if (c.op === '维护') asset.note = c.text
      else {
        d.issues.unshift({
          id: uid('EX'),
          author: me.name,
          source: r,
          category: c.op === '争议' ? '收费信息异常' : '物业资产信息异常',
          a,
          reason: (c.op === '争议' ? id + ' 账单争议 · ' : '') + c.text,
          time,
          state: '待复核',
          reply: '',
        })
        managers('系统消息', '待复核事项', '/issues', a)
      }
      break
    }
    case '上报':
    case '复核': {
      check(r === roles[2] && c.text.trim(), '请填写核查意见')
      const x = requireId(v.issues, id)
      check(
        !x.job &&
          (['待复核', '待乡镇处理'].includes(x.state) ||
            (c.op === '上报' && x.state === '已复核待协调')),
      )
      track(x, me.name, time, c.op, c.text)
      x.handler = c.op === '上报' ? 'admin' : me.id
      x.state = c.op === '上报' ? '已上报县级' : '已复核待协调'
      x.reply = c.text
      break
    }
    case '支付':
    case '催缴': {
      check(c.ids.length && new Set(c.ids).size === c.ids.length, '请选择有效账单')
      const bills = c.ids.map((i) => requireId(v.bills, i))
      check(
        bills.every((b) => !b.paid && !b.hold),
        '账单已核销或待核查',
      )
      id = c.ids.join(',')
      if (c.op === '支付') {
        check(resident && bills.every((b) => b.a === bills[0].a), '禁止跨房屋支付')
        result = '模拟支付' + c.outcome
        if (c.outcome === '成功') {
          const amount = sum(bills)
          id = uid('ZF')
          d.payments.unshift({ id, amount, ids: c.ids, time, user: me.id, a: bills[0].a })
          for (const b of bills) {
            b.paid = time
            for (const n of d.reminders.filter((n) => n.bill === b.id)) {
              n.result = '已缴费销项'
              n.next = ''
            }
          }
          notify(
            me.id,
            '缴费提醒',
            '物业费缴费成功',
            money(amount) + ' 已核销，共 ' + bills.length + ' 笔。',
            '/payments',
            bills[0].a,
          )
        }
      } else {
        check(admin && bills.every((b) => overdue(b, day(now))), '仅可催缴已逾期账单')
        check(['已提醒', '未触达', '待回访'].includes(c.result) && c.next >= day(now), '请设置跟进日期')
        for (const b of bills) {
          check(!d.reminders.some((n) => n.bill === b.id && n.time === time), '刚刚已处理，请稍后再试')
          d.reminders.unshift({
            id: uid('CJ'),
            bill: b.id,
            a: b.a,
            time,
            by: r,
            operator: me.name,
            result: c.result,
            next: c.next,
          })
          notify(
            b.user,
            '缴费提醒',
            '物业费催缴提醒',
            b.month + ' 物业费 ' + money(b.amount) + ' 已逾期，请核对。',
            '/bill/' + b.id,
            b.a,
          )
        }
      }
      break
    }
    case '审核模式':
      check(resident)
      d.review = c.enabled
      break
    case '预约': {
      const x = c.data
      check(resident)
      const a = requireId(v.assets, x.a)
      check(
        x.name.trim() &&
          phone(x.phone) &&
          x.num > 0 &&
          x.num <= 99 &&
          Number.isInteger(x.num) &&
          x.reason.trim() &&
          x.reason.length <= 100,
        '请核对姓名、11 位手机号、人数和来访事由',
      )
      check(
        x.start < x.end && x.end > now && day(x.start) >= day(now) && day(x.start) === day(x.end),
        '请选择同一天内有效的到访时间，结束时间须晚于开始及当前时间',
      )
      check(['随机密码', '二维码通行'].includes(x.method))
      check(
        !v.visits.some(
          (z) =>
            z.a === x.a &&
            z.phone === x.phone &&
            z.start === x.start &&
            z.end === x.end &&
            ['待审核', '已授权', '异常'].includes(z.status),
        ),
        '该访客在此时段已预约，请先撤销原预约',
      )
      const device = deviceFor(v.devices, a, x.device)
      check(device.methods.includes(x.method), '当前设备不支持该通行方式')
      id = uid('FK')
      d.visits.unshift({
        ...x,
        id,
        time,
        user: me.id,
        gate: device.gate,
        device: device.id,
        grant: '待授权',
        status: d.review ? '待审核' : '已授权',
        code: d.review ? '' : activeCode(d, x.method),
      })
      if (!d.review) result = grant(d, d.visits[0], device, time)
      if (d.review) managers('访客消息', '访客申请待审核', '/pass/' + id, a.id)
      notify(
        me.id,
        '访客消息',
        d.review ? '预约待审核' : '模拟门禁' + result,
        x.name + ' · ' + x.reason,
        '/pass/' + id,
        a.id,
      )
      break
    }
    case '通过预约':
    case '拒绝预约':
    case '撤销预约': {
      const x = requireId(v.visits, id)
      if (c.op === '撤销预约') {
        check((resident || admin) && x.end > now && ['待审核', '已授权', '异常'].includes(x.status))
        revoke(x)
      } else {
        check(admin && visitState(x, now) === '待审核')
        if (c.op === '通过预约') {
          x.code = activeCode(d, x.method)
          result = grant(d, x, deviceFor(v.devices, requireId(v.assets, x.a), x.device), time)
        } else x.status = '审核拒绝'
      }
      notify(x.user, '访客消息', '访客申请' + x.status, x.name + ' · ' + x.reason, '/pass/' + id, x.a)
      break
    }
    case '核验': {
      check(admin && c.code.trim(), '请输入凭证')
      const x = v.visits.find((x) => x.code === c.code.trim())
      const gateDevice = v.devices.find((u) => u.gate === c.gate)
      const gateAsset = v.assets.find(
        (a) => a.estate === gateDevice?.estate && !!a.grid && gateDevice?.grids.includes(a.grid),
      )
      check(gateAsset, '请选择辖区门区')
      const device = deviceFor(v.devices, gateAsset, gateDevice?.id)
      result = inspect(x, device, now, c.fault)
      if (device.state === '在线' && !c.fault)
        (d.equipment ??= {})[device.id] = { state: '在线', last: time }
      id = x?.id || ''
      if (x && (result === '核验通过' || result === '通信异常')) {
        x.status = result === '通信异常' ? '异常' : '已使用'
        x.grant = result === '通信异常' ? '授权失败' : '已使用'
        notify(x.user, '访客消息', result, x.name + ' · ' + c.gate, '/pass/' + id, x.a)
      }
      d.logs.unshift({
        id: uid(),
        device: device.id,
        visit: id,
        a: x?.a || gateAsset.id,
        gate: c.gate,
        result,
        time,
      })
      break
    }
    case '报修': {
      const x = c.data
      check(resident)
      requireId(v.assets, x.a)
      check(
        kinds.includes(x.kind) &&
          x.description.trim() &&
          x.description.length <= 200 &&
          x.photos.length <= 3 &&
          x.name.trim() &&
          phone(x.phone),
        '请核对报修内容、联系人及 11 位手机号',
      )
      check(dateTime(x.appointment) > now, '上门时间须晚于当前时间')
      check(
        !v.jobs.some(
          (j) =>
            j.a === x.a &&
            j.description === x.description &&
            j.appointment === x.appointment &&
            j.stage !== '已完成',
        ),
        '相同内容已提交',
      )
      id = uid('BX')
      d.jobs.unshift({
        ...x,
        id,
        user: me.id,
        stage: '待受理',
        provider: '',
        eta: '',
        before: [],
        after: [],
        result: '',
        rating: 0,
        comment: '',
        history: [{ from: '', to: '待受理', time, by: r, action: '已提交', note: '已提交报修申请' }],
      })
      managers('报修消息', '新工单待受理', '/job/' + id, x.a)
      break
    }
    case '工单': {
      const j = requireId(v.jobs, id),
        from = j.stage,
        act = c.act
      let to: Stage = from,
        note = c.note?.trim() || '',
        action: string = act
      switch (act) {
        case '受理':
          check(admin && from === '待受理')
          to = '待派发'
          break
        case '派单':
        case '改派': {
          check(admin && (act === '派单' ? from === '待派发' : ['待接单', '处理中'].includes(from)))
          const p = requireId(v.vendors, c.pid || '')
          check(
            p.id !== j.provider && canServe(p, requireId(v.assets, j.a), j.kind),
            '请选择其他符合服务范围的单位',
          )
          note = p.name + ' ' + note
          j.provider = p.id
          j.eta = ''
          j.before = []
          j.after = []
          j.result = ''
          to = '待接单'
          break
        }
        case '接单':
          check(
            provider && from === '待接单' && c.eta && dateTime(c.eta) > now,
            '请设置有效的预计上门时间',
          )
          j.eta = c.eta
          note = me.name + ' · 预计 ' + c.eta
          action = '已接单'
          to = '处理中'
          break
        case '拒单':
          check(provider && from === '待接单' && note, '请填写拒单原因')
          note = me.zone + ' · ' + note
          j.provider = ''
          to = '待派发'
          break
        case '更新进度':
        case '提交完工':
          check(provider && from === '处理中' && note, '请填写维修说明')
          if (c.before) j.before = c.before
          if (c.after) j.after = c.after
          check(j.before.length <= 3 && j.after.length <= 3)
          if (act === '提交完工') {
            check(c.after?.length, '请上传完工凭证')
            j.result = note
            to = '待审核'
          }
          break
        case '审核通过':
          check(admin && from === '待审核')
          to = '待确认'
          break
        case '未解决':
        case '审核退回':
          check(
            (act === '未解决'
              ? (j.issue ? mobileManager : resident) && from === '待确认'
              : admin && from === '待审核') && note,
            '请填写退回原因',
          )
          to = '处理中'
          j.after = []
          j.result = ''
          break
        case '管理确认':
          check(mobileManager && j.issue && from === '待确认')
          to = '已完成'
          break
        case '确认评价':
          check(
            resident &&
              from === '待确认' &&
              c.rating &&
              Number.isInteger(c.rating) &&
              c.rating >= 1 &&
              c.rating <= 5,
            '请选择服务星级',
          )
          j.rating = c.rating
          j.comment = note
          to = '已完成'
          break
        default:
          throw Error('不支持该操作')
      }
      j.stage = to
      if (j.issue) {
        const issue = requireId(d.issues, j.issue)
        issue.state = to === '已完成' ? '已解决' : '维修中'
        issue.reply = to === '已完成' ? j.result : to
        track(issue, me.name, time, action, note || to)
      }
      j.history.push({
        from,
        to,
        by: r,
        operator: me.name,
        time,
        action,
        proof: act === '提交完工' ? [...j.after] : undefined,
        note: note || '工单' + act,
      })
      for (const u of [j.user, j.provider].filter(Boolean))
        notify(u, '报修消息', '工单' + action, j.kind + ' · ' + to, '/job/' + id, j.a)
      if (!admin) managers('报修消息', '工单' + action, '/job/' + id, j.a, j.location)
      break
    }
    case '资质':
      check(provider && c.text.trim() && c.files.length && c.files.length <= 3, '请填写资料并上传凭证')
      check(!v.vendors[0].update, '已有资料待审核')
      v.vendors[0].update = { info: c.text, time, files: c.files }
      break
    default:
      throw Error('未授权操作')
  }
  d.audit.unshift({
    id: uid(),
    operator: me.name,
    action: c.op === '工单' ? c.act : c.op,
    by: r,
    time,
    object: id,
  })
  d.updated = time
  return { d, id, result }
}
