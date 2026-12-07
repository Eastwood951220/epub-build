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

it('prefills shared defaults and restores them after editing', async () => {
  const view = await mount()
  const inputs = [...view.container.querySelectorAll('.review-rules input')]
  expect((inputs[0] as HTMLInputElement).value).toMatch(/^\^/)
  const initial = (inputs[0] as HTMLInputElement).value
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(inputs[0], '^custom$')
    inputs[0].dispatchEvent(new Event('input', { bubbles: true }))
  })
  await act(async () => view.button('恢复默认规则').click())
  expect((inputs[0] as HTMLInputElement).value).toBe(initial)
  await act(async () => view.root.unmount())
})

it('updates the missing chapters when the review is re-split and honors an excerpt start', async () => {
  const view = await mount()
  const sequence = view.container.querySelector('[aria-label="章节顺序校验"]')!
  expect(sequence.textContent).toContain('缺少第 1–128 章')
  const start = sequence.querySelector('input')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(start, '129')
    start.dispatchEvent(new Event('input', { bubbles: true }))
  })
  expect(sequence.textContent).not.toContain('缺少')
  await act(async () => view.button('重新划分').click())
  expect(sequence.textContent).toContain('已校验 2 个编号')
  expect(view.onConfirm).not.toHaveBeenCalled()
  await act(async () => view.root.unmount())
})

it('checks each volume separately when the validation scope is switched', async () => {
  const chapters = [{ id: 'a', title: '001 开篇', html: '', volumeId: 'v1' }, { id: 'b', title: '第一章 开篇', html: '', volumeId: 'v2' }]
  const container = document.createElement('div')
  document.body.append(container)
  containers.push(container)
  const root = createRoot(container)
  const volumes = [{ id: 'v1', title: '第一卷', style: {}, openingImage: null, closingImage: null }, { id: 'v2', title: '第二卷', style: {}, openingImage: null, closingImage: null }]
  await act(async () => root.render(<ChapterReview mode="import" chapters={chapters} volumes={volumes} bookTitle="" onCancel={vi.fn()} onConfirm={vi.fn()}/>))
  expect(container.querySelectorAll('.review-chapter')[1].textContent).toContain('重号')
  const scope = container.querySelector<HTMLSelectElement>('[aria-label="校验范围"]')!
  await act(async () => {
    scope.value = 'volume'
    scope.dispatchEvent(new Event('change', { bubbles: true }))
  })
  expect(container.querySelectorAll('.review-chapter')[1].textContent).not.toContain('重号')
  await act(async () => root.unmount())
})
