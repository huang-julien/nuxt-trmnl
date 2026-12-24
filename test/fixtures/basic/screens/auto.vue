<script setup lang="ts">
import { getGreeting as explicitGreeting } from '../server/utils/greeting'

const greeting = getGreeting()
const keys = await useStorage().getKeys()
const config = useRuntimeConfig()
</script>

<template>
  <div>
    {{ greeting }} {{ keys.length }} {{ getGreeting() === explicitGreeting() }}
    {{ config.app.baseURL }}
  </div>
</template>
