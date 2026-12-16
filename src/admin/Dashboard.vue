<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Layers3,
  Landmark,
  Building2,
  UsersRound,
  Wallet,
  ChartPie,
  ReceiptText,
  Clock3,
  ChevronRight,
  MapPin,
  ArrowUpRight,
} from 'lucide-vue-next'
import { useApp } from '../stores/app'
import { day, money } from '../shared/domain'
import { directory, headOf } from '../mock/grid'
import { path } from './menu'
import { summary, delayed } from './indicators'
import { orgs } from './records'
defineProps<{ analysis: boolean }>()
const s = useApp(),
  d = computed(() => s.adminData),
  router = useRouter(),
  route = useRoute()
const town = ref(String(route.query.town || '')),
  grid = ref(String(route.query.grid || '')),
  type = ref(String(route.query.type || ''))
const months = computed(() => [...new Set(d.value.bills.map((b) => b.month))].sort().reverse())
const month = ref(
  String(route.query.month || months.value.find((m) => m <= day().slice(0, 7)) || months.value[0]),
)
const towns = computed(() =>
  orgs(d.value)
    .filter((o) => o.kind === 'towns' && o.enabled)
    .map((o) => o.name),
)
const groups = computed(() =>
  directory(d.value).grids.filter((g) => g.active && (!town.value || g.town === town.value)),
)
const base = computed(() => ({ town: town.value, grid: grid.value, type: type.value }))
function go(key: string, q: Record<string, string> = {}, global = false) {
  router.push({ path: path(key), query: { ...(global ? {} : base.value), ...q } })
}
const assets = computed(() =>
  d.value.assets.filter(
    (a) =>
      (!town.value || a.town === town.value) &&
      (!grid.value || groups.value.some((g) => g.id === a.grid && g.name === grid.value)) &&
      (!type.value || a.type === type.value),
  ),
)
const at = (m: string) => summary(d.value, assets.value, m, s.now)
const current = computed(() => at(month.value)),
  overall = computed(() => at(''))
