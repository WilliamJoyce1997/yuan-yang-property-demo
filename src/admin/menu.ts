export const labels: Record<string, string> = {
  dashboard: '首页',
  towns: '乡镇管理',
  communities: '社区管理',
  estates: '小区管理',
  buildings: '楼栋管理',
  assets: '房屋管理',
  leases: '租赁信息',
  events: '同步记录',
  issues: '异常复核',
  people: '住户列表',
  bindings: '房屋绑定',
  rules: '收费规则',
  bills: '账单管理',
  unpaid: '待缴账单',
  paid: '已缴账单',
  debt: '欠费管理',
  reminders: '催缴记录',
  payments: '收款与对账',
  visits: '访客预约',
  logs: '通行记录',
  jobs: '报修工单',
  vendors: '维修服务商',
  ratings: '服务评价',
  notices: '物业公告',
  messages: '消息记录',
  townStats: '乡镇统计',
  estateStats: '小区统计',
  performance: '服务履约',
  accounts: '账号与权限',
  audit: '操作日志',
}
export const groups: [string, string[]][] = [
  ['首页', ['dashboard']],
  [
    '组织与资产',
    ['towns', 'communities', 'estates', 'buildings', 'assets', 'leases', 'events', 'issues'],
  ],
  ['住户管理', ['people', 'bindings']],
  ['物业收费', ['rules', 'bills', 'unpaid', 'paid', 'debt', 'reminders', 'payments']],
  ['访客通行', ['visits', 'logs']],
  ['维修服务', ['jobs', 'vendors', 'ratings']],
  ['公告消息', ['notices', 'messages']],
  ['运营统计', ['townStats', 'estateStats', 'performance']],
  ['系统管理', ['accounts', 'audit']],
]
export const prefix = 'yy-property-admin-'
export const signedIn = () => localStorage.getItem(prefix + 'session') === 'admin'
export const repo = 'https://github.com/WilliamJoyce1997/yuan-yang-property-demo'
export const brand = '元阳县物业收费管理平台'
export const path = (key: string) => '/admin/' + key
export const loginPassword = () => localStorage.getItem(prefix + 'password') || '123456'
