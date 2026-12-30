import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createPinia, setActivePinia } from 'pinia'
import { useContentsStore, validateContent } from './Contents.js'
import { useQuizzesStore } from './Quizzes.js'
import { useUsersStore } from './Users.js'
import { nextDifficulty, pickChallenge, score } from './quizRules.js'

const db = JSON.parse(readFileSync(new URL('../data/db.json', import.meta.url), 'utf8'))

test('dataset and path choices have valid IDs, assets and destinations', () => {
  const ids = new Set(db.Paths.map((node) => node.nodeId))
  assert.equal(db.Contents.length >= 5, true)
  assert.equal(ids.size, db.Paths.length)
  for (const item of db.Contents) {
    assert.equal(item.hints.length, 3)
    assert.equal(item.datasetRow !== undefined, true)
    assert.equal(item.url.startsWith('/dataset/'), true)
    assert.equal(existsSync(new URL(`../../public${item.url}`, import.meta.url)), true)
    assert.equal(item.difficultyLevel >= 1 && item.difficultyLevel <= 5, true)
  }
  for (const node of db.Paths) {
    for (const choice of node.choices) {
      assert.equal(choice.nextNode === null || ids.has(choice.nextNode), true)
    }
  }
})

test('score and difficulty change only after a round', () => {
  assert.deepEqual([1, 2, 3, 4].map((attempt) => score(attempt, true)), [5, 1, 1, 1])
  assert.equal(score(1, true, 1), 1)
  assert.equal(score(4, false), 1)
  assert.equal(nextDifficulty(5, 1, true, 0), 5)
  assert.equal(nextDifficulty(2, 2, true, 0), 2)
  assert.equal(nextDifficulty(2, 1, true, 0, 1), 2)
  assert.equal(nextDifficulty(3, 4, false, 1), 3)
  assert.equal(nextDifficulty(3, 4, false, 2), 2)
  assert.equal(nextDifficulty(1, 4, false, 3), 1)
  assert.notEqual(pickChallenge(db.Contents, ['image-0'], 1)?.id, 'image-0')
})

test('admin content validation preserves provenance only for an unchanged URL', () => {
  const original = db.Contents[0]
  assert.equal(validateContent(original, original).datasetRow, original.datasetRow)
  assert.equal(validateContent({ ...original, url: 'https://example.org/new.jpg' }, original).datasetRow, null)
  assert.throws(() => validateContent({ ...original, url: 'javascript:alert(1)' }))
  assert.throws(() => validateContent({ ...original, hints: ['only one'] }))
  assert.throws(() => validateContent({ ...original, difficultyLevel: 6 }))
})

