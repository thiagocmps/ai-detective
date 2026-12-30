import { ref } from 'vue'
import { defineStore } from 'pinia'
import { get, post, patch, remove } from '../api/api.js'
import { useUsersStore } from './Users.js'

export function validateContent(input, previous = null) {
  if (!input || !Array.isArray(input.hints) ||
      ![input.title, input.description, input.url, input.explanation, ...input.hints].every((value) => typeof value === 'string')) {
    throw new Error('Informe os campos do conteúdo e exatamente três pistas.')
  }
  const title = input.title.trim()
  const description = input.description.trim()
  const url = input.url.trim()
  const explanation = input.explanation.trim()
  const hints = input.hints.map((hint) => hint.trim())
  let validUrl = /^\/dataset\/[a-zA-Z0-9._/-]+$/.test(url) && !url.includes('..')
  if (!validUrl) {
    try {
      validUrl = new URL(url).protocol === 'https:'
    } catch {
      validUrl = false
    }
  }
  if (!title || !description || !explanation || !validUrl || hints.length !== 3 ||
      hints.some((hint) => !hint) || !Number.isInteger(input.difficultyLevel) ||
      input.difficultyLevel < 1 || input.difficultyLevel > 5 || typeof input.isReal !== 'boolean') {
    throw new Error('Preencha título, descrição, URL segura, três pistas, explicação, origem e dificuldade de 1 a 5.')
  }
  return {
    title, description, type: 'image', url, path: null, isReal: input.isReal,
    difficultyLevel: input.difficultyLevel, hints, explanation, source: null,
    datasetRow: previous?.url === url ? previous.datasetRow ?? null : null,
  }
}

export const useContentsStore = defineStore('Contents', () => {
  const contents = ref([])
  const paths = ref([])

  async function load() {
    const [items, nodes] = await Promise.all([get('Contents'), get('Paths')])
    contents.value = items
    paths.value = nodes
  }

  function requireAdmin() {
    if (useUsersStore().user?.role !== 'admin') throw new Error('Acesso restrito ao administrador.')
  }

  async function saveContent(input, id = null) {
    requireAdmin()
    const previous = id ? contents.value.find((item) => item.id === id) : null
    if (id && !previous) throw new Error('Conteúdo não encontrado.')
    const data = validateContent(input, previous)
    if (id) await patch(`Contents/${encodeURIComponent(id)}`, data)
    else await post('Contents', data)
    await load()
  }

  async function deleteContent(id) {
    requireAdmin()
    if (contents.value.length <= 5) throw new Error('Mantenha pelo menos cinco desafios para o quiz funcionar.')
    if (!contents.value.some((item) => item.id === id)) throw new Error('Conteúdo não encontrado.')
    await remove(`Contents/${encodeURIComponent(id)}`)
    await load()
  }

  return { contents, paths, load, saveContent, deleteContent }
})
