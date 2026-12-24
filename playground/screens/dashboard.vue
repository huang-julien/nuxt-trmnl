<!-- A mashup is a screen that shows other screens: lay them out with plain CSS. -->
<template>
  <div class="dashboard">
    <TrmnlScreen name="weather" view="half-vertical" />
    <div class="column">
      <TrmnlScreen name="clock" view="quadrant" />
      <TrmnlScreen name="weather" view="quadrant" />
    </div>
  </div>
</template>

<style scoped>
.dashboard {
  display: flex;
  width: 100%;
  height: 100%;
  background: #fff;
}
.column {
  display: flex;
  flex-direction: column;
}
</style>
