import { createRouter, createWebHashHistory } from 'vue-router'
import { useApp } from './stores/app'
import { roles } from './shared/domain'
import { labels, signedIn } from './admin/menu'
const pages = import.meta.glob('./mobile/pages/*.vue')
const definitions: [string, string, string, string?, string?][] = [
  ['login', 'Login', '元阳物业服务', '0123'],
  ['home', 'Home', '元阳物业服务', '0'],
  ['services', 'Services', '便民服务', '012'],
  ['me', 'Me', '我的'],
  ['settings', 'Info', '设置'],
  ['profile', 'Info', '个人资料'],
  ['faq', 'Info', '常见问题'],
  ['help', 'Info', '联系客服'],
  ['messages', 'Messages', '消息中心'],
  ['message/:id', 'Messages', '消息详情', '0123', 'messages'],
  ['news', 'Messages', '物业公告'],
  ['notice/:id', 'Messages', '公告详情', '0123', 'notices'],
  ['assets', 'Assets', '我的房屋', '012'],
  ['people', 'Assets', '住户管理', '12'],
  ['asset/:id', 'Assets', '房屋详情', '012', 'assets'],
  ['bindings', 'Assets', '房屋绑定管理', '012'],
  ['grids', 'Grids', '网格管理', '12'],
  ['grid/:id', 'Grids', '网格详情', '12', 'grids'],
  ['report', 'Report', '问题上报', '12'],
  ['devices', 'Devices', '门禁设备', '12'],
  ['device/:id', 'Devices', '设备详情', '12', 'devices'],
  ['receipts', 'Receipts', '收缴台账', '12'],
  ['issues', 'Issues', '问题台账', '12'],
  ['bills', 'Bills', '物业缴费', '0'],
  ['payments', 'Bills', '缴费记录', '0'],
  ['bill/:id', 'Bill', '账单详情', '012', 'bills'],
  ['fees', 'Fees', '缴费管理', '12'],
  ['collect', 'Fees', '催缴处理', '12'],
  ['invite', 'Invite', '访客通行', '0'],
  ['visits', 'Visits', '访客记录', '012'],
  ['pass/:id', 'Pass', '通行凭证', '012', 'visits'],
  ['logs', 'Visits', '通行记录', '012'],
  ['verify', 'Visits', '模拟核验', '12'],
  ['repair', 'Repair', '在线报修', '0'],
  ['jobs', 'Jobs', '我的报修', '0123'],
  ['job/:id', 'Job', '报修详情', '0123', 'jobs'],
  ['desk', 'Desk', '工作台', '1'],
  ['town', 'Town', '乡镇工作台', '2'],
  ['stats', 'Stats', '数据统计', '12'],
  ['provider', 'Jobs', '维修工单', '3'],
  ['vendor', 'Vendor', '服务商资料', '3'],
]
export const home = () => ['/home', '/desk', '/town', '/provider'][roles.indexOf(useApp().role)]
export const router = createRouter({
  history: createWebHashHistory(),
  scrollBehavior: (_, __, pos) => pos || { top: 0 },
  routes: [
    { path: '/admin', redirect: '/admin/dashboard' },
    { path: '/admin/login', component: () => import('./admin/Login.vue') },
    { path: '/admin/:section', component: () => import('./admin/AdminLayout.vue') },

    ...definitions.map(([path, file, title, allowed = '0123', entity]) => ({
      path: '/' + path,
      name: path.split('/')[0],
      component: pages['./mobile/pages/' + file + '.vue'],
      meta: { title, allowed, entity },
    })),
    { path: '/:pathMatch(.*)*', redirect: '/login' },
  ],
})
router.beforeEach((to) => {
  if (to.path === '/admin/login') return true
  if (to.path.startsWith('/admin/')) {
    if (!signedIn()) return '/admin/login'
    return Object.hasOwn(labels, String(to.params.section)) || '/admin/dashboard'
  }
  const s = useApp()
  if (to.path === '/login') return true
  if (!s.logged || !s.validAccount) return '/login'
  const e = to.meta.entity as
    'bills' | 'assets' | 'visits' | 'messages' | 'jobs' | 'notices' | 'grids' | 'devices' | undefined
  if (
    !(to.meta.allowed as string).includes(String(roles.indexOf(s.role))) ||
    (to.query.grid && (!s.v.admin || !s.v.grids.some((g) => g.id === to.query.grid))) ||
    (e && !s.v[e].some((x) => x.id === to.params.id))
  ) {
    s.say('当前身份无权查看该记录')
    return home()
  }
  return true
})
router.onError(() => useApp().say('页面加载失败，请刷新重试'))
export const go = (path: string) => router.push(path)
