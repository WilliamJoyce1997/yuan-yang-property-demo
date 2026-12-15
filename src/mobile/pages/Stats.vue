<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useApp } from '../../stores/app'

import { day, stamp, money } from '../../shared/domain'
import { metrics } from '../../mock/scope'

import Banner from '../components/Banner.vue'

import GridPicker from '../components/GridPicker.vue'
import { useGrid } from '../grid'
const { part } = useGrid()
const s = useApp(),
  route = useRoute()
const zone = ref(String(route.query.zone || '')),
  month = ref(''),
  m = computed(() => metrics(part.value, zone.value, month.value, s.now))
const groups = computed(() => {
  const x = m.value
  return {
    '资产档案 · 当前': [
      '总数 ' + x.total,
      '出租 ' + x.rented,
      '空置 ' + x.empty,
      '完整率 ' + x.complete,
      '待核查 ' + x.issues,
    ],
    物业收费: [
      '应收 ' + money(x.due),
      '核销实收 ' + money(x.received),
      '欠费 ' + money(x.debt),
      '逾期 ' + x.late + ' 笔',
      '催缴记录 ' + x.notes,
      '已销项 ' + x.closed,
    ],
    访客通行: ['申请 ' + x.requests, '核验 ' + x.checks, '异常 ' + x.errors],
    工单履约: [
      '工单 ' + x.repair,
      '未完成 ' + x.open,
      '接单率 ' + x.accept,
      '完成率 ' + x.finish,
      '平均用时 ' + x.hours,
      '平均评价 ' + x.rate,
    ],
  }
})
</script>
<template>
  <Banner :sub="s.v.me.zone + ' · 运营分析'" />
  <GridPicker />
  <section>
    <div class="row">
      <select v-model="zone">
        <option value="">本辖区全部</option>
        <option v-for="z in new Set(part.assets.map((a) => a.community))">{{ z }}</option></select
      ><select v-model="month">
        <option value="">全部月份</option>
        <option
          v-for="x in new Set([
            day().slice(0, 7),
            ...part.bills.map((b) => b.month),
            ...part.jobs.map((j) => j.history[0].time.slice(0, 7)),
            ...part.visits.map((v) => v.time.slice(0, 7)),
            ...part.logs.map((l) => l.time.slice(0, 7)),
          ])"
        >
          {{ x }}
        </option>
      </select>
    </div>
    <p>截至 {{ stamp(s.now) }} · 同账期实收 / 应收</p>
    <div class="between">
      <b>物业费收缴率</b>
      <h2 class="green">{{ m.ratio }}</h2>
    </div>
    <div style="height: 9px; background: #edf4f7; border-radius: 9px; overflow: hidden">
      <div :style="{ width: m.due ? m.ratio : '0', height: '100%', background: '#00b184' }" />
    </div>
  </section>
  <section v-for="(items, title) in groups">
    <h3>{{ title }}</h3>
    <div class="tiles">
      <span v-for="x in items" class="panel">{{ x }}</span>
    </div>
  </section>
  <div class="tip">
    按账单所属月份汇总，欠费只含过期未缴，催缴按关联账单统计。访客申请与核验分别按发生月统计。工单按提交月分组，接单率为接单次数除以派单次数（含改派），完成率按已完成单数除以同批工单总数。平均用时取提交至群众或管理人员确认的已完成样本。资产完整率按房号、关联人、外部编号及两项面积齐备计算。
  </div>
</template>
<style scoped>
.tiles {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 7px;
}
</style>
