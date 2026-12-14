<script setup lang="ts">
import { computed, onUnmounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useApp } from '../stores/app'
import { router, home, go } from '../router'
import Icon from './components/Icon.vue'
const s = useApp(),
  route = useRoute()
watch(
  () => route.fullPath,
  () => (s.prompt = undefined),
)
const tick = setInterval(() => (s.now = Date.now()), 10000)
onUnmounted(() => clearInterval(tick))
const nav = computed(() => [
  ['House', '首页', home()],
  s.v.provider ? ['ClipboardCheck', '工单', '/jobs'] : ['LayoutGrid', '服务', '/services'],
  ['Bell', '消息', '/messages'],
  ['UserRound', '我的', '/me'],
])
const root = computed(() => nav.value.some((x) => x[2] === route.path))
const login = computed(() => route.path === '/login')
const title = computed(() =>
  s.v.admin
    ? (
        {
          assets: '房屋管理',
          jobs: '报修处理',
          visits: '访客管理',
          pass: '访客详情',
          services: '管理服务',
        } as Record<string, string>
      )[String(route.name)] || route.meta.title
    : s.v.provider && route.name === 'jobs'
      ? '全部工单'
      : route.meta.title,
)
function back() {
  if (history.state?.back && history.state.back !== '/login') router.back()
  else router.replace(home())
}
function confirm() {
  const p = s.prompt
  s.prompt = undefined
  p?.ok()
}
</script>
<template>
  <main :class="{ login, root }">
    <header>
      <button v-if="!root && (!login || s.logged)" aria-label="返回" @click="back">
        <Icon name="ChevronLeft" :size="25" /></button
      >{{ title }}
      <div class="capsule">
        <button aria-label="更多" @click="login ? s.say('纯前端演示，请选择身份') : go('/settings')">
          <span></span></button
        ><button aria-label="切换身份" @click="login ? s.say('请选择下方身份卡片') : go('/login')">
          <i />
        </button>
      </div>
    </header>
    <RouterView :key="route.fullPath + '-' + s.role" />
    <nav v-if="root && !login">
      <button
        v-for="[icon, label, path] in nav"
        :key="label"
        :class="{ active: route.path === path }"
        @click="router.replace(path)"
      >
        <Icon :name="icon" :size="23" />{{ label
        }}<em v-if="path === '/messages' && s.v.messages.some((m) => !m.read)" />
      </button>
    </nav>
    <div v-if="s.prompt" class="veil" @click.self="s.prompt = undefined">
      <section role="dialog">
        <h3>请确认</h3>
        <p>{{ s.prompt.text }}</p>
        <div class="row">
          <button class="outline" @click="s.prompt = undefined">取消</button
          ><button class="primary" @click="confirm">确认</button>
        </div>
      </section>
    </div>
    <div v-if="s.toast" role="status" class="toast">{{ s.toast }}</div>
  </main>
</template>
