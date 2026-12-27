<script setup lang="ts">
await Promise.resolve()
throw new Error('THROWS_ASYNC_MARKER')
</script>

<template>
  <div>never</div>
</template>
