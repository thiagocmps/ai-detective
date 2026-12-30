<script setup>
defineProps({ message: { type: String, required: true } })
</script>

<template>
  <aside class="iris-guide">
    <span class="iris-avatar" aria-hidden="true">Í</span>
    <div>
      <strong>Inspetora Íris</strong>
      <p>{{ message }}</p>
      <slot />
    </div>
  </aside>
</template>
