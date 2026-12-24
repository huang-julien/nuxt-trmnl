<template>
  <div class="mashup">
    <TrmnlScreen name="view" view="half-vertical" :props="{ label: 'a' }" />
    <div class="column">
      <TrmnlScreen name="view" view="quadrant" :props="{ label: 'b' }" />
      <TrmnlScreen name="view" view="quadrant" :width="150" :height="100" :props="{ label: 'c' }" />
    </div>
    <TrmnlScreen name="hello" />
    <TrmnlScreen name="nope" view="half-vertical" />
  </div>
</template>

<style scoped>
.mashup {
  display: flex;
  width: 100%;
  height: 100%;
}
.column {
  display: flex;
  flex-direction: column;
}
</style>
