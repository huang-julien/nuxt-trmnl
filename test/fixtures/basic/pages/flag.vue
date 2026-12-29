<script setup lang="ts">
import { useState } from '#imports'

const plugin = useState('flag-plugin')
const middleware = useState('flag-middleware')
const component = import.meta.trmnl
</script>

<template>
  <div>FLAG[{{ plugin }}:{{ middleware }}:{{ component }}]</div>
</template>
