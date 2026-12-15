<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useApp } from '../../stores/app'
import { router } from '../../router'
import { categories, repairKinds } from '../../mock/grid'
import Banner from '../components/Banner.vue'
import Photos from '../components/Photos.vue'
const s = useApp(),
  q = useRoute().query
const device = s.v.devices.find((x) => x.id === q.device)
const grid = ref(String(q.grid || device?.grids[0] || s.v.grids[0]?.id || ''))
const assets = computed(() =>
  s.v.assets.filter((a) => a.grid === grid.value && (!device || a.estate === device.estate)),
)
const a = ref(''),
  area = ref(!!device),
  place = ref(device?.location || ''),
  reason = ref(device ? device.name + ' · ' + device.state + '，请检查设备通信。' : ''),
  urgency = ref('普通'),
  category = ref(device ? '门禁设备故障' : categories[0]),
  photos = ref<string[]>([])
const sites = computed(() =>
  area.value
    ? assets.value.filter((x, i, l) => l.findIndex((y) => y.estate === x.estate) === i)
    : assets.value,
)
watch([grid, area], () => (a.value = sites.value[0]?.id || ''), { immediate: true })
function submit() {
  const site = sites.value.find((x) => x.id === a.value)
  if (!site || (area.value && !place.value.trim())) return s.say('请确认位置')
  const ok = s.run({
    op: '问题登记',
    data: {
      a: a.value,
      reason: reason.value.trim(),
      photos: photos.value,
      urgency: urgency.value,
      category: category.value,
      device: device?.id,
      location: area.value ? site.estate + ' · ' + place.value.trim() : '',
    },
  })
  if (ok) router.replace('/issues?id=' + ok.id + '&grid=' + grid.value)
}
</script>
<template>
  <Banner sub="网格巡查 · 问题上报" />
  <section class="stack">
    <h3>
      发现位置<small>{{ s.v.me.zone }} · {{ s.v.me.name }}</small>
    </h3>
    <select v-model="grid" aria-label="所属网格">
      <option v-for="g in s.v.grids.filter((g) => !device || device.grids.includes(g.id))" :value="g.id">
        {{ g.name }}
      </option>
    </select>
    <div class="row" v-if="!device">
      <button v-for="k in [false, true]" :class="area === k ? 'primary' : 'outline'" @click="area = k">
        {{ k ? '公共区域' : '物业资产' }}
      </button>
    </div>
    <select v-model="a" aria-label="关联位置">
      <option v-for="x in sites" :value="x.id">{{ area ? x.estate : s.addr(x.id) }}</option>
    </select>
    <input v-if="area" placeholder="具体位置，如北侧公共照明区" maxlength="60" v-model="place" />
    <small v-if="device">关联模拟设备 {{ device.id }} · {{ device.name }}</small>
  </section>
  <section class="stack">
    <h3>问题信息</h3>
    <div class="row">
      <select v-model="category" aria-label="问题类别" :disabled="!!device">
        <option v-for="c in categories">{{ c }}</option>
      </select>
      <select v-model="urgency" aria-label="紧急程度">
        <option>普通</option>
        <option>紧急</option>
      </select>
    </div>
    <textarea v-model="reason" placeholder="描述问题现象、影响及已采取的措施" maxlength="300" />
    <small>现场照片 · 最多 3 张</small><Photos :files="photos" edit @change="photos = $event" />
  </section>
  <div class="tip">
    {{
      repairKinds[category]
        ? '登记后可从台账转为维修工单，派发第三方维修公司。'
        : '提交后进入管理台账，由管理人员核查处理或逐级上报。'
    }}
  </div>
  <div class="dock">
    <button class="primary" @click="submit" :disabled="!reason.trim() || !a || (area && !place.trim())">
      提交问题
    </button>
  </div>
</template>
