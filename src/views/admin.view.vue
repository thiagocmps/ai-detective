<script setup>
import { onMounted, ref } from 'vue'
import { useContentsStore } from '../stores/Contents'
import { useUsersStore } from '../stores/Users'
import BaseButton from '../components/Button.vue'
import Panel from '../components/Panel.vue'

const contents = useContentsStore()
const users = useUsersStore()
const accounts = ref([])
const accountForms = ref({})
const newAccount = ref({ name: '', username: '', password: '' })
const editingId = ref(null)
const form = ref(blankContent())
const busy = ref(false)
const error = ref('')
const notice = ref('')

function blankContent() {
  return {
    title: '', description: '', url: '', isReal: true, difficultyLevel: 1,
    hints: ['', '', ''], explanation: '',
  }
}

async function refresh() {
  await contents.load()
  accounts.value = await users.listUsers()
  accountForms.value = Object.fromEntries(accounts.value.map(({ id, name, role }) => [id, { name, role }]))
}

onMounted(async () => {
  try { await refresh() } catch (cause) { error.value = cause.message }
})

function edit(item) {
  editingId.value = item.id
  form.value = {
    title: item.title, description: item.description, url: item.url ?? '',
    isReal: item.isReal, difficultyLevel: item.difficultyLevel,
    hints: [...item.hints], explanation: item.explanation,
  }
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function cancelEdit() {
  editingId.value = null
  form.value = blankContent()
}

async function run(action, success) {
  error.value = ''
  notice.value = ''
  busy.value = true
  try {
    await action()
    notice.value = success
  } catch (cause) {
    error.value = cause.message
  } finally {
    busy.value = false
  }
}

function saveContent() {
  run(async () => {
    await contents.saveContent(form.value, editingId.value)
    cancelEdit()
  }, 'Conteúdo salvo.')
}

function deleteContent(item) {
  if (!confirm(`Excluir "${item.title}"? Esta ação não pode ser desfeita.`)) return
  run(async () => {
    await contents.deleteContent(item.id)
    if (editingId.value === item.id) cancelEdit()
  }, 'Conteúdo excluído.')
}

function saveUser(account) {
  run(async () => {
    const data = accountForms.value[account.id]
    await users.updateUser(account.id, data.name, data.role)
    await refresh()
  }, 'Usuário atualizado.')
}

function addUser() {
  run(async () => {
    await users.addUser(newAccount.value.name, newAccount.value.username, newAccount.value.password)
    newAccount.value = { name: '', username: '', password: '' }
    await refresh()
  }, 'Usuário criado.')
}

function deleteUser(account) {
  if (!confirm(`Excluir o usuário "${account.username}"? Esta ação não pode ser desfeita.`)) return
  run(async () => {
    try {
      await users.deleteUser(account.id)
    } finally {
      await refresh()
    }
  }, 'Usuário excluído.')
}
</script>

<template>
  <div class="page">
    <header class="page-heading">
      <p class="eyebrow">Administração local</p>
      <h1>Central de controle</h1>
      <p>Adicione imagens por URL e gerencie contas. As alterações são gravadas no json-server.</p>
    </header>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="notice" role="status">{{ notice }}</p>
    <div class="admin-grid">
      <div>
        <Panel>
          <h2>{{ editingId ? 'Editar conteúdo' : 'Novo conteúdo' }}</h2>
          <form class="form" @submit.prevent="saveContent">
            <label>Título <input v-model="form.title" required maxlength="120" /></label>
            <label>Instrução <input v-model="form.description" required maxlength="240" /></label>
            <label>URL da imagem (HTTPS ou /dataset/)
              <input v-model="form.url" required placeholder="https://... ou /dataset/..." />
            </label>
            <label>Origem
              <select v-model="form.isReal">
                <option :value="true">Fotografia real</option>
                <option :value="false">Gerada por IA</option>
              </select>
            </label>
            <label>Dificuldade (1 a 5)
              <input v-model.number="form.difficultyLevel" type="number" min="1" max="5" required />
            </label>
            <label v-for="(_, index) in form.hints" :key="index">Pista {{ index + 1 }}
              <input v-model="form.hints[index]" required maxlength="240" />
            </label>
            <label>Explicação da origem
              <textarea v-model="form.explanation" required maxlength="1200"></textarea>
            </label>
            <div class="button-row">
              <BaseButton type="submit" :disabled="busy">{{ editingId ? 'Salvar alterações' : 'Adicionar conteúdo' }}</BaseButton>
              <BaseButton v-if="editingId" variant="text" :disabled="busy" @click="cancelEdit">Cancelar</BaseButton>
            </div>
          </form>
        </Panel>
        <Panel class="admin-section">
          <h2>Conteúdos ({{ contents.contents.length }})</h2>
          <div class="admin-list">
            <div v-for="item in contents.contents" :key="item.id" class="admin-item">
              <strong>{{ item.title }}</strong>
              <p>{{ item.isReal ? 'Real' : 'IA' }} · Dificuldade {{ item.difficultyLevel }}</p>
              <div class="button-row">
                <BaseButton variant="secondary" :disabled="busy" @click="edit(item)">Editar</BaseButton>
                <BaseButton variant="text" :disabled="busy || contents.contents.length <= 5" @click="deleteContent(item)">Excluir</BaseButton>
              </div>
            </div>
          </div>
        </Panel>
      </div>
      <Panel>
        <h2>Usuários ({{ accounts.length }})</h2>
        <p>Cadastre usuários com uma senha provisória. Senhas não são exibidas depois de salvar.</p>
        <form class="form" @submit.prevent="addUser">
          <label>Apelido <input v-model="newAccount.name" required minlength="2" maxlength="60" /></label>
          <label>Nome de usuário
            <input v-model="newAccount.username" required minlength="3" maxlength="24" pattern="[a-zA-Z0-9._-]+" />
          </label>
          <label>Senha
            <input v-model="newAccount.password" type="password" autocomplete="new-password" required minlength="10" />
          </label>
          <BaseButton type="submit" :disabled="busy">Criar usuário</BaseButton>
        </form>
        <div class="admin-list">
          <form v-for="account in accounts" :key="account.id" class="admin-item form"
            @submit.prevent="saveUser(account)">
            <strong>@{{ account.username }}</strong>
            <label>Apelido <input v-model="accountForms[account.id].name" required minlength="2" maxlength="60" /></label>
            <label>Perfil
              <select v-model="accountForms[account.id].role" :disabled="account.id === users.user.id">
                <option value="user">Jogador</option>
                <option value="admin">Admin</option>
              </select>
            </label>
            <div class="button-row">
              <BaseButton type="submit" :disabled="busy">Salvar</BaseButton>
              <BaseButton variant="text" :disabled="busy || account.id === users.user.id"
                @click="deleteUser(account)">Excluir</BaseButton>
            </div>
          </form>
        </div>
      </Panel>
    </div>
  </div>
</template>
