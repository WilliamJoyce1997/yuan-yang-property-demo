<script setup lang="ts">
import { computed } from 'vue'

import { useApp } from '../../stores/app'
import { go } from '../../router'
import { adminMenu } from '../menus'
import { summary } from '../grid'
import { money, day } from '../../shared/domain'
import { metrics } from '../../mock/scope'
import Icon from '../components/Icon.vue'
import Menu from '../components/Menu.vue'

import Banner from '../components/Banner.vue'

const s = useApp()
const zones = computed(() => Array.from(new Set(s.v.assets.map((a) => a.community))))
const month = computed(() => day(s.now).slice(0, 7))
const m = computed(() => summary(s.v, '', s.now))
const period = computed(() => metrics(s.v, '', month.value, s.now))
const rows = computed(() => zones.value.map((z) => ({ z, m: metrics(s.v, z, '', s.now) })))
</script>
<template>
  <Banner sub="网格管理 · 乡镇统筹" />
  <section class="head">
    <button class="line" @click="go('/grids')">
      <span
        ><strong>{{ s.v.me.zone }} · 乡镇负责人</strong>
        <p>{{ s.v.me.name }}　{{ zones.length }} 个社区 · {{ s.v.grids.length }} 个网格</p></span
      ><Icon name="MapPinned" :size="32" /><Icon name="ChevronRight" />
    </button>
    <div class="between">
      <button
        v-for="[k, n] in [
          ['公租房', m.homesCount],
          ['商铺', m.shops],
          ['园区', m.parks],
        ]"
        @click="go('/assets?type=' + k)"
      >
        {{ k }} <b>{{ n }}</b>
      </button>
    </div>
    <button class="line" @click="go('/assets')">
      <span
        >入住 {{ m.occupied }}　出租 {{ m.rented - m.occupied }}　空置 {{ m.empty }}　共
        {{ m.total }} 处</span
      ><Icon name="ChevronRight" />
    </button>
  </section>
  <section>
    <h3>
      物业费收缴<small>{{ month }} · 收缴率 {{ period.ratio }}</small>
    </h3>
    <div class="row">
      <button
        v-for="[k, n, f] in [
          ['应收', period.due, '全部'],
          ['实收', period.received, '已缴'],
          ['逾期欠费', period.debt, '逾期'],
        ]"
        @click="go('/fees?month=' + month + '&status=' + f)"
      >
        <small>{{ k }}</small
        ><b>{{ money(+n) }}</b>
      </button>
    </div>
    <button class="line split" @click="go('/collect')">
      <span
        >历期逾期 {{ m.late }} 笔 · <b class="orange">{{ money(m.debt) }}</b></span
      ><b class="green">跟进催缴 ›</b>
    </button>
    <button class="line" @click="go('/receipts')">
      <span>收缴台账</span><small>在线缴费 · 线下登记 · 催缴记录</small><Icon name="ChevronRight" />
    </button>
  </section>
  <section>
    <h3>
      网格待办<small>未转单事项及异常设备 {{ m.alerts }} 项</small>
    </h3>
    <div class="row">
      <button
        v-for="[title, n, path] in [
          ['待处理问题', m.pending, '/issues'],
          ['在办工单', m.open, '/jobs'],
          ['异常设备', m.faults, '/devices'],
        ]"
        @click="go(String(path))"
      >
        <b class="green">{{ n }}</b
        ><small>{{ title }}</small>
      </button>
    </div>
  </section>
  <section>
    <h3>日常管理</h3>
    <Menu mode="grid" :items="adminMenu" />
  </section>
  <section>
    <h3>下辖社区收缴对比<small>全部账期</small></h3>
    <button v-for="x in rows" class="line" @click="go('/stats?zone=' + x.z)">
      <span
        >{{ x.z }} · {{ x.m.total }} 处资产
        <div class="bar"><div :style="{ width: x.m.ratio }" /></div></span
      ><b>{{ x.m.ratio }}</b
      ><Icon name="ChevronRight" />
    </button>
  </section>
</template>
<style scoped>
.head {
  background: linear-gradient(115deg, #08699f, #069c8c);
  color: white;
  padding: 7px 18px;
}
.head strong {
  font-size: 19px;
}
.head p {
  color: #dcf6ff;
  margin: 4px 0 0;
}
.head .between {
  background: #ffffff20;
  padding: 10px;
  border-radius: 10px;
}
.head b {
  font-size: 18px;
}
.head button {
  color: white;
}
.head .line {
  font-size: 14px;
}
.row button {
  display: grid;
  gap: 4px;
  background: #f3f8fc;
  border-radius: 10px;
  padding: 10px 0;
}
.row b {
  font-size: clamp(12px, 3.5vw, 15px);
}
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
</style>
