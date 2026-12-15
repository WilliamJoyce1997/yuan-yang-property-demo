<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  Building,
  UsersRound,
  House,
  ReceiptText,
  Wallet,
  Clock3,
  ChartPie,
  Wrench,
  ArrowUpRight,
} from 'lucide-vue-next'
import { useApp } from '../stores/app'
import { metrics, scope } from '../mock/scope'
import { day, money, steps } from '../shared/domain'
import { path } from './menu'
const s = useApp(),
  db = computed(() => s.adminData),
  v = computed(() => scope(db.value, '总管理员'))
const months = computed(() =>
  Array.from(new Set(v.value.bills.map((b) => b.month)))
    .sort()
    .reverse(),
)
const month = ref(months.value.find((x) => x <= day().slice(0, 7)) || months.value[0]),
  m = computed(() => metrics(v.value, '', month.value, s.now))
const cards = computed(() => {
  const a = v.value.assets,
    homes = a.filter((x) => x.type === '公租房'),
    occupied = homes.filter((x) => !x.disabled && x.state === '已入住')
  const residents = db.value.users.filter((u) => u.role === '群众')
  const b = m.value
  return [
    {
      label: '房屋总数',
      value: homes.length,
      icon: House,
      link: 'assets',
      hint: '全部物业资产 ' + a.length + ' 处',
      color: 'blue',
    },
    {
      label: '入住户数',
      value: new Set(occupied.map((x) => x.owner)).size,
      icon: Building,
      link: 'assets',
      hint: '已入住房屋 ' + occupied.length + ' 套',
      color: 'teal',
    },
    {
      label: '住户总数',
      value: residents.length,
      icon: UsersRound,
      link: 'people',
      hint: '含商户及园区责任人',
      color: 'violet',
    },
    {
      label: '待处理报修工单',
      value: v.value.jobs.filter((j) => j.stage !== '已完成').length,
      icon: Wrench,
      link: 'jobs',
      hint: '全部未完成工单',
      color: 'orange',
    },
    {
      label: '本期应收金额',
      value: money(b.due),
      icon: ReceiptText,
      link: 'bills',
      hint: month.value + ' 账期',
      color: 'blue',
    },
    {
      label: '已收金额',
      value: money(b.received),
      icon: Wallet,
      link: 'paid',
      hint: '已核销物业费',
      color: 'teal',
    },
    {
      label: '待缴金额',
      value: money(b.due - b.received),
      icon: Clock3,
      link: 'unpaid',
      hint: '其中逾期 ' + money(b.debt),
      color: 'orange',
    },
    {
      label: '物业费收缴率',
      value: b.ratio,
      icon: ChartPie,
      link: 'estateStats',
      hint: '实收金额 / 应收金额',
      color: 'violet',
    },
  ]
})
const trend = computed(() =>
  months.value
    .filter((x) => x <= month.value)
    .slice(0, 6)
    .reverse()
    .map((x) => ({ x, ...metrics(v.value, '', x, s.now) })),
)
const top = computed(() => Math.max(100, ...trend.value.map((x) => Math.ceil(x.due / 40000) * 40000)))
const series = [
  { key: 'due', title: '应收', color: '#3282f6' },
  { key: 'received', title: '实收', color: '#08b49e' },
] as const
const x = (i: number) => (trend.value.length === 1 ? 300 : 12 + (i * 576) / (trend.value.length - 1))
const y = (amount: number) => 184 - (amount / top.value) * 174
const ring = computed(() => {
  const b = m.value,
    first = b.due ? (b.received / b.due) * 100 : 0,
    last = b.due ? 100 - (b.debt / b.due) * 100 : 0
  return b.due
    ? 'conic-gradient(#347ff4 ' + first + '%,#0cb9a1 ' + first + '% ' + last + '%,#ffac45 ' + last + '%)'
    : '#e7edf6'
})
const estates = computed(() =>
  Array.from(new Set(v.value.assets.map((a) => a.estate)))
    .map((estate) => ({
      estate,
      ...metrics(
        { ...v.value, assets: v.value.assets.filter((a) => a.estate === estate) },
        '',
        month.value,
        s.now,
      ),
    }))
    .sort((a, b) => b.received - a.received),
)
const activity = computed(() =>
  [
    ...db.value.audit.map((a) => ({ name: a.by + ' · ' + a.action, time: a.time })),
    ...db.value.jobs.flatMap((j) =>
      j.history.map((h) => ({ name: j.id + ' · ' + h.action, time: h.time })),
    ),
    ...db.value.events.map((e) => ({ name: e.a + ' · ' + e.result, time: e.time })),
  ]
    .sort((a, b) => b.time.localeCompare(a.time))
    .slice(0, 6),
)
</script>
<template>
  <div class="period">
    <select aria-label="统计账期" v-model="month">
      <option v-for="t in months" :value="t">{{ t }} 账期</option>
    </select>
  </div>
  <div class="kpis">
    <button
      v-for="(item, i) in cards"
      :key="item.label"
      class="panel"
      @click="
        $router.push({
          path: path(item.link),
          query:
            i >= 4
              ? { month }
              : i === 0
                ? { type: '公租房' }
                : i === 1
                  ? { type: '公租房', status: '已入住' }
                  : i === 3
                    ? { open: '1' }
                    : {},
        })
      "
    >
      <span class="k-icon" :class="item.color"><component :is="item.icon" :size="22" /></span>
      <span>{{ item.label }}</span><strong>{{ item.value }}</strong
      ><small>{{ item.hint }}</small>
    </button>
  </div>
  <div class="charts">
    <div class="panel">
      <h2>
        物业费收缴趋势<span class="legend"
          ><span v-for="l in series"><i :style="{ background: l.color }" />{{ l.title }}</span></span
        >
      </h2>
      <div class="plot">
        <div class="axis" v-for="i in 5" :style="{ top: (i - 1) * 25 + '%' }">
          <span>{{ ((top * (5 - i)) / 400).toLocaleString() }}</span>
        </div>
        <svg viewBox="0 0 600 194" preserveAspectRatio="none" aria-label="按月应收与实收金额（元）">
          <g v-for="l in series" :key="l.key">
            <defs>
              <linearGradient :id="l.key" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" :stop-color="l.color" stop-opacity=".19" />
                <stop offset="100%" :stop-color="l.color" stop-opacity=".01" />
              </linearGradient>
            </defs>
            <polygon
              v-if="trend.length > 1"
              :points="'12,184 ' + trend.map((a, i) => x(i) + ',' + y(a[l.key])).join(' ') + ' 588,184'"
              :fill="'url(#' + l.key + ')'"
            />
            <polyline
              :points="trend.map((a, i) => x(i) + ',' + y(a[l.key])).join(' ')"
              fill="none"
              :stroke="l.color"
              stroke-width="3"
              vector-effect="non-scaling-stroke"
            />
          </g>
        </svg>
        <div v-for="(a, i) in trend" class="marker" :style="{ left: x(i) / 6 + '%' }">
          <b>{{ a.x }}</b><i
            v-for="l in series"
            :style="{ top: (y(a[l.key]) - 10) / 1.74 + '%', borderColor: l.color }"
          />
          <div>{{ a.x }}<br />应收 {{ money(a.due) }}<br />实收 {{ money(a.received) }}</div>
        </div>
      </div>
    </div>
    <div class="panel">
      <h2>收费状态分布<small>按金额</small></h2>
      <div class="distribution">
        <div class="donut" :style="{ background: ring }">
          <div>
            <strong>{{ m.ratio }}</strong>收缴率
          </div>
        </div>
        <div class="breakdown">
          <div
            v-for="[name, amount, color] in [
              ['已收', m.received, '#347ff4'],
              ['未到期', m.due - m.received - m.debt, '#0cb9a1'],
              ['已逾期', m.debt, '#ffac45'],
            ] as const"
          >
            <i :style="{ background: color }" />{{ name }}<b>{{ money(amount) }}</b>
          </div>
        </div>
      </div>
    </div>
  </div>
  <div class="bottom">
    <div class="panel">
      <h2>
        各小区收费情况<button @click="$router.push(path('estateStats'))">
          <ArrowUpRight :size="18" />
        </button>
      </h2>
      <div class="progress" v-for="a in estates">
        <span>{{ a.estate }}</span>
        <div><i :style="{ width: a.due ? a.ratio : '0%' }" /></div>
        <b>{{ a.ratio }}</b>
      </div>
    </div>
    <div class="panel">
      <h2>报修工单统计<small>全部账期</small></h2>
      <div class="columns">
        <div v-for="stage in steps">
          <b>{{ v.jobs.filter((j) => j.stage === stage).length }}</b><i
            :style="{
              height:
                (110 * v.jobs.filter((j) => j.stage === stage).length) /
                  Math.max(1, ...steps.map((k) => v.jobs.filter((j) => j.stage === k).length)) +
                'px',
            }"
          />{{ stage }}
        </div>
      </div>
    </div>
    <div class="panel">
      <h2>最近业务动态</h2>
      <div class="event" v-for="a in activity">
        <span :title="a.name">{{ a.name }}</span><small>{{ a.time.slice(5) }}</small>
      </div>
    </div>
  </div>
