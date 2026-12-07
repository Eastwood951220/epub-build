import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import ChapterReview from './ChapterReview'

const props = {
  chapters: [{ id: 'a', title: '第一章 开始', html: '<p>正文。</p>' }],
  volumes: [], bookTitle: '测试书', onCancel: () => {}, onConfirm: () => {},
}

describe('chapter review recognition rules', () => {
  it('offers regex regrouping in project management without a TXT source', () => {
    const html = renderToStaticMarkup(createElement(ChapterReview, { ...props, mode: 'manage' }))
    expect(html).toContain('章节正则')
    expect(html).toContain('卷正则')
    expect(html).toContain('重新划分')
    expect(html).toContain('当前工程')
    expect(html).toContain('确认后')
  })
  it('keeps TXT source redetection available during import', () => {
    const html = renderToStaticMarkup(createElement(ChapterReview, { ...props, mode: 'import', sourcePath: '/book.txt', onRedetect: async () => { throw new Error('unused') } }))
    expect(html).toContain('重新识别')
    expect(html).toContain('章节正则')
  })
})
