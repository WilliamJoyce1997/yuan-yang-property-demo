<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useApp } from '../../stores/app'

import { byId, money, overdue, cycleMonths } from '../../shared/domain'

import Icon from '../components/Icon.vue'

import Tag from '../components/Tag.vue'
import Banner from '../components/Banner.vue'

const s = useApp(),
  route = useRoute(),
  id = String(route.params.id)
import Pay from '../components/Pay.vue'
const b = computed(() => byId(s.v.bills, id)),
  a = computed(() => byId(s.v.assets, b.value?.a || '')),
  pay = ref(false),
  reason = ref('')
const channel = ref('现金'),
  receipt = ref(''),
  remark = ref(''),
  showCash = ref(false)
function record() {
  const amount = b.value!.amount
  s.ask('确认已收到 ' + money(amount) + ' 并模拟核销此账单？', () =>
    s.run({
      op: '线下收款',
      id,
      amount,
      channel: channel.value,
      receipt: receipt.value,
      remark: remark.value,
    }),
  )
}
</script>
<template>
  <template v-if="b && a"
    ><Banner sub="物业缴费 · 安全便捷" />
    <section>
      <h3>账单基本信息</h3>
      <div class="kv">
        <span>账单名称</span><b>{{ b.month }} 物业费</b>
      </div>
      <div class="kv">
        <span>账单编号</span><b>{{ id }}</b>
      </div>
      <div class="kv">
        <span>缴费对象</span><b>{{ s.addr(b.a) }} · {{ s.person(b.user) }}</b>
      </div>
      <div class="kv">
        <span>账单状态</span
        ><Tag :text="b.paid ? '已缴' : b.hold || (overdue(b) ? '逾期待缴' : '待缴')" />
      </div>
    </section>
    <section>
      <h3>费用明细</h3>
      <div class="kv">
        <span>{{ a.type }}物业管理费</span><b>{{ money(b.amount) }}</b>
      </div>
      <div class="kv">
        费用期间<b>{{ b.created }} 至 {{ b.due }}</b>
      </div>
      <div class="kv">
        已缴金额<b>{{ money(b.paid ? b.amount : 0) }}</b>
      </div>
      <small v-if="b.paid">核销时间 {{ b.paid }}</small>
      <div class="between moneybox">
        <b>合计金额</b><strong class="price">{{ money(b.amount) }}</strong>
      </div>
    </section>
    <section>
      <h3>计费快照 · {{ b.rule.version }}</h3>
      <div class="panel">
        {{ b.rule.state }} · 按{{ b.rule.cycle || '月' }}计费 · 计费面积 × 单价 × 状态系数<br />{{
          b.rule.base
        }}㎡ × {{ b.rule.rate }} 元/㎡ × {{ b.rule.factor
        }}{{ cycleMonths(b.rule.cycle) > 1 ? ' × ' + cycleMonths(b.rule.cycle) : '' }} =
        {{ money(b.amount) }}<small>以上仅为演示参数，正式标准由管理方确认。</small>
      </div>
    </section>
    <section v-if="s.v.resident && !b.paid">
      <h3>支付方式</h3>
      <div class="row panel">
        <Icon class="green" name="MessageCircleMore" /><b>微信支付（模拟）</b
        ><Icon name="Check" class="green" />
      </div>
    </section>
    <div class="dock" v-if="s.v.resident && !b.paid">
      <span
        >应付 <b class="price">{{ money(b.amount) }}</b></span
      ><button class="primary" :disabled="!!b.hold" @click="pay = true">
        {{ b.hold ? '等待核查' : '立即支付' }}
      </button>
    </div>
    <Pay v-if="pay" :ids="[id]" @close="pay = false" />
    <section v-if="s.role === '乡镇管理员' && !b.paid && !b.hold" class="stack">
      <button class="primary" @click="showCash = !showCash">模拟线下收款</button>
      <template v-if="showCash"
        ><b>{{ s.v.me.name }} · 全额收款 {{ money(b.amount) }}</b>
        <select v-model="channel">
          <option>现金</option>
          <option>银行转账</option></select
        ><input v-model.trim="receipt" maxlength="40" placeholder="凭据编号" /><input
          v-model.trim="remark"
          maxlength="100"
          placeholder="收款备注"
        /><button class="outline" :disabled="!receipt || !remark" @click="record">
          确认登记
        </button></template
      >
    </section>
    <section v-if="s.v.admin">
      <h3>催缴与核查</h3>
      <p v-for="n in s.v.reminders.filter((x) => x.bill === id)" :key="n.id">
        {{ n.time }} · {{ n.by }} · {{ n.result }}<small v-if="n.next">跟进 {{ n.next }}</small>
      </p>
      <div v-if="!b.paid && !b.hold" class="stack">
        <textarea placeholder="登记费用争议原因" v-model="reason" /><button
          class="danger"
          @click="
            s.ask('登记后暂停催缴及缴费，等待核查。', () => s.run({ op: '争议', id, text: reason }))
          "
        >
          登记争议
        </button>
      </div>
      <p v-else>{{ b.hold ? '核查期间暂停催缴' : '已结清' }}</p>
    </section></template
  >
</template>
