<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useApp } from '../../stores/app'
import { go } from '../../router'
import { address, money, overdue } from '../../shared/domain'
import { sum } from '../../mock/scope'
import Icon from '../components/Icon.vue'

import Tag from '../components/Tag.vue'
import Banner from '../components/Banner.vue'
import Tabs from '../components/Tabs.vue'
const s = useApp(),
  route = useRoute()
import Pay from '../components/Pay.vue'
const page = route.name
const tab = ref(String(route.query.tab || '全部')),
  selected = ref<string[]>([]),
  pay = ref(false)
const a = computed(() => s.v.current),
  list = computed(() =>
    s.v.bills.filter(
      (b) => b.a === a.value?.id && (tab.value === '全部' || !!b.paid === (tab.value === '已缴')),
    ),
  )
watch(tab, () => (selected.value = []))
</script>
<template>
  <template v-if="page === 'payments'"
    ><Banner sub="物业缴费 · 收款记录" />
    <section v-for="p in s.v.payments" :key="p.id">
      <div class="between">
        <b>{{ s.addr(p.a) }}</b
        ><b class="green">{{ money(p.amount) }}</b>
      </div>
      <p>{{ p.channel || "模拟微信支付" }}{{ p.refunded ? " · 已退款" : "" }}　{{ p.time }}</p>
      <small>支付单号 {{ p.id }}</small
      ><button v-for="i in p.ids" class="line blue" @click="go('/bill/' + i)">
        {{ i }}<Icon name="ChevronRight" />
      </button>
    </section>
    <div v-if="!s.v.payments.length" class="empty">暂无缴费记录</div></template
  >
  <template v-else
    ><div class="banner house">
      <div class="between">
        <b><Icon name="House" :size="16" /> 当前房屋</b
        ><button class="mini outline" @click="go('/assets')">
          切换房屋 <Icon name="ChevronRight" :size="14" />
        </button>
      </div>
      <strong>{{ address(a) }}</strong
      ><span v-if="a">建筑面积 {{ a.area }}㎡</span>
    </div>
    <Tabs class="blueTabs" v-model="tab" :items="['全部', '待缴', '已缴']" />
    <section v-for="b in list" :key="b.id">
      <div class="between">
        <label class="row"
          ><input v-if="!b.paid && !b.hold" v-model="selected" type="checkbox" :value="b.id" /><Icon
            :name="b.paid ? 'FileCheck' : 'FileText'"
            :class="b.paid ? 'green' : 'blue'"
          /><b>{{ b.month.replace('-', '年') }}月物业费</b></label
        ><Tag :text="b.paid ? '已缴' : b.hold || (overdue(b) ? '逾期待缴' : '待缴')" />
      </div>
      <button class="between full split" @click="go('/bill/' + b.id)">
        <span class="muted" style="text-align: left"
          >{{ b.paid ? '实缴' : '应缴' }}金额　<b :class="{ price: !b.paid }">{{ money(b.amount) }}</b
          ><small>{{
            b.paid ? '缴费日期 ' + b.paid.slice(0, 10) : '账单生成日期 ' + b.created
          }}</small></span
        ><span class="outline mini">查看详情 ›</span>
      </button>
    </section>
    <div v-if="!list.length" class="empty">暂无账单</div>
    <div v-if="a && tab !== '已缴'" class="dock">
      <button class="primary" @click="selected.length ? (pay = true) : s.say('请先勾选待缴账单')">
        <Icon name="Wallet" />合并缴费
        {{ selected.length ? money(sum(list.filter((b) => selected.includes(b.id)))) : '' }}
      </button>
    </div>
    <Pay v-if="pay" :ids="selected" @close="pay = false"
  /></template>
</template>
<style scoped>
.house {
  margin: 10px;
  border-radius: 13px;
  min-height: 100px;
  color: #153452;
}
.house button {
  background: #fff;
  border: 0;
}
.house strong {
  color: #11253b;
}
</style>
