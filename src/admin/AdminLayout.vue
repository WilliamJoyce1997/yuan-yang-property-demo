<script setup lang="ts">
import { computed, ref, watch, onUnmounted, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  PanelsTopLeft,
  Network,
  ClipboardList,
  Building2,
  UsersRound,
  WalletCards,
  ScanLine,
  Wrench,
  Megaphone,
  ChartNoAxesCombined,
  Settings,
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Github,
  BookOpen,
  CircleHelp,
  Maximize,
  Minimize,
  ALargeSmall,
  RotateCw,
  X,
  House,
  LogOut,
  UserRound,
  LockKeyhole,
  Undo2,
  Landmark,
} from 'lucide-vue-next'
import { brand, repo, prefix, groups, labels, path, loginPassword, signedIn } from './menu'
import { useApp } from '../stores/app'
import { records } from './records'
import Dashboard from './Dashboard.vue'
import Ledger from './Ledger.vue'
import './admin.css'
const icons = [
  PanelsTopLeft,
  Network,
  ClipboardList,
  Building2,
  UsersRound,
  WalletCards,
  ScanLine,
  Wrench,
  Megaphone,
  ChartNoAxesCombined,
  Settings,
]
const route = useRoute(),
  router = useRouter(),
  s = useApp()
const section = computed(() => String(route.params.section)),
  current = computed(() => groups.findIndex((g) => g[1].includes(section.value)))
const version = ref(0),
  tabs = ref(['dashboard']),
  open = ref(-1),
  compact = ref(innerWidth < 1030),
  popup = ref(''),
  modal = ref(''),
  font = ref(Number(localStorage.getItem(prefix + 'size')) || 14),
  full = ref(!!document.fullscreenElement),
  query = ref(''),
  err = ref(''),
  old = ref(''),
  pwd = ref(''),
  repeat = ref('')
