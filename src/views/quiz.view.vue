<script setup>
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useQuizzesStore } from '../stores/Quizzes'
import { useUsersStore } from '../stores/Users'
import BaseButton from '../components/Button.vue'
import FeedbackPanel from '../components/FeedbackPanel.vue'
import IrisGuide from '../components/IrisGuide.vue'
import MediaCard from '../components/MediaCard.vue'
import Panel from '../components/Panel.vue'

const router = useRouter()
const quiz = useQuizzesStore()
const users = useUsersStore()
onMounted(() => {
  if (!quiz.currentChallenge && !quiz.quizCompleted) router.replace('/inicio')
})

function leave() {
  if (!confirm('Sair do quiz? O progresso desta sessão não será salvo.')) return
  quiz.resetQuiz()
  router.push('/inicio')
}
</script>

<template>
  <div class="page quiz-page">
    <template v-if="quiz.quizCompleted">
      <Panel class="finish-panel">
        <p class="eyebrow">Investigação concluída</p>
        <h1>Você terminou as cinco rodadas!</h1>
        <p>Acertos independentes: {{ quiz.roundResults.filter((item) => item.roundScore === 5).length }} de 5.</p>
        <p>Novo nível: {{ users.user.reputation.current }} de 5. Só acertos sem dicas e na primeira tentativa aumentam a reputação.</p>
        <BaseButton @click="router.push('/inicio')">Voltar ao painel</BaseButton>
      </Panel>
    </template>
    <template v-else-if="quiz.currentChallenge">
      <div class="quiz-top">
        <div>
          <p class="eyebrow">Investigação em andamento</p>
          <h1>Real ou IA?</h1>
        </div>
        <BaseButton variant="text" @click="leave">Sair do quiz</BaseButton>
      </div>
      <div class="progress-label"><span>Rodada {{ quiz.currentRound }} de {{ quiz.totalRounds }}</span><span>{{ quiz.attemptsUsed }} de 4 tentativas</span></div>
      <div class="progress-track"><span :style="{ width: `${(quiz.currentRound / quiz.totalRounds) * 100}%` }"></span></div>
      <div class="quiz-grid">
        <MediaCard :content="quiz.currentChallenge" />
        <div class="quiz-sidebar">
          <Panel>
            <p class="eyebrow">Sua decisão</p>
            <h2>Como esta imagem foi criada?</h2>
            <p>Analise antes de responder. Acertar com pista ajuda a aprender, mas não conta como acerto independente.</p>
            <div class="answer-options">
              <BaseButton variant="secondary" :disabled="quiz.isAnswerLocked" @click="quiz.submitAnswer('real')">É real</BaseButton>
              <BaseButton variant="secondary" :disabled="quiz.isAnswerLocked" @click="quiz.submitAnswer('ia')">Foi criada por IA</BaseButton>
            </div>
            <BaseButton variant="text" :disabled="quiz.isAnswerLocked || quiz.hintOrigins.length >= 3"
              @click="quiz.requestHint()">
              Pedir pista ({{ quiz.hintOrigins.length }}/3)
            </BaseButton>
            <IrisGuide v-if="quiz.hintOrigins.length && !quiz.showResultModal"
              message="Vamos rever as pistas antes de decidir:">
              <ol class="hint-list" aria-label="Pistas da Inspetora Íris">
                <li v-for="(origin, index) in quiz.hintOrigins" :key="index" class="hint" :class="{ 'hint--requested': origin === 'requested' }">
                  <span class="hint-label">{{ origin === 'requested' ? 'Pista pedida' : 'Pista após tentativa' }} {{ index + 1 }}</span>
                  {{ quiz.currentChallenge.hints[index] }}
                </li>
              </ol>
            </IrisGuide>
            <BaseButton v-if="quiz.currentChallenge.type === 'news' && quiz.currentChallenge.source"
              variant="text" :disabled="quiz.isAnswerLocked" @click="quiz.openSource()">Verificar fonte</BaseButton>
          </Panel>
        </div>
      </div>
      <FeedbackPanel @leave="leave" />
    </template>
  </div>
</template>
