import { expect, it } from 'vitest'
import { checkChapterSequence } from './chapterSequence'

const chapter = (id: string, title: string, volumeId?: string) => ({ id, title, volumeId })

it('reports missing ranges independently of duplicates and inversions in source order', () => {
  const input = [
    chapter('a', '序言'), chapter('b', '001 开篇'), chapter('c', '第四章 后文'),
    chapter('d', '第2章 前文'), chapter('e', '004、重复'), chapter('f', '第7章 末章'),
  ]
  const report = checkChapterSequence(input, 'book', 1)
  expect(report.scopes).toEqual([{ volumeId: null, missing: [[3, 3], [5, 6]] }])
  expect([...report.issues]).toEqual([['d', '倒序'], ['e', '重号']])
  expect(report.unnumbered).toBe(1)
  expect(input.map(item => item.id)).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
})

it('switches between a whole-book sequence and independent volumes, including loose chapters', () => {
  const input = [chapter('a', '1 无卷'), chapter('b', '第1章 第一卷', 'v1'), chapter('c', '第2章 第二卷', 'v2')]
  expect([...checkChapterSequence(input, 'book', 1).issues]).toEqual([['b', '重号']])
  const report = checkChapterSequence(input, 'volume', 1)
  expect(report.scopes).toEqual([
    { volumeId: null, missing: [] }, { volumeId: 'v1', missing: [] }, { volumeId: 'v2', missing: [[1, 1]] },
  ])
  expect(report.issues.size).toBe(0)
})

it('supports an explicit start, keeps large gaps compact, and does not invent a final chapter', () => {
  const input = [chapter('a', '第404章 节选'), chapter('b', '第1000000000章 末章'), chapter('c', '第3卷 卷标题')]
  expect(checkChapterSequence(input, 'book', 404).scopes[0].missing).toEqual([[405, 999999999]])
  expect(checkChapterSequence([input[2]], 'book', 1)).toMatchObject({ scopes: [], unnumbered: 1 })
})
