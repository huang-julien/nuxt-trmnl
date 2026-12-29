<script setup lang="ts">
defineProps<{ screen?: string }>()
</script>

<template>
  <div
    :style="{ width: '100%', height: '100%', background: screen === 'throws' ? '#000' : '#fff' }"
  >
    ERROR[layer]
  </div>
</template>
