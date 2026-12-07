import { expect, it } from 'vitest'
import { looksLikeChapterHeading } from './chapters'

it('recognizes quoted titles without accepting punctuated body prose', () => {
  expect(looksLikeChapterHeading('第130章 “羊脂球”之夜！')).toBe(true)
  expect(looksLikeChapterHeading('第308章 “至少我要学做一个人！”')).toBe(true)
  expect(looksLikeChapterHeading('第1章 “便是改革天皇制度”，他继续说道。')).toBe(false)
})
