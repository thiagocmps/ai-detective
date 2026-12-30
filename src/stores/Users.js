import { ref } from 'vue'
import { defineStore } from 'pinia'
import { get, post, patch, remove } from '../api/api.js'
import { useStatisticsStore } from './Statistics.js'

async function passwordHash(password, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: Uint8Array.from(salt.match(/.{2}/g), (byte) => parseInt(byte, 16)), iterations: 210000 },
    key,
    256,
  )
  return Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function publicUser(record) {
  const { passwordHash, passwordSalt, ...user } = record
  return user
}

export const useUsersStore = defineStore('Users', () => {
  const user = ref(null)
  let restored = false

  async function restore() {
    if (restored) return
    restored = true
    const id = sessionStorage.getItem('userId')
    if (!id) return
    try {
      user.value = publicUser(await get(`Users/${encodeURIComponent(id)}`))
    } catch {
      sessionStorage.removeItem('userId')
    }
  }

  async function login(username, password) {
    const matches = await get(`Users?username=${encodeURIComponent(username.trim().toLowerCase())}`)
    const record = matches[0]
    if (!record || !/^[0-9a-f]{32}$/.test(record.passwordSalt ?? '') ||
        !/^[0-9a-f]{64}$/.test(record.passwordHash ?? '') ||
        (await passwordHash(password, record.passwordSalt)) !== record.passwordHash) {
      throw new Error('Usuário ou senha incorretos.')
    }
    user.value = publicUser(record)
    sessionStorage.setItem('userId', record.id)
    restored = true
  }

  async function createUser(name, username, password) {
    name = name.trim()
    username = username.trim().toLowerCase()
    if (name.length < 2 || !/^[a-z0-9._-]{3,24}$/.test(username) || password.length < 10) {
      throw new Error('Informe um nome, usuário de 3 a 24 caracteres e senha de pelo menos 10 caracteres.')
    }
    if ((await get(`Users?username=${encodeURIComponent(username)}`)).length) {
      throw new Error('Este usuário já está em uso.')
    }
    const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('')
    const record = await post('Users', {
      name,
      username,
      role: 'user',
      passwordSalt: salt,
      passwordHash: await passwordHash(password, salt),
      reputation: { current: null, history: [] },
      stats: { sourceVerificationTotal: 0 },
    })
    // shortcut: json-server has no transactions; replace it with an authenticated backend before real accounts.
    try {
      await useStatisticsStore().refreshUserCount()
    } catch {
      // Registration succeeded even if the global count could not be updated.
    }
    return publicUser(record)
  }

  async function register(name, username, password) {
    user.value = await createUser(name, username, password)
    sessionStorage.setItem('userId', user.value.id)
    restored = true
  }

  async function saveQuiz(reputation, sourcesVerified) {
    if (!user.value) throw new Error('Entre na sua conta para guardar o resultado.')
    const current = user.value.reputation.current
    const record = await patch(`Users/${encodeURIComponent(user.value.id)}`, {
      reputation: {
        current: reputation,
        history: current === null ? user.value.reputation.history : [...user.value.reputation.history, current],
      },
      stats: {
        sourceVerificationTotal: user.value.stats.sourceVerificationTotal + sourcesVerified,
      },
    })
    user.value = publicUser(record)
  }

  function requireAdmin() {
    if (user.value?.role !== 'admin') throw new Error('Acesso restrito ao administrador.')
  }

  async function listUsers() {
    requireAdmin()
    return (await get('Users')).map(publicUser)
  }

  async function addUser(name, username, password) {
    requireAdmin()
    return createUser(name, username, password)
  }

  async function updateUser(id, name, role) {
    requireAdmin()
    name = name.trim()
    if (name.length < 2 || !['user', 'admin'].includes(role) ||
        (id === user.value.id && role !== 'admin')) {
      throw new Error('Informe um nome válido e preserve seu acesso de administrador.')
    }
    const record = await patch(`Users/${encodeURIComponent(id)}`, { name, role })
    if (record.id === user.value.id) user.value = publicUser(record)
  }

  async function deleteUser(id) {
    requireAdmin()
    if (id === user.value.id) throw new Error('Não é possível excluir sua própria conta de administrador.')
    await remove(`Users/${encodeURIComponent(id)}`)
    await useStatisticsStore().refreshUserCount()
  }

  function logout() {
    user.value = null
    sessionStorage.removeItem('userId')
  }

  return { user, restore, login, register, saveQuiz, listUsers, addUser, updateUser, deleteUser, logout }
})
