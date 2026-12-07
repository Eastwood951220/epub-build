import type { EditableChapter } from '../book/model'
import { parseChapterTitle } from './chapters'

export type SequenceMode = 'book' | 'volume'
type Issue = '重号' | '倒序'
type Range = [first: number, last: number]

export function checkChapterSequence(
  chapters: readonly Pick<EditableChapter, 'id' | 'title' | 'volumeId'>[],
  mode: SequenceMode,
  start: number,
) {
  const issues = new Map<string, Issue>()
  const scopes = new Map<string | null, { seen: Set<number>; previous: number }>()
  let unnumbered = 0

  for (const chapter of chapters) {
    const { number, unit } = parseChapterTitle(chapter.title)
    if (number === null || !Number.isSafeInteger(number) || number < 0 || unit === '卷') {
      unnumbered++
      continue
    }

    const key = mode === 'volume' ? chapter.volumeId ?? null : null
    let scope = scopes.get(key)
    if (!scope) {
      scope = { seen: new Set(), previous: number }
      scopes.set(key, scope)
    }
    if (scope.seen.has(number)) issues.set(chapter.id, '重号')
    else if (number < scope.previous) issues.set(chapter.id, '倒序')
    scope.seen.add(number)
    scope.previous = number
  }

  return {
    issues,
    unnumbered,
    scopes: Array.from(scopes, ([volumeId, { seen }]) => {
      const missing: Range[] = []
      let next = start
      // The sorted copy is only used for gaps; chapter order is never changed.
      for (const number of Array.from(seen).sort((a, b) => a - b)) {
        if (number < next) continue
        if (number > next) missing.push([next, number - 1])
        next = number + 1
      }
      return { volumeId, missing }
    }),
  }
}
