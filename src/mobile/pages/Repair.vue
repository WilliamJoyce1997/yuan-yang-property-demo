<script setup lang="ts">
import { ref } from 'vue'

import { useApp } from '../../stores/app'
import { go, router } from '../../router'
import { day, kinds } from '../../shared/domain'

import Icon from '../components/Icon.vue'

import Banner from '../components/Banner.vue'

const s = useApp()
import Photos from '../components/Photos.vue'
const a = ref(s.v.current?.id || ''),
  kind = ref(kinds[0]),
  description = ref(''),
  photos = ref<string[]>([]),
  person = ref(''),
  phone = ref(''),
  date = ref(day(Date.now() + 86400000)),
  time = ref('09:30')
function submit() {
  const ok = s.run({
    op: '报修',
    data: {
      a: a.value,
      kind: kind.value,
      description: description.value,
      photos: photos.value,
      name: person.value,
      phone: phone.value,
      appointment: date.value + ' ' + time.value,
    },
  })
  if (ok) router.replace('/job/' + ok.id)
}
</script>
<template>
  <Banner sub="在线报修 · 及时响应" /><template v-if="a">
    <section>
      <h3>报修房屋</h3>
      <select v-model="a">
        <option v-for="x in s.v.assets" :value="x.id">{{ s.addr(x.id) }}</option>
      </select>
    </section>
    <section>
      <h3>报修类型</h3>
      <div class="grid4">
        <button v-for="(x, i) in kinds" :class="{ chosen: x === kind }" @click="kind = x">
          <Icon :name="['Droplet', 'DoorOpen', 'Building2', 'LayoutGrid'][i]" />{{ x
          }}<i v-if="x === kind"><Icon name="Check" :size="12" /></i>
        </button>
      </div>
    </section>
    <section>
      <h3>
        问题描述<small>{{ description.length }}/200</small>
      </h3>
      <textarea
        v-model.trim="description"
        maxlength="200"
        placeholder="请简要描述故障现象，如水管漏水、灯具不亮等"
      />
    </section>
    <section>
      <h3>上传图片<small>最多 3 张</small></h3>
      <Photos :files="photos" edit @change="photos = $event" />
    </section>
    <section>
      <h3>联系人信息</h3>
      <label class="field"
        ><Icon name="UserRound" /><span>联系人姓名</span
        ><input v-model.trim="person" placeholder="请输入演示姓名" maxlength="24" /></label
      ><label class="field"
        ><Icon name="Phone" /><span>联系电话</span
        ><input v-model="phone" inputmode="tel" maxlength="11" placeholder="请输入虚拟联系电话"
      /></label>
    </section>
    <section>
      <h3>期望上门时间</h3>
      <label class="field"
        ><Icon name="CalendarDays" /><span>上门日期</span
        ><input type="date" :min="day()" v-model="date" /></label
      ><label class="field"
        ><Icon name="Clock" /><span>上门时间</span><input type="time" v-model="time"
      /></label>
    </section>
    <div class="dock">
      <button class="primary" @click="submit"><Icon name="Send" />提交报修</button>
    </div></template
  >
  <section v-else><button @click="go('/bindings')">请先绑定房屋</button></section>
</template>
<style scoped>
section {
  padding-block: 10px;
  margin: 8px;
}
h3 {
  margin-bottom: 6px;
}
.grid4 button {
  position: relative;
  flex-direction: column;
  background: #f4f7fb;
  border: 1px solid transparent;
  border-radius: 9px;
  padding: 8px 0;
  font-size: 12px;
}
.grid4 .chosen {
  border-color: var(--green);
  background: #eafaf6;
}
.chosen i {
  position: absolute;
  right: -3px;
  top: -5px;
  background: var(--green);
  color: white;
  border-radius: 50%;
  width: 16px;
  height: 16px;
  display: grid;
  place-items: center;
}
.field {
  padding: 2px 0;
  min-height: 35px;
}
</style>
