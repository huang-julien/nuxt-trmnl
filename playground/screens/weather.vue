<script setup lang="ts">
// Screens run on the server only, so the server's auto-imports work here:
// `getWeather` comes from `server/utils/weather.ts`.
const data = await getWeather()
// 'full' on its own, 'half-vertical', 'half-horizontal' or 'quadrant' inside <TrmnlScreen>
const { view } = useTrmnlView()
</script>

<template>
  <div class="screen" :class="view">
    <div class="bar"><span>Weather</span><span>{{ data.city }}</span></div>
    <div class="hero">
      <div class="big">{{ data.temp }}°</div>
      <div v-if="view === 'full' || view === 'half-horizontal'" class="grad" />
    </div>
    <p v-if="view !== 'quadrant'" class="body">
      Light rain expected after 4 PM. Clearing overnight.
    </p>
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
.half-horizontal .big,
.quadrant .big {
  font-size: 96px;
}
.half-horizontal .grad {
  height: 90px;
}
</style>
