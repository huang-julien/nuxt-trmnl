<script setup lang="ts">
import { APP_LABEL } from '#shared/app-label'
import { LAYER_LABEL } from '~~/shared/label'

const greeting = getLayerGreeting()
</script>

<template>
  <LayerLabel>{{ greeting }} {{ LAYER_LABEL }} {{ APP_LABEL }}</LayerLabel>
</template>
