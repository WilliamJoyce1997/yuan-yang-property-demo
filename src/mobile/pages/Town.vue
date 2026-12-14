<script setup lang="ts">
import { computed, ref } from 'vue'

import { useApp } from '../../stores/app'
import { go } from '../../router'
import { money } from '../../shared/domain'
import { metrics } from '../../mock/scope'
import Icon from '../components/Icon.vue'
import Menu from '../components/Menu.vue'

import Banner from '../components/Banner.vue'

const s = useApp()
const zones = computed(() => Array.from(new Set(s.v.assets.map((a) => a.community))))
const area = ref(''),
  m = computed(() => metrics(s.v, area.value)),
  rows = computed(() => zones.value.map((z) => ({ z, m: metrics(s.v, z) })))
</script>
<template>
  <Banner :sub="s.v.me.zone + ' · 辖区统筹'" />
  <section class="watermark">
    <h3>
      {{ s.v.me.zone
      }}<small
        >{{ zones.length }} 个社区 ·
        {{ new Set(s.v.assets.map((a) => a.estate)).size }} 个小区及园区</small
      >
    </h3>
    <select v-model="area">
      <option value="">全镇汇总</option>
      <option v-for="z in zones">{{ z }}</option>
    </select>
    <p>全部账期 · 收缴率</p>
    <div class="between">
      <h1 class="green">{{ m.ratio }}</h1>
      <button class="outline mini" @click="go('/stats?zone=' + area)">运营分析</button>
    </div>
    <div class="row split">
      <span
        v-for="[k, x] in [
          ['应收', m.due],
          ['实收', m.received],
          ['欠费', m.debt],
        ]"
        ><small>{{ k }}</small
        ><b>{{ money(Number(x)) }}</b></span
      >
    </div>
    <p>资产 {{ m.total }} · 出租 {{ m.rented }} · 空置 {{ m.empty }}</p>
    <small>待处理工单 {{ m.open }}　访客申请 {{ m.requests }}　待核查资产 {{ m.issues }}</small>
  </section>
  <section>
    <h3>下辖社区收缴对比</h3>
    <button v-for="x in rows" class="line" @click="go('/stats?zone=' + x.z)">
      <span
        >{{ x.z }} · {{ x.m.total }} 处资产
        <div class="bar"><div :style="{ width: x.m.ratio }" /></div></span
      ><b>{{ x.m.ratio }}</b
      ><Icon name="ChevronRight" />
    </button>
  </section>
  <section>
    <h3>辖区协调</h3>
    <Menu
      :items="[
        ['TriangleAlert', '异常复核', '租赁与账单上报', '/issues', 'orange'],
        ['House', '房屋住户', '辖区台账', '/assets'],
        ['Coins', '欠费跟踪', '查看催缴进展', '/collect'],
        ['Wrench', '工单协调', '受理与改派', '/jobs', 'green'],
        ['QrCode', '访客统筹', '授权及通行记录', '/visits', 'green'],
        ['Users', '住户管理', '核验与绑定', '/people'],
      ]"
    />
  </section>
</template>
<style scoped>
.bar {
  margin-top: 5px;
  background: #eff4fa;
  border-radius: 7px;
  overflow: hidden;
}
.bar div {
  height: 7px;
  background: linear-gradient(90deg, #138ac8, #11bb8b);
}
.row b {
  font-size: 13px;
}
</style>
