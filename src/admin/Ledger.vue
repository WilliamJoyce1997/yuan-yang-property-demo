<script setup lang="ts">
import { computed, reactive, ref, watch, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import {
  Search,
  Download,
  RotateCcw,
  Plus,
  ArrowDownUp,
  X,
  ChevronRight,
  ChevronLeft,
  BellRing,
  ScanLine,
} from 'lucide-vue-next'
import GridDetail from './GridDetail.vue'
import { path } from './menu'
import { useRouter } from 'vue-router'
const router = useRouter()
import QRCode from 'qrcode'
import { money, overdue, day } from '../shared/domain'
import { sum } from '../mock/scope'
import { useApp } from '../stores/app'
import { labels } from './menu'
import { type Fields, addActions, records, billPages } from './records'
import { fields } from './forms'
import { operate } from './operations'
import Photos from '../mobile/components/Photos.vue'
const props = defineProps<{ section: string }>(),
  key = props.section,
  s = useApp(),
  route = useRoute()
const db = computed(() => s.adminData),
  stat = ['gridStats', 'townStats', 'estateStats', 'performance'].includes(key)
const month = ref(String(route.query.month || '')),
  query = ref(String(route.query.q || '')),
  before = ref(String(route.query.before || '')),
  assetId = ref(String(route.query.asset || '')),
  selected = ref<string[]>([]),
  sort = ref(''),
  direction = ref(1),
  page = ref(1),
  size = ref(10),
  filters = reactive<Fields>({
    状态: String(route.query.status || ''),
    物业类型: String(route.query.type || ''),
    网格: String(route.query.grid || ''),
    乡镇: String(route.query.town || ''),
    小区: String(route.query.estate || ''),
    时效: String(route.query.delay || ''),
    收款类别: String(route.query.channel || ''),
    服务商: String(route.query.provider || ''),
  }),
  open = ref(!!route.query.open)
const rows = computed(() => records(db.value, key, month.value, s.now))
const options = computed(() => {
  const result: Record<string, string[]> = {}
  for (const k of [
    '乡镇',
    '网格',
    '负责人',
    ...(['allocation', 'assets', 'leases'].includes(key) ? ['社区', '楼栋'] : []),
    '小区',
    '收款类别',
    '时效',
    '来源',
    '问题类别',
    '紧急程度',
    '类型',
    '状态',
    '物业类型',
    '账期',
    '报修类型',
    '服务商',
    '通行方式',
    '渠道',
    '角色',
    '操作人',
  ]) {
    const values = Array.from(
      new Set(rows.value.flatMap((r) => (r.data[k] || '').split('、')).filter(Boolean)),
    )
    if (filters[k] && !values.includes(filters[k])) values.push(filters[k])
    if (values.length && !(key === 'assets' && k === '类型')) result[k] = values.sort().reverse()
  }
  return result
})
Object.keys(options.value).forEach((k) => (filters[k] ??= ''))
if (billPages.includes(key)) filters.账期 = month.value
const submitted = ref(String(route.query.submitted || ''))
const matches = (r: ReturnType<typeof records>[number], ignoreStatus = false) =>
  (!submitted.value || r.data.提交时间?.startsWith(submitted.value)) &&
  (!assetId.value || r.data.资产编号 === assetId.value) &&
  (!before.value || r.data.账期 < before.value) &&
  (ignoreStatus || !open.value || !['已完成', '已解决'].includes(r.data.状态)) &&
  Object.entries(filters).every(
    ([k, v]) => !v || (ignoreStatus && k === '状态') || r.data[k]?.split('、').includes(v),
  ) &&
  (r.id + ' ' + Object.values(r.data).join(' ')).toLowerCase().includes(query.value.trim().toLowerCase())
const counts = computed(() => rows.value.filter((r) => matches(r, true)))
const filtered = computed(() => {
  const list = rows.value.filter((r) => matches(r))
  function comparable(x: string) {
    return (x || '').replace(/[¥,㎡%]/g, '').trim()
  }
  if (sort.value)
    list.sort((a, b) => {
      const x = comparable(a.data[sort.value]),
        y = comparable(b.data[sort.value])
      return (
        direction.value *
        (isFinite(+x) && isFinite(+y) ? +x - +y : x.localeCompare(y, 'zh-CN', { numeric: true }))
      )
    })
  return list
})
const totals = computed(() => {
  if (!billPages.includes(key)) return []
  const ids = new Set(filtered.value.map((r) => r.id))
  const bills = db.value.bills.filter((b) => ids.has(b.id))
  const received = sum(bills.filter((b) => b.paid))
  return [
    ['应收', sum(bills)],
    ['已收', received],
    ['待缴', sum(bills) - received],
    ['其中逾期', sum(bills.filter((b) => overdue(b, day(s.now))))],
  ] as const
})
const periods = computed(() =>
  [
    ...new Set([
      ...db.value.bills.map((b) => b.month),
      ...db.value.jobs.map((j) => j.history[0].time.slice(0, 7)),
      ...db.value.visits.map((v) => v.time.slice(0, 7)),
      ...db.value.logs.map((l) => l.time.slice(0, 7)),
    ]),
  ]
    .sort()
    .reverse(),
)

const presets: Fields = {
  grids: '网格 网格编号 乡镇 负责人 协管 资产 收缴率 状态',
  issues: '问题类别 问题描述 网格 紧急程度 处理人 状态 上报时间',
  assets: '房屋 网格 乡镇 类型 责任人 计费面积 状态',
  bindings: '绑定编号 住户 房屋 网格 乡镇 状态',
  jobs: '工单编号 来源 网格 报修类型 服务商 状态 时效',
  ratings: '工单编号 房屋 网格 服务商 评价 意见 完成时间',
  payments: '支付单号 缴费人 网格 金额 渠道 收款人 凭据编号 状态',
  reminders: '关联账单 房屋 网格 催缴时间 经办人 状态 下次跟进',
  visits: '访客 房屋 网格 通行方式 门区 授权 状态',
  events: '事件编号 房屋 网格 接收时间 处理结果',
  devices: '设备名称 门区 网格 状态 最近通信',
  gridStats: '网格 乡镇 资产 应收 实收 欠费 收缴率 待处理 在办工单',
  performance: '维修单位 现有工单 待接单 处理中 超时 已完成 完成率 平均响应 平均处理 平均评分',
}
const columns = computed(() =>
  billPages.includes(key)
    ? '账单编号 房屋 网格 责任人 账期 应收 状态'.split(' ')
    : presets[key]?.split(' ') || Object.keys(rows.value[0]?.data || {}).slice(0, stat ? 10 : 7),
)
const stages: Record<string, string[]> = {
  grids: ['启用', '停用'],
  devices: ['在线', '离线', '异常', '停用'],
  issues: ['待复核', '待乡镇处理', '已上报县级', '县级处理中', '维修中', '已解决'],
  jobs: ['待受理', '待派发', '待接单', '处理中', '待审核', '待确认', '已完成'],
  payments: ['待对账', '已核对', '金额差异', '已退款'],
}
function related(v: Fields) {
  const links: { key: string; q: Fields }[] = []
  const link = (to: string, q: Fields) => {
    if (to !== key) links.push({ key: to, q })
  }
  if (key === 'assets') link('leases', { id: id.value })
  if (v.资产编号 && key !== 'payments')
    for (const k of ['assets', 'bills', 'payments', 'issues', 'jobs', 'bindings'])
      link(k, k === 'assets' ? { id: v.资产编号 } : { asset: v.资产编号 })
  if (v.关联工单) link('jobs', { id: v.关联工单 })
  if (v.问题编号) link('issues', { id: v.问题编号 })
  if (key === 'payments') for (const b of v.关联账单.split('、')) link('bills', { id: b })
  if (key === 'devices') for (const k of ['visits', 'grants', 'logs', 'issues']) link(k, { q: id.value })
  if (key === 'leaders' || key === 'townStats')
    for (const k of ['grids', 'assets', 'debt', 'issues']) link(k, { town: v.乡镇 })
  if (key === 'gridStats') {
    link('grids', { id: id.value })
    for (const k of ['bills', 'paid', 'debt', 'jobs', 'issues', 'devices', 'logs'])
      link(k, { grid: v.网格, ...(['bills', 'paid', 'debt'].includes(k) ? { month: month.value } : {}) })
  }
  if (key === 'estateStats')
    for (const k of ['assets', 'bills', 'jobs', 'devices']) link(k, { estate: v.小区 })
  if (['grants', 'logs'].includes(key) && v.预约编号) link('visits', { id: v.预约编号 })
  if (key === 'performance' || key === 'vendors') link('jobs', { provider: v.维修单位 || v.服务商 })
  if (key === 'visits') for (const k of ['grants', 'logs']) link(k, { q: id.value })
  return links
}
const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / size.value)))
const shown = computed(() =>
  filtered.value.slice((page.value - 1) * size.value, page.value * size.value),
)
const selectable = computed(() =>
  shown.value.filter((r) => r.actions.includes('催缴') || r.actions.includes('划网')).map((r) => r.id),
)
const allocation = key === 'allocation'
const batch = ['allocation', 'bills', 'debt', 'unpaid'].includes(key)
watch([query, month, size, open, filters], () => {
  page.value = 1
  selected.value = []
})
watch(pages, (n) => (page.value = Math.min(page.value, n)))
function pickStage(t: string) {
  filters.状态 = t
  open.value = false
}
function reset() {
  before.value = ''
  submitted.value = ''
  assetId.value = ''
  query.value = ''
  month.value = ''
  sort.value = ''
  open.value = false
  for (const k in filters) filters[k] = ''
  selected.value = []
  page.value = 1
}
function order(k: string) {
  direction.value = sort.value === k ? -direction.value : 1
  sort.value = k
  page.value = 1
}
function download() {
  const cols = Object.keys(filtered.value[0].data)
  function escape(x: string) {
    return '"' + (/^[=+@\-\t\r]/.test(x) ? "'" : '') + x.replaceAll('"', '""') + '"'
  }
  const csv = [cols, ...filtered.value.map((r) => cols.map((c) => r.data[c] || ''))]
    .map((xs) => xs.map(escape).join(','))
    .join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }))
  a.download = labels[key] + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
