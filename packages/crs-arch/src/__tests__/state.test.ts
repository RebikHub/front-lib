import { describe, it, expect, vi } from 'vitest'
import { createState } from '../components/state'

describe('createState', () => {
  it('возвращает начальное состояние через get и state', () => {
    const store = createState({ count: 0, user: { name: 'a' } })

    expect(store.get().count).toBe(0)
    expect(store.state.user.name).toBe('a')
  })

  it('объединяет частичное обновление через set', () => {
    const store = createState({ count: 0, title: 'x' })

    store.set({ count: 5 })

    expect(store.get().count).toBe(5)
    expect(store.get().title).toBe('x')
  })

  it('уведомляет подписчиков при изменении значения', () => {
    const store = createState({ count: 0 })
    const observer = vi.fn()

    store.add('test', observer)
    store.set({ count: 1 })

    expect(observer).toHaveBeenCalledTimes(1)
    expect(observer.mock.calls[0][0].count).toBe(1)
  })

  it('не уведомляет подписчиков, если значение не изменилось', () => {
    const store = createState({ count: 0 })
    const observer = vi.fn()

    store.add('test', observer)
    store.set({ count: 0 })

    expect(observer).not.toHaveBeenCalled()
  })

  it('перестаёт уведомлять после remove', () => {
    const store = createState({ count: 0 })
    const observer = vi.fn()

    store.add('test', observer)
    store.remove('test')
    store.set({ count: 2 })

    expect(observer).not.toHaveBeenCalled()
  })
})