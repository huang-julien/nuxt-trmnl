<script setup lang="ts">
defineProps<{ src: string }>()
</script>

<template>
  <div class="remote">
    <img :src="src" width="100" height="100" />
    REMOTE_SCREEN_MARKER
  </div>
</template>

<style>
.remote {
  display: flex;
  width: 100%;
  height: 100%;
}
</style>
