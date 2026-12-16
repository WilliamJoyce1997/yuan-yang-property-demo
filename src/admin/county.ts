import { type DB, type DeviceState, check, uid, requireId, byId, stamp } from '../shared/domain'
import { directory, headOf, linkRepair, track } from '../mock/grid'
import { execute } from '../mock/actions'
import { orgs, trail, type Fields } from './records'

export function countyAction(d: DB, key: string, action: string, id: string, f: Fields) {
  const time = stamp(),
    { grids, devices } = directory(d)
  const change = (kind: string, target: string, before: string, after: string, note: string) => {
    d.changes!.unshift({ id: uid('BG'), time, kind, target, before, after, note })
  }
  const who = (ids: string[]) =>
    ids.map((i) => requireId(d.users, i).name + ' ' + i).join('、') || '未分配'
  let result = '操作成功'
  if (key === 'grids') {
    const g = byId(d.areas!, id)
    if (action === '新增网格' || action === '编辑') {
      check(
        !f.网格名称.includes('、') &&
          f.网格名称 !== '未划网' &&
          f.网格名称.length <= 32 &&
          !d.areas!.some((x) => x.id !== id && x.name === f.网格名称),
        '网格名称重复或超过 32 字',
      )
      if (g) {
        change('网格编辑', id, g.name, f.网格名称, f.管理范围)
        g.name = f.网格名称
        g.note = f.管理范围
      } else {
        const [town, community] = trail(orgs(d), f.管理区域)
        check(headOf(d, town.name), '请先配置乡镇负责人')
        id = uid('WG-')
        d.areas!.push({
          id,
          name: f.网格名称,
          town: town.name,
          community: community.name,
          note: f.管理范围,
          active: true,
        })
        d.gridMembers![id] = []
        change('新增网格', id, '', f.网格名称, f.管理范围)
      }
    } else if (g && action === '协管授权') {
      const old = d.gridMembers![id] || [],
        next = f.协管人员?.split('、').filter(Boolean) || []
      change('协管授权', id, who(old), who(next), f.变更说明)
      d.gridMembers![id] = [...new Set(next)]
    } else if (g) {
      check(!d.assets.some((a) => a.grid === id), '请先调整网格内的资产和在办事项')
      g.active = action === '启用'
      change('网格状态', id, g.active ? '停用' : '启用', action, g.name)
    }
  } else if (action === '批量划网' || action === '划网') {
    const target = requireId(grids, f.目标网格)
    const ids = [...new Set(id.split(','))]
    const assets = ids.map((x) => requireId(d.assets, x))
    check(
      assets.every(
        (a) =>
          !a.disabled && target.active && a.town === target.town && a.community === target.community,
      ),
      '只能调整同一管理区域的在用资产',
    )
    const moves = assets.filter((a) => a.grid !== target.id)
    check(moves.length, '所选资产已在该网格')
    for (const a of moves) {
      check(
        !d.jobs.some((j) => j.a === a.id && j.stage !== '已完成') &&
          !d.issues.some((i) => i.a === a.id && i.state !== '已解决'),
        '请先完成 ' + a.id + ' 的在办工单或问题',
      )
      change('资产划网', a.id, a.grid || '未划网', target.id, f.调整原因)
      a.grid = target.id
    }
    result = '已调整 ' + moves.length + ' 处资产'
  } else if (key === 'leaders') {
    const zone = requireId(orgs(d), id).name
    const old = headOf(d, zone),
      next = requireId(d.users, f.接任人)
    check(!next.disabled && !next.zone && next.role === '乡镇管理员', '接任人员不可用')
    change('责任交接', zone, old ? who([old.id]) : '待配置', who([next.id]), f.交接说明)
    if (old) old.zone = ''
    next.zone = zone
    for (const i of d.issues)
      if (i.handler === old?.id && old && i.state !== '已解决') i.handler = next.id
  } else if (key === 'staff' || key === 'accounts') {
    const u = byId(d.users, id)
    if (action === '新增人员' || action === '编辑') {
      check(!d.users.some((x) => x.id !== id && x.phone === f.联系电话), '联系电话重复')
      if (u) {
        change('人员变更', id, u.name, f.姓名, '更新资料')
        u.name = f.姓名
        u.phone = f.联系电话
      } else {
        const role = f.岗位 === '社区管理员' ? '社区管理员' : '乡镇管理员'
        check(role !== '社区管理员' || f.协管社区, '请指定协管社区')
        id = uid(role === '社区管理员' ? 'C' : 'T')
        d.users.push({
          id,
          role,
          name: f.姓名,
          phone: f.联系电话,
          zone: role === '社区管理员' ? f.协管社区 : '',
        })
      }
    } else if (u) {
      if (action === '调整辖区') {
        check(u.role === '社区管理员' && !u.disabled, '乡镇岗位请使用负责人交接')
        const newZone = f.管理范围
        check(newZone !== u.zone, '请选择其他辖区')
        change('调整辖区', id, u.zone, newZone, '原协管授权解除，新辖区授予在用网格')
        u.zone = newZone
        for (const g of grids) {
          const members = (d.gridMembers![g.id] || []).filter((x) => x !== id)
          if (g.community === newZone && g.active) members.push(id)
          d.gridMembers![g.id] = members
        }
      } else {
        check(!(u.role === '乡镇管理员' && u.zone), '请先完成乡镇负责人交接')
        change('人员状态', id, u.disabled ? '停用' : '启用', action, u.name)
        u.disabled = action === '停用'
        if (u.disabled)
          for (const list of Object.values(d.gridMembers!))
            if (list.includes(id)) list.splice(list.indexOf(id), 1)
      }
    }
  } else if (key === 'issues') {
    const i = requireId(d.issues, id),
      a = requireId(d.assets, i.a)
    check(!i.job && i.state !== '已解决', '关联工单须验收后销项')
    if (action === '转维修') {
      const j = linkRepair(
        i,
        '总管理员',
        { id: 'admin', name: '县级调度', phone: '13800000009' },
        uid('BX'),
        time,
      )
      d.jobs.unshift(j)
      result = '已转工单 ' + j.id
    } else {
      i.reply = f.处理意见 || '县级已接收'
      if (action === '县级受理') {
        i.state = '县级处理中'
        i.handler = 'admin'
      }
      if (action === '退回补充') {
        i.state = '待乡镇处理'
        i.handler = headOf(d, a.town)?.id
      }
      if (action === '转交属地') {
        i.handler = f.处理人
        i.state = requireId(d.users, i.handler).role === '社区管理员' ? '待复核' : '待乡镇处理'
      }
      if (action === '确认销项') {
        i.state = '已解决'
        i.handler = 'admin'
      }
      track(
        i,
        '总管理员',
        time,
        action,
        i.reply + (action === '转交属地' ? ' · ' + who([f.处理人]) : ''),
      )
    }
    const g = byId(grids, a.grid || '')
    for (const u of d.users.filter(
      (u) => !u.disabled && (g?.members.includes(u.id) || u.id === headOf(d, a.town)?.id),
    )) {
      d.messages.unshift({
        id: uid('M'),
        type: '系统消息',
        receiver: u.id,
        title: '网格问题 · ' + action,
        text: i.reason + ' · ' + (i.job || i.reply),
        path: '/issues?id=' + i.id,
        a: a.id,
        time,
        read: false,
      })
    }
  } else if (key === 'devices') {
    const dev = byId(devices, id),
      unit = byId(d.terminals!, id)
    if (action === '模拟状态' && dev) {
      change('设备状态', id, dev.state, f.运行状态, dev.gate)
      return execute(d, '总管理员', { op: '设备状态', id, state: f.运行状态 as DeviceState })
    }
    if (action === '登记故障' && dev) {
      check(
        !d.issues.some((i) => i.device === id && i.state !== '已解决'),
        '此设备已有在办故障，请在问题管理中跟踪',
      )
      const a = d.assets.find((x) => x.grid === f.责任网格 && x.estate === dev.estate)
      check(a)
      return execute(d, '总管理员', {
        op: '问题登记',
        data: {
          a: a.id,
          category: '门禁设备故障',
          urgency: '紧急',
          location: dev.estate + ' · ' + dev.location,
          reason: f.故障描述,
          photos: [],
          device: id,
        },
      })
    }
    const live = d.visits.some(
      (v) => v.device === id && v.end > Date.now() && ['待审核', '已授权', '异常'].includes(v.status),
    )
    if (action === '新增设备' || action === '编辑') {
      check(!devices.some((x) => x.id !== id && x.gate === f.门区名称), '门区已关联其他设备')
      const methods = f.支持凭证.split('、') as ('二维码通行' | '随机密码')[]
      check(
        !live || (unit && unit.gate === f.门区名称 && unit.methods.join('、') === f.支持凭证),
        '存在有效预约，不能变更门区或方式',
      )
      const data = {
        name: f.设备名称,
        gate: f.门区名称,
        location: f.安装位置,
        methods,
        kind: f.设备类型,
        maker: f.厂商,
        model: f.型号,
      }
      if (unit) Object.assign(unit, data)
      else {
        id = uid('MJ-')
        const site = d.assets.find((x) => x.estate === f.小区或园区)!
        d.terminals!.push({ ...data, id, town: site.town, estate: site.estate })
        ;(d.equipment ??= {})[id] = { state: '离线', last: '暂无通信' }
      }
    } else if (unit) {
      check(!live, '请先处理仍有效的预约和授权')
      unit.disabled = action === '停用'
    }
  } else if (action === '模拟同步') {
    const a = requireId(d.assets, id)
    check(!d.events.some((e) => e.id === f.事件编号), '事件已处理')
    check(a.type === '公租房' && !a.disabled)
    const prev = a.owner
    if (prev !== f.收费对象) {
      check(
        !d.jobs.some((j) => j.a === id && j.stage !== '已完成') &&
          !d.bills.some((b) => b.a === id && !b.paid),
        '换户前需处理原住户未结账单和在办工单',
      )
      check(
        !d.visits.some(
          (v) => v.a === id && v.end > Date.now() && ['异常', '待审核', '已授权'].includes(v.status),
        ),
        '换户前需处理原有效预约',
      )
      for (const b of d.bindings.filter((b) => b.a === id))
        if (['已绑定', '待核验'].includes(b.state)) b.state = '已解除'
    }
    const before = a.state + ' · ' + prev
    a.owner = f.收费对象
    a.state = f.变更状态
    a.lease = f.责任期间
    a.relation = a.state === '空置' ? '产权单位联系人' : '租客'
    a.external ||= 'DEMO-' + id
    d.events.unshift({
      id: f.事件编号,
      time,
      a: id,
      result: '模拟同步 · ' + before + ' → ' + a.state + ' · ' + a.owner,
    })
  } else throw Error('不支持的管理操作')
  d.audit.unshift({ id: uid(), time, action, by: '总管理员', object: id })
  d.updated = time
  return { d, id, result }
}
