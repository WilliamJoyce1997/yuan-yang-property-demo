import {
  type DB,
  type Org,
  type Tariff,
  address,
  requireId,
  mask,
  stamp,
  day,
  money,
  overdue,
  visitState,
} from '../shared/domain'
import { scope, metrics, percent } from '../mock/scope'
export type Fields = Record<string, string>
export type Row = { id: string; data: Fields; actions: string[]; photos: string[]; history: string[] }
export const hierarchy = ['towns', 'communities', 'estates', 'buildings']
export const locationKeys = ['town', 'community', 'estate', 'building'] as const
export function orgs(d: DB) {
  if (d.orgs) return d.orgs
  const tree: Org[] = []
  for (const a of d.assets) {
    let parent = ''
    locationKeys.forEach((key, i) => {
      const name = a[key],
        kind = hierarchy[i]
      if (!name) return
      let org = tree.find((o) => o.kind === kind && o.name === name && o.parent === parent)
      if (!org) {
        org = { id: 'ORG' + (tree.length + 1), kind, name, parent, enabled: true }
        tree.push(org)
      }
      parent = org.id
    })
  }
  return tree
}
export function trail(tree: Org[], id: string): Org[] {
  if (!id) return []
  const o = requireId(tree, id)
  return [...trail(tree, o.parent), o]
}
export function tariffs(d: DB): Tariff[] {
  return (
    d.tariffs ||
    [...new Set(d.assets.map((a) => a.type))].map((type) => {
      const seed = d.bills.find(
        (b) => requireId(d.assets, b.a).type === type && b.rule.version === 'DEMO-01',
      )
      return {
        id: 'DEMO-01-' + type,
        type,
        rate: seed?.rule.rate ?? 0,
        factor:
          d.bills.find((b) => b.rule.state === '空置' && b.rule.version === 'DEMO-01')?.rule.factor ?? 1,
        start: d.bills.map((b) => b.month).sort()[0],
      }
    })
  )
}
export const addActions: Record<string, string[]> = {
  towns: ['新增'],
  communities: ['新增'],
  estates: ['新增'],
  buildings: ['新增'],
  people: ['新增住户'],
  assets: ['新增资产'],
  rules: ['新增规则'],
  bills: ['新增账单', '批量出账'],
  visits: ['模拟核验'],
  notices: ['新增公告'],
  vendors: ['新增服务商'],
}
export const billPages = ['bills', 'paid', 'unpaid', 'debt']
export function records(d: DB, key: string, month = '', now = Date.now()): Row[] {
  const tree = orgs(d),
    asset = (id: string) => requireId(d.assets, id),
    name = (id: string) => d.users.find((x) => x.id === id)?.name || id,
    place = (id: string) => ({
      房屋: address(asset(id)),
      乡镇: asset(id).town,
      小区: asset(id).estate,
      社区: asset(id).community,
    }),
    row = (
      id: string,
      data: Fields,
      actions: string[] = [],
      photos: string[] = [],
      history: string[] = [],
    ): Row => ({ id, data, actions, photos, history })
  if (hierarchy.includes(key))
    return tree
      .filter((o) => o.kind === key)
      .map((o) => {
        const chain = trail(tree, o.id),
          homes = d.assets.filter((a) => chain.every((x, i) => a[locationKeys[i]] === x.name))
        return row(
          o.id,
          {
            组织名称: o.name,
            上级组织:
              chain
                .slice(0, -1)
                .map((x) => x.name)
                .join(' / ') || '元阳县',
            资产数量: String(homes.length),
            下级数量: String(tree.filter((x) => x.parent === o.id).length),
            状态: o.enabled ? '启用' : '停用',
            组织编码: o.id,
          },
          [
            '编辑',
            o.enabled ? '停用' : '启用',
            ...(!homes.length && !tree.some((x) => x.parent === o.id) ? ['删除'] : []),
          ],
        )
      })
  switch (key) {
    case 'assets':
    case 'leases':
      return d.assets.map((a) =>
        row(
          a.id,
          key === 'leases'
            ? {
                外部编号: a.external,
                房屋: address(a),
                责任人: name(a.owner),
                责任关系: a.relation,
                状态: a.state,
                租赁期限: a.lease,
                乡镇: a.town,
                小区: a.estate,
                来源: '租赁事件模拟数据',
              }
            : {
                资产编号: a.id,
                房屋: address(a),
                类型: a.type,
                责任人: name(a.owner),
                建筑面积: a.area + ' ㎡',
                计费面积: a.base + ' ㎡',
                状态: a.disabled ? '已停用' : a.state,
                乡镇: a.town,
                社区: a.community,
                小区: a.estate,
                外部编号: a.external,
                备注: a.note,
              },
          key === 'assets' ? ['编辑', a.disabled ? '启用' : '停用'] : [],
        ),
      )
    case 'events':
      return d.events.map((e) =>
        row(e.id, {
          事件编号: e.id,
          ...place(e.a),
          接收时间: e.time,
          处理结果: e.result,
          外部编号: asset(e.a).external,
        }),
      )
    case 'issues':
      return d.issues.map((i) =>
        row(
          i.id,
          {
            事项编号: i.id,
            房屋: address(asset(i.a)),
            异常原因: i.reason,
            登记时间: i.time,
            状态: i.state,
            核查意见: i.reply,
          },
          i.state === '已解决' ? [] : ['复核结案'],
        ),
      )
    case 'people':
      return d.users
        .filter((x) => x.role === '群众')
        .map((u) => {
          const homes = d.assets.filter((a) => a.owner === u.id)
          return row(
            u.id,
            {
              住户编号: u.id,
              姓名: u.name,
              联系电话: mask(u.phone),
              责任关系: [...new Set(homes.map((a) => a.relation))].join('、'),
              关联资产: homes.map(address).join('、'),
              已绑定: String(d.bindings.filter((x) => x.user === u.id && x.state === '已绑定').length),
            },
            ['编辑', ...(!homes.length ? ['删除'] : [])],
          )
        })
    case 'bindings':
      return d.bindings.map((b) =>
        row(
          b.id,
          { 绑定编号: b.id, 住户: name(b.user), ...place(b.a), 状态: b.state },
          b.state === '待核验' ? ['通过绑定', '拒绝绑定'] : [],
        ),
      )
    case 'rules':
      return tariffs(d).map((t) =>
        row(t.id, {
          规则版本: t.id,
          物业类型: t.type,
          演示单价: t.rate + ' 元/㎡',
          空置系数: String(t.factor),
          计费周期: '月',
          生效账期: t.start,
          收费项目: '物业管理费',
        }),
      )
    case 'bills':
    case 'paid':
    case 'unpaid':
    case 'debt':
      return d.bills
        .filter(
          (b) =>
            key === 'bills' ||
            (key === 'paid' ? !!b.paid : key === 'debt' ? overdue(b, day(now)) : !b.paid),
        )
        .map((b) => {
          const late = overdue(b, day(now))
          return row(
            b.id,
            {
              账单编号: b.id,
              房屋: address(asset(b.a)),
              责任人: name(b.user),
              账期: b.month,
              应收: money(b.amount),
              到期日: b.due,
              状态: b.paid ? '已缴' : b.hold || (late ? '逾期' : '待缴'),
              乡镇: asset(b.a).town,
              小区: asset(b.a).estate,
              计费快照:
                b.rule.base +
                ' ㎡ × ' +
                b.rule.rate +
                ' 元/㎡ × ' +
                b.rule.factor +
                ' · ' +
                b.rule.version,
              实收: money(b.paid ? b.amount : 0),
              核销时间: b.paid,
            },
            b.paid ? [] : b.hold ? ['解除挂起'] : ['编辑', '登记收款', ...(late ? ['催缴'] : [])],
            [],
            d.audit
              .filter((h) => h.object.includes(b.id))
              .map((h) => h.time + ' ' + h.by + ' ' + h.action),
          )
        })
    case 'payments':
      return d.payments.map((p) =>
        row(
          p.id,
          {
            支付单号: p.id,
            缴费人: name(p.user),
            房屋: address(asset(p.a)),
            金额: money(p.amount),
            渠道: p.channel || '模拟微信',
            支付时间: p.time,
            状态: p.refunded ? '已退款' : p.checked || '待对账',
            关联账单: p.ids.join('、'),
            退款时间: p.refunded || '',
          },
          p.refunded ? [] : ['对账', '退款'],
        ),
      )
    case 'reminders':
      return d.reminders.map((r) =>
        row(r.id, {
          关联账单: r.bill,
          房屋: address(asset(r.a)),
          催缴时间: r.time,
          经办人: r.by,
          状态: r.result,
          下次跟进: r.next,
        }),
      )
    case 'visits':
      return d.visits.map((v) => {
        const state = visitState(v, now)
        return row(
          v.id,
          {
            访客: v.name,
            房屋: address(asset(v.a)),
            通行方式: v.method,
            开始时间: stamp(v.start),
            结束时间: stamp(v.end),
            状态: state,
            门区: v.gate,
            来访事由: v.reason,
            联系电话: mask(v.phone),
            人数: String(v.num),
            预约编号: v.id,
            凭证: v.code,
          },
          state === '待审核'
            ? ['通过预约', '拒绝预约']
            : ['生效及可核验', '已授权待生效', '异常'].includes(state)
              ? ['模拟核验', '撤销预约']
              : v.code
                ? ['模拟核验']
                : [],
        )
      })
    case 'logs':
      return d.logs.map((l) =>
        row(l.id, { 预约编号: l.visit, 门区: l.gate, 核验时间: l.time, 状态: l.result, 记录编号: l.id }),
      )
    case 'jobs':
    case 'ratings':
      return d.jobs
        .filter((j) => key === 'jobs' || j.rating)
        .map((j) => {
          const provider = d.vendors.find((p) => p.id === j.provider)?.name || '未分配'
          const actions: Record<string, string[]> = {
            待受理: ['受理'],
            待派发: ['派单'],
            待接单: ['改派'],
            处理中: ['改派'],
            待审核: ['审核通过', '审核退回'],
          }
          return row(
            j.id,
            key === 'ratings'
              ? {
                  工单编号: j.id,
                  房屋: address(asset(j.a)),
                  服务商: provider,
                  评价: j.rating + ' 星',
                  意见: j.comment,
                  完成时间: j.history.at(-1)!.time,
                }
              : {
                  工单编号: j.id,
                  房屋: address(asset(j.a)),
                  报修类型: j.kind,
                  报修人: j.name,
                  服务商: provider,
                  状态: j.stage,
                  提交时间: j.history[0].time,
                  故障描述: j.description,
                  预约: j.appointment,
                  预计上门: j.eta,
                  完工说明: j.result,
                  群众评价: j.rating ? j.rating + ' 星 ' + j.comment : '',
                  乡镇: asset(j.a).town,
                  小区: asset(j.a).estate,
                },
            actions[j.stage],
            Array.from(
              new Set([
                ...j.photos,
                ...j.before,
                ...j.after,
                ...j.history.flatMap((h) => h.proof || []),
              ]),
            ),
            j.history.map(
              (h) => h.time + ' · ' + h.by + ' · ' + h.action + ' → ' + h.to + '　' + h.note,
            ),
          )
        })
    case 'vendors':
      return d.vendors.map((v) =>
        row(
          v.id,
          {
            服务商: v.name,
            联系人: v.person,
            电话: mask(v.phone),
            承接类别: v.kinds.join('、'),
            服务范围: v.zones.join('、'),
            状态: v.update ? '资料待审' : v.approved ? '已授权' : '未授权',
            资质: v.cert,
            补交资料: v.update?.info || '',
          },
          ['编辑', ...(v.update ? ['通过资料', '驳回资料'] : []), v.approved ? '停用' : '启用'],
          v.update?.files,
        ),
      )
    case 'notices':
      return d.notices.map((n) => {
        const live = !n.status || n.status === '已发布'
        return row(
          n.id,
          {
            标题: n.title,
            发布范围: n.zone || '全县',
            更新时间: n.time,
            状态: n.status || '已发布',
            公告正文: n.text,
          },
          live ? ['编辑', '撤回'] : ['编辑', '发布', '删除'],
        )
      })
    case 'messages':
      return d.messages.map((m) =>
        row(m.id, {
          消息标题: m.title,
          类型: m.type,
          接收人: name(m.receiver),
          时间: m.time,
          状态: m.read ? '已读' : '未读',
          消息内容: m.text,
          关联页面: m.path,
        }),
      )
    case 'audit':
      return d.audit.map((a) =>
        row(a.id, { 时间: a.time, 操作人: a.by, 操作: a.action, 业务编号: a.object, 流水号: a.id }),
      )
    case 'accounts':
      return [
        row('admin', {
          账号: 'admin',
          姓名: '总管理员',
          角色: '总管理员',
          范围: '元阳县',
          使用端: 'PC 管理后台',
          权限: '全县业务与配置',
        }),
        ...d.users
          .filter((u) => u.role !== '群众')
          .map((u) =>
            row(
              u.id,
              {
                账号: u.id,
                姓名: u.name,
                角色: u.role,
                范围: u.zone,
                使用端: '微信小程序',
                权限: u.role === '维修服务商' ? '本单位获派工单' : '辖区维护、核查及服务',
              },
              u.role === '维修服务商' ? [] : ['调整辖区'],
            ),
          ),
      ]
    case 'townStats':
    case 'estateStats': {
      const field = key === 'townStats' ? 'town' : 'estate',
        v = scope(d, '总管理员')
      return [...new Set(d.assets.map((a) => a[field]))].map((id) => {
        const assets = d.assets.filter((a) => a[field] === id),
          m = metrics({ ...v, assets }, '', month, now)
        return row(id, {
          [field === 'town' ? '乡镇' : '小区']: id,
          资产: String(m.total),
          在租: String(assets.filter((a) => !a.disabled && a.state !== '空置').length),
          停用: String(assets.filter((a) => a.disabled).length),
          空置: String(assets.filter((a) => !a.disabled && a.state === '空置').length),
          应收: money(m.due),
          实收: money(m.received),
          欠费: money(m.debt),
          收缴率: m.ratio,
          工单: String(m.repair),
          完成率: m.finish,
          访客: String(m.requests),
          核验: String(m.checks),
          商铺: String(assets.filter((a) => a.type === '商铺').length),
          园区: String(assets.filter((a) => a.type === '园区').length),
          逾期账单: String(m.late),
          异常核验: String(m.errors),
          催缴记录: String(m.notes),
          催缴销项: String(m.closed),
          接单率: m.accept,
          平均处理时长: m.hours,
          群众评价: m.rate,
        })
      })
    }
    case 'performance':
      return d.vendors.map((v) => {
        const jobs = d.jobs.filter((j) => j.provider === v.id && j.history[0].time.startsWith(month)),
          done = jobs.filter((j) => j.rating)
        return row(v.id, {
          维修单位: v.name,
          现有工单: String(jobs.length),
          待接单: String(jobs.filter((j) => j.stage === '待接单').length),
          处理中: String(jobs.filter((j) => j.stage === '处理中').length),
          已完成: String(done.length),
          完成率: percent(done.length, jobs.length),
          平均评分: done.length
            ? (done.reduce((s, j) => s + j.rating, 0) / done.length).toFixed(1) + ' 星'
            : '暂无评价',
        })
      })
    default:
      return []
  }
}
