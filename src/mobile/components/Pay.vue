<script setup lang="ts">
import { computed } from 'vue'
import { useApp } from '../../stores/app'
import { sum } from '../../mock/scope'
import { money } from '../../shared/domain'
import { router } from '../../router'
const props = defineProps<{ ids: string[] }>(),
  emit = defineEmits(['close']),
  s = useApp()
const selected = computed(() => s.v.bills.filter((b) => props.ids.includes(b.id)))
function pay(outcome: '成功' | '失败' | '取消') {
  const ok = s.run({ op: '支付', ids: props.ids, outcome })
  emit('close')
  if (ok && outcome === '成功') router.replace('/payments')
}
</script>
<template>
  <div class="veil">
    <section role="dialog">
      <h3>模拟支付确认</h3>
      <p>{{ s.addr(selected[0]?.a || '') }} · {{ selected.length }} 笔</p>
      <div v-for="b in selected" class="kv">
        {{ b.month }}<b>{{ money(b.amount) }}</b>
      </div>
      <div class="moneybox between">
        支付合计<b class="price">{{ money(sum(selected)) }}</b>
      </div>
      <p>以下操作仅模拟支付结果，不会扣款。</p>
      <button class="primary full" @click="pay('成功')">模拟支付成功</button>
      <div class="row">
        <button class="outline" @click="pay('失败')">模拟失败</button
        ><button class="outline" @click="pay('取消')">取消支付</button>
      </div>
    </section>
  </div>
</template>