const cards = computed(() => {
  const m = current.value,
    a = assets.value,
    regional = towns.value.filter((t) => !town.value || town.value === t)
  return [
    {
      label: '管理乡镇',
      value: regional.length,
      icon: Landmark,
      hint: regional.filter((t) => headOf(d.value, t)).length + ' 名乡镇负责人',
      link: 'leaders',
      params: { town: town.value },
    },
    {
      label: '在用网格',
      value: groups.value.filter((g) => !grid.value || g.name === grid.value).length,
      icon: Layers3,
      hint: overall.value.waiting + ' 件问题待处理',
      link: 'grids',
      params: { town: town.value, grid: grid.value, status: '启用' },
    },
    {
      label: '物业资产',
      value: m.total,
      icon: Building2,
      hint: '公租房 ' + a.filter((x) => x.type === '公租房').length + ' · 空置 ' + m.empty,
      link: 'assets',
      params: base.value,
    },
    {
      label: '收费对象',
      value: new Set(a.map((x) => x.owner)).size,
      icon: UsersRound,
      hint: '本期待缴 ' + m.homes + ' 户',
      link: 'people',
      params: base.value,
    },
    {
      label: '本期应收',
      value: money(m.due),
      icon: ReceiptText,
      hint: month.value + ' 账期',
      link: 'bills',
      params: { ...base.value, month: month.value },
    },
    {
      label: '本期实收',
      value: money(m.received),
      icon: Wallet,
      hint: '线下 ' + money(m.offline),
      link: 'paid',
      params: { ...base.value, month: month.value },
    },
    {
      label: '本期待收',
      value: money(m.due - m.received),
      icon: Clock3,
      hint: '其中逾期 ' + money(m.debt),
      link: 'unpaid',
      params: { ...base.value, month: month.value },
    },
    {
      label: '收缴率',
      value: m.ratio,
      icon: ChartPie,
      hint: '历期欠费 ' + money(m.past),
      link: 'analysis',
      params: { ...base.value, month: month.value },
    },
  ]
})
const tasks = computed(() => {
  const db = d.value
  return [
    ['县级上报', db.issues.filter((i) => i.state === '已上报县级').length, 'issues', '已上报县级'],
    ['绑定待审', db.bindings.filter((b) => b.state === '待核验').length, 'bindings', '待核验'],
    ['等待派单', db.jobs.filter((j) => j.stage === '待派发').length, 'jobs', '待派发'],
    ['完工待审', db.jobs.filter((j) => j.stage === '待审核').length, 'jobs', '待审核'],
    ['已超预计', db.jobs.filter((j) => delayed(j, s.now)).length, 'jobs', ''],
    [
      '对账差异',
      db.payments.filter((p) => p.checked === '金额差异' && !p.refunded).length,
      'payments',
      '金额差异',
    ],
    ...['异常', '离线'].map(
      (t) =>
        [
          '设备' + t,
          directory(db).devices.filter((u) => !u.disabled && u.state === t).length,
          'devices',
          t,
        ] as const,
    ),
  ] as const
})
const activity = computed(() =>
  [
    ...d.value.audit,
    ...d.value.jobs.map((j) => ({
      time: j.history.at(-1)!.time,
      by: '维修工单',
      action: j.kind + ' · ' + j.stage,
    })),
    ...d.value.payments.map((p) => ({
      time: p.time,
      by: '物业收款',
      action: (p.channel || '模拟微信') + ' · ' + money(p.amount),
    })),
  ]
    .sort((a, b) => b.time.localeCompare(a.time))
    .slice(0, 5),
)
const trend = computed(() =>
  months.value
    .filter((t) => t <= month.value)
    .slice(0, 6)
    .reverse()
    .map((t) => ({ t, ...at(t) })),
)
const peak = computed(() => Math.max(1, ...trend.value.map((b) => b.due)))
const ratio = (a: number, b: number) => (b ? (100 * a) / b + '%' : '0%')
const level = ref(grid.value ? '网格' : '乡镇')
const ranking = computed(() => {
  const list =
    level.value === '网格'
      ? groups.value
          .filter((g) => !grid.value || grid.value === g.name)
          .map((g) => ({
            key: g.id,
            name: g.name,
            lead: g.lead,
            match: (a: (typeof assets.value)[number]) => a.grid === g.id,
          }))
      : [...new Set(assets.value.map((a) => (level.value === '乡镇' ? a.town : a.estate)))].map(
          (name) => ({
            key: name,
            name,
            lead: headOf(d.value, assets.value.find((a) => a.town === name || a.estate === name)!.town)
              ?.name,
            match: (a: (typeof assets.value)[number]) =>
              (level.value === '乡镇' ? a.town : a.estate) === name,
          }),
        )
  return list
    .map((r) => ({ ...r, ...summary(d.value, assets.value.filter(r.match), month.value, s.now) }))
    .sort((a, b) => b.past - a.past)
})
function area(n: string) {
  return { [level.value === '乡镇' ? 'town' : level.value === '网格' ? 'grid' : 'estate']: n }
}
const mix = computed(() =>
  ['公租房', '商铺', '园区'].map((t) => ({
    t,
    ...summary(
      d.value,
      assets.value.filter((a) => a.type === t),
      month.value,
      s.now,
    ),
  })),
)
</script>
<template>
  <div class="board">
    <div class="filters">
      <MapPin :size="16" /><strong>{{ analysis ? '账期与收费范围' : '县域管理概况' }}</strong>
      <select aria-label="乡镇" v-model="town" @change="grid = ''">
        <option value="">全县乡镇</option>
        <option v-for="t in towns">{{ t }}</option>
      </select>
      <select aria-label="网格" v-model="grid">
        <option value="">全部网格</option>
        <option v-for="g in groups">{{ g.name }}</option>
      </select>
      <select aria-label="物业类型" v-model="type">
        <option value="">全部物业</option>
        <option v-for="t in ['公租房', '商铺', '园区']">{{ t }}</option>
      </select>
      <select aria-label="账期" v-model="month">
        <option v-for="t in months">{{ t }}</option>
      </select>
    </div>
    <div class="kpis">
      <button
        class="panel"
        v-for="c in cards.slice(analysis ? 4 : 0)"
        @click="router.push({ path: path(c.link), query: c.params })"
      >
        <span>{{ c.label }}</span
        ><b><component :is="c.icon" :size="20" /></b><strong>{{ c.value }}</strong
        ><small>{{ c.hint }}</small>
      </button>
    </div>
    <div class="pair">
      <div class="panel" style="overflow-x: auto">
        <h2>
          物业费收缴趋势 <small><i /> 应收　<i class="green" /> 实收　 ·　元</small>
        </h2>
        <div class="chart" :style="{ minWidth: trend.length * 120 + 'px' }">
          <button v-for="r in trend" @click="go('bills', { month: r.t })">
            <div v-for="v in [r.due, r.received]" :style="{ height: ratio(v, peak) }">
              <small>{{ money(v).slice(1) }}</small>
            </div>
            <span>{{ r.t }}</span>
          </button>
        </div>
      </div>
      <div class="panel">
        <h2>
          收款构成
          <button class="blue" @click="go('debt', { before: month })">
            历期欠费 <ChevronRight :size="13" />
          </button>
        </h2>
        <div class="split">
          <div
            class="donut"
            :style="{
              background:
                'conic-gradient(#267cec ' +
                ratio(current.online, current.due) +
                ',#13b29b 0 ' +
                ratio(current.received, current.due) +
                ',#e9eef6 0)',
            }"
          >
            <div>
              <strong>{{ current.ratio }}</strong
              ><small>收缴率</small>
            </div>
          </div>
          <div>
            <button
              v-for="(v, k) in {
                线上缴费: current.online,
                线下收款: current.offline,
                本期待收: current.due - current.received,
              }"
              @click="
                go(k === '本期待收' ? 'unpaid' : 'paid', {
                  month,
                  channel: k === '本期待收' ? '' : k.slice(0, 2),
                })
              "
            >
              <i />{{ k }}<b>{{ money(v) }}</b>
            </button>
          </div>
        </div>
      </div>
    </div>
    <div class="pair">
      <div class="panel">
        <h2>
          区域收缴对比
          <span class="switch"
            ><button
              :class="{ on: level === l }"
              v-for="l in ['乡镇', '网格', '小区']"
              @click="level = l"
            >
              {{ l }}
            </button></span
          >
        </h2>
        <div class="scroll">
          <table>
            <thead>
              <tr>
                <th>{{ level }}</th>
                <th>负责人</th>
                <th>资产</th>
                <th>本期实收</th>
                <th>收缴率</th>
                <th>历期欠费</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in ranking">
                <td>
                  <button
                    class="blue"
                    @click="
                      level === '网格' ? go('grids', { id: r.key }, true) : go('assets', area(r.name))
                    "
                  >
                    {{ r.name }}
                  </button>
                </td>
                <td>{{ r.lead }}</td>
                <td>{{ r.total }}</td>
                <td>
                  <button @click="go('paid', { ...area(r.name), month })">
                    {{ money(r.received) }}
                  </button>
                </td>
                <td>
                  <em><i :style="{ width: ratio(r.received, r.due) }" /></em>{{ r.ratio }}
                </td>
                <td>
                  <button class="arrears" @click="go('debt', { ...area(r.name), before: month })">
                    {{ money(r.past) }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <div class="panel" v-if="!analysis">
        <h2>县级待办 <small>全县 · 不限账期</small></h2>
        <div class="todo">
          <button
            v-for="[name, n, key, status] in tasks"
            @click="go(key, status ? { status } : { delay: '已超预计时间' }, true)"
          >
            {{ name }}<b :class="{ hot: n }">{{ n }}</b
            ><ChevronRight :size="14" />
          </button>
        </div>
      </div>
      <div v-else class="panel">
        <h2>分类收缴率 <small>本期应收</small></h2>
        <button v-for="r in mix" class="dist" @click="go('bills', { month, type: r.t })">
          {{ r.t }} <em><i :style="{ width: ratio(r.received, r.due) }" /></em>{{ r.ratio }}
          <b>{{ money(r.due) }}</b>
        </button>
      </div>
    </div>
    <div class="pair">
      <div class="panel">
        <h2>网格运行 <small>当前范围 · 不限账期</small></h2>
        <div class="summary">
          <button
            v-for="[title, v, k] in [
              ['在办维修', overall.open, 'jobs'],
              ['待处理问题', overall.waiting, 'issues'],
              ['访客预约', overall.requests, 'visits'],
              ['通行核验', overall.checks, 'logs'],
            ]"
            @click="go(String(k), ['jobs', 'issues'].includes(String(k)) ? { open: '1' } : {})"
          >
            {{ title }} <ArrowUpRight :size="13" /><strong>{{ v }}</strong>
          </button>
        </div>
        <div v-for="x in mix" class="dist">
          {{ x.t }} <em><i :style="{ width: ratio(x.total, current.total) }" /></em>
          {{ x.total }} 处　空置 {{ x.empty }}
        </div>
      </div>
      <div class="panel">
        <h2>最近业务动态 <button class="blue" @click="go('audit', {}, true)">全县日志 ›</button></h2>
        <div class="activity" v-for="a in activity">
          <i />{{ a.by }} · {{ a.action }} <small>{{ a.time.slice(5) }}</small>
        </div>
        <p v-if="!activity.length">暂无操作记录</p>
      </div>
    </div>
  </div>
