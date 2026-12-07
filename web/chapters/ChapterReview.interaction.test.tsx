// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import ChapterReview from './ChapterReview'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const containers: HTMLDivElement[] = []
afterEach(() => containers.splice(0).forEach(container => container.remove()))

async function mount() {
  const container = document.createElement('div')
  document.body.append(container)
  containers.push(container)
  const root = createRoot(container)
  const chapters = [{ id: 'a', title: '第129章 前夜', html: '<p>正文。</p><p>第130章 “羊脂球”之夜！</p><p>次日。</p>' }]
  const onConfirm = vi.fn()
  const onCancel = vi.fn()
  await act(async () => root.render(<ChapterReview mode="manage" chapters={chapters} volumes={[]} bookTitle="测试书" onCancel={onCancel} onConfirm={onConfirm}/>))
  const button = (text: string) => [...container.querySelectorAll('button')].find(button => button.textContent === text)!
  return { container, root, chapters, onConfirm, onCancel, button }
}

it('previews current-content regrouping and applies only after confirmation', async () => {
  const view = await mount()
  await act(async () => view.button('重新划分').click())
  expect(view.container.querySelectorAll('.review-chapter')).toHaveLength(2)
  expect(view.onConfirm).not.toHaveBeenCalled()
  expect(view.chapters).toHaveLength(1)
  await act(async () => view.button('应用修改').click())
  expect(view.onConfirm.mock.calls[0][0].map((c: { title: string }) => c.title)).toEqual(['第129章 前夜', '第130章 “羊脂球”之夜！'])
  await act(async () => view.root.unmount())
})

it('reports regex errors without losing the draft and allows cancellation', async () => {
  const view = await mount()
  const input = [...view.container.querySelectorAll('label')].find(label => label.textContent?.startsWith('章节正则'))!.querySelector('input')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '[')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await act(async () => view.button('重新划分').click())
  expect(view.container.querySelector('[role="alert"]')?.textContent).toContain('章节正则无效')
  expect(view.container.querySelectorAll('.review-chapter')).toHaveLength(1)
  await act(async () => view.button('取消').click())
  expect(view.onCancel).toHaveBeenCalledOnce()
  expect(view.onConfirm).not.toHaveBeenCalled()
  await act(async () => view.root.unmount())
})