const modal = ref(''),
  id = ref(''),
  form = ref<Fields>({}),
  error = ref(''),
  qr = ref('')
const active = computed(() => rows.value.find((r) => r.id === id.value))
const formFields = computed(() => fields(db.value, key, modal.value, id.value))
function launch(action: string, target = '') {
  id.value = target
  modal.value = action
  error.value = ''
  qr.value = ''
  form.value = Object.fromEntries(formFields.value.map((f) => [f.name, f.value]))
  const data = active.value?.data
  if (action === '详情' && data?.凭证 && data.通行方式 === '二维码通行')
    QRCode.toDataURL(data.凭证, { width: 200 }).then((x) => (qr.value = x))
}
watch(
  () => s.externalRevision,
  () => {
    selected.value = []
    if (modal.value && !(modal.value === '详情' && active.value)) {
      modal.value = ''
      s.say('另一页面更新了数据，请核对后重新操作')
    }
  },
)
function escapeKey(e: KeyboardEvent) {
  if (e.key === 'Escape') modal.value = ''
}
onMounted(() => {
  if (route.query.id && rows.value.some((r) => r.id === route.query.id))
    launch('详情', String(route.query.id))
  window.addEventListener('keydown', escapeKey)
})
onUnmounted(() => window.removeEventListener('keydown', escapeKey))
function submit() {
  try {
    const result = s.adminCommit((d) => operate(d, key, modal.value, id.value, form.value))
    s.say(result)
    modal.value = ''
    selected.value = []
  } catch (e) {
    error.value = (e as Error).message
  }
}
function toggle(k: string, x: string) {
  const values = new Set(form.value[k].split('、').filter(Boolean))
  if (values.has(x)) values.delete(x)
  else values.add(x)
  form.value[k] = Array.from(values).join('、')
}
const tips: Record<string, string> = {
  rules:
    '演示单价按每平方米每月计，出账按所选周期折算。新版本按生效账期用于后续出账，历史账单保留原快照。',
  allocation: '划网按同乡镇、同社区办理。资产调整后，历史账单按当前网格归集，经办信息保留。',
  devices: '门区与小区内相关网格共享。设备通信、授权及通行均为模拟。',
  payments: '按支付单对账，渠道金额由人工模拟输入。退款将整笔冲回并恢复关联账单。',
  events: '以下为模拟租赁事件，未接入外部租赁系统。',
  leases: '租期及状态来自演示档案，租赁交易与租金由外部系统管理。',
  visits: '仅模拟门区核验。随机密码是演示扩展，二维码凭证只含演示标识。',
  debt: '仅列出超过到期日且未缴清的账单。争议和待核查账单暂停催缴。',
  accounts: '移动端固定四种演示身份，管理辖区变更同步影响移动端数据范围。',
  notices: '新建公告先存为草稿，发布后在授权范围内可见。编辑已发布公告将同步更新移动端。',
  performance:
    '按提交月和当前承接单位统计。响应时间从派单算到接单，处理时间从提交算到确认完成。超时指处理中且已过预计上门时间。',
}
const hint =
  tips[key] || (stat ? '资产为当前快照，费用按账期、工单按提交月统计。欠费仅含逾期未缴金额。' : '')
