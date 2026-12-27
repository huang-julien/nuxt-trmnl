<script setup lang="ts">
throw Object.assign(new Error('THROWS_MARKER'), { statusCode: 418 })
</script>

<template>
  <div>never</div>
</template>
