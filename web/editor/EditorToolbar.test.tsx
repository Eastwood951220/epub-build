// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { Editor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { expect, it } from 'vitest'
import EditorToolbar from './EditorToolbar'
import { splitChapterAtCursor } from './splitAtCursor'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
it('splits at the stored editor caret when clicking the toolbar button', async () => {
  const container = document.createElement('div')
  document.body.append(container)
  const editor = new Editor({ extensions: [StarterKit], content: '<p>甲乙丙丁</p>' })
  editor.commands.setTextSelection(3)
  const root = createRoot(container)
  let result: ReturnType<typeof splitChapterAtCursor> | undefined
  try {
    await act(async () => root.render(<EditorToolbar editor={editor} availableFonts={[]} showEditorImages={true} hasNoteBox={false}
      onSplitChapter={() => { result = splitChapterAtCursor(editor, [{ id: 'a', title: '第一章', html: '' }], 'a') }}
      onSelectFont={() => {}} onAddNote={() => {}} onAddNoteBox={() => {}} onDeleteNoteBox={() => {}} onChooseImage={() => {}} onToggleImages={() => {}}/>))
    const button = container.querySelector<HTMLButtonElement>('[aria-label="光标处分章"]')!
    expect(button.disabled).toBe(false)
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    button.dispatchEvent(down)
    expect(down.defaultPrevented).toBe(true)
    button.click()
    expect(result!.chapters.map(chapter => chapter.html)).toEqual(['<p>甲乙</p>', '<p>丙丁</p>'])
  } finally {
    await act(async () => root.unmount())
    editor.destroy()
    container.remove()
  }
})