const describe: Record<string, string> = {
  批量出账: '按所选范围及账期计算物业费，已出账及停用资产自动跳过。',
  新增账单: '采用所选账期生效的演示费率和资产计费面积。',
  退款: '确认模拟整笔退款？对应账单将恢复待缴。',
  新增规则: '单价单位为元/㎡，空置系数大于 0 且不超过 1。',
  复核结案: '结案保留原始同步记录。涉及挂起账单时，请在账单管理中另行核查。',
  模拟核验: '模拟一次性核验，不操作真实设备。',
  批量催缴: '确认对所选账单发起催缴？',
}
</script>
<template>
  <div v-if="stages[key]" class="panel stages">
    <button
      v-for="t in ['', ...stages[key]]"
      :class="{ picked: filters.状态 === t && !open }"
      @click="pickStage(t)"
    >
      <span>{{ t || '全部记录' }}</span><strong>{{
        t ? counts.filter((r) => r.data.状态 === t).length : counts.length
      }}</strong>
    </button>
  </div>
  <div class="panel search-panel">
    <button v-if="submitted" class="blue" @click="submitted = ''">{{ submitted }} 提交 ×</button
    ><button v-if="before" class="blue" @click="before = ''">{{ before }} 之前 ×</button
    ><button class="blue" v-if="assetId" @click="assetId = ''">{{ assetId }} ×</button>
    <label class="lookup"
      ><Search :size="16" /><input
        v-model="query"
        :placeholder="'搜索' + labels[key] + '、编号或关键词'"
    /></label>
    <select v-if="stat" v-model="month" aria-label="统计月份">
      <option value="">全部月份</option>
      <option v-for="x in periods">{{ x }}</option>
    </select>
    <select v-for="(values, label) in options" :key="label" v-model="filters[label]" :aria-label="label">
      <option value="">全部{{ label }}</option>
      <option v-for="x in values" :value="x">{{ x }}</option>
    </select>
    <label v-if="key === 'jobs' || key === 'issues'"
      ><input type="checkbox" v-model="open" />未完成</label
    >
    <button class="btn" @click="reset"><RotateCcw :size="14" />重置</button>
  </div>
  <section class="contracts" v-if="key === 'performance' && filtered.length">
    <div class="panel" v-for="r in shown">
      <h2>
        {{ r.data.维修单位
        }}<button
          class="blue"
          @click="
            router.push({ path: path('jobs'), query: { provider: r.data.维修单位, submitted: month } })
          "
        >
          查看工单 ›
        </button>
      </h2>
      <div class="service">
        <div>
          <strong>{{ r.data.已完成 }}</strong> / {{ r.data.现有工单 }} 单完成
        </div>
        <span>{{ r.data.平均评分 }}</span>
      </div>
      <div class="track">
        <i
          v-for="(t, j) in ['已完成', '待确认', '待审核', '处理中', '待接单']"
          :title="t + ' ' + r.data[t]"
          :style="{
            background: ['#11ab94', '#57c5bf', '#317de5', '#85bafa', '#efaa4c'][j],
            width: (100 * Number(r.data[t])) / Math.max(1, Number(r.data.现有工单)) + '%',
          }"
        />
      </div>
      <small
        >待接单 {{ r.data.待接单 }}　处理中 {{ r.data.处理中 }}　待审核 {{ r.data.待审核 }}　待确认
        {{ r.data.待确认 }}</small
      >
    </div>
  </section>
  <div class="panel ledger">
    <div class="commands">
      <h2>
        {{ labels[key] }}<small>共 {{ filtered.length }} 条</small>
      </h2>
      <button v-for="a in addActions[key]" class="btn primary" @click="launch(a)">
        <component :is="a === '模拟核验' ? ScanLine : Plus" :size="16" />{{ a }}
      </button>
      <button
        v-if="batch"
        class="btn"
        :disabled="!selected.length"
        @click="launch(allocation ? '批量划网' : '批量催缴', selected.join(','))"
      >
        <BellRing :size="15" />{{ allocation ? '批量划网' : '批量催缴' }} {{ selected.length || '' }}
      </button>
      <button class="btn" :disabled="!filtered.length" @click="download">
        <Download :size="15" />导出
      </button>
    </div>
    <p v-if="hint">{{ hint }}</p>
    <div v-if="totals.length" class="totals">
      <span v-for="[name, amount] in totals"
        >{{ name }} <b>{{ money(amount) }}</b></span
      >
    </div>
    <div class="sheet">
      <table>
        <thead>
          <tr>
            <th v-if="batch">
              <input
                type="checkbox"
                :aria-label="allocation ? '选择本页可划网资产' : '选择本页可催缴账单'"
                :disabled="!selectable.length"
                :checked="!!selectable.length && selectable.every((i) => selected.includes(i))"
                @change="
                  selected = selectable.every((i) => selected.includes(i))
                    ? selected.filter((i) => !selectable.includes(i))
                    : [...new Set([...selected, ...selectable])]
                "
              />
            </th>
            <th v-for="k in columns">
              <button @click="order(k)">
                {{ k }}<span v-if="sort === k">{{ direction === 1 ? '↑' : '↓' }}</span
                ><ArrowDownUp v-else :size="12" />
              </button>
            </th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in shown" :key="r.id" @dblclick="launch('详情', r.id)">
            <td v-if="batch">
              <input
                type="checkbox"
                v-model="selected"
                :value="r.id"
                :disabled="!r.actions.includes(allocation ? '划网' : '催缴')"
              />
            </td>
            <td v-for="c in columns" :title="r.data[c]">
              <span
                v-if="c === '状态'"
                class="badge"
                :class="
                  /已解决|在线|已缴|启用|通过|可核验|已完成|已绑定|已发布|已核对|已授权/.test(r.data[c])
                    ? 'ok'
                    : /待|处理中/.test(r.data[c])
                      ? 'warn'
                      : /离线|逾期|异常|争议|拒绝|差异|失效/.test(r.data[c])
                        ? 'red'
                        : ''
                "
                >{{ r.data[c] }}</span><button
                v-else-if="c === columns[0]"
                class="blue titlecell"
                @click="launch('详情', r.id)"
              >
                {{ r.data[c] }}</button
              ><span v-else>{{ r.data[c] || '—' }}</span>
            </td>
            <td>
              <button class="blue" @click="launch('详情', r.id)">详情</button
              ><button
                v-for="a in r.actions"
                :class="/删除|撤|驳回|拒绝|停用|退/.test(a) ? 'bad' : 'blue'"
                @click="launch(a, r.id)"
              >
                {{ a }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-if="!shown.length" class="empty">暂无匹配记录</div>
    </div>
    <div class="paginator">
      <span>共 {{ filtered.length }} 条</span
      ><select v-model="size" aria-label="每页条数">
        <option v-for="n in [5, 10, 20, 50]" :value="n">{{ n }} 条/页</option>
      </select>
      <button title="上一页" :disabled="page === 1" @click="page--"><ChevronLeft :size="15" /></button>
      <template v-for="n in pages"
        ><button
          v-if="Math.abs(page - n) <= 2 || n === 1 || n === pages"
          :class="{ primary: n === page }"
          @click="page = n"
        >
          {{ n }}
        </button></template
      >
      <button title="下一页" :disabled="page === pages" @click="page++">
        <ChevronRight :size="15" />
      </button>
    </div>
  </div>
  <div v-if="modal" class="pc-overlay" @click.self="modal = ''">
    <div role="dialog" class="pc-modal" :class="{ wide: key === 'grids' && modal === '详情' }">
      <h2>
        {{ modal === '详情' ? labels[key] + '详情' : modal
        }}<button aria-label="关闭弹窗" @click="modal = ''"><X :size="19" /></button>
      </h2>
      <template v-if="modal === '详情' && active">
        <GridDetail v-if="key === 'grids'" :grid="active" />
        <div class="related" v-else>
          <button
            class="blue"
            v-for="l in related(active.data)"
            @click="router.push({ path: path(l.key), query: l.q })"
          >
            {{ labels[l.key] }}{{ key === 'payments' && l.q.id ? ' · ' + l.q.id : '' }} ›
          </button>
        </div>
        <dl v-if="key !== 'grids'">
          <template v-for="(v, k) in active.data"
            ><dt>{{ k }}</dt>
            <dd>{{ v || '—' }}</dd></template
          >
        </dl>
        <img v-if="qr" :src="qr" alt="访客二维码" />
        <Photos v-if="active.photos.length" :files="active.photos" />
        <div v-if="active.history.length" class="timeline">
          <p v-for="item in active.history">{{ item }}</p>
        </div>
        <div class="pc-actions">
          <button v-for="a in active.actions" class="btn" @click="launch(a, id)">{{ a }}</button><button
            class="btn primary"
            @click="modal = ''"
          >
            关闭
          </button>
        </div>
      </template>
      <form v-else @submit.prevent="submit">
        <p v-if="active" class="subject">
          {{ Object.values(active.data).slice(0, 3).join(' · ') }} {{ active.data.应收 || '' }}
        </p>
        <p v-if="modal === '批量划网'">
          已选 {{ selected.length }} 处资产。请确认全部位于同一社区，且无在办事项。
        </p>
        <p v-if="modal === '批量催缴'">
          已选 {{ selected.length }} 笔，共
          {{ money(sum(db.bills.filter((b) => selected.includes(b.id)))) }}
        </p>
        <p v-if="describe[modal]">{{ describe[modal] }}</p>
        <p v-else-if="!formFields.length">确认执行“{{ modal }}”操作？</p>
        <div class="fields">
          <label v-for="f in formFields"
            ><span>{{ f.name }}</span>
            <select v-if="f.type === 'select'" v-model="form[f.name]" :required="!f.optional">
              <option v-if="!f.options?.length" value="">暂无符合条件的选项</option>
              <option v-for="[v, t] in f.options" :value="v">{{ t }}</option>
            </select>
            <div v-else-if="f.type === 'multiple'">
              <label v-for="[v, t] in f.options"
                ><input
                  type="checkbox"
                  :checked="form[f.name].split('、').includes(v)"
                  @change="toggle(f.name, v)"
                />{{ t }}</label
              >
            </div>
            <textarea
              v-else-if="f.type === 'textarea'"
              v-model.trim="form[f.name]"
              :required="!f.optional"
              maxlength="2000"
            />
            <input
              v-else
              :type="f.type"
              step="any"
              :value="form[f.name]"
              @input="form[f.name] = ($event.target as HTMLInputElement).value.trim()"
              :required="!f.optional"
              maxlength="100"
            />
          </label>
        </div>
        <p v-if="error" class="bad" role="alert">{{ error }}</p>
        <div class="pc-actions">
          <button type="button" class="btn" @click="modal = ''">取消</button
          ><button class="btn primary">确认</button>
        </div>
      </form>
    </div>
  </div>
</template>
<style scoped>
.contracts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(340px, 100%), 1fr));
  gap: 16px;
  margin-bottom: 16px;
}
.service {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 15px 0 6px;
  color: #627993;
}
.service strong {
  color: #083f74;
  font-size: 1.7em;
}
.service span {
  color: #b76610;
}
.track {
  display: flex;
  background: #ebf1fa;
  height: 9px;
  overflow: hidden;
  border-radius: 8px;
  margin-bottom: 12px;
}
.contracts button {
  font-size: 0.8em;
  font-weight: 400;
}

