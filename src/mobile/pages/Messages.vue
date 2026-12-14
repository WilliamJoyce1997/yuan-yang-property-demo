<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useApp } from '../../stores/app'
import { go } from '../../router'
import { byId, day } from '../../shared/domain'

import Icon from '../components/Icon.vue'

import Banner from '../components/Banner.vue'
import Tabs from '../components/Tabs.vue'
const s = useApp(),
  route = useRoute(),
  id = String(route.params.id),
  page = route.name
const tab = ref('全部'),
  categories = ['全部', '通知公告', '缴费提醒', '报修消息', '访客消息', '系统消息']
const list = computed(() => s.v.messages.filter((m) => tab.value === '全部' || m.type === tab.value))
if (page === 'message') s.run({ op: '阅读', id }, true)
const item = computed(() => (page === 'message' ? byId(s.v.messages, id) : byId(s.v.notices, id)))
</script>
<template>
  <Banner sub="消息通知 · 及时了解" />
  <template v-if="page === 'messages'"
    ><Tabs v-model="tab" :items="categories" /><button
      v-for="m in list"
      :key="m.id"
      class="card msg"
      @click="go('/message/' + m.id)"
    >
      <i
        class="tile"
        :class="['', 'blue', 'green', 'blue', 'green', 'purple'][categories.indexOf(m.type)]"
        ><Icon
          :name="['', 'Megaphone', 'Coins', 'Wrench', 'QrCode', 'Settings'][categories.indexOf(m.type)]"
          :size="26" /><em v-if="!m.read" /></i
      ><span class="grow"
        ><span class="between"
          ><b>{{ m.title }}</b
          ><small>{{
            m.time.slice(0, 10) === day() ? '今天 ' + m.time.slice(11) : m.time.slice(0, 10)
          }}</small></span
        >
        <p>{{ m.text }}</p></span
      ><Icon name="ChevronRight" :size="15" />
    </button>
    <div v-if="!list.length" class="empty">暂无此类消息</div></template
  >
  <section v-else-if="page === 'news'">
    <h3>物业公告</h3>
    <button v-for="n in s.v.notices" :key="n.id" class="line" @click="go('/notice/' + n.id)">
      <span
        >{{ n.title }}<small>{{ n.time }}</small></span
      ><Icon name="ChevronRight" />
    </button>
  </section>
  <section v-else-if="item">
    <h3>{{ item.title }}</h3>
    <small>{{ item.time }}</small>
    <p>{{ item.text }}</p>
    <button v-if="'path' in item" class="primary full" @click="go(item.path)">查看相关业务</button>
  </section>
</template>
<style scoped>
.msg {
  display: flex;
  gap: 12px;
  width: calc(100% - 20px);
  text-align: left;
  padding: 14px 11px;
}
.msg .tile {
  width: 44px;
  height: 44px;
}
.msg em {
  right: 0;
}
.msg p {
  margin: 3px 0 0;
}
.msg small {
  font-size: 11px;
}
</style>
