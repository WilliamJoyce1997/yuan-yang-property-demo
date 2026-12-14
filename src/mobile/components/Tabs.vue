<script setup lang="ts">
const val = defineModel<string>({ required: true })
defineProps<{ items: readonly string[] }>()
</script>
<template>
  <div class="tabs">
    <button v-for="x in items" :key="x" :class="{ on: val === x }" @click="val = x">{{ x }}</button>
  </div>
</template>
