<script setup lang="ts">
import { ref, computed, watch } from 'vue'

import { useApp } from '../../stores/app'
import { go, router } from '../../router'
import { day, stamp } from '../../shared/domain'

import Icon from '../components/Icon.vue'

import Banner from '../components/Banner.vue'

const s = useApp()
const a = ref(s.v.current?.id || ''),
  name = ref(''),
  phone = ref(''),
  num = ref(1),
  reason = ref(''),
  method = ref<'随机密码' | '二维码通行'>('随机密码')
const units = computed(() =>
  s.v.devices.filter((u) =>
    s.v.assets.some((x) => x.id === a.value && x.estate === u.estate && u.grids.includes(x.grid!)),
  ),
)
const selected = ref('')
const device = computed(() => units.value.find((u) => u.id === selected.value) || units.value[0])
watch(
  units,
  (list) => {
    if (!list.some((u) => u.id === selected.value)) selected.value = list[0]?.id || ''
  },
  { immediate: true },
)
watch(
  device,
  (u) => {
    if (u && !u.methods.includes(method.value)) method.value = u.methods[0]
  },
  { immediate: true },
)
const initial = stamp().endsWith('23:59') ? Date.now() + 60000 : Date.now()
const date = ref(day(initial)),
  start = ref(stamp(initial).slice(11)),
  end = ref(day(initial + 7200000) === date.value ? stamp(initial + 7200000).slice(11) : '23:59')
function submit() {
  const ok = s.run({
    op: '预约',
    data: {
      a: a.value,
      name: name.value,
      phone: phone.value,
      num: num.value,
      reason: reason.value,
      method: method.value,
      device: device.value?.id,
      start: Date.parse(date.value + 'T' + start.value),
      end: Date.parse(date.value + 'T' + end.value),
    },
  })
  if (ok) router.replace('/pass/' + ok.id)
}
</script>
<template>
  <Banner sub="访客预约 · 安全通行" /><template v-if="a"
    ><section>
      <h3>来访信息</h3>
      <label class="field"
        ><Icon name="UserRound" /><span>访客姓名</span
        ><input v-model.trim="name" maxlength="24" placeholder="请输入访客姓名" /></label
      ><label class="field"
        ><Icon name="Phone" /><span>联系电话</span
        ><input v-model="phone" inputmode="tel" maxlength="11" placeholder="请输入联系电话"
      /></label>
      <div class="field">
        <Icon name="Users" /><span>来访人数</span
        ><button class="step" @click="num = Math.max(1, num - 1)">−</button> {{ num }}
        <button class="step" @click="num = Math.min(99, num + 1)">＋</button>
      </div>
    </section>
    <section>
      <h3>访问安排</h3>
      <label class="field"
        ><Icon name="CalendarDays" /><span>到访日期</span><input type="date" v-model="date" :min="day()"
      /></label>
      <div class="field">
        <Icon name="Clock" /><span>到访时段</span
        ><input aria-label="开始时间" type="time" v-model="start" />至<input
          aria-label="结束时间"
          type="time"
          v-model="end"
        />
      </div>
      <label class="field"
        ><Icon name="PenLine" /><span>来访事由</span
        ><textarea v-model="reason" maxlength="100" placeholder="如亲友探访、家政服务等" />
      </label>
    </section>
    <section>
      <h3>访问房屋</h3>
      <select v-model="a">
        <option v-for="x in s.v.assets" :value="x.id">{{ s.addr(x.id) }}</option>
      </select>
    </section>
    <section>
      <h3>通行方式</h3>
      <select v-if="units.length > 1" aria-label="通行门区" v-model="selected">
        <option v-for="u in units" :value="u.id">{{ u.gate }}</option>
      </select>
      <p v-if="!device">该区域暂无启用的门禁设备</p>
      <p v-if="device">{{ device?.gate }} · {{ device?.name }}</p>
      <small v-if="device"
        >模拟设备{{ device?.state }} ·
        {{
          device?.methods.length === 1 ? '仅支持' + device.methods[0] : ''
        }}
        签发后需取得门禁授权</small
      >
      <div class="row">
        <button
          v-for="m in device?.methods"
          class="method"
          :class="{ chosen: method === m }"
          @click="method = m"
        >
          <Icon :name="m === '随机密码' ? 'LockKeyhole' : 'QrCode'" /><span
            >{{ m }}<small>{{ m === '随机密码' ? '一次性密码' : '访客二维码' }}</small></span
          ><Icon v-if="method === m" name="Check" :size="16" />
        </button>
      </div>
    </section>
    <div class="tip">
      <b>有效时段说明</b><br />预约时段内仅可使用一次。{{
        s.v.review ? '需经管理员审核' : '免审核签发'
      }}，可在设置切换场景。请填写虚构资料。
    </div>
    <div class="dock">
      <button class="primary" :disabled="!device" @click="submit">
        <Icon name="QrCode" />{{ s.v.review ? '提交预约' : '生成通行凭证' }}
      </button>
    </div></template
  >
  <section v-else><button @click="go('/bindings')">请先绑定房屋</button></section>
</template>
<style scoped>
.step {
  background: #edf3f8;
  border-radius: 6px;
  width: 29px;
  height: 27px;
}
.method {
  background: #f5f8fc;
  border: 1px solid transparent;
  color: var(--blue);
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  padding: 10px 2px;
}
.chosen {
  background: #e9fbf5;
  color: var(--green);
  border-color: currentColor;
}
section {
  padding-block: 10px;
}
h3 {
  margin-bottom: 5px;
}
.field textarea {
  flex: 1;
  min-width: 0;
}
.field input[type='time'] {
  font-size: 13px;
}
@media (max-width: 350px) {
  .field {
    gap: 4px;
  }
}
</style>
