<script setup lang="ts">
import { ref } from 'vue'

import { useApp } from '../../stores/app'
import { go } from '../../router'
import { roles } from '../../shared/domain'

import Tag from '../components/Tag.vue'
import Banner from '../components/Banner.vue'

const s = useApp()
const replies = ref<Record<string, string>>({})
</script>
<template>
  <Banner sub="辖区协同 · 异常跟进" />
  <section v-for="x in s.v.issues" :key="x.id">
    <div class="between">
      <b>{{ s.addr(x.a) }}</b
      ><Tag :text="x.state" />
    </div>
    <p>{{ x.reason }}</p>
    <small>{{ x.time }}　{{ x.reply }}</small
    ><button class="blue" @click="go('/asset/' + x.a)">查看来源档案</button
    ><template v-if="s.role === roles[2] && ['待复核', '已复核待协调'].includes(x.state)">
      <textarea v-model="replies[x.id]" placeholder="填写复核或上报意见" />
      <div class="actions">
        <button class="outline" @click="s.run({ op: '复核', id: x.id, text: replies[x.id] || '' })">
          复核协调</button
        ><button class="primary" @click="s.run({ op: '上报', id: x.id, text: replies[x.id] || '' })">
          模拟上报县级
        </button>
      </div></template
    >
  </section>
  <div class="tip">只记录核查意见，不改写租赁来源及账务数据。</div>
</template>
