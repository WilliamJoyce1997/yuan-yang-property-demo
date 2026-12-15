<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useApp } from '../../stores/app'
import { router, home } from '../../router'
import { byId, stamp, mask, canServe } from '../../shared/domain'

import Icon from '../components/Icon.vue'

import Tag from '../components/Tag.vue'
import Banner from '../components/Banner.vue'

import { useGrid } from '../grid'
const { gridOf } = useGrid()
const s = useApp(),
  route = useRoute(),
  id = String(route.params.id)
import Photos from '../components/Photos.vue'
import type { Command } from '../../mock/actions'
type Act = Extract<Command, { op: '工单' }>['act']
const j = computed(() => byId(s.v.jobs, id)),
  person = computed(() => byId(s.v.vendors, j.value?.provider || ''))
const eligible = computed(() =>
  s.v.admin && j.value
    ? s.v.vendors.filter(
        (p) => p.id !== j.value!.provider && canServe(p, byId(s.v.assets, j.value!.a)!, j.value!.kind),
      )
    : [],
)
const pid = ref(eligible.value[0]?.id || ''),
  note = ref(''),
  eta = ref(stamp(Date.now() + 3600000).replace(' ', 'T')),
  before = ref<string[]>(j.value?.before || []),
  after = ref<string[]>(j.value?.after || []),
  rating = ref(5)
