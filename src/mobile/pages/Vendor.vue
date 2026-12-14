<script setup lang="ts">
import { computed, ref } from 'vue'

import { useApp } from '../../stores/app'

import { mask } from '../../shared/domain'

import Tag from '../components/Tag.vue'
import Banner from '../components/Banner.vue'

const s = useApp()
import Photos from '../components/Photos.vue'
const p = computed(() => s.v.vendors[0]),
  info = ref(''),
  files = ref<string[]>([])
</script>
<template>
  <Banner sub="维修服务 · 单位资料" />
  <section>
    <h3>{{ p.name }}</h3>
    <div class="kv">账号授权<Tag :text="p.approved ? '已审核通过' : '待审核'" /></div>
    <p>{{ p.person }} · {{ mask(p.phone) }}</p>
    <p>服务类别　{{ p.kinds.join('、') }}</p>
    <p>授权范围　{{ p.zones.join('、') }}</p>
    <p>入驻凭证　{{ p.cert }}</p>
  </section>
  <section class="stack">
    <h3>入驻资料补交</h3>
    <template v-if="p.update"
      ><Tag text="待县级审核" />
      <p>{{ p.update.time }}　{{ p.update.info }}</p>
      <Photos :files="p.update.files" /></template
    ><template v-else>
      <textarea v-model="info" placeholder="填写演示单位及拟补交的资质说明" /><Photos
        edit
        :files="files"
        @change="files = $event"
      /><button class="primary" @click="s.run({ op: '资质', text: info, files })">
        模拟提交资料
      </button></template
    ><small>请勿提交真实证照。新资料由总管理员审核，提交不改变现有服务授权。</small>
  </section>
</template>
