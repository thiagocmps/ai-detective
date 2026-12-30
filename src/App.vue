<script setup>
import { RouterLink, RouterView, useRouter } from 'vue-router'
import { useUsersStore } from './stores/Users'
import { useQuizzesStore } from './stores/Quizzes'
import BaseButton from './components/Button.vue'
import './assets/style.css'

const router = useRouter()
const users = useUsersStore()
const quiz = useQuizzesStore()

function logout() {
  quiz.resetQuiz()
  users.logout()
  router.push('/')
}
</script>

<template>
  <div class="app-shell">
    <header class="site-header">
      <div class="header-inner">
        <RouterLink class="brand" :to="users.user ? '/inicio' : '/'">
          <span class="brand-icon" aria-hidden="true">⌕</span>
          <span>AI <strong>Detective</strong></span>
        </RouterLink>
        <nav class="header-actions" aria-label="Navegação principal">
          <template v-if="users.user">
            <RouterLink to="/inicio">Meu painel</RouterLink>
            <RouterLink v-if="users.user.role === 'admin'" to="/admin">Admin</RouterLink>
            <BaseButton variant="text" @click="logout">Sair</BaseButton>
          </template>
          <template v-else>
            <RouterLink to="/entrar">Entrar</RouterLink>
            <RouterLink class="nav-cta" to="/cadastrar">Criar conta</RouterLink>
          </template>
        </nav>
      </div>
    </header>
    <main id="main-content"><RouterView /></main>
    <footer class="site-footer">
      <p>AI Detective · Investigar é mais importante do que acertar de primeira.</p>
      <p>Imagens: <a href="https://huggingface.co/datasets/Parveshiiii/AI-vs-Real" target="_blank" rel="noopener noreferrer">AI-vs-Real, Parvesh Rawal (2025)</a>.</p>
    </footer>
  </div>
</template>
