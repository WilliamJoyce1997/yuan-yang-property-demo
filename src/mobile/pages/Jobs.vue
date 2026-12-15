<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useApp } from '../../stores/app'
import { go } from '../../router'
import { byId, day, roles, kinds, steps } from '../../shared/domain'

import Icon from '../components/Icon.vue'

import Tag from '../components/Tag.vue'
import Banner from '../components/Banner.vue'
import Tabs from '../components/Tabs.vue'
import GridPicker from '../components/GridPicker.vue'
import { useGrid } from '../grid'
const { part, url, gridOf } = useGrid()
const s = useApp(),
  route = useRoute(),
  page = route.name
const work = page === 'provider',
  tab = ref(work ? '待接单' : '全部'),
  zone = ref(''),
  jobs = computed(() =>
    part.value.jobs.filter(
      (j) =>
        (tab.value === '全部' ||
          j.stage === tab.value ||
          (tab.value === '今日完成' &&
            j.stage === '已完成' &&
            j.history.at(-1)?.time.startsWith(day()))) &&
        (!zone.value || byId(s.v.assets, j.a)?.community === zone.value),
    ),
  )
</script>
<template>
  <Banner :sub="s.v.provider ? '工单处理 · 快速响应' : '维修服务 · 进度跟踪'" /><GridPicker />
  <section v-if="work" class="row">
    <button
      class="metric"
      v-for="(x, i) in ['待接单', '处理中', '今日完成']"
      :class="['blue', 'orange', 'green'][i]"
      @click="tab = x"
    >
      <Icon :name="['ClipboardCheck', 'Wrench', 'CalendarCheck'][i]" :size="24" /><small>{{ x }}</small
      ><b>{{
        s.v.jobs.filter((j) =>
          i === 2 ? j.stage === '已完成' && j.history.at(-1)?.time.startsWith(day()) : j.stage === x,
        ).length
      }}</b>
    </button>
  </section>
  <div class="pad" v-if="s.role === roles[2]">
    <select v-model="zone">
      <option value="">全部社区</option>
      <option v-for="x in new Set(part.assets.map((a) => a.community))">{{ x }}</option>
    </select>
  </div>
  <Tabs
    v-model="tab"
    :items="work ? ['待接单', '处理中', '已完成', '待审核', '待确认', '今日完成'] : ['全部', ...steps]"
  />
  <section v-for="j in jobs" :key="j.id">
    <button class="line" @click="go(url('/job/' + j.id))">
      <i class="tile green"
        ><Icon :name="['Droplet', 'DoorOpen', 'Building2', 'LayoutGrid'][kinds.indexOf(j.kind)]" /></i
      ><span
        ><b>{{ j.kind }}</b
        ><small
          >{{ j.id }}<br />{{ j.location || s.addr(j.a)
          }}<template v-if="!s.v.resident"
            ><br />{{ j.issue ? '管理巡查' : '群众报修' }} · {{ gridOf(j.a)?.name }}</template
          ></small
        >
        <p>{{ j.description }}</p>
        <small>{{ j.history[0].time }}</small></span
      >
      <div class="stack">
        <Tag :text="j.stage" /><span class="primary mini">{{
          s.v.provider && j.stage === '待接单' ? '立即接单' : '查看详情'
        }}</span>
      </div>
    </button>
  </section>
  <div class="empty" v-if="!jobs.length">暂无相关工单</div>
  <button class="card blue" v-if="s.v.provider" @click="go('/vendor')">服务商资料与资质</button>
  <div v-if="s.v.resident" class="dock">
    <button class="primary" @click="go('/repair')">在线报修</button>
  </div>
</template>
<style scoped>
.line {
  padding: 2px 0;
}
.line .stack {
  border-left: 1px solid var(--line);
  padding-left: 10px;
}
.line p {
  margin: 2px 0;
  line-height: 1.45;
}
.line .mini {
  border-radius: 8px;
}
.metric {
  display: grid;
  grid-template-columns: auto auto;
  column-gap: 7px;
}
.metric svg {
  grid-row: 1/3;
}
.metric b {
  line-height: 1.1;
}
@media (max-width: 359px) {
  .metric {
    display: flex;
  }
}
</style>
