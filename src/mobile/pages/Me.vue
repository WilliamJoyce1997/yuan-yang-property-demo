<script setup lang="ts">
import { useApp } from '../../stores/app'
import { go } from '../../router'
import { mask } from '../../shared/domain'

import Icon from '../components/Icon.vue'
import Menu from '../components/Menu.vue'

import Banner from '../components/Banner.vue'

const s = useApp()
</script>
<template>
  <Banner sub="智慧物业 · 便民高效" /><button class="card watermark profile" @click="go('/profile')">
    <img src="/avatar.png" alt="" /><span class="grow"
      ><b>{{ s.v.me.name }}</b
      ><small><Icon name="Phone" :size="14" />　{{ mask(s.v.me.phone) }}</small></span
    ><Icon name="ChevronRight" />
  </button>
  <section>
    <Menu
      mode="list"
      :items="[['ArrowLeftRight', '切换演示身份', '当前身份 · ' + s.role, '/login', 'green']]"
    />
  </section>
  <section v-if="s.v.resident">
    <h3>我的资产</h3>
    <Menu
      mode="list"
      :items="[
        ['House', '我的房屋', '查看名下房屋信息', '/assets'],
        ['Link', '房屋绑定管理', '申请绑定或解除绑定', '/bindings', 'green'],
      ]"
    />
  </section>
  <section>
    <h3>我的服务</h3>
    <Menu
      mode="list"
      :items="
        s.v.resident
          ? [
              ['Coins', '缴费记录', '查看历史缴费明细', '/payments', 'green'],
              ['QrCode', '访客记录', '查看访客通行记录', '/visits'],
              ['Wrench', '我的报修', '查看报修工单进度及结果', '/jobs'],
            ]
          : s.v.admin
            ? [
                ['ChartColumn', '数据统计', s.v.me.zone, '/stats'],
                ['TriangleAlert', '异常复核', '辖区异常跟进', '/issues', 'orange'],
              ]
            : [
                ['BriefcaseBusiness', '服务商资料', '资质及审核状态', '/vendor'],
                ['Wrench', '维修工单', '已派发给本单位', '/jobs'],
              ]
      "
    />
  </section>
  <section>
    <h3>更多功能</h3>
    <Menu
      mode="list"
      :items="[
        ['CircleHelp', '常见问题', '服务说明与操作指引', '/faq'],
        ['Headset', '联系客服', '咨询平台使用、业务办理等问题', '/help', 'green'],
        ['Settings', '设置', '演示场景与数据恢复', '/settings'],
      ]"
    />
  </section>
</template>
<style scoped>
.profile {
  display: flex;
  width: calc(100% - 20px);
  gap: 15px;
  text-align: left;
  font-size: 17px;
}
.profile img {
  width: 56px;
  height: 56px;
  object-fit: cover;
  border-radius: 50%;
}
.profile small {
  margin-top: 5px;
}
section {
  padding-block: 9px;
}
h3 {
  margin-bottom: 2px;
}
</style>
