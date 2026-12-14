<script setup lang="ts">
import Icon from './Icon.vue'
import { go } from '../../router'
defineProps<{ items: string[][]; mode?: string }>()
</script>
<template>
  <div class="menu" :class="mode">
    <button v-for="[name, title, desc, url, tone] in items" :key="title" @click="go(url)">
      <i :class="tone || 'blue'"><Icon :name="name" :size="23" /></i
      ><span
        ><b>{{ title }}</b
        ><small v-if="desc">{{ desc }}</small></span
      ><Icon name="ChevronRight" :size="15" />
    </button>
  </div>
</template>
