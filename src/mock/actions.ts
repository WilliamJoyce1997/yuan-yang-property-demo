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
type JobAction =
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
export function execute(original: DB, r: Actor, c: Command, now = Date.now()) {
  const d: DB = JSON.parse(JSON.stringify(original)),
    v = scope(d, r),
    time = stamp(now)
  const { me, resident, admin, provider } = v
  let result = '操作成功',
    id = 'id' in c ? c.id : ''
  function notify(receiver: string, type: string, title: string, text: string, path: string, a: string) {
    d.messages.unshift({ id: uid('M'), receiver, type, title, text, time, path, a, read: false })
  }
  function managers(type: string, title: string, path: string, a: string) {
    const asset = requireId(d.assets, a)
    for (const u of d.users.filter(
      (u) =>
        (u.role === roles[1] && u.zone === asset.community) ||
        (u.role === roles[2] && u.zone === asset.town),
    ))
      notify(u.id, type, title, asset.estate + ' ' + asset.building + asset.room, path, a)
  }
  switch (c.op) {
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
          x.status = '已撤销'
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
        d.reminders.unshift({ id: uid(), a, bill: id, time, by: r, result: '存在争议', next: '' })
      }
      const asset = requireId(v.assets, a)
      if (c.op === '维护') asset.note = c.text
      else {
        d.issues.unshift({
          id: uid('EX'),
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
      check(x.state === '待复核' || (c.op === '上报' && x.state === '已复核待协调'))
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
      id = uid('FK')
      d.visits.unshift({
        ...x,
        id,
        time,
        user: me.id,
        gate: a.estate + '南门',
        status: d.review ? '待审核' : '已授权',
        code: d.review ? '' : activeCode(d, x.method),
      })
      if (d.review) managers('访客消息', '访客申请待审核', '/pass/' + id, a.id)
      notify(
        me.id,
        '访客消息',
        d.review ? '预约待审核' : '通行凭证已签发',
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
        x.status = '已撤销'
      } else {
        check(admin && visitState(x, now) === '待审核')
        if (c.op === '通过预约') {
          x.code = activeCode(d, x.method)
          x.status = '已授权'
        } else x.status = '审核拒绝'
      }
      notify(x.user, '访客消息', '访客申请' + x.status, x.name + ' · ' + x.reason, '/pass/' + id, x.a)
      break
    }
    case '核验': {
      check(admin && c.code.trim(), '请输入凭证')
      const x = v.visits.find((x) => x.code === c.code.trim())
      const gateAsset = v.assets.find((a) => a.estate + '南门' === c.gate)
      check(gateAsset, '请选择辖区门区')
      result = !x
        ? '无效凭证'
        : visitState(x, now) !== '生效及可核验'
          ? visitState(x, now)
          : x.gate !== c.gate
            ? '门区不匹配'
            : c.fault
              ? '通信异常'
              : '核验通过'
      id = x?.id || ''
      if (x && (result === '核验通过' || result === '通信异常')) {
        x.status = c.fault ? '异常' : '已使用'
        notify(x.user, '访客消息', result, x.name + ' · ' + c.gate, '/pass/' + id, x.a)
      }
      d.logs.unshift({ id: uid(), visit: id, a: x?.a || gateAsset.id, gate: c.gate, result, time })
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
            (act === '未解决' ? resident && from === '待确认' : admin && from === '待审核') && note,
            '请填写退回原因',
          )
          to = '处理中'
          j.after = []
          j.result = ''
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
      j.history.push({
        from,
        to,
        by: r,
        time,
        action,
        proof: act === '提交完工' ? [...j.after] : undefined,
        note: note || '工单' + act,
      })
      for (const u of [j.user, j.provider].filter(Boolean))
        notify(u, '报修消息', '工单' + action, j.kind + ' · ' + to, '/job/' + id, j.a)
      if (!admin) managers('报修消息', '工单' + action, '/job/' + id, j.a)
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
  d.audit.unshift({ id: uid(), action: c.op === '工单' ? c.act : c.op, by: r, time, object: id })
  d.updated = time
  return { d, id, result }
}
