import type { Editor } from '@tiptap/core'
import { DOMSerializer, type Node as ProseMirrorNode } from '@tiptap/pm/model'
import { reindexChapterLinks, type EditableChapter } from '../book/model'
import { orderedNotes, renderNoteMarkers } from '../chapters/notes'

function hasContent(doc: ProseMirrorNode): boolean {
  let found = false
  doc.descendants(node => {
    if (node.isText ? !!node.text?.trim() : node.isLeaf && node.type.name !== 'hardBreak') found = true
  })
  return found
}

/** Cut the live ProseMirror document, retaining enclosing blocks and marks.
 * Does not mutate the editor or input chapters; the caller applies atomically.
 */
export function splitChapterAtCursor(editor: Editor, chapters: EditableChapter[], chapterId: string): { chapters: EditableChapter[]; newChapterId: string } {
  const index = chapters.findIndex(chapter => chapter.id === chapterId)
  if (index < 0 || editor.isDestroyed || !editor.isEditable) throw new Error('当前章节尚未准备好，请稍后重试')
  const { doc, selection, schema } = editor.state
  if (!selection.empty) throw new Error('请先取消选区，把光标放在要拆分的位置')
  const left = doc.cut(0, selection.from)
  const right = doc.cut(selection.from, doc.content.size)
  if (!hasContent(left) || !hasContent(right)) throw new Error('不能在章节开头或结尾拆分，请把光标放在正文中间')

  const document = editor.view.dom.ownerDocument
  const serializer = DOMSerializer.fromSchema(schema)
  const serialize = (part: ProseMirrorNode) => {
    const container = document.createElement('div')
    container.append(serializer.serializeFragment(part.content, { document }))
    return container
  }
  const leftDom = serialize(left)
  const rightDom = serialize(right)
  // A cut inside a paragraph/list also copies ancestor attrs. Keep each anchor
  // on the original half only, but retain anchors on wholly moved blocks.
  const leftIds = new Set([...leftDom.querySelectorAll('[id]')].map(node => node.id))
  rightDom.querySelectorAll('[id]').forEach(node => { if (leftIds.has(node.id)) node.removeAttribute('id') })
  const source = chapters[index]
  const base = source.title.trim() || '新章节'
  let title = `${base}（续）`
  let suffix = 2
  const titles = new Set(chapters.map(chapter => chapter.title))
  while (titles.has(title)) title = `${base}（续 ${suffix++}）`
  const newChapterId = crypto.randomUUID()
  const first: EditableChapter = { ...source, html: leftDom.innerHTML }
  const second: EditableChapter = { ...source, id: newChapterId, title, html: rightDom.innerHTML }
  delete second.titleId
  second.notes = orderedNotes(second)
  first.html = renderNoteMarkers(first.html, orderedNotes(first))
  second.html = renderNoteMarkers(second.html, second.notes)
  const next = [...chapters]
  next.splice(index, 1, first, second)
  return { chapters: reindexChapterLinks(chapters, next, { [source.id]: [source.id], [newChapterId]: [source.id] }), newChapterId }
}