test('admin gates content and user management; user listings exclude password hashes', async () => {
  setActivePinia(createPinia())
  const users = useUsersStore()
  const contents = useContentsStore()
  contents.contents = db.Contents
  users.user = { id: 'admin-1', role: 'user' }
  await assert.rejects(contents.saveContent(db.Contents[0]))
  await assert.rejects(users.listUsers())
  users.user = { id: 'admin-1', role: 'admin', name: 'Íris' }
  const originalFetch = globalThis.fetch
  const record = {
    id: 'admin-1', name: 'Íris', role: 'admin', username: 'iris',
    passwordHash: 'secret-hash', passwordSalt: 'secret-salt',
  }
  let posted
  globalThis.fetch = async (url, options = {}) => {
    if (url === '/api/Users') return Response.json([record])
    if (url === '/api/Contents' && options.method === 'POST') {
      posted = JSON.parse(options.body)
      return Response.json({ id: 'new-content', ...posted }, { status: 201 })
    }
    if (url === '/api/Contents') return Response.json(db.Contents)
    if (url === '/api/Paths') return Response.json(db.Paths)
    throw new Error(`Unexpected request: ${url}`)
  }
  try {
    const listed = await users.listUsers()
    assert.equal(listed[0].passwordHash, undefined)
    assert.equal(listed[0].passwordSalt, undefined)
    await assert.rejects(users.deleteUser('admin-1'))
    await assert.rejects(users.updateUser('admin-1', 'Íris', 'user'))
    await contents.saveContent({ ...db.Contents[0], title: 'Novo conteúdo' })
    assert.equal(posted.title, 'Novo conteúdo')
    assert.equal(posted.datasetRow, null)
    assert.equal(contents.contents.length, db.Contents.length)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('registration saves only a derived password and login checks it', async () => {
  setActivePinia(createPinia())
  const users = useUsersStore()
  const originalFetch = globalThis.fetch
  const originalStorage = globalThis.sessionStorage
  const saved = new Map()
  let record
  globalThis.sessionStorage = {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value),
    removeItem: (key) => saved.delete(key),
  }
  globalThis.fetch = async (url, options = {}) => {
    if (url.startsWith('/api/Users?username=')) return Response.json(record ? [record] : [])
    if (url === '/api/Users' && options.method === 'POST') {
      record = { id: 'generated-id', ...JSON.parse(options.body) }
      return Response.json(record, { status: 201 })
    }
    if (url === '/api/Users') return Response.json(record ? [record] : [])
    if (url === '/api/Statistics/global' && options.method === 'PATCH') return Response.json({ id: 'global' })
    throw new Error(`Unexpected request: ${url}`)
  }
  try {
    await users.register('Detetive', 'Detetive_1', 'senha-para-teste')
    assert.equal(record.username, 'detetive_1')
    assert.equal(record.passwordHash.length, 64)
    assert.equal(JSON.stringify(record).includes('senha-para-teste'), false)
    assert.equal(users.user.passwordHash, undefined)
    users.logout()
    await assert.rejects(users.login('detetive_1', 'senha-errada'))
    assert.equal(users.user, null)
    await users.login('detetive_1', 'senha-para-teste')
    assert.equal(users.user.id, 'generated-id')
  } finally {
    globalThis.fetch = originalFetch
    globalThis.sessionStorage = originalStorage
  }
})

test('four errors show three hints, end the round and never allow a fifth answer', async () => {
  setActivePinia(createPinia())
  const contents = useContentsStore()
  contents.contents = db.Contents
  contents.paths = db.Paths
  useUsersStore().user = {
    id: 'test-user', reputation: { current: null, history: [] },
    stats: { sourceVerificationTotal: 0 },
  }
  const quiz = useQuizzesStore()
  quiz.startQuiz()
  const first = quiz.currentChallenge
  const wrong = first.isReal ? 'ia' : 'real'
  for (let attempt = 1; attempt <= 4; attempt++) {
    assert.equal(quiz.submitAnswer(wrong), true)
    if (attempt < 4) {
      assert.equal(quiz.currentNodeId, `wrong-${attempt}`)
      assert.equal(await quiz.choose('retry'), true)
      assert.equal(quiz.currentChallenge.id, first.id)
    }
  }
  assert.equal(quiz.hintOrigins.length, 3)
  assert.equal(quiz.requestHint(), false)
  assert.equal(quiz.currentNodeId, 'round-failed')
  assert.equal(quiz.roundResults[0].roundScore, 1)
  assert.equal(quiz.submitAnswer(wrong), false)
})

test('a requested hint before the first answer prevents independent reputation and difficulty gain', () => {
  setActivePinia(createPinia())
  const contents = useContentsStore()
  contents.contents = db.Contents
  contents.paths = db.Paths
  useUsersStore().user = {
    id: 'test-user', reputation: { current: null, history: [] },
    stats: { sourceVerificationTotal: 0 },
  }
  const quiz = useQuizzesStore()
  quiz.startQuiz()
  const first = quiz.currentChallenge
  assert.equal(quiz.requestHint(), true)
  assert.equal(quiz.submitAnswer(first.isReal ? 'real' : 'ia'), true)
  assert.equal(quiz.roundResults[0].attemptsUsed, 1)
  assert.equal(quiz.roundResults[0].hintsUsed, 1)
  assert.equal(quiz.roundResults[0].roundScore, 1)
  assert.equal(quiz.difficultyLevel, 1)
})

test('wrong answer follows JSON path, retries same content and saves once on completion', async () => {
  setActivePinia(createPinia())
  const users = useUsersStore()
  const contents = useContentsStore()
  const quiz = useQuizzesStore()
  contents.contents = db.Contents
  contents.paths = db.Paths
  users.user = {
    id: 'test-user', name: 'Teste', role: 'user',
    reputation: { current: null, history: [] },
    stats: { sourceVerificationTotal: 0 },
  }
  const saved = []
  const originalFetch = globalThis.fetch
  globalThis.fetch = async (url, options = {}) => {
    if (url === '/api/Statistics/global' && !options.method) {
      return Response.json({ id: 'global', totalUsers: 1, totalQuizes: saved.length, newsRounds: 0, sourcesVerified: 0 })
    }
    if (options.method === 'PATCH') {
      saved.push(url)
      const body = JSON.parse(options.body)
      return Response.json(url.includes('Users') ? { ...users.user, ...body } : { id: 'global', totalUsers: 1, ...body })
    }
    throw new Error(`Unexpected request: ${url}`)
  }

  try {
    quiz.startQuiz()
    const first = quiz.currentChallenge
    const wrong = first.isReal ? 'ia' : 'real'
    assert.equal(quiz.submitAnswer(wrong), true)
    assert.equal(quiz.currentNodeId, 'wrong-1')
    assert.equal(quiz.attemptsUsed, 1)
    assert.equal(quiz.hintOrigins[0], 'afterError')
    assert.equal(quiz.submitAnswer(wrong), false)
    assert.equal(await quiz.choose('hint'), true)
    assert.equal(quiz.currentNodeId, 'hint-review')
    assert.equal(quiz.hintOrigins[1], 'requested')
    assert.equal(await quiz.choose('retry'), true)
    assert.equal(quiz.currentChallenge.id, first.id)
    assert.equal(quiz.currentRound, 1)
    assert.equal(quiz.submitAnswer(first.isReal ? 'real' : 'ia'), true)
    assert.equal(quiz.roundResults[0].roundScore, 1)
    assert.equal(quiz.currentNodeId, 'round-solved')
    assert.equal(await quiz.choose('continue'), true)
    assert.equal(quiz.currentRound, 2)
    while (!quiz.quizCompleted) {
      assert.equal(quiz.submitAnswer(quiz.currentChallenge.isReal ? 'real' : 'ia'), true)
      assert.equal(await quiz.choose('continue'), true)
    }
    assert.equal(quiz.roundResults.length, 5)
    assert.equal(new Set(quiz.roundResults.map((item) => item.contentId)).size, 5)
    assert.equal(quiz.quizCompleted, true)
    assert.deepEqual(saved, ['/api/Users/test-user', '/api/Statistics/global'])
  } finally {
    globalThis.fetch = originalFetch
  }
})
