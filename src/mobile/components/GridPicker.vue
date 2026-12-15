<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import { useApp } from '../../stores/app'
import Icon from './Icon.vue'
const s = useApp(),
  route = useRoute(),
  router = useRouter()
function choose(e: Event) {
  const grid = (e.target as HTMLSelectElement).value
  router.replace({
    path: route.path,
    query: {
      ...route.query,
      grid: grid || undefined,
      id: undefined,
      device: undefined,
      zone: undefined,
    },
  })
}
</script>
<template>
  <div class="picker" v-if="s.v.admin">
    <Icon name="MapPinned" class="green" :size="18" /><b>{{ s.v.me.zone }}</b
    ><select aria-label="管理网格" :value="route.query.grid || ''" @change="choose">
      <option value="">全部授权网格</option>
      <option v-for="g in s.v.grids" :value="g.id">{{ g.name }}</option>
    </select>
  </div>
</template>
<style scoped>
.picker {
  display: flex;
  align-items: center;
  gap: 7px;
  background: #fff;
  margin: 10px;
  border-radius: 12px;
  padding: 9px 12px;
  font-size: 14px;
}
.picker select {
  flex: 1;
  text-align: right;
  padding: 8px;
}
</style>
