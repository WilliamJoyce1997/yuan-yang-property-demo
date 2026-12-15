<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { go } from '../../router'
import { useApp } from '../../stores/app'
import { byId, visitState } from '../../shared/domain'
import { useGrid } from '../grid'
import GridPicker from '../components/GridPicker.vue'
import Icon from '../components/Icon.vue'
import Banner from '../components/Banner.vue'
import Tag from '../components/Tag.vue'
const { part, url } = useGrid(),
  route = useRoute(),
  s = useApp(),
  id = String(route.params.id || '')
const u = computed(() => byId(part.value.devices, id))
const search = ref(''),
  filter = ref('')
const list = computed(() =>
  part.value.devices.filter(
    (x) =>
      (!filter.value || x.state === filter.value) &&
      [x.id, x.name, x.gate].join(' ').includes(search.value.trim()),
  ),
)
const names = (ids: string[]) =>
  s.v.grids
    .filter((g) => ids.includes(g.id))
    .map((g) => g.name)
    .join('、')
const related = computed(() => part.value.visits.filter((v) => v.gate === u.value?.gate))
const records = computed(() =>
  s.v.grants.filter((t) => t.device === id && related.value.some((v) => v.id === t.visit)),
)
</script>
<template>
  <Banner sub="模拟门禁 · 设备联动" />
  <template v-if="!id"
    ><GridPicker />
    <section class="stack">
      <h3>
        辖区门禁<small>模拟设备 {{ part.devices.length }} 台</small>
      </h3>
      <div class="row">
        <input v-model="search" placeholder="搜索门区或编号" /><select v-model="filter">
          <option value="">全部状态</option>
          <option>在线</option>
          <option>离线</option>
          <option>异常</option>
        </select>
      </div>
    </section>
    <section v-for="x in list" :key="x.id">
      <button class="line" @click="go(url('/device/' + x.id))">
        <i class="tile" :class="x.state === '在线' ? 'green' : 'orange'"><Icon name="DoorOpen" /></i
        ><span
          ><b>{{ x.name }}</b
          ><small>{{ x.id }} · {{ x.gate }}</small></span
        ><Tag :text="x.state" /><Icon name="ChevronRight" />
      </button>
      <small>{{ names(x.grids) }} · {{ x.methods.join(' / ') }}</small>
    </section>
    <div v-if="!list.length" class="empty">未找到设备</div></template
  >
  <template v-else-if="u">
    <section>
      <h3>{{ u.name }}<Tag :text="u.state" /></h3>
      <div
        v-for="[key, value] in [
          ['设备编号', u.id],
          ['乡镇', u.town],
          ['关联网格', names(u.grids)],
          ['通行门区', u.gate],
          ['安装位置', u.location],
          ['支持凭证', u.methods.join(' / ')],
          ['最近通信', u.last],
        ]"
        class="kv"
      >
        <span>{{ key }}</span
        ><b>{{ value }}</b>
      </div>
    </section>
    <section class="stack">
      <h3>设备联动模拟</h3>
      <div class="row">
        <button
          v-for="state in ['在线', '离线', '异常'] as const"
          :class="state === u.state ? 'primary' : 'outline'"
          @click="s.run({ op: '设备状态', id, state })"
        >
          {{ state }}
        </button>
      </div>
      <small>{{
        u.state === '在线'
          ? '模拟通信正常，可核验已授权凭证。'
          : '通信中断，无法放行。恢复在线后可重试失败的授权。'
      }}</small>
      <div class="row">
        <button class="primary" @click="go(url('/verify?device=' + id))">模拟核验</button
        ><button class="outline" @click="go(url('/report?device=' + id))">登记设备故障</button>
      </div>
      <button class="line blue" @click="go(url('/logs?device=' + id))">
        <span>通行记录 · {{ part.logs.filter((l) => l.device === id).length }} 次核验</span
        ><Icon name="ChevronRight" />
      </button>
    </section>
    <section>
      <h3>关联预约</h3>
      <button class="line" v-for="v in related" @click="go(url('/pass/' + v.id))">
        <span
          >{{ v.name }} · {{ v.method }}<small>{{ v.id }}</small></span
        ><Tag :text="visitState(v, s.now) === '异常' ? '授权失败' : visitState(v, s.now)" /><Icon
          name="ChevronRight"
        />
      </button>
      <p v-if="!related.length">暂无关联预约</p>
    </section>
    <section v-if="records.length">
      <h3>模拟授权回执</h3>
      <p v-for="t in records">
        {{ t.result }} · {{ t.visit }}<small>{{ t.time }}</small>
      </p>
    </section>
  </template>
  <div class="tip">设备状态和通行结果仅供演示，不连接硬件或触发真实开门。</div>
</template>