const tick = setInterval(() => (s.now = Date.now()), 15000)
function update() {
  full.value = !!document.fullscreenElement
}
function sync(e: StorageEvent) {
  if (e.key === prefix + 'session' && !signedIn()) router.replace('/admin/login')
}
function escape(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    modal.value = ''
    popup.value = ''
  }
}
document.addEventListener('fullscreenchange', update)
window.addEventListener('storage', sync)
window.addEventListener('keydown', escape)
onUnmounted(() => {
  clearInterval(tick)
  document.removeEventListener('fullscreenchange', update)
  window.removeEventListener('storage', sync)
  window.removeEventListener('keydown', escape)
})
watch(
  section,
  (k) => {
    if (!labels[k]) return
    if (!tabs.value.includes(k)) tabs.value.push(k)
    open.value = current.value
    popup.value = ''
    nextTick(() =>
      document
        .querySelector('.pc-tabs .selected')
        ?.scrollIntoView({ block: 'nearest', inline: 'nearest' }),
    )
  },
  { immediate: true },
)
function nav(k: string) {
  router.push(path(k))
  if (innerWidth < 800) compact.value = true
}
function closeTab(k: string) {
  const index = tabs.value.indexOf(k)
  tabs.value.splice(index, 1)
  if (k === section.value) nav(tabs.value[index - 1])
}
function show(title: string) {
  popup.value = ''
  query.value = err.value = old.value = pwd.value = repeat.value = ''
  modal.value = title
  nextTick(() => document.querySelector<HTMLInputElement>('.pc-modal input')?.focus())
}
const results = computed(() => {
  const q = query.value.trim().toLowerCase()
  const list = Object.keys(labels)
    .filter((k) => labels[k].includes(q) || groups.find((g) => g[1].includes(k))?.[0].includes(q))
    .map((k) => ({ k, label: labels[k], id: '' }))
  if (q)
    for (const k of [
      'assets',
      'people',
      'bills',
      'jobs',
      'visits',
      'vendors',
      'notices',
      'payments',
      'grids',
      'leaders',
      'devices',
      'issues',
    ]) {
      for (const r of records(s.adminData, k)) {
        const info = Object.values(r.data).join(' · ')
        if ((r.id + ' ' + info).toLowerCase().includes(q))
          list.push({ k, id: r.id, label: labels[k] + '　' + info })
      }
    }
  return list
})
async function submit() {
  if (modal.value === '修改密码') {
    if (old.value !== loginPassword() || pwd.value.length < 6 || pwd.value !== repeat.value) {
      err.value = '请核对原密码，两次新密码须一致且至少 6 位'
      return
    }
    localStorage.setItem(prefix + 'password', pwd.value)
    s.say('演示密码已更新')
  }
  if (modal.value === '恢复初始演示数据') {
    await s.reset()
    version.value++
    nav('dashboard')
  }
  modal.value = ''
}
function jump(r: { k: string; id: string }) {
  modal.value = ''
  const target = { path: path(r.k), query: r.id ? { id: r.id } : {} }
  if (router.resolve(target).fullPath === route.fullPath) version.value++
  else router.push(target)
}
function logout() {
  localStorage.removeItem(prefix + 'session')
  router.replace('/admin/login')
}
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    s.say('浏览器未允许全屏，请使用 F11')
  }
}
function size(v: number) {
  font.value = v
  localStorage.setItem(prefix + 'size', String(v))
}
function refresh() {
  version.value++
  s.now = Date.now()
  s.say('页面已刷新')
}
</script>
<template>
  <div class="pc" :style="{ fontSize: font + 'px' }" :class="{ compact }" @click="popup = ''">
    <aside>
      <div class="pc-logo" :title="brand">
        <span><Building2 :size="23" /></span><strong>元阳物业管理</strong>
      </div>
      <div class="pc-menu">
        <template v-for="([title, keys], i) in groups" :key="title">
          <button
            :title="title"
            :class="{ active: i === current }"
            @click="
              i === 0 ? nav('dashboard') : ((open = compact || open !== i ? i : -1), (compact = false))
            "
          >
            <component :is="icons[i]" :size="19" /><span>{{ title }}</span
            ><ChevronDown
              v-if="i"
              :size="14"
              :style="{ transform: open === i ? 'rotate(180deg)' : '' }"
            />
          </button>
          <div v-if="i && open === i && !compact" class="sub">
            <button v-for="k in keys" :key="k" :class="{ here: section === k }" @click="nav(k)">
              {{ labels[k] }}
            </button>
          </div></template
        >
      </div>
      <div class="pc-foot"><Landmark :size="16" /><span>元阳县 · 总管理员</span></div>
    </aside>
    <div class="pc-body">
      <div class="bar">
        <button title="折叠菜单" @click="compact = !compact">
          <component :is="compact ? PanelLeftOpen : PanelLeftClose" :size="20" />
        </button>
        <div class="crumb">
          <button @click="nav('dashboard')">首页</button
          ><template v-if="current > 0"
            ><ChevronRight :size="14" />{{ groups[current][0] }}<ChevronRight :size="14" /><b>{{
              labels[section]
            }}</b></template
          >
        </div>
        <div class="tools">
          <button title="全局搜索" @click="show('全局搜索')"><Search /></button>
          <a :href="repo" target="_blank" rel="noopener" title="源码地址"><Github /></a>
          <a :href="repo + '/blob/main/README.md'" target="_blank" rel="noopener" title="文档地址"
            ><BookOpen
          /></a>
          <button title="帮助" @click="show('操作说明')"><CircleHelp /></button>
          <button title="全屏" @click="fullscreen">
            <component :is="full ? Minimize : Maximize" />
          </button>
          <div class="dropdown">
            <button title="字体大小" @click.stop="popup = popup === 'font' ? '' : 'font'">
              <ALargeSmall />
            </button>
            <div v-if="popup === 'font'" class="drop">
              <button v-for="(v, i) in [13, 14, 16]" :class="{ blue: font === v }" @click="size(v)">
                {{ ['小号', '中号', '大号'][i] }}
              </button>
            </div>
          </div>
          <div class="dropdown">
            <button class="avatar" title="用户菜单" @click.stop="popup = popup === 'user' ? '' : 'user'">
              <img src="/avatar.png" alt="" /><span>总管理员</span><ChevronDown :size="14" />
            </button>
            <div v-if="popup === 'user'" class="drop">
              <button @click="show('个人信息')"><UserRound />个人信息</button
              ><button @click="show('修改密码')"><LockKeyhole />修改密码</button
              ><button @click="show('恢复初始演示数据')"><Undo2 />恢复初始演示数据</button
              ><button @click="logout"><LogOut />退出登录</button>
            </div>
          </div>
        </div>
      </div>
      <div class="pc-tabs">
        <div v-for="k in tabs" :key="k" :class="{ selected: section === k }">
          <button @click="nav(k)"><House v-if="k === 'dashboard'" :size="13" />{{ labels[k] }}</button
          ><button v-if="k !== 'dashboard'" title="关闭页签" @click="closeTab(k)">
            <X :size="13" />
          </button>
        </div>
      </div>
      <div class="workspace">
        <div class="pc-head">
          <div>
            <small v-if="!current">{{ brand }}</small>
            <h1>{{ current ? labels[section] : '运营统计' }}</h1>
          </div>
          <button class="btn" @click="refresh"><RotateCw :size="15" />刷新</button>
        </div>
        <Dashboard
          v-if="['dashboard', 'analysis'].includes(section)"
          :analysis="section === 'analysis'"
          :key="route.fullPath + version"
        />
        <Ledger v-else :key="route.fullPath + version" :section="section" />
      </div>
    </div>
    <div v-if="modal" class="pc-overlay" @click.self="modal = ''">
      <form class="pc-modal" role="dialog" @submit.prevent="submit">
        <h2>
          {{ modal }}<button type="button" @click="modal = ''"><X /></button>
        </h2>
        <template v-if="modal === '全局搜索'">
          <input
            v-model="query"
            placeholder="搜索菜单、房号、姓名、账单或工单编号"
            @keydown.enter.prevent
          />
          <div class="matches">
            <button type="button" v-for="r in results" @click="jump(r)">
              {{ r.label }}
            </button>
            <p v-if="!results.length">未找到匹配项</p>
          </div></template
        >
        <template v-else>
          <div v-if="modal === '修改密码'" class="fields">
            <p>仅供演示，密码保存在本机，请勿使用真实密码。</p>
            <input type="password" v-model="old" placeholder="原密码" /><input
              type="password"
              v-model="pwd"
              placeholder="新密码"
            /><input type="password" v-model="repeat" placeholder="确认新密码" />
          </div>
          <p v-else-if="modal === '恢复初始演示数据'">
            将重置本浏览器同站点的 PC
            和移动端全部演示业务记录及上传图片，操作无法撤销。演示密码及显示偏好保留。
          </p>
          <p v-else-if="modal === '个人信息'">
            账号　admin<br />角色　总管理员<br />管理范围　元阳县全县<br />数据环境　本地模拟数据
          </p>
          <div v-else>
            <p>
              从网格管理查看责任人、资产及工单。管理人员先建档，再通过责任交接或协管授权分配权限。点击表头排序，在详情中核查业务资料。待核查账单须先复核再收款。
            </p>
            <p>
              同一浏览器可在<a href="#/login" target="_blank">移动端</a
              >发起预约和报修。后台审核后，切换至对应身份继续操作。两端共享本机数据，保存后另一标签会同步更新。
            </p>
            <p>仅使用虚构资料，所有收款、对账和门禁核验均为模拟。</p>
          </div>
          <p class="bad" v-if="err">{{ err }}</p>
          <div class="pc-actions">
            <button type="button" class="btn" @click="modal = ''">取消</button
            ><button class="btn primary">确认</button>
          </div>
        </template>
      </form>
    </div>
    <div class="pc-toast" role="status" v-if="s.toast">{{ s.toast }}</div>
  </div>
</template>
