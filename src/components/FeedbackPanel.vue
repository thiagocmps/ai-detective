<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useQuizzesStore } from '../stores/Quizzes'
import BaseButton from './Button.vue'
import IrisGuide from './IrisGuide.vue'

const quiz = useQuizzesStore()
const emit = defineEmits(['leave'])
const dialog = ref(null)
const heading = ref(null)
const resolved = computed(() => ['round-solved', 'round-failed'].includes(quiz.currentNodeId))
const choices = computed(() => quiz.currentNode?.choices.filter((choice) =>
  (!choice.requiresSource || (quiz.currentChallenge?.type === 'news' && quiz.currentChallenge.source)) &&
  (!choice.requiresHint || quiz.hintOrigins.length < 3),
) ?? [])
const irisMessage = computed(() => {
  if (resolved.value) return quiz.lastAnswerCorrect && quiz.attemptsUsed === 1 && quiz.hintOrigins.length === 0
    ? 'Você identificou a origem sem ajuda. Confira o que sustenta a resposta.'
    : 'Agora sabemos a origem. Vamos entender as evidências antes de seguir.'
  return quiz.hintOrigins.length
    ? quiz.currentChallenge.hints[quiz.hintOrigins.length - 1]
    : 'Observe com calma e volte ao mesmo desafio quando estiver pronto.'
})

watch(() => quiz.currentNodeId, async (id) => {
  if (!id) {
    dialog.value?.close()
    return
  }
  await nextTick()
  if (dialog.value && !dialog.value.open) dialog.value.showModal()
  heading.value?.focus()
}, { immediate: true })
</script>

<template>
  <dialog v-if="quiz.currentNode" ref="dialog" class="feedback-modal" aria-labelledby="feedback-title"
    aria-describedby="feedback-text" @cancel.prevent>
    <p class="eyebrow">{{ resolved ? 'Resultado da rodada' : 'Pausa para investigar' }}</p>
    <h2 id="feedback-title" ref="heading" tabindex="-1">{{ quiz.currentNode.title }}</h2>
    <p id="feedback-text">{{ quiz.currentNode.text }}</p>
    <IrisGuide :message="irisMessage" />
    <template v-if="resolved">
      <p class="result-answer">Origem: <strong>{{ quiz.currentChallenge.isReal ? 'Real' : 'IA' }}</strong></p>
      <p>{{ quiz.currentChallenge.explanation }}</p>
      <p v-if="quiz.lastAnswerCorrect && (quiz.attemptsUsed > 1 || quiz.hintOrigins.length)">Você resolveu após receber ajuda; esta rodada não aumenta sua reputação.</p>
    </template>
    <p v-else-if="quiz.hintOrigins.length">Você pode rever todas as pistas ao voltar ao desafio.</p>
    <p v-if="quiz.error" class="error" role="alert">{{ quiz.error }}</p>
    <div class="button-row">
      <BaseButton v-for="choice in choices" :key="choice.id"
        :variant="choice.id === 'retry' || choice.id === 'continue' ? 'primary' : 'secondary'"
        :disabled="quiz.saving" @click="quiz.choose(choice.id)">
        {{ quiz.saving && choice.id === 'continue' ? 'Salvando...' : choice.label }}
      </BaseButton>
      <BaseButton variant="text" :disabled="quiz.saving" @click="emit('leave')">Sair do quiz</BaseButton>
    </div>
  </dialog>
</template>
