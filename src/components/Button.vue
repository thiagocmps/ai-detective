<script setup>
defineProps({
  variant: { type: String, default: 'primary' },
  type: { type: String, default: 'button' },
  disabled: Boolean,
})
</script>

<template>
  <button :type="type" :disabled="disabled" class="button" :class="`button--${variant}`">
    <slot />
  </button>
</template>
