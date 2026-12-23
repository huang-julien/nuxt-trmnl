<script setup lang="ts">
// Screens run on the server only. Import server utilities explicitly:
// Nuxt 5 turns server auto-imports off by default.
import { getWeather } from '../server/utils/weather'

const data = await getWeather()
</script>

<template>
  <div class="screen">
    <div class="bar"><span>Weather</span><span>{{ data.city }}</span></div>
    <div class="hero">
      <div class="big">{{ data.temp }}°</div>
      <div class="grad" />
    </div>
    <p class="body">Light rain expected after 4 PM. Clearing overnight.</p>
  </div>
</template>

<style scoped>
.screen {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  background: #fff;
  color: #000;
  font-family: sans-serif;
}
.bar {
  display: flex;
  justify-content: space-between;
  padding: 12px 24px;
  background: #000;
  color: #fff;
  font-size: 22px;
  font-weight: 700;
}
.hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 24px;
  flex: 1;
}
.big {
  font-size: 150px;
  font-weight: 800;
  line-height: 1;
}
.grad {
  width: 320px;
  height: 170px;
  border-radius: 16px;
  background: linear-gradient(90deg, #000, #fff);
  border: 2px solid #000;
}
.body {
  margin: 0;
  padding: 14px 24px 18px;
  font-size: 20px;
  color: #333;
}
</style>
