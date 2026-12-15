<script setup lang="ts">
import { ref } from 'vue'
import { useApp } from '../../stores/app'
import { go } from '../../router'
import { money } from '../../shared/domain'
import { useGrid } from '../grid'
import GridPicker from '../components/GridPicker.vue'
import Banner from '../components/Banner.vue'
const s = useApp(),
  { part, url } = useGrid(),
  tab = ref('缴费记录')
</script>
<template>
  <Banner sub="收缴台账 · 历史记录" /><GridPicker />
  <section class="row">
    <button
      v-for="t in ['缴费记录', '催缴记录']"
      :class="tab === t ? 'primary' : 'outline'"
      @click="tab = t"
    >
      {{ t }}
    </button>
  </section>
  <template v-if="tab === '缴费记录'"
    ><section v-for="p in part.payments" :key="p.id">
      <div class="between">
        <b>{{ s.addr(p.a) }}</b
        ><strong class="green">{{ money(p.amount) }}</strong>
      </div>
      <p>{{ p.time }} · {{ p.channel || '模拟微信支付' }} {{ p.refunded ? '已退款' : '' }}</p>
      <small>{{ p.id }} {{ p.collector }} {{ p.receipt }} {{ p.remark }}</small>
      <button class="line blue" v-for="id in p.ids" @click="go(url('/bill/' + id))">
        账单 {{ id }} ›
      </button>
    </section>
    <p class="empty" v-if="!part.payments.length">暂无缴费记录</p></template
  >
  <template v-else
    ><section v-for="n in part.reminders">
      <button class="line" @click="go(url('/bill/' + n.bill))">
        <span
          >{{ s.addr(n.a) }}<small>{{ n.bill }} · {{ n.time }}</small></span
        ><b class="green">{{ n.result }} ›</b></button
      ><small v-if="n.next">回访 {{ n.next }}</small>
    </section>
    <p class="empty" v-if="!part.reminders.length">暂无催缴记录</p></template
  >
</template>
