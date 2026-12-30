<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useContentsStore } from '../stores/Contents'
import { useQuizzesStore } from '../stores/Quizzes'
import { useStatisticsStore } from '../stores/Statistics'
import { useUsersStore } from '../stores/Users'
import BaseButton from '../components/Button.vue'
import Panel from '../components/Panel.vue'

const router = useRouter()
const users = useUsersStore()
const contents = useContentsStore()
const quiz = useQuizzesStore()
const statistics = useStatisticsStore()
const error = ref('')
const loading = ref(true)
const levels = ['Aprendiz', 'Analista', 'Investigador', 'Detetive-chefe', 'Mestre detetive']

onMounted(async () => {
  try {
    await Promise.all([contents.load(), statistics.load()])
  } catch (cause) {
    error.value = cause.message
  } finally {
    loading.value = false
  }
})

function start() {
  try {
    quiz.startQuiz()
    router.push('/quiz')
  } catch (cause) {
    error.value = cause.message
  }
}
</script>

<template>
  <div class="page">
    <section class="page-heading">
      <p class="eyebrow">Seu painel de investigação</p>
      <h1>Olá, {{ users.user.name }}.</h1>
      <p>Cada desafio é uma chance de observar melhor. Errar faz parte da investigação.</p>
    </section>
    <div class="overview-grid">
      <Panel class="start-panel">
        <p class="eyebrow">Nova missão</p>
        <h2>Cinco imagens. Quantas histórias?</h2>
        <p>Descubra quais imagens foram fotografadas e quais foram criadas por IA. Peça pistas quando quiser.</p>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <BaseButton :disabled="loading || contents.contents.length < 5" @click="start">
          {{ loading ? 'Carregando...' : 'Iniciar quiz →' }}
        </BaseButton>
      </Panel>
      <Panel>
        <p class="eyebrow">Sua reputação</p>
        <h2>{{ levels[(users.user.reputation.current ?? 1) - 1] }}</h2>
        <p>O progresso considera as tentativas, não a dificuldade das imagens.</p>
        <div class="level-track" role="meter" :aria-valuenow="users.user.reputation.current ?? 1" aria-valuemin="1" aria-valuemax="5" aria-label="Nível de reputação">
          <span :style="{ width: `${((users.user.reputation.current ?? 1) / 5) * 100}%` }"></span>
        </div>
        <p v-if="statistics.stats">Quizzes concluídos pela comunidade: {{ statistics.stats.totalQuizes }}</p>
      </Panel>
    </div>
  </div>
</template>
