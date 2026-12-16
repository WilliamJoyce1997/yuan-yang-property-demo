<script setup lang="ts">
import { useApp } from './stores/app'
import { home, router } from './router'
import { watch, watchEffect, computed } from 'vue'
import { useRoute } from 'vue-router'
import Mobile from './mobile/App.vue'
import mobileCSS from './mobile/style.css?inline'
const route = useRoute(),
  pc = computed(() => route.path.startsWith('/admin/'))
const app = useApp()
watch(
  () => app.externalRevision,
  () => {
    if (!pc.value && app.logged && !app.validAccount && route.path !== '/login') {
      app.say('管理职责已变更，请重新选择身份')
      router.replace('/login')
      return
    }
    const entity = route.meta.entity as
      'bills' | 'assets' | 'visits' | 'messages' | 'jobs' | 'notices' | 'grids' | 'devices' | undefined
    if (
      !pc.value &&
      ((entity && !app.v[entity].some((x) => x.id === route.params.id)) ||
        (route.query.grid && !app.v.grids.some((g) => g.id === route.query.grid)))
    ) {
      app.say('该记录已更新或不再可见')
      router.replace(home())
    }
  },
)
const style = document.createElement('style')
document.head.append(style)
watchEffect(() => {
  style.textContent = pc.value ? '' : mobileCSS
  document.title = pc.value ? '元阳县物业收费管理平台' : '元阳物业服务'
})
</script>
<template><RouterView v-if="pc" /><Mobile v-else-if="route.matched.length" /></template>
