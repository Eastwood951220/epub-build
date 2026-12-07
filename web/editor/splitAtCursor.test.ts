// @vitest-environment happy-dom
import { Editor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { afterEach, describe, expect, it } from 'vitest'
import SourceImage from '../chapters/SourceImage'
import { PreserveIds } from '../chapters/PreserveIds'
import { NoteMarker } from '../chapters/NoteMarker'
import { splitChapterAtCursor } from './splitAtCursor'
import type { EditableChapter } from '../book/model'

const editors: Editor[] = []
afterEach(() => editors.splice(0).forEach(editor => editor.destroy()))
function setup(html: string, position: number) {
  const editor = new Editor({ extensions: [StarterKit, PreserveIds, NoteMarker, SourceImage.configure({ allowBase64: true })], content: html })
  editors.push(editor)
  editor.commands.setTextSelection(position)
  const chapter: EditableChapter = { id: 'a', title: '第一章 开始', volumeId: 'v', titleId: 'title-a', html: '保存前的旧内容' }
  return { editor, chapter }
}

describe('split chapter at editor cursor', () => {
  it('cuts within a formatted paragraph using live editor content and inserts the new chapter next', () => {
    const { editor, chapter } = setup('<p>甲<strong>乙丙</strong>丁</p><p>下一段。</p>', 3)
    const after = { id: 'b', title: '第二章 后续', html: '<p>后续。</p>' }
    const result = splitChapterAtCursor(editor, [chapter, after], 'a')
    expect(result.chapters).toHaveLength(3)
    expect(result.chapters[0].html).toBe('<p>甲<strong>乙</strong></p>')
    expect(result.chapters[1].html).toBe('<p><strong>丙</strong>丁</p><p>下一段。</p>')
    expect(result.chapters[1].title).toBe('第一章 开始（续）')
    expect(result.chapters[1].volumeId).toBe('v')
    expect(result.chapters[1].titleId).toBeUndefined()
    expect(result.chapters[1].id).toBe(result.newChapterId)
    expect(result.chapters[2].id).toBe('b')
    expect(chapter.html).toBe('保存前的旧内容')
    expect(editor.getText()).toContain('甲乙丙丁')
  })

  it('keeps list wrappers and images instead of flattening to plain text', () => {
    const { editor, chapter } = setup('<ul><li><p>甲乙丙丁</p></li></ul><img src="pic.png" alt="图"/>', 5)
    const result = splitChapterAtCursor(editor, [chapter], 'a')
    expect(result.chapters[0].html).toContain('<ul><li><p>甲乙</p></li></ul>')
    expect(result.chapters[1].html).toContain('<ul><li><p>丙丁</p></li></ul>')
    expect(result.chapters[1].html).toContain('src="pic.png"')
  })

  it('does not duplicate an anchor when a paragraph is cut in half', () => {
    const { editor, chapter } = setup('<p id="anchor">甲乙丙丁</p><p id="later">后文。</p>', 3)
    const result = splitChapterAtCursor(editor, [chapter], 'a')
    expect(result.chapters[0].html).toContain('id="anchor"')
    expect(result.chapters[1].html).not.toContain('id="anchor"')
    expect(result.chapters[1].html).toContain('id="later"')
  })

  it('preserves note definitions in the new chapter and avoids duplicate continuation names', () => {
    const { editor, chapter } = setup('<p>甲乙<span data-note-id="n">[1]</span>丙。</p>', 2)
    chapter.notes = [{ id: 'n', text: '注释原文' }]
    const result = splitChapterAtCursor(editor, [chapter, { id: 'b', title: '第一章 开始（续）', html: '<p>后文</p>' }], 'a')
    expect(result.chapters[1].title).toBe('第一章 开始（续 2）')
    expect(result.chapters[1].notes).toEqual(chapter.notes)
    expect(result.chapters[1].html).toContain('data-note-id="n"')
  })

  it('rejects an active selection or empty side without altering the editor', () => {
    const { editor, chapter } = setup('<p>甲乙丙丁</p>', 1)
    expect(() => splitChapterAtCursor(editor, [chapter], 'a')).toThrow('开头或结尾')
    editor.commands.setTextSelection(5)
    expect(() => splitChapterAtCursor(editor, [chapter], 'a')).toThrow('开头或结尾')
    editor.commands.setTextSelection({ from: 2, to: 4 })
    expect(() => splitChapterAtCursor(editor, [chapter], 'a')).toThrow('取消选区')
    expect(editor.getHTML()).toBe('<p>甲乙丙丁</p>')
  })
})

it('updates links to moved anchors and shifts later chapter links', () => {
  const { editor, chapter } = setup('<p>甲乙</p><p id="later">后文。</p>', 2)
  const other = { id: 'b', title: '第二章', html: '<p><a href="chapter-1.xhtml#later">跳至后文</a><a href="chapter-2.xhtml">后章</a></p>' }
  const result = splitChapterAtCursor(editor, [chapter, other], 'a')
  expect(result.chapters[2].html).toContain('href="chapter-2.xhtml#later"')
  expect(result.chapters[2].html).toContain('href="chapter-3.xhtml"')
})

it('allows a split before an image-only remainder', () => {
  const { editor, chapter } = setup('<p>甲乙</p><img src="image.png"/>', 3)
  const result = splitChapterAtCursor(editor, [chapter], 'a')
  expect(result.chapters[1].html).toContain('src="image.png"')
})

it('repairs local fragment links in both halves of a split chapter', () => {
  const { editor, chapter } = setup('<p id="left"><a href="#later">后文</a>甲乙</p><p id="later"><a href="#left">前文</a>丙丁</p>', 4)
  const result = splitChapterAtCursor(editor, [chapter], 'a')
  expect(result.chapters[0].html).toContain('href="chapter-2.xhtml#later"')
  expect(result.chapters[1].html).toContain('href="chapter-1.xhtml#left"')
})
