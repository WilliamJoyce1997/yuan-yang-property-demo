import { directory, headOf, repairKinds, grantState } from '../mock/grid'
import { comparison, delayed, responseTime, processing } from './indicators'
import { byId, cycleMonths } from '../shared/domain'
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
  grids: ['新增网格'],
  staff: ['新增人员'],
  devices: ['新增设备'],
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
  const { grids, devices } = directory(d)
  const posted = new Set(
    d.payments.filter((p) => !p.refunded && p.channel?.startsWith('线下')).flatMap((p) => p.ids),
  )
  const ownership = (a: DB['assets'][number]) => {
    const g = byId(grids, a.grid || '')
    return {
      网格: g?.name || '未划网',
      乡镇: a.town,
      负责人: headOf(d, a.town)?.name || '待配置',
      协管: g?.assistant || '未分配',
      社区: a.community,
      小区: a.estate,
      楼栋: a.building || '独立资产',
      物业类型: a.type,
      资产编号: a.id,
    }
  }
  const tree = orgs(d),
    asset = (id: string) => requireId(d.assets, id),
    name = (id: string) => d.users.find((x) => x.id === id)?.name || id,
    place = (id: string) => ({
      房屋: address(asset(id)),
      ...ownership(asset(id)),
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
    case 'grids':
      return grids.map((g) => {
        const a = d.assets.filter((a) => a.grid === g.id)
        return row(
          g.id,
          {
            网格: g.name,
            网格编号: g.id,
            乡镇: g.town,
            社区: g.community,
            负责人: g.lead,
            协管: g.assistant,
            状态: g.active ? '启用' : '停用',
            管理范围: g.note,
            联系电话: g.phone,
            ...comparison(d, a, month, now),
          },
          ['编辑', ...(g.active ? ['协管授权', '停用'] : ['启用'])],
        )
      })
    case 'gridStats':
      return grids.map((g) =>
        row(g.id, {
          网格: g.name,
          乡镇: g.town,
          负责人: g.lead,
          ...comparison(
            d,
            d.assets.filter((a) => a.grid === g.id),
            month,
            now,
          ),
        }),
      )
    case 'allocation':
      return d.assets.map((a) =>
        row(
          a.id,
          {
            资产编号: a.id,
            房屋: address(a),
            网格: ownership(a).网格,
            乡镇: a.town,
            物业类型: a.type,
            责任人: name(a.owner),
            状态: a.disabled ? '停用' : a.grid ? '已划网' : '未划网',
            楼栋: a.building || '独立资产',
            社区: a.community,
            小区: a.estate,
            负责人: ownership(a).负责人,
          },
          a.disabled ? [] : ['划网'],
          [],
          d.changes
            ?.filter((x) => x.target === a.id)
            .map((x) => x.time + ' · ' + x.before + ' → ' + x.after + ' · ' + x.note),
        ),
      )
    case 'leaders':
      return tree
        .filter((o) => o.kind === 'towns')
        .map((o) => {
          const u = headOf(d, o.name),
            gs = grids.filter((g) => g.town === o.name && g.active)
          return row(
            o.id,
            {
              乡镇: o.name,
              负责人: u?.name || '待配置',
              联系电话: u?.phone || '',
              网格数量: String(gs.length),
              资产数量: String(d.assets.filter((a) => a.town === o.name).length),
              状态: u ? '已配置' : '待交接',
              管理范围: gs.map((g) => g.name).join('、'),
            },
            ['责任交接'],
            [],
            d.changes
              ?.filter((x) => x.kind === '责任交接' && x.target === o.name)
              .map((x) => x.time + ' · ' + x.before + ' → ' + x.after + ' · ' + x.note),
          )
        })
    case 'staff':
      return d.users
        .filter((u) => ['社区管理员', '乡镇管理员'].includes(u.role))
        .map((u) =>
          row(
            u.id,
            {
              姓名: u.name,
              角色: u.role,
              辖区: u.zone || '待分配',
              联系电话: u.phone,
              协管网格: grids
                .filter((g) => g.members.includes(u.id))
                .map((g) => g.name)
                .join('、'),
              状态: u.disabled ? '停用' : '启用',
              人员编号: u.id,
            },
            [
              '编辑',
              ...(u.role === '社区管理员' && !u.disabled ? ['调整辖区'] : []),
              u.disabled ? '启用' : '停用',
            ],
          ),
        )
    case 'changes':
      return (d.changes || []).map((x) =>
        row(x.id, {
          变更时间: x.time,
          类型: x.kind,
          关联对象: x.target,
          变更前: x.before,
          变更后: x.after,
          说明: x.note,
          经办人: '总管理员',
        }),
      )
    case 'devices':
      return devices.map((u) =>
        row(
          u.id,
          {
            设备名称: u.name,
            门区: u.gate,
            网格: u.grids.map((id) => byId(grids, id)?.name).join('、'),
            乡镇: u.town,
            状态: u.disabled ? '停用' : u.state,
            最近通信: u.last,
            设备编号: u.id,
            设备类型: u.kind || '',
            设备厂商: u.maker || '',
            型号: u.model || '',
            小区: u.estate,
            位置: u.location,
            支持凭证: u.methods.join('、'),
            故障记录: d.issues
              .filter((i) => i.device === u.id)
              .map((i) => i.id + ' ' + i.state)
              .join('、'),
          },
          u.disabled ? ['编辑', '启用'] : ['模拟状态', '登记故障', '编辑', '停用'],
          [],
          d.grants
            ?.filter((x) => x.device === u.id)
            .map((x) => x.time + ' · ' + x.visit + ' · ' + x.result),
        ),
      )
    case 'grants':
      return (d.grants || []).map((x, index) => {
        const v = requireId(d.visits, x.visit)
        return row('HZ' + index, {
          回执时间: x.time,
          预约编号: x.visit,
          设备编号: x.device,
          门区: v.gate,
          状态: x.result,
          通行方式: v.method,
          ...place(v.a),
        })
      })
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

                来源: '租赁事件模拟数据',
                ...ownership(a),
              }
            : {
                ...ownership(a),
                责任关系: a.relation,
                租赁期限: a.lease,
                房屋: address(a),
                类型: a.type,
                责任人: name(a.owner),
                建筑面积: a.area + ' ㎡',
                计费面积: a.base + ' ㎡',
                状态: a.disabled ? '已停用' : a.state,

                外部编号: a.external,
                备注: a.note,
              },
          key === 'assets'
            ? ['编辑', a.disabled ? '启用' : '停用', ...(a.disabled ? [] : ['划网'])]
            : a.type === '公租房' && !a.disabled
              ? ['模拟同步']
              : [],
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
      return d.issues.map((i) => {
        const handler =
          i.handler === 'admin' ? '县级总管理员' : name(i.handler || '') || ownership(asset(i.a)).负责人
        const actions =
          i.job || i.state === '已解决'
            ? []
            : i.state === '已上报县级'
              ? ['县级受理', '退回补充']
              : [
                  '转交属地',
                  '协调督办',
                  ...(repairKinds[i.category || ''] ? ['转维修'] : []),
                  '确认销项',
                ]
        return row(
          i.id,
          {
            问题类别: i.category || '数据异常',
            问题描述: i.reason,
            紧急程度: i.urgency || '普通',
            处理人: handler,
            状态: i.state,
            上报时间: i.time,
            问题编号: i.id,
            来源: i.device ? '门禁设备' : i.source || '模拟数据同步',
            上报人: i.author || '系统记录',
            处理意见: i.reply,
            关联工单: i.job || '',
            设备编号: i.device || '',
            ...place(i.a),
            房屋: i.location || address(asset(i.a)),
          },
          actions,
          i.photos,
          i.trail?.map((h) => h.time + ' · ' + h.by + ' · ' + h.action + '　' + h.note),
        )
      })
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
              网格: [...new Set(homes.map((a) => ownership(a).网格))].join('、'),
              乡镇: [...new Set(homes.map((a) => a.town))].join('、'),
              负责人: [...new Set(homes.map((a) => ownership(a).负责人))].join('、'),
              物业类型: [...new Set(homes.map((a) => a.type))].join('、'),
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
          计费周期: t.cycle || '月',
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
              ...ownership(asset(b.a)),
              计费周期: b.rule.cycle || '月',
              催缴次数: String(d.reminders.filter((r) => r.bill === b.id).length),
              计费快照:
                b.rule.base +
                ' ㎡ × ' +
                b.rule.rate +
                ' 元/㎡ × ' +
                b.rule.factor +
                ' × ' +
                cycleMonths(b.rule.cycle) +
                ' 个月 · ' +
                b.rule.version,
              实收: money(b.paid ? b.amount : 0),
              核销时间: b.paid,
              收款类别: b.paid ? (posted.has(b.id) ? '线下' : '线上') : '',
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
            账期: [...new Set(d.bills.filter((b) => p.ids.includes(b.id)).map((b) => b.month))].join(
              '、',
            ),
            退款时间: p.refunded || '',
            ...ownership(asset(p.a)),
            收款人: p.collector || '',
            凭据编号: p.receipt || '',
            收款备注: p.remark || '',
            收款类别: p.channel?.startsWith('线下') ? '线下' : '线上',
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
          经办人: r.operator || r.by,
          ...ownership(asset(r.a)),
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
            ...ownership(asset(v.a)),
            设备编号: v.device || '',
            授权: state === '已过期' ? state : grantState(v),
            签发: v.code ? '已生成' : '未签发',
          },
          state === '待审核'
            ? ['通过预约', '拒绝预约']
            : ['生效及可核验', '已授权待生效', '异常'].includes(state)
              ? [...(state === '异常' ? ['重试授权'] : []), '模拟核验', '撤销预约']
              : v.code
                ? ['模拟核验']
                : [],
        )
      })
    case 'logs':
      return d.logs.map((l) =>
        row(l.id, {
          预约编号: l.visit,
          门区: l.gate,
          核验时间: l.time,
          状态: l.result,
          记录编号: l.id,
          设备编号: l.device || '',
          ...place(l.a),
        }),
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
                  房屋: j.location || address(asset(j.a)),
                  ...ownership(asset(j.a)),
                  服务商: provider,
                  评价: j.rating + ' 星',
                  意见: j.comment,
                  完成时间: j.history.at(-1)!.time,
                }
              : {
                  工单编号: j.id,
                  房屋: j.location || address(asset(j.a)),
                  ...ownership(asset(j.a)),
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
                  来源: j.issue
                    ? byId(d.issues, j.issue)?.device
                      ? '门禁设备故障'
                      : byId(d.issues, j.issue)?.source === '总管理员'
                        ? '县级转单'
                        : '网格巡查转单'
                    : '群众报修',
                  问题编号: j.issue || '',
                  时效: delayed(j, now) ? '已超预计时间' : '正常',
                },
            j.stage === '待确认' && j.issue ? ['管理确认'] : actions[j.stage],
            Array.from(
              new Set([
                ...j.photos,
                ...j.before,
                ...j.after,
                ...j.history.flatMap((h) => h.proof || []),
              ]),
            ),
            j.history.map(
              (h) =>
                h.time + ' · ' + (h.operator || h.by) + ' · ' + h.action + ' → ' + h.to + '　' + h.note,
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
            在办工单: String(d.jobs.filter((j) => j.provider === v.id && j.stage !== '已完成').length),
            历史工单: String(d.jobs.filter((j) => j.provider === v.id).length),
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
        row(a.id, {
          时间: a.time,
          操作人: a.operator || a.by,
          角色: a.by,
          操作: a.action,
          业务编号: a.object,
          流水号: a.id,
        }),
      )
    case 'accounts':
      return [
        row('admin', {
          账号: 'admin',
          状态: '启用',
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
                范围: u.zone || '待交接',
                状态:
                  u.disabled ||
                  (u.role === '维修服务商' && !d.vendors.find((v) => v.id === u.id)?.approved)
                    ? '停用'
                    : '启用',
                使用端: '微信小程序',
                权限: u.role === '维修服务商' ? '本单位获派工单' : '辖区维护、核查及服务',
              },
              u.role === '社区管理员' && !u.disabled ? ['调整辖区'] : [],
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
          负责人: headOf(d, assets[0].town)?.name || '待配置',
          在租: String(assets.filter((a) => !a.disabled && a.state !== '空置').length),
          停用: String(assets.filter((a) => a.disabled).length),
          空置: String(assets.filter((a) => !a.disabled && a.state === '空置').length),
          应收: money(m.due),
          实收: money(m.received),
          欠费: money(m.debt),
          收缴率: m.ratio,
          ...Object.fromEntries(
            Object.entries(comparison(d, assets, month, now)).filter(
              ([k]) => !['空置', '资产'].includes(k),
            ),
          ),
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
          rated = jobs.filter((j) => j.rating),
          done = jobs.filter((j) => j.stage === '已完成')
        return row(v.id, {
          维修单位: v.name,
          待审核: String(jobs.filter((j) => j.stage === '待审核').length),
          待确认: String(jobs.filter((j) => j.stage === '待确认').length),
          现有工单: String(jobs.length),
          待接单: String(jobs.filter((j) => j.stage === '待接单').length),
          处理中: String(jobs.filter((j) => j.stage === '处理中').length),
          已完成: String(done.length),
          完成率: percent(done.length, jobs.length),
          超时: String(jobs.filter((j) => delayed(j, now)).length),
          平均响应: responseTime(jobs),
          平均处理: processing(jobs),
          平均评分: rated.length
            ? (rated.reduce((s, j) => s + j.rating, 0) / rated.length).toFixed(1) + ' 星'
            : '暂无评价',
        })
      })
    default:
      return []
  }
}
