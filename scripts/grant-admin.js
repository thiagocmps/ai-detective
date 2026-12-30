const username = process.argv[2]?.trim().toLowerCase()
if (!username || !/^[a-z0-9._-]{3,24}$/.test(username)) {
  console.error('Uso: npm run grant-admin -- nome_de_usuario')
  process.exitCode = 1
} else {
  try {
    const url = 'http://127.0.0.1:3001'
    const response = await fetch(`${url}/Users?username=${encodeURIComponent(username)}`)
    if (!response.ok) throw new Error('Não foi possível consultar os usuários.')
    const accounts = await response.json()
    if (accounts.length !== 1) throw new Error('Usuário não encontrado ou duplicado.')
    const updated = await fetch(`${url}/Users/${encodeURIComponent(accounts[0].id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'admin' }),
    })
    if (!updated.ok || (await updated.json()).role !== 'admin') throw new Error('Não foi possível atribuir o papel de admin.')
    console.log('Conta promovida. Saia e entre novamente para abrir /admin.')
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