.pc .wide {
  width: 980px;
}
.pc .stages {
  display: flex;
  padding: 10px;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}
.pc .stages button {
  flex: 1;
  white-space: nowrap;
  text-align: left;
  padding: 11px 16px;
  background: #f6f9fd;
  color: #52647e;
  border-radius: 7px;
}
.pc .stages strong {
  display: block;
  font-size: 1.6em;
  color: #203754;
}
.pc .stages .picked {
  background: #e6f2ff;
  box-shadow: inset 0 0 0 1px #b9dafe;
}
.pc .stages .picked strong {
  color: #166ed0;
}
.related {
  display: flex;
  gap: 14px;
  flex-wrap: wrap;
}
.titlecell {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  vertical-align: middle;
}
.pc td:last-child {
  white-space: normal;
  min-width: 105px;
  max-width: 240px;
}
.pc td:last-child button {
  white-space: nowrap;
  margin: 2px 11px 2px 0;
}
dd {
  min-width: 0;
  overflow-wrap: anywhere;
}
.search-panel,
.commands,
.paginator,
.fields > label,
.lookup {
  display: flex;
  align-items: center;
  gap: 12px;
}
.search-panel,
.commands,
.paginator {
  flex-wrap: wrap;
}
.search-panel {
  margin-bottom: 18px;
}
.lookup {
  position: relative;
  flex: 1;
  min-width: min(240px, 100%);
  max-width: 360px;
}
.lookup svg {
  position: absolute;
  left: 12px;
  color: #8796ad;
}
.pc .lookup input {
  padding-left: 36px;
  width: 100%;
}
.search-panel select {
  max-width: 180px;
}
.commands {
  margin-bottom: 16px;
}
.commands h2 {
  margin-right: auto;
}
.ledger p,
.subject {
  color: #637992;
  font-size: 0.93em;
  padding: 9px 12px;
  border-radius: 6px;
  background: #f2f7fe;
}
.totals {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 32px;
  margin: 0 0 16px;
  padding: 12px 15px;
  background: #f3f9ff;
  color: #60748b;
  border-radius: 7px;
}
.totals b {
  margin-left: 4px;
  color: #243957;
}
.totals span:nth-child(2) b {
  color: #009679;
}
.totals span:last-child b {
  color: #cd544e;
}
.sheet {
  overflow: auto;
  max-width: 100%;
}
table {
  border-collapse: collapse;
  width: 100%;
  text-align: left;
  white-space: nowrap;
  font-size: 0.97em;
}
td,
th {
  padding: 14px 13px;
  border-bottom: 1px solid #edf1f6;
}
th {
  background: #f4f7fb;
  color: #55667c;
  font-weight: 600;
}
th button,
.paginator button {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  gap: 6px;
}
th svg {
  color: #aab7c8;
}
td {
  max-width: 235px;
  overflow: hidden;
  text-overflow: ellipsis;
  color: #34485e;
}
td:last-child,
th:last-child {
  position: sticky;
  right: 0;
  box-shadow: -5px 0 6px -6px #a8b6c9;
  max-width: none;
}
td:last-child {
  background: #fff;
}
tr:hover td {
  background: #f7fbff;
}
td button + button {
  margin-left: 13px;
}
.badge {
  display: inline-flex;
  background: #eef4fd;
  color: #437ac4;
  font-size: 0.91em;
  line-height: 1.8;
  padding: 1px 10px;
  border-radius: 5px;
}
.ok {
  background: #e5f8f2;
  color: #008972;
}
.warn {
  background: #fff4df;
  color: #bc6e0b;
}
.red {
  background: #fff0ef;
  color: #d44949;
}
.paginator {
  margin-top: 20px;
  justify-content: flex-end;
  color: #6c7f99;
  gap: 8px;
  font-size: 0.94em;
}
.paginator button {
  min-width: 30px;
  height: 30px;
  border-radius: 5px;
  border: 1px solid #e3e9f3;
}
.empty {
  padding: 70px;
  text-align: center;
  color: #8a9bb2;
}
dl {
  display: grid;
  grid-template-columns: 7em 1fr;
  line-height: 1.7;
}
dt,
dd {
  margin: 0;
  padding: 8px;
  border-bottom: 1px solid #edf1f6;
  white-space: pre-line;
}
dt {
  color: #75869a;
}
.fields > label > span {
  width: 6em;
  flex-shrink: 0;
}
.fields > label > :last-child {
  flex: 1;
}
.timeline {
  border-left: 2px solid #1cb8aa;
  padding-left: 15px;
  color: #52677e;
  font-size: 0.94em;
}
@media (max-width: 680px) {
  td:last-child,
  th:last-child {
    position: static;
  }
}
</style>
