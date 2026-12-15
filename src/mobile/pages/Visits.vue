<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useApp } from '../../stores/app'
import { go } from '../../router'
import { byId, stamp, visitState } from '../../shared/domain'

import Icon from '../components/Icon.vue'

import Tag from '../components/Tag.vue'
import Banner from '../components/Banner.vue'
import Tabs from '../components/Tabs.vue'
import GridPicker from '../components/GridPicker.vue'
import { useGrid } from '../grid'
const { part, url } = useGrid()
const s = useApp(),
  route = useRoute(),
  page = route.name
const tab = ref(String(route.query.tab || '全部')),
  selected = byId(part.value.visits, String(route.query.id)),
  code = ref(selected?.code || ''),
  gate = ref(
    selected?.gate ||
      part.value.devices.find((d) => d.id === route.query.device)?.gate ||
      part.value.devices[0]?.gate ||
      '',
  ),
  fault = ref(false),
  result = ref('')
const visits = computed(() =>
  part.value.visits.filter((v) => tab.value === '全部' || visitState(v, s.now) === tab.value),
)
const logs = computed(() =>
  part.value.logs.filter(
    (l) =>
      (!route.query.device || l.device === route.query.device) &&
      (!route.query.id || l.visit === route.query.id) &&
      (tab.value === '全部' || (tab.value === '通过') === (l.result === '核验通过')),
  ),
)
function verify() {
  result.value =
    s.run({ op: '核验', code: code.value, gate: gate.value, fault: fault.value })?.result || ''
}
</script>
<template>
  <Banner sub="智慧门禁 · 来访记录" />
  <GridPicker v-if="page === 'visits'" /><template v-if="page === 'verify'"
    ><section class="stack">
      <h3>模拟门区核验</h3>
      <small
        >{{ part.devices.find((d) => d.gate === gate)?.name }} ·
        {{ part.devices.find((d) => d.gate === gate)?.state }}</small
      ><select v-model="gate" @change="result = ''">
        <option v-for="g in part.devices.map((d) => d.gate)">{{ g }}</option></select
      ><input v-model="code" placeholder="输入随机密码或二维码 Token" /><label class="line"
        >模拟设备通信异常<input type="checkbox" v-model="fault" /></label
      ><button class="primary" @click="verify">模拟核验</button
      ><strong v-if="result" :class="result === '核验通过' ? 'green' : 'red'">{{
        result === '核验通过' ? result : '核验未通过 · ' + result
      }}</strong
      ><small>仅写入演示记录，不会开启真实门禁。</small
      ><button class="blue" @click="go(url('/logs'))">查看核验日志</button>
    </section></template
  >
  <template v-else-if="page === 'logs'"
    ><Tabs v-model="tab" :items="['全部', '通过', '异常']" />
    <section v-for="l in logs" :key="l.id">
      <div class="between">
        <b>{{ l.gate }} {{ l.device }}</b
        ><Tag :text="l.result" />
      </div>
      <p>{{ l.time }}　{{ l.visit || '无匹配预约' }}</p>
    </section>
    <div class="empty" v-if="!logs.length">暂无核验记录</div>
    <button class="card blue" @click="go(url('/visits'))">查看全部预约</button></template
  >
  <template v-else
    ><div class="row pad">
      <button class="primary" @click="go(s.v.admin ? url('/verify') : '/invite')">
        {{ s.v.admin ? '模拟核验' : '新建预约' }}</button><button
        class="outline"
        @click="go(url('/logs'))"
      >
        通行记录
      </button>
    </div>
    <button class="card blue" v-if="s.v.admin" @click="go(url('/devices'))">
      门禁设备 · 模拟授权与异常 ›</button
    ><Tabs
      v-model="tab"
      :items="[
        '全部',
        '待审核',
        '生效及可核验',
        '已授权待生效',
        '已撤销',
        '审核拒绝',
        '已使用',
        '已过期',
        '异常',
      ]"
    />
    <section v-for="v in visits" :key="v.id">
      <button class="line" @click="go(url('/pass/' + v.id))">
        <Icon name="QrCode" class="green" /><span
          ><b>{{ v.name }} · {{ v.method }}</b
          ><small
            >{{ s.addr(v.a) }}<br />{{ stamp(v.start) }} 至 {{ stamp(v.end).slice(11) }}</small
          ></span
        ><Tag :text="visitState(v, s.now)" /><Icon name="ChevronRight" />
      </button>
    </section>
    <div v-if="!visits.length" class="empty">暂无相关预约</div></template
  >
</template>
