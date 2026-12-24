<script setup>
defineProps({ label: String })
const area = useTrmnlView()
</script>

<template>
  <div class="view">VIEW[{{ label }}:{{ area.view }}:{{ area.width }}x{{ area.height }}]</div>
</template>

<style scoped>
.view {
  display: flex;
  width: 100%;
  height: 100%;
  border: 2px solid #000;
}
</style>