function act(act: Act) {
  const run = () => {
    const ok = s.run({
      op: '工单',
      id,
      act,
      note: note.value,
      pid: pid.value,
      eta: eta.value.replace('T', ' '),
      before: before.value,
      after: after.value,
      rating: rating.value,
    })
    if (ok) {
      note.value = ''
      pid.value = eligible.value[0]?.id || ''
      if (!j.value) router.replace(home())
      else window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }
  if (
    ['拒单', '改派', '审核退回', '未解决', '确认评价', '提交完工', '审核通过', '管理确认'].includes(act)
  )
    s.ask('确认执行“' + act + '”？本次操作将记录在处理进度中。', run)
  else run()
}
</script>
<template>
  <template v-if="j"
    ><Banner sub="在线报修 · 进度跟踪" />
    <section>
      <h3>工单基本信息</h3>
      <div
        class="kv"
        v-for="[k, v] in [
          ['工单编号', id],
          ['报修类型', j.kind],
          ['工单来源', j.issue ? '管理巡查 · ' + j.issue : '群众报修'],
          ['所属网格', gridOf(j.a)?.name],
          ['服务位置', j.location || s.addr(j.a)],
          ['管理联系人', gridOf(j.a)?.lead + ' · ' + mask(gridOf(j.a)?.phone || '')],
          ['提交时间', j.history[0].time],
          ['期望上门', j.appointment],
          ['联系人', j.name + ' · ' + mask(j.phone)],
        ]"
      >
        <span>{{ k }}</span><b>{{ v }}</b>
      </div>
      <div class="kv">当前状态<Tag :text="j.stage" /></div>
    </section>
    <section>
      <h3>故障描述</h3>
      <div class="panel">{{ j.description }}</div>
    </section>
    <section v-if="j.photos.length">
      <h3>报修图片</h3>
      <Photos :files="j.photos" />
    </section>
    <section>
      <h3>处理进度</h3>
      <div class="node" v-for="(h, i) in j.history" :key="i">
        <div class="between">
          <b>{{ h.action }}</b><small>{{ h.time }}</small>
        </div>
        <small>{{ h.by }} · {{ h.note }}</small
        ><Photos v-if="h.proof && h.proof[0] !== j.after[0]" :files="h.proof" />
      </div>
    </section>
    <section v-if="person">
      <h3>服务信息</h3>
      <p>{{ person.name }}　{{ person.person }} · {{ mask(person.phone) }}</p>
      <p v-if="j.eta">预计上门　{{ j.eta }}</p>
      <template v-if="j.before.length"
        ><h4>维修前</h4>
        <Photos :files="j.before" /></template
      ><template v-if="j.result"
        ><p>完工说明　{{ j.result }}</p>
        <Photos :files="j.after"
      /></template>
      <p v-if="j.rating">评价　{{ j.rating }} 星　{{ j.comment }}</p>
    </section>
    <template v-if="s.v.admin">
      <section v-if="j.issue && j.stage === '待确认'" class="stack">
        <h3>管理人员确认</h3>
        <textarea v-model="note" placeholder="填写现场验收意见，退回时必填" />
        <div class="actions">
          <button class="danger" @click="act('未解决')">未解决</button
          ><button class="primary" @click="act('管理确认')">确认完成并销项</button>
        </div>
      </section>
      <div v-if="j.stage === '待受理'" class="dock">
        <button class="primary" @click="act('受理')">受理工单</button>
      </div>
      <section class="stack" v-if="['待派发', '待接单', '处理中'].includes(j.stage)">
        <h3>{{ j.stage === '待派发' ? '选择维修服务商' : '授权改派' }}</h3>
        <template v-if="eligible.length"
          ><select v-model="pid">
            <option v-for="p in eligible" :value="p.id">{{ p.name }}</option></select
          ><small>云梯维修服务中心为可切换的演示账号，其他单位可演示改派。</small
          ><button class="primary" @click="act(j.stage === '待派发' ? '派单' : '改派')">
            {{ j.stage === '待派发' ? '确认派单' : '改派' }}
          </button></template
        ><small v-else>暂无其他符合服务范围的单位</small>
      </section>
      <section v-if="j.stage === '待审核'">
        <h3>完工审核</h3>
        <textarea v-model="note" placeholder="审核意见，退回时必填" />
        <div class="actions">
          <button class="danger" @click="act('审核退回')">审核退回</button
          ><button class="primary" @click="act('审核通过')">审核通过</button>
        </div>
      </section></template
    >
    <template v-if="s.v.provider"
      ><section class="stack" v-if="j.stage === '待接单'">
        <h3>预计上门时间</h3>
        <input type="datetime-local" v-model="eta" /><textarea
          v-model="note"
          placeholder="拒单时请填写原因"
        />
        <div class="actions">
          <button class="danger" @click="act('拒单')">拒单</button
          ><button class="primary" @click="act('接单')">确认接单</button>
        </div>
      </section>
      <section v-if="j.stage === '处理中'" class="stack">
        <h3>维修进展与凭证</h3>
        <small>维修前</small><Photos edit :files="before" @change="before = $event" /><small
          >维修后 · 提交完工时必填</small
        ><Photos edit :files="after" @change="after = $event" /><textarea
          v-model="note"
          placeholder="填写进度或维修结果说明"
        />
        <div class="actions">
          <button class="outline" @click="act('更新进度')">更新进度</button
          ><button class="primary" @click="act('提交完工')">提交完工</button>
        </div>
      </section></template
    >
    <template v-if="s.v.resident"
      ><section v-if="j.stage === '待确认'" class="stack">
        <h3>确认维修结果</h3>
        <div class="row">
          <button v-for="n in 5" :aria-label="n + '星'" @click="rating = n">
            <Icon
              name="Star"
              :class="n <= rating ? 'orange' : 'muted'"
              :fill="n <= rating ? 'currentColor' : 'none'"
            />
          </button>
        </div>
        <textarea v-model="note" placeholder="填写服务评价，未解决时请说明原因" />
        <div class="actions">
          <button class="danger" @click="act('未解决')">未解决</button
          ><button class="primary" @click="act('确认评价')">确认并评价</button>
        </div>
      </section>
      <div class="dock" v-else-if="person && j.stage !== '已完成'">
        <button
          class="primary"
          @click="s.say(person.person + ' · ' + mask(person.phone) + '（演示不拨号）')"
        >
          <Icon name="Phone" />联系维修人员
        </button>
      </div></template
    ></template
  >
</template>
<style scoped>
.kv {
  padding: 3px 0;
  font-size: 13px;
}
.node {
  position: relative;
  padding: 5px 10px 8px 17px;
  border-left: 2px solid #23b590;
  margin-left: 11px;
  font-size: 14px;
}
.node:before {
  content: '';
  width: 11px;
  height: 11px;
  background: var(--green);
  border: 2px solid white;
  border-radius: 50%;
  position: absolute;
  left: -8px;
  top: 7px;
}
.node:last-child {
  background: #e8fbf5;
  color: #007a55;
  border-radius: 0 9px 9px 0;
  border-color: transparent;
}
section {
  padding-block: 10px;
}
</style>
