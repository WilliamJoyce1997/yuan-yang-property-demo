<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Layers, ArrowUpRight, MapPin } from 'lucide-vue-next'
import { records, type Row } from './records'
import { useApp } from '../stores/app'
import { labels, path } from './menu'
const props = defineProps<{ grid: Row }>()
const g = computed(() => props.grid.data)
const store = useApp(),
  router = useRouter(),
  tab = ref('assets')
const tabs: Record<string, string> = {
  assets: '房屋 类型 责任人 计费面积 状态',
  people: '姓名 联系电话 责任关系 已绑定',
  bills: '账单编号 房屋 账期 应收 状态',
  issues: '问题类别 问题描述 上报时间 状态',
  jobs: '工单编号 报修类型 服务商 状态',
  devices: '设备名称 门区 最近通信 状态',
  visits: '访客 房屋 通行方式 授权 状态',
}
const rows = computed(() =>
  records(store.adminData, tab.value, '', store.now).filter((r) =>
    r.data.网格?.split('、').includes(g.value.网格),
  ),
)
const shortcuts = {
  资产: 'assets',
  应收: 'bills',
  实收: 'paid',
  欠费: 'debt',
  待处理: 'issues',
  在办工单: 'jobs',
}
function go(k: string, open = false) {
  router.push({ path: path(k), query: { grid: g.value.网格, open: open ? '1' : undefined } })
}
</script>
<template>
  <div class="profile">
    <Layers :size="34" />
    <div>
      <strong>{{ g.网格 }}</strong
      >　{{ grid.id }} · {{ g.状态 }}
      <div>{{ g.乡镇 }} / {{ g.社区 }}　{{ g.管理范围 }}</div>
    </div>
    <div class="lead">负责人　{{ g.负责人 }}　{{ g.联系电话 }}<br />协管人　{{ g.协管 }}</div>
  </div>
  <div class="figs">
    <button v-for="(k, t) in shortcuts" @click="go(k, ['issues', 'jobs'].includes(k))">
      {{ t }}<strong>{{ g[t] }}</strong>
    </button>
  </div>
  <div class="tabs">
    <button v-for="(_, k) in tabs" :class="{ chosen: k === tab }" @click="tab = k">
      {{ labels[k] }}
    </button>
  </div>
  <div class="list">
    <div class="line">
      <span v-for="c in tabs[tab].split(' ')">{{ c }}</span>
    </div>
    <button
      class="line"
      v-for="r in rows"
      @click="router.push({ path: path(tab), query: { id: r.id, grid: g.网格 } })"
    >
      <span v-for="c in tabs[tab].split(' ')" :title="r.data[c]">{{ r.data[c] || '—' }}</span>
    </button>
    <p v-if="!rows.length">暂无相关记录</p>
  </div>
  <footer>
    <span><MapPin :size="15" /> 全部账期 · 收缴率 {{ g.收缴率 }} · 已销项 {{ g.已销项 }} 件</span
    ><button class="blue" @click="go(tab)">
      进入{{ labels[tab] }}（{{ rows.length }}）<ArrowUpRight :size="14" />
    </button>
  </footer>
</template>
<style scoped>
.profile,
.tabs,
.figs,
footer,
footer span {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}
.profile {
  background: linear-gradient(110deg, #123d71, #10657a);
  color: #d5f1ff;
  padding: 16px 20px;
  border-radius: 9px;
  line-height: 1.85;
  font-size: 0.94em;
  overflow-wrap: anywhere;
}
.profile strong {
  font-size: 1.4em;
  color: white;
}
.lead,
footer button {
  margin-left: auto;
}
.figs {
  margin: 18px 0;
  gap: 8px;
}
.pc .figs button {
  flex: 1;
  text-align: left;
  background: #f4f8fc;
  border-radius: 6px;
  padding: 10px 13px;
  color: #5d728d;
}
.figs strong {
  display: block;
  font-size: 1.26em;
  color: #173860;
}
.figs button:nth-child(3) strong {
  color: #008b7a;
}
.figs button:nth-child(4) strong {
  color: #c95434;
}
.pc .tabs {
  gap: 16px;
  border-bottom: 1px solid #dfe9f4;
}
.pc .tabs button {
  padding: 6px 4px 10px;
  border-bottom: 3px solid transparent;
}
.pc .tabs .chosen {
  color: #126dde;
  border-color: currentColor;
  font-weight: bold;
}
.list {
  max-height: 225px;
  overflow: auto;
}
.pc .line {
  display: flex;
  width: 100%;
  align-items: center;
  text-align: left;
  padding: 10px;
  gap: 12px;
  border-bottom: 1px solid #eaf0f6;
}
.line span {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.line span:first-child {
  flex: 1.6;
}
.line:first-child {
  background: #f5f8fd;
  color: #58718c;
  position: sticky;
  top: 0;
}
footer {
  margin-top: 14px;
  color: #6a8095;
  font-size: 0.94em;
}
footer span {
  gap: 4px;
}
</style>
