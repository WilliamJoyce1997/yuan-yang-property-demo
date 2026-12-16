<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRoute } from 'vue-router'
import { useApp } from '../../stores/app'
import { go } from '../../router'
import { repairKinds } from '../../mock/grid'
import { useGrid } from '../grid'
import GridPicker from '../components/GridPicker.vue'
import Tag from '../components/Tag.vue'
import Banner from '../components/Banner.vue'
import Photos from '../components/Photos.vue'
const { part, url, gridOf } = useGrid(),
  s = useApp(),
  focus = useRoute().query.id
const town = s.role === '乡镇管理员',
  replies = ref<Record<string, string>>({}),
  q = ref(''),
  state = ref(''),
  resident = ref(false)
const issues = computed(() =>
  part.value.issues
    .filter(
      (x) =>
        (!state.value || x.state === state.value) &&
        [x.id, x.category, x.reason, x.location, s.addr(x.a)].join(' ').includes(q.value.trim()),
    )
    .sort((a, b) => Number(b.id === focus) - Number(a.id === focus)),
)
function convert(id: string) {
  s.ask('转入维修工单，交由管理人员受理派发？', () => {
    const ok = s.run({ op: '转维修', id })
    if (ok) go(url('/job/' + ok.id))
  })
}
</script>
<template>
  <Banner sub="问题台账 · 分级协调" /><GridPicker />
  <section class="stack">
    <div class="between">
      <h3>问题来源</h3>
      <button class="blue" @click="go(url('/report'))">＋ 问题上报</button>
    </div>
    <div class="row">
      <button :class="resident ? 'outline' : 'primary'" @click="resident = false">巡查与异常</button
      ><button :class="resident ? 'primary' : 'outline'" @click="resident = true">群众报修</button>
    </div>
    <div class="row" v-if="!resident">
      <input placeholder="搜索编号或描述" v-model="q" /><select v-model="state">
        <option value="">全部状态</option>
        <option v-for="t in new Set(part.issues.map((x) => x.state))" :value="t">
          {{ t }}（{{ part.issues.filter((x) => x.state === t).length }}）
        </option>
      </select>
    </div>
  </section>
  <template v-if="resident"
    ><section v-for="j in part.jobs.filter((j) => !j.issue)">
      <button class="line" @click="go(url('/job/' + j.id))">
        <span
          >{{ s.addr(j.a) }}<small>{{ j.description }}</small></span
        ><Tag :text="j.stage" />
      </button>
    </section>
    <p v-if="!part.jobs.some((j) => !j.issue)" class="empty">暂无群众报修</p></template
  >
  <template v-else
    ><section v-for="x in issues" :key="x.id" class="stack">
      <div class="between">
        <b
          ><strong v-if="x.urgency === '紧急'" class="red">紧急 · </strong
          >{{ x.category || '资料与账务异常' }}</b
        ><Tag :text="x.state" />
      </div>
      <small
        >{{ x.id }} · {{ gridOf(x.a)?.town }} / {{ gridOf(x.a)?.name }}<br />{{
          x.author || x.source || '业务核查'
        }}
        · {{ x.time }} {{ x.device }}</small
      >
      <button class="blue" v-if="!x.location" @click="go(url('/asset/' + x.a))">
        {{ s.addr(x.a) }} ›</button
      ><b v-else>{{ x.location }}</b>
      <div class="panel">{{ x.reason }}</div>
      <Photos v-if="x.photos?.length" :files="x.photos" />
      <small v-for="t in x.trail">{{ t.time }}　{{ t.by }} · {{ t.action }}　{{ t.note }}</small
      ><small v-if="!x.trail?.length">{{ x.reply }}</small>
      <button v-if="x.job" class="outline" @click="go(url('/job/' + x.job))">跟踪维修工单 ›</button>
      <template
        v-else-if="x.state === '待复核' || (town && ['待乡镇处理', '已复核待协调'].includes(x.state))"
      >
        <button class="primary" v-if="repairKinds[x.category || '']" @click="convert(x.id)">
          转维修工单
        </button>
        <textarea v-model="replies[x.id]" placeholder="填写处理结果或上报意见" maxlength="300" />
        <div class="actions">
          <button class="outline mini" @click="s.run({ op: '处理完成', id: x.id, text: replies[x.id] })">
            处理完成
          </button>
          <button
            v-if="town && x.state !== '已复核待协调'"
            class="outline mini"
            @click="s.run({ op: '复核', id: x.id, text: replies[x.id] || '' })"
          >
            复核协调
          </button>
          <button
            class="primary mini"
            @click="s.run({ op: town ? '上报' : '上报乡镇', id: x.id, text: replies[x.id] || '' })"
          >
            {{ town ? '模拟上报县级' : '上报乡镇' }}
          </button>
        </div></template
      >
    </section>
    <div v-if="!issues.length" class="empty">暂无匹配问题</div>
    <div class="tip">核查意见不改写租赁和账务数据。上报县级后可在此查看处理进度。</div></template
  >
</template>
