<script setup lang="ts">
const data = await Promise.resolve(null as { title: string } | null)
</script>

<template>
  <div>{{ data!.title }}</div>
</template>
