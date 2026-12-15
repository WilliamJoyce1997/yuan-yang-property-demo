<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useApp } from '../../stores/app'
import { go, router } from '../../router'
import { byId, mask, roles } from '../../shared/domain'

import Icon from '../components/Icon.vue'

import Tag from '../components/Tag.vue'
import Banner from '../components/Banner.vue'

import GridPicker from '../components/GridPicker.vue'
import { useGrid } from '../grid'
const { part, url, gridOf } = useGrid()
const s = useApp(),
  route = useRoute(),
  id = String(route.params.id),
  page = route.name
const canReturn = !!history.state?.back
const a = computed(() => byId(s.v.assets, id)),
  query = ref(''),
  status = ref(''),
  estate = ref(''),
  building = ref(''),
  type = ref(String(route.query.type || '')),
  zone = ref(''),
  note = ref(a.value?.note || ''),
  issue = ref('')
const filtered = computed(() =>
  part.value.assets.filter(
    (x) =>
      (!type.value || x.type === type.value) &&
      (!zone.value || x.community === zone.value) &&
      (!estate.value || x.estate === estate.value) &&
      (!building.value || x.building === building.value) &&
      (!status.value || x.state === status.value) &&
      [x.id, s.addr(x.id), s.person(x.owner)].join(' ').includes(query.value.trim()),
  ),
)
const pending = computed(() => part.value.bindings.filter((b) => b.state === '待核验'))
</script>
<template>
  <Banner :sub="s.v.admin ? s.v.me.zone + ' · 资产档案' : '我的资产 · 绑定管理'" />
  <GridPicker v-if="!a" /><template v-if="page === 'bindings'">
    <section v-if="s.v.resident">
      <h3>可申请绑定的资产</h3>
      <p>仅列出演示身份可核验的收费关系，由辖区管理员核实后生效。</p>
      <div v-for="x in s.v.candidates" :key="x.id" class="line">
        <span>{{ x.estate }} {{ x.building + x.room }}</span
        ><button
          class="primary mini"
          :disabled="pending.some((b) => b.a === x.id)"
          @click="s.run({ op: '申请绑定', id: x.id })"
        >
          申请绑定
        </button>
      </div>
      <small v-if="!s.v.candidates.length">暂无可申请的资产</small>
    </section>
    <section>
      <h3>绑定记录 · {{ pending.length }} 笔待核验</h3>
      <div
        v-for="b in [...part.bindings].sort(
          (x, y) => Number(y.state === '待核验') - Number(x.state === '待核验'),
        )"
        :key="b.id"
        class="split"
      >
        <div class="between">
          <span
            >{{ s.v.assets.some((a) => a.id === b.a) ? s.addr(b.a) : '资产 ' + b.a
            }}<small>{{ s.person(b.user) }} · {{ b.id }}</small></span
          ><Tag :text="b.state" />
        </div>
        <div v-if="s.v.admin && b.state === '待核验'" class="actions">
          <button class="outline mini" @click="go(url('/asset/' + b.a))">查看档案</button
          ><button
            class="danger mini"
            @click="s.ask('确认拒绝本次绑定申请？', () => s.run({ op: '拒绝绑定', id: b.id }))"
          >
            拒绝</button
          ><button
            class="primary mini"
            @click="s.ask('已核对收费责任及申请人？', () => s.run({ op: '通过绑定', id: b.id }))"
          >
            核验通过
          </button>
        </div>
        <button
          v-if="s.v.resident && b.state === '已绑定'"
          class="danger mini"
          @click="
            s.ask('解除后将同时撤销该房屋尚未使用的访客凭证，继续吗？', () =>
              s.run({ op: '解除绑定', id: b.id }),
            )
          "
        >
          解除绑定
        </button>
      </div>
    </section></template
  >
  <template v-else-if="a"
    ><section>
      <h3>{{ s.addr(id) }}</h3>
      <div
        class="kv"
        v-for="[key, val] in [
          ['档案编号', id],
          ['管理网格', gridOf(a.id)?.name],
          ['乡镇负责人', gridOf(a.id)?.lead + ' · ' + mask(gridOf(a.id)?.phone || '')],
          ['物业类型', a.type],
          ['所属辖区', a.town + ' · ' + a.community],
          ['建筑面积', a.area + '㎡'],
          ['计费面积', a.base + '㎡'],
          ['使用状态', a.state],
          ['收费责任', s.person(a.owner) + ' · ' + a.relation],
          ['联系电话', mask(byId(s.v.people, a.owner)!.phone)],
          ['租期 / 责任期间', a.lease],
        ]"
        :key="key"
      >
        <span>{{ key }}</span><b>{{ val }}</b>
      </div>
      <button
        v-if="s.v.resident"
        class="primary full"
        @click="s.run({ op: '切换房屋', id }) && go('/bills')"
      >
        设为当前房屋并查看账单
      </button>
    </section>
    <section v-if="s.v.admin" class="stack">
      <h3>租赁同步 · 模拟</h3>
      <small>外部标识 {{ a.external }} · 租期及状态只读</small>
      <p v-for="e in s.v.events.filter((e) => e.a === id)" :key="e.id">
        {{ e.id }} · {{ e.time }}<br />{{ e.result }}
      </p>
      <textarea v-model="note" placeholder="房屋及住户服务备注" maxlength="200" /><button
        class="outline"
        @click="s.run({ op: '维护', id, text: note })"
      >
        保存服务备注</button
      ><textarea v-model="issue" placeholder="异常原因及待核查信息" maxlength="200" /><button
        class="primary"
        @click="s.run({ op: '异常', id, text: issue }) && go(url('/issues'))"
      >
        登记异常
      </button>
    </section></template
  >
  <template v-else
    ><section>
      <button class="line green" @click="go(url('/bindings'))">
        <span>房屋绑定管理 · {{ pending.length }} 笔待核验</span><Icon name="ChevronRight" />
      </button>
      <div v-if="s.v.admin" class="stack">
        <input placeholder="搜索房号、资产编号或住户" v-model="query" />
        <div class="row">
          <select v-model="type">
            <option value="">全部类型</option>
            <option>公租房</option>
            <option>商铺</option>
            <option>园区</option></select
          ><select v-model="status">
            <option value="">全部状态</option>
            <option>已入住</option>
            <option>已出租</option>
            <option>空置</option>
          </select>
        </div>
        <div class="row">
          <select v-model="zone" v-if="s.role === roles[2]">
            <option value="">全部社区</option>
            <option v-for="x in new Set(part.assets.map((a) => a.community))">{{ x }}</option></select
          ><select v-model="estate">
            <option value="">全部小区</option>
            <option v-for="x in new Set(part.assets.map((a) => a.estate))">{{ x }}</option></select
          ><select v-model="building">
            <option value="">全部楼栋</option>
            <option v-for="x in new Set(part.assets.map((a) => a.building).filter(Boolean))">
              {{ x }}
            </option>
          </select>
        </div>
        <button class="blue" @click="go(url('/issues'))">租赁及资产异常记录</button>
      </div>
    </section>
    <section v-for="x in filtered" :key="x.id">
      <button class="line" @click="go(url('/asset/' + x.id))">
        <Icon class="blue" name="House" /><span
          ><b>{{ page === 'people' ? s.person(x.owner) + ' · ' + x.relation : s.addr(x.id) }}</b
          ><small>{{
            page === 'people' ? s.addr(x.id) : x.type + ' · ' + x.area + '㎡ · ' + s.person(x.owner)
          }}</small></span
        ><Tag :text="x.state" /><Icon name="ChevronRight" /></button
      ><button
        v-if="s.v.resident"
        class="outline mini"
        @click="
          s.run({ op: '切换房屋', id: x.id }) && (canReturn ? router.back() : router.replace('/home'))
        "
      >
        {{ s.v.current?.id === x.id ? '当前房屋' : '切换到此房屋' }}
      </button>
    </section>
    <div v-if="!filtered.length" class="empty">暂无匹配房屋</div></template
  >
</template>
