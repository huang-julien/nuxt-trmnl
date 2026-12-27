<script setup lang="ts">
if ((globalThis as { trmnlThrows?: boolean }).trmnlThrows) throw new Error('THROWS_TOGGLE_MARKER')
</script>

<template>
  <div>TOGGLE_SCREEN_MARKER</div>
</template>
