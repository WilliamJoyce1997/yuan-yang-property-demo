<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useApp } from '../../stores/app'
import { go } from '../../router'
import { byId, stamp, mask, visitState } from '../../shared/domain'

import Icon from '../components/Icon.vue'

import Banner from '../components/Banner.vue'

import { grantState } from '../../mock/grid'
import { useGrid } from '../grid'
const { url } = useGrid()
const s = useApp(),
  route = useRoute(),
  id = String(route.params.id)
import QRCode from 'qrcode'
const v = computed(() => byId(s.v.visits, id)),
  state = computed(() => (v.value ? visitState(v.value, s.now) : '')),
  image = ref(''),
  share = ref(false)
const active = computed(() => ['生效及可核验', '已授权待生效'].includes(state.value))
watch(
  () => v.value?.code,
  async (code) => {
    if (code && v.value?.method === '二维码通行')
      image.value = await QRCode.toDataURL(code, { scale: 12, margin: 4, errorCorrectionLevel: 'Q' })
  },
  { immediate: true },
)
async function copy() {
  try {
    await navigator.clipboard.writeText(v.value!.code)
    s.say('已复制演示凭证')
  } catch {
    s.say('当前浏览器不允许复制，请长按凭证文本')
  }
}
</script>
<template>
  <Banner sub="智慧门禁 · 访客通行" /><template v-if="v"
    ><section class="pass">
      <div class="band"><Icon name="ShieldCheck" />预约状态　{{ state }}</div>
      <div
        class="kv"
        v-for="[k, x] in [
          ['访客姓名', v.name + ' · ' + v.num + ' 人'],
          ['联系电话', mask(v.phone)],
          ['到访房屋', s.addr(v.a)],
          ['通行门区', v.gate],
          ['模拟设备', s.v.devices.find((u) => u.gate === v?.gate)?.name],
          ['凭证签发', v.code ? '已生成' : '未签发'],
          ['门禁授权', state === '已过期' ? state : grantState(v)],
          ['有效时间', stamp(v.start) + ' 至 ' + stamp(v.end).slice(11)],
          ['事由', v.reason],
          ['通行方式', v.method],
        ]"
      >
        <span>{{ k }}</span><b>{{ x }}</b>
      </div>
      <div v-if="active" class="center split">
        <img v-if="v.method === '二维码通行' && image" :src="image" alt="访客二维码" /><b
          v-else-if="v.method === '随机密码'"
          class="code"
          >{{ v.code }}</b
        ><button class="green full" @click="copy">
          <Icon name="Copy" :size="16" />复制{{ v.method === '随机密码' ? '密码' : '演示 Token' }}
        </button>
      </div>
    </section>
    <div class="row pad" v-if="active">
      <a v-if="image" class="outline center" :href="image" download="访客演示二维码.png">保存二维码</a
      ><button v-else class="outline" @click="copy">复制密码</button
      ><button class="primary" @click="share = true"><Icon name="Share2" />模拟分享</button>
    </div>
    <section v-if="state === '异常'" class="stack">
      <b class="orange">设备授权未生效，请联系管理人员核查</b
      ><button v-if="s.v.admin && v.code" class="primary" @click="s.run({ op: '重试授权', id })">
        重新模拟授权
      </button>
    </section>
    <section v-if="s.v.admin && state === '待审核'" class="row">
      <button class="danger" @click="s.ask('确定拒绝这次申请？', () => s.run({ op: '拒绝预约', id }))">
        拒绝申请</button
      ><button class="primary" @click="s.run({ op: '通过预约', id })">审核通过</button>
    </section>
    <div class="tip">仅限本次演示，有效期内可核验一次。更换通行方式请撤销后重新预约。</div>
    <section>
      <button v-if="s.v.admin && v.code" class="line blue" @click="go(url('/verify?id=' + id))">
        模拟设备核验<Icon name="ChevronRight" /></button
      ><button class="line" @click="go(url('/logs?id=' + id))">
        本次通行记录<Icon name="ChevronRight" /></button
      ><button class="line" @click="go(url('/visits'))">全部访客预约<Icon name="ChevronRight" /></button
      ><button
        class="line red"
        v-if="active || ['待审核', '异常'].includes(state)"
        @click="s.ask('撤销后原凭证不可再使用，确认撤销？', () => s.run({ op: '撤销预约', id }))"
      >
        撤销预约</button
      ><button
        class="line green"
        v-if="s.v.resident && !active && state !== '待审核'"
        @click="go('/invite')"
      >
        重新预约
      </button>
    </section>
    <div v-if="share && active" class="veil" @click.self="share = false">
      <section class="center">
        <h3>访客分享预览</h3>
        <p>{{ v.gate }} · {{ stamp(v.start) }} 至 {{ stamp(v.end).slice(11) }}</p>
        <img v-if="image" :src="image" /><b v-else class="code">{{ v.code }}</b
        ><small>{{ v.code }}</small>
        <p>仅演示分享内容，未向外发送。</p>
        <button class="primary full" @click="share = false">关闭</button>
      </section>
    </div></template
  >
</template>
<style scoped>
.pass {
  padding: 0 20px 16px;
  margin: 14px;
  overflow: hidden;
}
.band {
  margin: 0 -20px 8px;
  padding: 16px 20px;
  background: linear-gradient(120deg, #34b998, #45c7a7);
  font-size: 17px;
  font-weight: bold;
  color: #fff;
}
.kv {
  border-bottom: 1px solid var(--line);
  padding: 9px 0;
}
img {
  image-rendering: pixelated;
  width: min(74%, 220px);
  border: 1px solid #b3e7db;
  border-radius: 9px;
}
.code {
  display: block;
  font-size: 32px;
  letter-spacing: 5px;
  background: #edfaf5;
  color: #06875c;
  margin: 16px auto;
  padding: 14px;
  border-radius: 9px;
}
a {
  text-decoration: none;
}
</style>
