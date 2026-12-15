<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRoute } from 'vue-router'
import { go } from '../../router'
import { useApp } from '../../stores/app'
import { byId, mask, money } from '../../shared/domain'
import { summary, subset } from '../grid'
import Icon from '../components/Icon.vue'
import Banner from '../components/Banner.vue'
import Tag from '../components/Tag.vue'
import Menu from '../components/Menu.vue'
const s = useApp(),
  route = useRoute(),
  id = String(route.params.id || ''),
  g = computed(() => byId(s.v.grids, id))
const search = ref(''),
  zone = ref(''),
  mode = ref('全部')
const list = computed(() =>
  s.v.grids
    .map((grid) => ({
      grid,
      m: summary(s.v, grid.id, s.now),
      sites: [...new Set(subset(s.v, grid.id).assets.map((a) => a.estate))].join('、'),
    }))
    .filter(
      ({ grid, m, sites }) =>
        (!zone.value || zone.value === grid.community) &&
        [grid.id, grid.name, grid.lead, grid.assistant, sites].join(' ').includes(search.value.trim()) &&
        (mode.value === '全部' ||
          (mode.value === '有欠费' ? m.debt : mode.value === '待处理' ? m.pending + m.open : m.faults)),
    ),
)
const m = computed(() => summary(s.v, id, s.now))
const sub = computed(() => subset(s.v, id))
const link = (p: string) => p + '?grid=' + id
</script>
<template>
  <Banner :sub="s.v.me.zone + ' · 网格管理'" />
  <template v-if="!id">
    <section class="stack">
      <h3>
        责任网格<small>已授权 {{ s.v.grids.length }} 个</small>
      </h3>
      <input v-model="search" placeholder="搜索编号、网格、小区或负责人" />
      <div class="row">
        <select v-model="zone" aria-label="社区">
          <option value="">全部社区</option>
          <option v-for="z in new Set(s.v.grids.map((x) => x.community))">{{ z }}</option></select
        ><select v-model="mode" aria-label="网格筛选">
          <option v-for="t in ['全部', '有欠费', '待处理', '设备异常']">{{ t }}</option>
        </select>
      </div>
    </section>
    <section v-for="{ grid, m: stat, sites } in list" :key="grid.id">
      <button class="line" @click="go('/grid/' + grid.id)">
        <i class="tile green"><Icon name="MapPinned" /></i
        ><span
          ><b>{{ grid.name }}</b
          ><small>{{ grid.id }} · {{ grid.community }}</small></span
        ><Tag :text="grid.active ? '在管' : '停用'" /><Icon name="ChevronRight" />
      </button>
      <small>{{ sites }}　负责人 {{ grid.lead }} · 协同 {{ grid.assistant }}</small>
      <div class="facts split">
        <button @click="go('/assets?grid=' + grid.id)">
          资产<b>{{ stat.total }} 处</b></button
        ><button @click="go('/collect?grid=' + grid.id)">
          逾期欠费<b class="orange">{{ money(stat.debt) }}</b></button
        ><button @click="go('/jobs?grid=' + grid.id)">
          在办工单<b>{{ stat.open }} 笔</b>
        </button>
      </div>
      <button class="line" @click="go('/grid/' + grid.id)">
        <span>待处理问题 {{ stat.pending }} · 异常设备 {{ stat.faults }}</span
        ><b class="blue">查看网格</b>
      </button>
    </section>
    <div class="empty" v-if="!list.length">未找到符合条件的网格</div>
  </template>
  <template v-else-if="g">
    <section class="watermark">
      <h3>
        {{ g.name }}<small>{{ g.id }} · {{ g.active ? '在管' : '停用' }}</small>
      </h3>
      <p>县级国资公司 / {{ g.town }} / {{ g.community }}</p>
      <b>乡镇负责人 {{ g.lead }}　{{ mask(g.phone) }}</b>
      <p>协同管理　{{ g.assistant }}</p>
      <small>{{ [...new Set(sub.assets.map((a) => a.estate))].join('、') }} · {{ g.note }}</small>
    </section>
    <section>
      <h3>
        物业资产<small>{{ m.people }} 名收费对象</small>
      </h3>
      <div class="facts">
        <button
          v-for="[k, n] in [
            ['公租房', m.homesCount],
            ['商铺', m.shops],
            ['园区', m.parks],
          ]"
          @click="go(link('/assets') + '&type=' + k)"
        >
          {{ k }}<b>{{ n }} 处</b>
        </button>
      </div>
      <button class="line split" @click="go(link('/assets'))">
        <span>全部房源 · 已入住 {{ m.occupied }} / 空置 {{ m.empty }}</span
        ><Icon name="ChevronRight" />
      </button>
      <button class="line" @click="go(link('/people'))">
        <span>住户与收费责任</span><Icon name="ChevronRight" />
      </button>
    </section>
    <section>
      <h3>
        物业费收缴<small>全部账期 · {{ m.ratio }}</small>
      </h3>
      <div class="facts">
        <button
          v-for="[k, n] in [
            ['应收', m.due],
            ['实收', m.received],
            ['待缴', m.due - m.received],
          ]"
          @click="
            go(link('/fees') + '&status=' + (k === '实收' ? '已缴' : k === '待缴' ? '待缴' : '全部'))
          "
        >
          {{ k }}<b>{{ money(+n) }}</b>
        </button>
      </div>
      <button class="line split" @click="go(link('/collect'))">
        <span>逾期欠费 · {{ m.late }} 笔</span><b class="orange">{{ money(m.debt) }}</b
        ><Icon name="ChevronRight" />
      </button>
      <button class="line" @click="go(link('/receipts'))">
        <span>缴费与催缴记录</span><Icon name="ChevronRight" />
      </button>
    </section>
    <section>
      <h3>网格事务</h3>
      <Menu
        :items="[
          ['TriangleAlert', '问题台账', m.pending + ' 项待处理', link('/issues'), 'orange'],
          ['PenLine', '问题上报', '主动登记', link('/report'), 'green'],
          ['Wrench', '维修工单', m.open + ' 笔在办', link('/jobs')],
          ['QrCode', '访客通行', m.requests + ' 次申请', link('/visits'), 'green'],
          ['DoorOpen', '门禁设备', m.faults + ' 台异常', link('/devices')],
          ['ChartColumn', '运营统计', m.checks + ' 次核验', link('/stats'), 'green'],
        ]"
      />
    </section>
  </template>
</template>
<style scoped>
.facts {
  background: #f3f8fc;
  display: grid;
  grid-template-columns: 1fr 1.3fr 1fr;
  padding: 12px 0;
  border-radius: 12px;
}
.facts button {
  font-size: 12px;
  display: grid;
  color: #52637a;
  gap: 5px;
  min-width: 0;
}
.facts b {
  font-size: clamp(12px, 3.5vw, 15px);
  color: #087e73;
}
.facts .orange {
  color: #df7406;
}
.line {
  font-size: 14px;
}
.line b {
  font-size: 15px;
}
</style>
