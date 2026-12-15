import {
  type DB,
  type Job,
  type Stage,
  type Visit,
  stamp,
  day,
  charge,
  credential,
  roles,
  kinds,
  steps,
} from '../shared/domain'
import { completeSnapshot } from './grid'
export const version = 1
export function seed(now = Date.now()): DB {
  const h = 3600000,
    ago = (hours: number) => stamp(now - h * hours)
  const d: DB = {
    version,
    updated: stamp(now),
    current: 'A01',
    review: false,
    users: [],
    assets: [],
    bindings: [],
    events: [],
    issues: [],
    bills: [],
    payments: [],
    reminders: [],
    visits: [],
    logs: [],
    jobs: [],
    vendors: [],
    notices: [],
    messages: [],
    audit: [],
  }
  const communities = ['云景社区', '禾田社区', '青松社区', '月湾社区']
  const town = '云梯镇'
  roles.forEach((role, i) =>
    d.users.push({
      id: ['U1', 'C1', 'T1', 'P1'][i],
      name: ['微信用户', '小云', '小何', '李师傅'][i],
      phone: '1380000000' + i,
      role,
      zone: ['本人', communities[0], town, '云梯维修服务中心'][i],
    }),
  )
  d.vendors = [
    {
      id: 'P1',
      name: '云梯维修服务中心',
      person: '李师傅',
      phone: '13800000003',
      zones: communities.slice(0, 3),
      kinds,
      cert: '维修服务资质 · 示例 A01',
      approved: true,
    },
    {
      id: 'P2',
      name: '山泉水电维修队',
      person: '赵师傅',
      phone: '13800000004',
      zones: [communities[0]],
      kinds: [kinds[0]],
      cert: '水电资质 · 示例 B02',
      approved: true,
    },
  ]
  for (let i = 0; i < 18; i++) {
    const id = 'A' + String(i + 1).padStart(2, '0'),
      zone = i < 8 ? 0 : i < 12 ? 1 : i < 16 ? 2 : 3,
      community = communities[zone]
    const owner = i < 3 ? 'U1' : 'R' + i
    if (i >= 3)
      d.users.push({
        id: owner,
        name: [
          '小林',
          '周女士',
          '杨先生',
          '陈女士',
          '钱先生',
          '林女士',
          '高先生',
          '罗女士',
          '马先生',
          '许女士',
          '曾先生',
          '潘女士',
          '冯先生',
          '吴女士',
          '孙先生',
        ][i - 3],
        phone: '1390000' + String(i).padStart(4, '0'),
        role: '群众',
        zone: '本人',
      })
    const type = i === 1 || i === 11 ? '商铺' : i === 2 || i === 13 ? '园区' : '公租房'
    const state = i % 5 === 4 ? '空置' : i % 5 === 3 ? '已出租' : '已入住'
    const base = i === 0 ? 84 : type === '商铺' ? 80 : type === '园区' ? 280 : 55 + i
    const a = {
      id,
      community,
      town: zone === 3 ? '月河乡' : town,
      estate: i === 2 ? '云创园区' : ['云景小区', '禾田家园', '青松苑', '月湾家园'][zone],
      building: type === '公租房' ? 2 + (i % 4) + '栋' : '',
      room:
        i === 0
          ? '302室'
          : type === '商铺'
            ? '商铺A-' + (11 + i)
            : type === '园区'
              ? 'B区' + i + '号'
              : 500 + i + '室',
      type,
      state,
      base,
      area: base + (i % 2) * 2,
      owner,
      relation:
        state === '空置'
          ? '产权单位联系人'
          : type === '公租房'
            ? '租客'
            : type === '商铺'
              ? '商户'
              : '园区单位代表',
      lease:
        state === '空置' ? '无有效租期' : day(now - 365 * 24 * h) + ' 至 ' + day(now + 365 * 24 * h),
      external: 'DEMO-' + id,
      note: '',
    }
    d.assets.push(a)
    if (i !== 2) d.bindings.push({ id: 'BD' + i, a: id, user: owner, state: '已绑定' })
    d.events.push({
      id: 'EV' + i,
      a: id,
      time: ago(i + 1),
      result: i === 4 ? '租期重叠，未覆盖原档案' : '状态变更已同步',
    })
    if (i === 4 || i === 10)
      d.issues.push({
        id: 'EX' + i,
        category: i === 4 ? '租赁数据异常' : '物业资产信息异常',
        a: id,
        time: ago(i + 1),
        reason: i === 4 ? '租期重叠，请核对来源事件 EV4' : '计费面积与台账有差异',
        state: '待复核',
        reply: '',
      })
    for (let j = 0; j < 3; j++) {
      const dt = new Date(now)
      dt.setDate(1)
      dt.setMonth(dt.getMonth() - j)
      const month = day(+dt).slice(0, 7),
        rule = {
          version: 'DEMO-01',
          base,
          rate: type === '商铺' ? 4 : type === '园区' ? 1.5 : 2,
          factor: state === '空置' ? 0.6 : 1,
          state,
          cycle: '月',
        }
      const bill = {
        id: 'WY' + month.replace('-', '') + id,
        a: id,
        user: owner,
        month,
        created: month + '-01',
        due: day(+new Date(dt.getFullYear(), dt.getMonth() + 1, 0)),
        rule,
        amount: charge(rule),
        paid: j === 2 || i % 3 === 2 || (j === 1 && i % 2 === 1) ? month + '-01 00:00' : '',
        hold: i === 6 && j === 1 ? '支付待核查' : '',
      }
      d.bills.push(bill)
      if (bill.paid)
        d.payments.push({
          id: 'ZF' + bill.id,
          a: id,
          ids: [bill.id],
          user: owner,
          time: bill.paid,
          amount: bill.amount,
        })
    }
  }
  const states: Stage[] = [
    '处理中',
    '待接单',
    '待接单',
    '待受理',
    '待派发',
    '已完成',
    '待确认',
    '待审核',
    '处理中',
    '已完成',
    '待受理',
  ]
  states.forEach((stage, i) => {
    const asset = d.assets[[0, 3, 5, 0, 6, 1, 0, 3, 8, 12, 17][i]],
      n = steps.indexOf(stage)
    const job: Job = {
      id: 'BX' + String(10001 + i),
      a: asset.id,
      user: asset.owner,
      kind: kinds[n >= 4 ? 0 : [0, 0, 2, 1, 3][i % 5]],
      description:
        n >= 4
          ? '厨房水管渗水'
          : [
              '卫生间水龙头持续漏水，影响正常使用。',
              '厨房水管接口渗水，请上门检修。',
              '楼道照明损坏，夜间照明不足。',
              '入户门锁松动，关门时有异响。',
              '地漏堵塞，排水缓慢。',
            ][i % 5],
      photos: i === 0 ? ['tap.png', 'pipe.png'] : [],
      name: d.users.find((u) => u.id === asset.owner)!.name,
      phone: d.users.find((u) => u.id === asset.owner)!.phone,
      appointment: stamp(now + (n === 6 ? -3 : 2) * h),
      provider: n >= 2 ? 'P1' : '',
      stage,
      eta: n >= 3 ? stamp(now + (n >= 4 ? -3 : 1) * h) : '',
      before: [],
      after: n >= 4 ? [i === 5 ? 'pipe.png' : 'tap.png'] : [],
      result: n >= 4 ? '已更换部件，现场检查通过。' : '',
      rating: n === 6 ? 5 : 0,
      comment: n === 6 ? '服务及时' : '',
      history: steps.slice(0, n + 1).map((to, k) => ({
        from: k ? steps[k - 1] : '',
        to,
        time: ago(9 + i - k),
        action: ['已提交', '已受理', '已派单', '已接单', '提交完工', '审核通过', '确认完成'][k],
        note: [
          '群众已提交报修申请',
          '社区已核对现场信息',
          '已派给云梯维修服务中心',
          '李师傅已接单',
          '维修结果已提交',
          '管理员通过完工审核',
          '群众确认已解决',
        ][k],
        by: roles[[0, 1, 1, 3, 3, 1, 0][k]],
      })),
    }
    d.jobs.push(job)
  })
  ;(['已授权', '待审核', '已授权', '已撤销', '已使用', '异常', '已授权'] as const).forEach(
    (status, i) => {
      const a = d.assets[[0, 0, 1, 3, 0, 5, 0][i]]
      const v: Visit = {
        id: 'FK' + i,
        user: a.owner,
        a: a.id,
        name: ['张先生', '林女士', '王女士', '周先生', '小吴', '刘女士', '李先生'][i],
        phone: '13800001234',
        num: 1,
        start: now + (i === 6 ? 1 : -3) * h,
        end: now + (i === 2 ? -1 : 3) * h,
        time: ago(4),
        reason: '亲友来访',
        method: i % 2 ? '随机密码' : '二维码通行',
        status,
        gate: a.estate + '南门',
        code: status === '待审核' ? '' : credential(i % 2 ? '随机密码' : '二维码通行'),
      }
      d.visits.push(v)
      if (i === 4 || i === 5)
        d.logs.push({
          id: 'JL' + i,
          a: a.id,
          visit: v.id,
          gate: v.gate,
          result: i === 4 ? '核验通过' : '通信异常',
          time: ago(1),
        })
    },
  )
  d.notices = [
    {
      id: 'N1',
      title: '物业服务通知',
      text: '本周将开展公共区域照明巡检。发现故障可在便民服务中提交报修，注明楼栋和位置。',
      time: ago(22),
      zone: '',
    },
    {
      id: 'N2',
      title: '关于线上物业缴费功能的使用说明',
      text: '在物业缴费页面选择房屋和账期，核对面积与计费快照后进行模拟支付。结果可在缴费记录中查询。',
      time: ago(60),
      zone: communities[0],
    },
  ]
  d.messages = [
    ['缴费提醒', '物业缴费提醒', '您有待缴物业费，请及时查看。', '/bill/' + d.bills[1].id],
    ['报修消息', '报修进度通知', '您的工单已由维修人员接单。', '/job/BX10001'],
    ['通知公告', '物业服务通知', '公共区域照明巡检安排', '/notice/N1'],
    ['访客消息', '访客通行提醒', '临时通行凭证已签发。', '/pass/FK0'],
    ['系统消息', '系统消息', '您绑定的房屋信息已更新。', '/assets'],
  ].map(([type, title, text, path], i) => ({
    id: 'M' + i,
    type,
    title,
    text,
    path,
    receiver: 'U1',
    time: ago(i * 6 + 1),
    read: i > 1,
    a: i === 2 ? '' : 'A01',
  }))
  return completeSnapshot(d)
}
