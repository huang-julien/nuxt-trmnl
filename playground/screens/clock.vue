<script setup lang="ts">
const { view, width, height } = useTrmnlView()
const time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
</script>

<template>
  <div class="clock">
    <div class="time" :style="{ fontSize: `${Math.min(width / 3.2, height / 1.8)}px` }">
      {{ time }}
    </div>
    <div class="view">{{ view }} · {{ width }}×{{ height }}</div>
  </div>
</template>

<style scoped>
.clock {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  background: #fff;
  color: #000;
  font-family: sans-serif;
  border: 2px solid #000;
}
.time {
  font-weight: 800;
  line-height: 1;
}
.view {
  margin-top: 8px;
  font-size: 18px;
  color: #333;
}
</style>
