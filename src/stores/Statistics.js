import { ref } from 'vue'
import { defineStore } from 'pinia'
import { get, patch } from '../api/api.js'

export const useStatisticsStore = defineStore('Statistics', () => {
  const stats = ref(null)

  async function load() {
    stats.value = await get('Statistics/global')
  }

  async function refreshUserCount() {
    const users = await get('Users')
    stats.value = await patch('Statistics/global', { totalUsers: users.length })
  }

  async function saveQuiz(results) {
    if (!stats.value) await load()
    const news = results.filter((result) => result.isNews)
    stats.value = await patch('Statistics/global', {
      totalQuizes: stats.value.totalQuizes + 1,
      newsRounds: stats.value.newsRounds + news.length,
      sourcesVerified: stats.value.sourcesVerified + news.filter((result) => result.sourceVerified).length,
    })
  }

  return { stats, load, refreshUserCount, saveQuiz }
})