</template>
<style scoped>
.period {
  position: absolute;
  right: 120px;
  top: 33px;
}
.kpis,
.charts,
.bottom {
  display: grid;
  gap: 18px;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  margin-bottom: 18px;
}
.kpis button {
  text-align: left;
  position: relative;
  transition: 0.18s;
  color: #56677e;
}
.kpis button:hover {
  transform: translateY(-2px);
  box-shadow: 0 5px 18px #1b45641a;
}
.kpis strong {
  display: block;
  overflow-wrap: anywhere;
  line-height: 1.3;
  font-size: 2em;
  color: #16263e;
  margin: 10px 0 5px;
  letter-spacing: -0.6px;
}
.k-icon {
  position: absolute;
  right: 18px;
  top: 18px;
  width: 38px;
  height: 38px;
  border-radius: 11px;
  display: grid;
  place-items: center;
  background: #eaf3ff;
}
.teal {
  color: #04a890;
  background: #dff9f3;
}
.orange {
  color: #f39926;
  background: #fff3e2;
}
.violet {
  color: #8066df;
  background: #f0ecff;
}
.charts {
  grid-template-columns: 1.65fr 1fr;
}
.bottom {
  grid-template-columns: 1.1fr 1fr 1.05fr;
}
.legend,
.legend span,
.breakdown div,
.event,
.progress,
.columns,
.distribution {
  display: flex;
  align-items: center;
}
.legend,
.breakdown {
  font-size: 13px;
  font-weight: 400;
  color: #5b6d85;
  gap: 20px;
}
.legend i,
.breakdown i {
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  margin-right: 8px;
}
.plot {
  margin: 32px 25px 34px 50px;
  height: clamp(158px, 19vh, 240px);
  position: relative;
}
.plot svg {
  position: absolute;
  top: -5.75%;
  height: 111.5%;
  width: 100%;
  overflow: visible;
}
.axis {
  width: 100%;
  position: absolute;
  border-bottom: 1px dashed #e1e8f2;
}
.axis span,
.marker b {
  position: absolute;
  white-space: nowrap;
  color: #7e90a6;
  font-weight: 400;
  font-size: 12px;
}
.axis span {
  right: 102%;
  transform: translateY(-50%);
}
.marker {
  position: absolute;
  width: 50px;
  height: 100%;
  transform: translateX(-50%);
  text-align: center;
}
.marker b {
  top: calc(100% + 12px);
  left: 50%;
  transform: translateX(-50%);
}
.marker i {
  position: absolute;
  width: 10px;
  height: 10px;
  border: 2px solid;
  border-radius: 50%;
  background: white;
  left: 50%;
  transform: translate(-50%, -50%);
}
.marker div {
  display: none;
  position: absolute;
  bottom: 30%;
  left: 0;
  background: #17314ae8;
  color: white;
  padding: 10px;
  white-space: nowrap;
  border-radius: 6px;
  font-size: 12px;
  line-height: 1.8;
  z-index: 1;
}
.marker:last-child div {
  left: auto;
  right: 0;
}
.marker:hover div {
  display: block;
}
.distribution {
  justify-content: space-evenly;
  gap: 14px;
  flex-wrap: wrap;
  margin: 26px 0 0;
  min-height: calc(clamp(158px, 19vh, 240px) + 30px);
}
.donut {
  width: clamp(140px, 12vw, 218px);
  aspect-ratio: 1;
  display: grid;
  place-items: center;
  border-radius: 50%;
}
.donut div {
  background: white;
  width: 77%;
  border-radius: 50%;
  aspect-ratio: 1;
  display: grid;
  place-content: center;
  text-align: center;
  color: #8897ae;
  font-size: 13px;
}
.donut strong {
  color: #182c45;
  font-size: 1.7em;
}
.breakdown b {
  margin-left: auto;
  padding-left: 10px;
  color: #243b54;
}
.breakdown div {
  line-height: 2.8;
}
.progress,
.event {
  gap: 10px;
  margin-top: 17px;
  font-size: 0.92em;
}
.progress span {
  width: 5em;
}
.progress div {
  flex: 1;
  background: #eff4f9;
  border-radius: 5px;
}
.progress i {
  height: 8px;
  display: block;
  border-radius: 5px;
  background: linear-gradient(90deg, #2897ee, #19bea6);
}
.progress b {
  width: 5em;
  text-align: right;
  font-weight: 500;
}
.columns {
  justify-content: space-around;
  align-items: end;
  margin-top: 20px;
  height: 155px;
  font-size: 0.85em;
  white-space: nowrap;
}
.columns div {
  text-align: center;
}
.columns i {
  display: block;
  background: #5099fa;
  margin: 6px auto;
  border-radius: 4px 4px 0 0;
  width: 18px;
}
.columns div:last-child i {
  background: #06b39f;
}
.event {
  justify-content: space-between;
  margin-top: 11px;
}
.event span {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.event small {
  flex: none;
}
@media (max-width: 1290px) {
  .period {
    top: 29px;
  }
  .kpis strong {
    font-size: 1.7em;
  }
  .k-icon {
    width: 30px;
    height: 30px;
    right: 13px;
    top: 14px;
  }
  .charts {
    grid-template-columns: 1.5fr 1fr;
  }
  .bottom {
    grid-template-columns: 1fr 1fr;
  }
  .bottom .panel:last-child {
    grid-column: 1/-1;
  }
  .distribution {
    gap: 8px;
  }
}
@media (max-width: 1050px) {
  .kpis {
    grid-template-columns: 1fr 1fr;
  }
  .charts,
  .bottom {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 620px) {
  .kpis {
    grid-template-columns: 1fr;
  }
  .period {
    position: static;
    margin-bottom: 10px;
  }
}
</style>
