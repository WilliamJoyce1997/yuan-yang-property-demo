<script setup lang="ts">
import { computed } from 'vue'
import { useApp } from '../../stores/app'
import { go } from '../../router'
import Icon from '../components/Icon.vue'
import Menu from '../components/Menu.vue'
import { address } from '../../shared/domain'
const s = useApp(),
  a = computed(() => s.v.current),
  due = computed(() => s.v.bills.filter((b) => b.a === a.value?.id && !b.paid))
</script>
<template>
  <div class="between location">
    <button @click="go('/assets')">
      <Icon name="MapPin" />元阳县<Icon name="ChevronDown" :size="16" /></button
    ><button aria-label="消息通知" @click="go('/messages')">
      <Icon name="Bell" /><em v-if="s.v.messages.some((x) => !x.read)" />
    </button>
  </div>
  <div class="landscape">
    <b>您好，欢迎使用元阳物业服务平台</b><small>让物业服务更便捷，让生活更安心</small>
  </div>
  <section>
    <h3>
      <Icon class="green" name="House" />我的房屋<button @click="go('/assets')">
        查看详情 <Icon name="ChevronRight" :size="15" />
      </button>
    </h3>
    <button class="flat" @click="go(a ? '/asset/' + a.id : '/bindings')">
      <img src="/tower.png" alt="" /><span
        ><small class="between"
          ><span class="tag blue">当前房屋</span
          ><span class="tag green">{{ a?.type || '去绑定' }}</span></small
        ><b>{{ address(a) }}</b
        ><small v-if="a"
          >建筑面积 {{ a.area }}㎡　状态 <strong class="green">{{ a.state }}</strong></small
        ></span
      >
    </button>
  </section>
  <section class="fee">
    <h3><Icon name="Coins" />物业费</h3>
    <div class="between">
      <button @click="go('/bills?tab=待缴')">
        待缴账单<span
          ><b>{{ due.length }}</b> 笔</span
        ></button
      ><button @click="go('/bills')"><Icon name="FileSearch" />账单查询</button
      ><button @click="go('/payments')"><Icon name="ReceiptText" />缴费记录</button
      ><button class="primary" @click="go(a ? '/bills?tab=待缴' : '/bindings')">
        {{ a ? '立即缴费' : '先绑定' }} <Icon name="ChevronRight" :size="16" />
      </button>
    </div>
  </section>
  <section>
    <h3><Icon name="LayoutGrid" class="green" />便民服务</h3>
    <Menu
      :items="[
        ['Coins', '物业缴费', '查账及在线缴费', '/bills'],
        ['QrCode', '访客通行', '邀请访客通行', '/invite', 'green'],
        ['Wrench', '在线报修', '提交维修申请', '/repair', 'green'],
        ['CalendarDays', '缴费记录', '查看历史缴费', '/payments'],
      ]"
    />
  </section>
  <section>
    <h3><Icon name="Megaphone" class="blue" />物业公告</h3>
    <button class="line" v-for="n in s.v.notices" :key="n.id" @click="go('/notice/' + n.id)">
      <span>{{ n.title }}</span
      ><small>{{ n.time.slice(0, 10) }}</small
      ><Icon name="ChevronRight" />
    </button>
  </section>
</template>
<style scoped>
.location {
  margin: 8px 17px 12px;
  font-weight: 600;
}
.location button {
  position: relative;
}
.location button:last-child {
  width: 32px;
}
.location em {
  right: 2px;
}
.landscape {
  margin: 0 9px;
  border-radius: 12px;
  aspect-ratio: 4.05;
  padding: 0 17px 9px;
  font-size: clamp(14px, 4vw, 18px);
  color: #063b68;
}
.landscape small {
  margin-top: 3px;
}
.flat {
  background: linear-gradient(110deg, #f4fafc, #edf5fc);
  width: 100%;
  border-radius: 12px;
  justify-content: flex-start;
  padding: 7px;
  text-align: left;
  gap: 12px;
}
.flat img {
  width: 24%;
  mix-blend-mode: multiply;
  border-right: 1px solid #d3e3ed;
  padding-right: 7px;
}
.flat .between {
  justify-content: start;
  margin-bottom: 4px;
}
.flat b {
  font-size: 16px;
}
.fee {
  background: linear-gradient(158deg, #1699b8, #20b4b5 64%, #8ad7dd);
  color: white;
  padding-top: 9px;
}
.fee .between {
  color: #172337;
  background: #faffff;
  border-radius: 10px;
  padding: 11px 8px;
  gap: 4px;
}
.fee button:not(.primary) {
  font-size: 12px;
  flex-direction: column;
  gap: 2px;
  flex: 1;
}
.fee button:nth-child(2) {
  border-inline: 1px solid #deeaed;
}
.fee button:not(.primary) svg,
.fee b {
  color: var(--green);
}
.fee b {
  font-size: 21px;
  line-height: 1.1;
}
.fee .primary {
  font-size: 14px;
  padding: 7px 11px;
  min-height: 35px;
}
.line {
  font-size: 12px;
  padding: 7px 0;
}
section {
  padding: 10px;
}
h3 {
  margin-bottom: 8px;
}
@media (max-width: 350px) {
  .fee button:not(.primary) {
    font-size: 11px;
  }
  .fee .primary {
    font-size: 12px;
    padding: 6px;
  }
  .flat small {
    font-size: 11px;
  }
}
</style>
