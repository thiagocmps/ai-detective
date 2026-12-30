<script setup>
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useUsersStore } from '../stores/Users'
import BaseButton from '../components/Button.vue'
import Panel from '../components/Panel.vue'

const route = useRoute()
const router = useRouter()
const users = useUsersStore()
const registering = computed(() => route.path === '/cadastrar')
const name = ref('')
const username = ref('')
const password = ref('')
const error = ref('')
const busy = ref(false)

watch(registering, () => { error.value = ''; password.value = '' })

async function submit() {
  error.value = ''
  busy.value = true
  try {
    if (registering.value) await users.register(name.value, username.value, password.value)
    else await users.login(username.value, password.value)
    password.value = ''
    await router.push('/inicio')
  } catch (cause) {
    error.value = cause.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="page narrow-page">
    <Panel>
      <p class="eyebrow">Sua investigação começa aqui</p>
      <h1>{{ registering ? 'Criar conta' : 'Boas-vindas de volta' }}</h1>
      <p>Use um apelido, não seu nome completo. Seu progresso fica salvo neste protótipo.</p>
      <form class="form" @submit.prevent="submit">
        <label v-if="registering">Como quer ser chamado?
          <input v-model="name" autocomplete="nickname" minlength="2" maxlength="60" required placeholder="Seu apelido" />
        </label>
        <label>Nome de usuário
          <input v-model="username" autocomplete="username" minlength="3" maxlength="24" pattern="[a-zA-Z0-9._-]+" required placeholder="Ex.: detetive123" />
        </label>
        <label>Senha
          <input v-model="password" :autocomplete="registering ? 'new-password' : 'current-password'" type="password"
            :minlength="registering ? 10 : 1" required :placeholder="registering ? 'Pelo menos 10 caracteres' : 'Sua senha'" />
        </label>
        <p v-if="error" role="alert" class="error">{{ error }}</p>
        <BaseButton type="submit" :disabled="busy">{{ busy ? 'Aguarde...' : registering ? 'Criar conta' : 'Entrar' }}</BaseButton>
      </form>
      <p class="switch-link">
        {{ registering ? 'Já tem conta?' : 'Ainda não tem conta?' }}
        <RouterLink :to="registering ? '/entrar' : '/cadastrar'">{{ registering ? 'Entrar' : 'Criar conta' }}</RouterLink>
      </p>
    </Panel>
  </div>
</template>
