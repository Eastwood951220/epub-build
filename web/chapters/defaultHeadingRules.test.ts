import { expect, it } from 'vitest'
import cases from '../../shared/heading-cases.json'
import { DEFAULT_CHAPTER_PATTERN, DEFAULT_VOLUME_PATTERN } from './headingRules'
import { looksLikeChapterHeading, resplitChapters } from './chapters'

it.each(cases)('classifies default heading: $text → $kind', ({ text, kind }) => {
  expect(new RegExp(DEFAULT_CHAPTER_PATTERN, 'u').test(text.trim())).toBe(kind === 'chapter')
  expect(new RegExp(DEFAULT_VOLUME_PATTERN, 'u').test(text.trim())).toBe(kind === 'volume')
  expect(looksLikeChapterHeading(text)).toBe(kind !== null)
  const result = resplitChapters([{ id: 'a', title: text, html: '<p>正文。</p>' }], [])
  expect(result.volumes.length > 0).toBe(kind === 'volume')
  const explicit = resplitChapters([{ id: 'a', title: text, html: '<p>正文。</p>' }], [], DEFAULT_CHAPTER_PATTERN, DEFAULT_VOLUME_PATTERN)
  expect(explicit.chapters.map(c => [c.title,c.html])).toEqual(result.chapters.map(c => [c.title,c.html]))
  expect(explicit.volumes.map(v => v.title)).toEqual(result.volumes.map(v => v.title))
})
