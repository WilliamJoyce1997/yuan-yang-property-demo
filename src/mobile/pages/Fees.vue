<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useApp } from '../../stores/app'
import { go } from '../../router'
import { byId, day, mask, money, overdue, roles } from '../../shared/domain'
import { sum } from '../../mock/scope'
import Icon from '../components/Icon.vue'

import Tag from '../components/Tag.vue'
import Banner from '../components/Banner.vue'

import GridPicker from '../components/GridPicker.vue'
import { useGrid } from '../grid'
const { part, url } = useGrid()
const s = useApp(),
  route = useRoute(),
  page = route.name
const query = ref(''),
  estate = ref(''),
  zone = ref(''),
  month = ref(String(route.query.month || '')),
  type = ref(''),
  filter = ref(String(route.query.status || (page === 'collect' ? '逾期' : '全部'))),
  ids = ref<string[]>([]),
  show = ref(false),
  result = ref('已提醒'),
  next = ref(day(Date.now() + 86400000))
const filtered = computed(() =>
  part.value.bills
    .filter((b) => {
      const x = byId(s.v.assets, b.a)!,
        p = byId(s.v.people, b.user)!
      return (
        (!month.value || b.month === month.value) &&
        (!type.value || x.type === type.value) &&
        (!zone.value || zone.value === x.community) &&
        (!estate.value || estate.value === x.estate) &&
        [s.addr(x.id), p.name, p.phone].join(' ').includes(query.value.trim()) &&
        (filter.value === '全部' ||
          (filter.value === '已缴'
            ? b.paid
            : filter.value === '待缴'
              ? !b.paid
              : filter.value === '逾期'
                ? overdue(b)
                : !!b.hold))
      )
    })
    .sort((a, b) => Number(overdue(b)) - Number(overdue(a)) || b.month.localeCompare(a.month)),
)
const due = computed(() => filtered.value.filter((b) => !b.paid)),
  options = computed(() => due.value.filter((b) => !b.hold && overdue(b)).map((b) => b.id))
watch([query, estate, filter, zone, month, type], () => (ids.value = []))
function single(id: string) {
  ids.value = [id]
  show.value = true
}
function remind() {
  if (s.run({ op: '催缴', ids: ids.value, result: result.value, next: next.value })) {
    show.value = false
    ids.value = []
  }
}
</script>
<template>
  <Banner sub="物业缴费 · 统一管理" />
  <GridPicker />
  <section class="row">
    <div class="metric orange">
      <Icon name="Coins" /><small>待缴户数</small><b>{{ new Set(due.map((x) => x.user)).size }} 户</b>
    </div>
    <div class="metric green">
      <Icon name="Wallet" /><small>待缴总额</small><b>{{ money(sum(due)) }}</b>
    </div>
  </section>
  <section class="stack">
    <small>{{ s.v.me.zone }} · 按当前筛选统计待缴，含未到期账单</small>
    <div class="row">
      <select v-model="zone" v-if="s.role === roles[2]">
        <option value="">全部社区</option>
        <option v-for="z in new Set(part.assets.map((a) => a.community))">{{ z }}</option></select
      ><select v-model="estate">
        <option value="">全部小区</option>
        <option v-for="x in new Set(part.assets.map((a) => a.estate))">{{ x }}</option></select
      ><select v-model="filter">
        <option v-for="x in ['全部', '待缴', '已缴', '逾期', '待核查']">{{ x }}</option>
      </select>
    </div>
    <div class="row">
      <select v-model="month">
        <option value="">全部账期</option>
        <option v-for="t in new Set(part.bills.map((b) => b.month))">{{ t }}</option></select
      ><select v-model="type">
        <option value="">全部类型</option>
        <option v-for="t in new Set(part.assets.map((a) => a.type))">{{ t }}</option></select
      ><button class="blue" @click="go(url('/receipts'))">收缴台账 ›</button>
    </div>
    <input v-model="query" placeholder="输入住户姓名、房号或联系电话搜索" />
    <label class="between" v-if="options.length"
      ><span>选择本次可催缴的逾期账单</span
      ><input
        type="checkbox"
        aria-label="全选"
        :checked="ids.length === options.length"
        @change="ids = ids.length === options.length ? [] : options.slice()"
    /></label>
  </section>
  <section v-for="b in filtered" :key="b.id">
    <div class="between">
      <input v-if="options.includes(b.id)" type="checkbox" v-model="ids" :value="b.id" /><button
        class="grow line"
        @click="go(url('/bill/' + b.id))"
      >
        <Icon name="UserRound" class="green" /><span
          ><b>{{ s.person(b.user) }}</b
          ><small
            >{{ s.addr(b.a) }}<br />{{ b.month }} 物业费<br />应缴金额　<strong class="orange">{{
              money(b.amount)
            }}</strong
            ><br />{{ mask(byId(s.v.people, b.user)!.phone) }}</small
          ></span
        >
      </button>
      <div class="stack">
        <Tag :text="b.paid ? '已缴' : b.hold || (overdue(b) ? '逾期待缴' : '待缴')" /><button
          class="primary mini"
          v-if="options.includes(b.id)"
          @click="single(b.id)"
        >
          催缴提醒</button
        ><button class="blue" @click="go(url('/bill/' + b.id))">详情 ›</button>
      </div>
    </div>
    <small v-if="b.paid">已核销 {{ b.paid }}</small
    ><small v-if="b.hold">暂停催缴，请先核查</small
    ><small v-for="n in s.v.reminders.filter((n) => n.bill === b.id).slice(0, 1)"
      >{{ n.result }}　{{ n.time }} {{ n.next ? '回访 ' + n.next : '' }}</small
    >
  </section>
  <div v-if="!filtered.length" class="empty">暂无符合条件的账单</div>
  <div class="dock" v-if="options.length">
    <button class="primary" :disabled="!ids.length" @click="show = true">
      批量催缴（{{ ids.length }}）
    </button>
  </div>
  <div class="veil" v-if="show">
    <section class="stack" role="dialog">
      <h3>催缴跟进 · {{ ids.length }} 笔</h3>
      <p>模拟发送站内提醒，另行登记人工联系结果。</p>
      <select v-model="result">
        <option>已提醒</option>
        <option>未触达</option>
        <option>待回访</option></select
      ><label>下次跟进时间<input type="date" :min="day()" v-model="next" /></label>
      <div class="row">
        <button class="outline" @click="show = false">取消</button
        ><button class="primary" @click="remind">确认催缴</button>
      </div>
    </section>
  </div>
</template>
<style scoped>
.metric {
  display: grid;
  grid-template-columns: auto auto;
  column-gap: 6px;
  text-align: left;
}
.metric svg {
  grid-row: 1/3;
}
.metric b {
  font-size: 17px;
}
.line {
  padding: 0;
}
section {
  padding: 10px;
}
.row select {
  padding: 8px 3px;
}
@media (max-width: 360px) {
  .metric b {
    font-size: 14px;
  }
}
</style>
