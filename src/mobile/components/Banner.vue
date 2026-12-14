<script setup lang="ts">
defineProps<{ sub: string }>()
</script>
<template>
  <div class="banner">
    <strong>元阳物业服务</strong><span>{{ sub }}</span>
  </div>
</template>
