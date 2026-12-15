<script setup lang="ts">
defineProps<{ text: string }>()
</script>
<template>
  <span
    class="tag"
    :class="
      /异常|离线|失败|停用|门区不匹配|无效|拒绝|过期|撤销|争议|逾期|未触达|已解除/.test(text)
        ? 'red'
        : /待|处理|核查/.test(text)
          ? 'orange'
          : 'green'
    "
    >{{ text }}</span
  >
</template>
