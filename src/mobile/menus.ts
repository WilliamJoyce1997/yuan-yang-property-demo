export const serviceGroups: [string, string[][]][] = [
  [
    '物业服务',
    [
      ['Wallet', '物业缴费', '查账及在线缴费', '/bills'],
      ['FileText', '缴费记录', '查看历史缴费', '/payments', 'green'],
      ['Megaphone', '物业公告', '查看最新通知', '/news'],
    ],
  ],
  [
    '门禁通行',
    [
      ['QrCode', '访客通行', '生成通行凭证', '/invite', 'green'],
      ['CalendarDays', '通行记录', '访客通行记录', '/logs'],
    ],
  ],
  [
    '维修服务',
    [
      ['Wrench', '在线报修', '提交报修申请', '/repair'],
      ['ClipboardCheck', '我的报修', '查看维修进度', '/jobs', 'green'],
    ],
  ],
  [
    '其他服务',
    [
      ['House', '我的房屋', '查看绑定房屋', '/assets', 'green'],
      ['CircleHelp', '常见问题', '查看操作指引', '/faq'],
    ],
  ],
]
export const adminMenu = [
  ['MapPinned', '网格管理', '责任范围', '/grids', 'green'],
  ['PenLine', '问题上报', '登记巡查', '/report'],
  ['ListChecks', '问题台账', '核查协调', '/issues', 'orange'],
  ['DoorOpen', '门禁设备', '状态与故障', '/devices', 'green'],
  ['House', '房屋管理', '房屋信息维护', '/assets'],
  ['Users', '住户管理', '住户与绑定', '/people', 'green'],
  ['Coins', '缴费管理', '账单查询', '/fees'],
  ['FileText', '催缴处理', '欠费跟进', '/collect', 'orange'],
  ['QrCode', '访客管理', '审核与核验', '/visits', 'green'],
  ['Wrench', '报修处理', '派单与审核', '/jobs'],
  ['Megaphone', '公告查看', '物业通知', '/news', 'purple'],
  ['ChartColumn', '数据统计', '运营分析', '/stats', 'green'],
]
