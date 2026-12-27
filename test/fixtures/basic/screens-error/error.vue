<script setup lang="ts">
const props = defineProps<{ screen?: string; error?: { message: string; statusCode?: number } }>()

if (props.screen === 'throws-again') throw new Error('ERROR_SCREEN_THROWS_MARKER')

const expected =
  props.screen === 'throws' &&
  props.error?.message === 'THROWS_MARKER' &&
  props.error.statusCode === 418
</script>

<template>
  <div
    :style="{
      display: 'flex',
      width: '100%',
      height: '100%',
      background: expected ? '#000' : '#fff',
    }"
  >
    CUSTOM_ERROR_SCREEN
  </div>
</template>
