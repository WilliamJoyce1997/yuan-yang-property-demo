<script setup lang="ts">
import { computed } from 'vue'

import { useApp } from '../../stores/app'
import { go } from '../../router'
import { visitState } from '../../shared/domain'
import { metrics } from '../../mock/scope'
import Icon from '../components/Icon.vue'
import Menu from '../components/Menu.vue'
import Tag from '../components/Tag.vue'
import Banner from '../components/Banner.vue'

const s = useApp()
import { adminMenu } from '../menus'
const m = computed(() => metrics(s.v))
</script>
<template>
  <Banner sub="智慧物业 · 社区治理" />
  <section class="watermark row">
    <Icon :size="46" name="UserRoundCog" class="green" />
    <div>
      <b>当前角色　<Tag :text="s.role" /></b>
      <p>管理范围　{{ s.v.assets[0]?.town }} · {{ s.v.me.zone }}</p>
      <button class="blue" @click="go('/grids')">
        协管 {{ s.v.grids.length }} 个网格 · {{ s.v.me.name }} ›
      </button>
    </div>
  </section>
  <section>
    <h3>
      今日工作概览<small>数据更新 {{ s.v.updated.slice(5) }}</small>
    </h3>
    <div class="grid4">
      <button
        class="metric"
        v-for="(k, i) in ['待缴户数', '待处理报修', '待审核访客', '今日服务']"
        :class="['blue', 'orange', 'purple', 'green'][i]"
        @click="go(['/fees', '/jobs', '/visits?tab=待审核', '/stats'][i])"
      >
        <Icon :name="['Coins', 'Wrench', 'Users', 'CalendarCheck'][i]" :size="25" /><small>{{ k }}</small
        ><b>{{
          [m.homes, m.open, s.v.visits.filter((x) => visitState(x, s.now) === '待审核').length, m.today][
            i
          ]
        }}</b>
      </button>
    </div>
  </section>
  <section>
    <h3>常用功能</h3>
    <Menu mode="grid" :items="adminMenu" />
  </section>
  <section>
    <h3>社区待办</h3>
    <button class="line" @click="go('/bindings')">
      <span>房屋绑定核验</span
      ><Tag :text="s.v.bindings.filter((b) => b.state === '待核验').length + ' 笔待核验'" /><Icon
        name="ChevronRight"
      /></button
    ><button class="line" @click="go('/issues')">
      <span>资料及租赁异常</span><Tag :text="m.issues + ' 处待核查'" /><Icon name="ChevronRight" />
    </button>
  </section>
  <small class="center">今日服务按当日新增报修、预约和成功缴费订单计数。</small>
</template>
