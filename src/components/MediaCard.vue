<script setup>
import { computed } from 'vue'
import Panel from './Panel.vue'

const props = defineProps({ content: { type: Object, required: true } })
const safeLink = computed(() => {
  try {
    const url = new URL(props.content.url)
    return url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
})
</script>

<template>
  <Panel class="media-card">
    <p class="eyebrow">Imagem para investigar</p>
    <h2>{{ content.title }}</h2>
    <p>{{ content.description }}</p>
    <img v-if="content.type === 'image'" class="challenge-image" :src="content.path || content.url" :alt="`Imagem do desafio: ${content.title}`" />
    <div v-else class="challenge-article">
      <p>{{ content.description }}</p>
      <a v-if="safeLink" :href="safeLink" target="_blank" rel="noopener noreferrer">Abrir conteúdo em outra aba</a>
    </div>
    <p class="media-caption">A aparência sozinha não prova a origem. Investigue antes de responder.</p>
  </Panel>
</template>
