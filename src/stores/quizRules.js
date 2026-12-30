export function score(attemptsUsed, isCorrect, hintsUsed = 0) {
  return isCorrect && attemptsUsed === 1 && hintsUsed === 0 ? 5 : 1
}

export function nextDifficulty(level, attemptsUsed, isCorrect, failedRounds, hintsUsed = 0) {
  if (isCorrect) return attemptsUsed === 1 && hintsUsed === 0 ? Math.min(5, level + 1) : level
  return failedRounds > 1 ? Math.max(1, level - 1) : level
}

export function pickChallenge(contents, usedIds, level) {
  const remaining = contents.filter((item) => !usedIds.includes(item.id))
  if (!remaining.length) return null
  const closest = Math.min(...remaining.map((item) => Math.abs(item.difficultyLevel - level)))
  const candidates = remaining.filter((item) => Math.abs(item.difficultyLevel - level) === closest)
  return candidates[Math.floor(Math.random() * candidates.length)]
}
