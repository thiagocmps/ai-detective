import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { useContentsStore } from './Contents.js'
import { useStatisticsStore } from './Statistics.js'
import { useUsersStore } from './Users.js'
import { score, nextDifficulty, pickChallenge } from './quizRules.js'

export const useQuizzesStore = defineStore('Quizzes', () => {
  const currentRound = ref(1)
  const totalRounds = 5
  const currentChallenge = ref(null)
  const selectedAnswer = ref(null)
  const isAnswerLocked = ref(false)
  const lastAnswerCorrect = ref(null)
  const currentNodeId = ref(null)
  const reputationLevel = ref(1)
  const difficultyLevel = ref(1)
  const attemptsUsed = ref(0)
  const hintOrigins = ref([])
  const sourceVerified = ref(false)
  const sourceVerifiedBeforeFirstAnswer = ref(false)
  const consecutiveFailedRounds = ref(0)
  const roundResults = ref([])
  const quizCompleted = ref(false)
  const saving = ref(false)
  const error = ref('')
  const showResultModal = computed(() => currentNodeId.value !== null)
  const currentNode = computed(() => useContentsStore().paths.find((node) => node.nodeId === currentNodeId.value))
  const roundResolved = computed(() => roundResults.value.length === currentRound.value)
  let savedUser = false

  function resetRound() {
    selectedAnswer.value = null
    isAnswerLocked.value = false
    lastAnswerCorrect.value = null
    currentNodeId.value = null
    attemptsUsed.value = 0
    hintOrigins.value = []
    sourceVerified.value = false
    sourceVerifiedBeforeFirstAnswer.value = false
  }

  function resetQuiz() {
    resetRound()
    currentChallenge.value = null
    currentRound.value = 1
    roundResults.value = []
    quizCompleted.value = false
    consecutiveFailedRounds.value = 0
    error.value = ''
    savedUser = false
  }

  function startQuiz() {
    const contents = useContentsStore().contents
    if (contents.length < totalRounds || !useUsersStore().user) {
      throw new Error('Entre na sua conta e carregue ao menos cinco desafios para começar.')
    }
    resetQuiz()
    reputationLevel.value = useUsersStore().user.reputation.current ?? 1
    difficultyLevel.value = reputationLevel.value
    currentChallenge.value = pickChallenge(contents, [], difficultyLevel.value)
  }

  function requestHint(origin = 'requested') {
    if (!currentChallenge.value || roundResolved.value || hintOrigins.value.length >= 3) return false
    hintOrigins.value.push(origin)
    return true
  }

  function openSource() {
    if (roundResolved.value || currentChallenge.value?.type !== 'news' || !currentChallenge.value.source) return false
    let url
    try {
      url = new URL(currentChallenge.value.source)
    } catch {
      return false
    }
    if (url.protocol !== 'https:') return false
    const tab = window.open('about:blank', '_blank')
    if (!tab) return false
    tab.opener = null
    try {
      tab.location.href = url.href
    } catch {
      tab.close()
      return false
    }
    sourceVerified.value = true
    if (attemptsUsed.value === 0) sourceVerifiedBeforeFirstAnswer.value = true
    return true
  }

  function submitAnswer(answer) {
    if (!['ia', 'real'].includes(answer) || !currentChallenge.value || isAnswerLocked.value ||
        roundResolved.value || attemptsUsed.value >= 4) return false
    selectedAnswer.value = answer
    attemptsUsed.value++
    lastAnswerCorrect.value = (answer === 'real') === currentChallenge.value.isReal
    isAnswerLocked.value = true
    if (lastAnswerCorrect.value || attemptsUsed.value === 4) {
      const correct = lastAnswerCorrect.value
      roundResults.value.push({
        contentId: currentChallenge.value.id,
        attemptsUsed: attemptsUsed.value,
        hintsUsed: hintOrigins.value.length,
        isCorrect: correct,
        roundScore: score(attemptsUsed.value, correct, hintOrigins.value.length),
        isNews: currentChallenge.value.type === 'news',
        sourceVerified: sourceVerified.value,
        sourceVerifiedBeforeFirstAnswer: sourceVerifiedBeforeFirstAnswer.value,
      })
      consecutiveFailedRounds.value = correct ? 0 : consecutiveFailedRounds.value + 1
      difficultyLevel.value = nextDifficulty(
        difficultyLevel.value, attemptsUsed.value, correct, consecutiveFailedRounds.value, hintOrigins.value.length,
      )
      currentNodeId.value = correct ? 'round-solved' : 'round-failed'
    } else {
      requestHint('afterError')
      currentNodeId.value = `wrong-${attemptsUsed.value}`
    }
    return true
  }

  function retry() {
    if (!currentChallenge.value || roundResolved.value) return false
    selectedAnswer.value = null
    lastAnswerCorrect.value = null
    isAnswerLocked.value = false
    currentNodeId.value = null
    return true
  }

  async function completeQuiz() {
    if (saving.value || quizCompleted.value || roundResults.value.length !== totalRounds) return false
    saving.value = true
    error.value = ''
    try {
      const stats = useStatisticsStore()
      await stats.load()
      const users = useUsersStore()
      const results = roundResults.value
      const verified = results.filter((result) => result.isNews && result.sourceVerified).length
      const quizRep = results.reduce((sum, result) => sum + result.roundScore, 0) / totalRounds
      if (!savedUser) {
        const previous = users.user.reputation.current
        await users.saveQuiz(Math.round(previous === null ? quizRep : (previous + quizRep) / 2), verified)
        savedUser = true
      }
      await stats.saveQuiz(results)
      quizCompleted.value = true
      currentNodeId.value = null
      currentChallenge.value = null
      return true
    } catch (cause) {
      error.value = cause.message
      return false
    } finally {
      saving.value = false
    }
  }

  async function nextRound() {
    if (!roundResolved.value || saving.value) return false
    if (currentRound.value === totalRounds) return completeQuiz()
    currentRound.value++
    resetRound()
    currentChallenge.value = pickChallenge(
      useContentsStore().contents,
      roundResults.value.map((result) => result.contentId),
      difficultyLevel.value,
    )
    return Boolean(currentChallenge.value)
  }

  async function choose(choiceId) {
    const choice = currentNode.value?.choices.find((item) => item.id === choiceId)
    if (!choice || (choice.requiresSource && (currentChallenge.value?.type !== 'news' || !currentChallenge.value.source)) ||
        (choice.requiresHint && hintOrigins.value.length >= 3)) return false
    if (!['retry', 'requestHint', 'openSource', 'nextRound', null].includes(choice.action)) return false
    const actions = { retry, requestHint, openSource, nextRound }
    const result = choice.action ? await actions[choice.action]() : true
    if (!result) return false
    if (choice.action !== 'nextRound' && choice.action !== 'retry') currentNodeId.value = choice.nextNode
    return true
  }

  return {
    currentRound, totalRounds, currentChallenge, selectedAnswer, isAnswerLocked, lastAnswerCorrect,
    showResultModal, currentNodeId, currentNode, reputationLevel, difficultyLevel, attemptsUsed,
    hintOrigins, sourceVerified, sourceVerifiedBeforeFirstAnswer, consecutiveFailedRounds, roundResults,
    quizCompleted, saving, error, startQuiz, resetQuiz, requestHint, openSource, submitAnswer, retry, choose, nextRound,
  }
})
