<script setup lang="ts">
import { useApp } from '../../stores/app'
import Banner from '../components/Banner.vue'
import Menu from '../components/Menu.vue'
import { adminMenu, serviceGroups } from '../menus'
const s = useApp()
</script>
<template>
  <Banner class="wide" sub="便民服务一站办 · 物业生活更省心" /><template v-if="s.v.resident"
    ><section v-for="[title, items] in serviceGroups" :key="title">
      <h3>{{ title }}</h3>
      <Menu :items="items" /></section></template
  ><template v-else
    ><section>
      <h3>辖区服务</h3>
      <Menu :items="adminMenu" />
    </section>
    <section>
      <h3>业务协同</h3>
      <Menu
        :items="[
          ['UserRoundCheck', '绑定核验', '处理绑定申请', '/bindings'],
          ['TriangleAlert', '异常复核', '查看同步异常', '/issues', 'orange'],
        ]"
      /></section
  ></template>
</template>
<style scoped>
.wide {
  min-height: 89px;
}
</style>
