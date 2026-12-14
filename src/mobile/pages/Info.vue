<script setup lang="ts">
import { useRoute } from 'vue-router'
import { useApp } from '../../stores/app'
import { go, router, home } from '../../router'
import { mask } from '../../shared/domain'

import Icon from '../components/Icon.vue'

import Banner from '../components/Banner.vue'

const s = useApp(),
  route = useRoute(),
  page = route.name
</script>
<template>
  <Banner sub="智慧物业 · 便民高效" />
  <template v-if="page === 'settings'"
    ><section>
      <h3>演示设置</h3>
      <label v-if="s.v.resident" class="line"
        >新预约需管理员审核<input
          type="checkbox"
          :checked="s.v.review"
          @change="s.run({ op: '审核模式', enabled: !s.v.review })" /></label
      ><button class="line" @click="go('/login')">切换演示身份<Icon name="ChevronRight" /></button>
      <p>
        所有数据仅保存在当前浏览器的本站存储中，请勿录入真实个人信息。恢复后将清除模拟业务变更及上传的照片。
      </p>
      <button
        class="danger full"
        @click="
          s.ask('确定清除本站演示记录及照片并恢复初始数据吗？', async () => {
            await s.reset()
            router.replace(home())
          })
        "
      >
        恢复初始演示数据
      </button>
    </section></template
  >
  <section v-else-if="page === 'profile'">
    <h3>{{ s.role }}</h3>
    <p>{{ s.v.me.name }}　{{ mask(s.v.me.phone) }}</p>
    <p>授权范围　{{ s.v.me.zone }}</p>
    <button class="primary full" @click="go('/login')">切换演示身份</button>
  </section>
  <section v-else-if="page === 'faq'">
    <h3>常见问题</h3>
    <h4>如何体验房屋绑定？</h4>
    <p>进入我的房屋，申请绑定云创园区，再切换为社区管理员，在住户管理中核验申请。</p>
    <h4>为什么有的账单不能缴费？</h4>
    <p>已核销的账单无需重复缴费。存在争议或支付待核查时，请联系所在社区核实。</p>
    <h4>如何更换访客通行方式？</h4>
    <p>先撤销原授权，再重新申请。演示密码和二维码仅可在当前浏览器模拟核验一次，不能开启真实设备。</p>
    <h4>如何查看报修进度？</h4>
    <p>通过我的报修查看时间轴。维修结果审核后可确认并评价，尚未解决请填写原因退回。</p>
  </section>
  <section v-else>
    <h3>物业服务咨询</h3>
    <p>
      房屋绑定、账单和门禁问题请向所在社区服务窗口咨询，准备好房号或业务编号。维修进度可通过工单详情查询。
    </p>
    <p>演示环境不拨打电话，不连接在线客服。</p>
    <button class="outline" @click="go('/faq')">查看常见问题</button>
  </section>
</template>