</template>
<style scoped>
.board,
.kpis,
.pair,
.todo,
.summary {
  display: grid;
  gap: 16px;
  min-width: 0;
}
.filters,
.split,
.activity,
.dist {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.filters strong {
  margin-right: auto;
}
.filters svg {
  color: #1377dc;
}
.pc .filters select {
  max-width: 180px;
  padding: 6px 10px;
}
.kpis,
.summary {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.kpis button,
.summary button {
  text-align: left;
  position: relative;
  color: #586f89;
  --tone: #277def;
}
.pc .kpis button {
  padding: 15px 18px;
}
.kpis button:nth-child(4n + 2) {
  --tone: #009e87;
}
.kpis button:nth-child(4n + 3) {
  --tone: #d78218;
}
.kpis button:nth-child(4n) {
  --tone: #6258d8;
}
.kpis b {
  position: absolute;
  top: 12px;
  right: 14px;
  border-radius: 10px;
  padding: 9px;
  display: grid;
  color: var(--tone);
  background: color-mix(in srgb, var(--tone) 9%, white);
}
.kpis strong,
.summary strong {
  display: block;
  font-size: 1.78em;
  line-height: 1.55;
  color: #162e4e;
}
.kpis button:hover {
  border-color: var(--tone);
}
.kpis button:last-child strong {
  color: #008b77;
}
.pair {
  grid-template-columns: minmax(0, 1.64fr) minmax(370px, 1fr);
}
.pc h2 .blue {
  font-size: 0.8em;
  font-weight: 400;
  display: flex;
  align-items: center;
}
i {
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: 3px;
  background: #267cec;
}
.green,
.split button:nth-child(2) i {
  background: #13b29b;
}
.split button:last-child i {
  background: #dce4f1;
}
.chart {
  height: 130px;
  margin: 42px 0 28px;
  display: flex;
  background: repeating-linear-gradient(to top, #e9eff7 0 1px, transparent 1px 25%);
}
.chart button {
  position: relative;
  display: flex;
  justify-content: center;
  flex: 1;
  gap: 6px;
  align-items: end;
  border-bottom: 1px solid #dce6f0;
}
.chart button:hover {
  background: #267cec09;
}
.chart div {
  background: linear-gradient(#237df0, #70b4fb);
  width: 20%;
  max-width: 58px;
  position: relative;
  border-radius: 5px 5px 0 0;
}
.chart div + div {
  background: linear-gradient(#0bb19b, #58cfbf);
}
.chart small,
.chart span {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  bottom: 100%;
  white-space: nowrap;
  font-size: 0.85em;
  color: #48617e;
}
.chart span {
  bottom: -26px;
}
.chart div:first-child small {
  left: auto;
  right: 0;
  transform: none;
}
.chart div + div small {
  left: 0;
  transform: none;
}
.split {
  min-height: 190px;
  justify-content: space-around;
  gap: 16px;
}
.donut,
.donut div {
  border-radius: 50%;
  display: grid;
  place-content: center;
  text-align: center;
}
.donut {
  width: 136px;
  height: 136px;
}
.donut div {
  width: 103px;
  height: 103px;
  background: white;
}
.donut strong {
  font-size: 1.34em;
}
.split > div + div {
  flex: 1;
  max-width: 275px;
}
.split button,
.todo button {
  display: flex;
  gap: 7px;
  white-space: nowrap;
  align-items: center;
  width: 100%;
  padding: 9px 0;
  color: #5b7089;
}
.split b,
.todo b {
  margin-left: auto;
  color: #203756;
}
.switch {
  display: flex;
  gap: 4px;
}
.switch button {
  font-size: 0.82em;
  font-weight: 400;
  padding: 4px 10px;
  color: #657893;
  border-radius: 5px;
}
.switch .on {
  background: #e5f1ff;
  color: #136ddd;
}
.scroll {
  overflow: auto;
  max-height: 320px;
  margin-top: 16px;
}
table {
  width: 100%;
  white-space: nowrap;
  text-align: left;
  border-collapse: collapse;
  font-size: 0.95em;
}
td,
th {
  padding: 12px 9px;
  border-bottom: 1px solid #ecf0f5;
}
th {
  background: #f5f8fc;
  color: #596e88;
}
.arrears,
.todo .hot {
  color: #bf611b;
}
em {
  background: #e8eef6;
  display: inline-flex;
  width: 54px;
  height: 6px;
  border-radius: 6px;
  margin-right: 7px;
}
em i {
  background: #13b29b;
  height: 100%;
}
.todo {
  grid-template-columns: repeat(2, 1fr);
  gap: 3px 20px;
  margin-top: 10px;
}
.todo button {
  border-bottom: 1px solid #edf2f8;
}
.summary {
  margin: 14px 0;
  gap: 8px;
}
.summary button {
  background: #f5f9fd;
  padding: 12px;
  border-radius: 6px;
}
.summary strong {
  font-size: 1.3em;
}
.activity,
.dist {
  color: #526981;
  margin: 14px 0;
  width: 100%;
}
.activity small {
  margin-left: auto;
}
.dist em {
  flex: 1;
}
.pc button.dist {
  margin: 23px 0;
}
@media (max-width: 1290px) {
  .pair {
    grid-template-columns: minmax(0, 1.55fr) minmax(354px, 1fr);
  }
  .kpis b {
    padding: 6px;
  }
  .donut {
    width: 120px;
    height: 120px;
  }
  .split {
    gap: 8px;
  }
  em {
    width: 32px;
  }
}
@media (max-width: 1100px) {
  .pair {
    grid-template-columns: minmax(0, 1fr);
  }
  .kpis {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
