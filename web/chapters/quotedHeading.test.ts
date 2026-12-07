import { expect, it } from 'vitest'
import { looksLikeChapterHeading } from './chapters'

it('recognizes a quoted word with a title suffix without accepting quoted body prose', () => {
  expect(looksLikeChapterHeading('第130章 “羊脂球”之夜！')).toBe(true)
  expect(looksLikeChapterHeading('第1章 “便是改革天皇制度”')).toBe(false)
})
