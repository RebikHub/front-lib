import { DeepReadonly, Observer, SelectorEntry, StateReturn } from '../types'

function isObject(item: unknown): item is Record<string, any> {
  return item !== null && typeof item === 'object' && !Array.isArray(item)
}

function deepMerge<T extends Record<string, any>>(target: T, source: Partial<T>): T {
  const output = { ...target } as Record<string, any>
  if (isObject(target) && isObject(source)) {
    Object.keys(source).forEach(key => {
      const sourceVal = source[key]
      if (isObject(sourceVal)) {
        if (!(key in target) || !isObject(target[key])) {
          output[key] = sourceVal
        } else {
          output[key] = deepMerge(target[key] as Record<string, any>, sourceVal)
        }
      } else {
        output[key] = sourceVal
      }
    })
  }
  return output as T
}

export function createState<T extends Record<string, any>>(initialState: T): StateReturn<T> {
  const state: T = initialState
  const observers = new Map<string, Observer<T>>()
  const selectors = new Set<SelectorEntry<T>>()
  let notifyScheduled = false

  function get(): DeepReadonly<T> {
    return state as unknown as DeepReadonly<T>
  }

  function set(newState: Partial<T>): void {
    const updatedState = deepMerge(state, newState)
    let hasChanged = false

    for (const key in updatedState) {
      const nextValue = updatedState[key]
      const currentValue = state[key]
      if (!Object.is(currentValue, nextValue)) {
        state[key] = nextValue as T[typeof key]
        hasChanged = true
      }
    }

    if (hasChanged) {
      scheduleNotify()
    }
  }

  function add(name: string, observer: Observer<T>): void {
    observers.set(name, observer)
  }

  function remove(name: string): void {
    observers.delete(name)
  }

  /**
   * Селекторная подписка: listener вызывается только когда значение,
   * возвращённое selector, изменилось (сравнение через Object.is).
   * Возвращает функцию отписки.
   */
  function subscribe<S>(
    selector: (state: DeepReadonly<T>) => S,
    listener: (value: S, state: DeepReadonly<T>) => void,
  ): () => void {
    const entry: SelectorEntry<T> = {
      selector: selector as (state: DeepReadonly<T>) => unknown,
      listener: listener as (value: unknown, state: DeepReadonly<T>) => void,
      // Фиксируем текущее значение как базу: listener сработает только
      // на реальное изменение выбранного слайса.
      hasValue: true,
      last: selector(state as unknown as DeepReadonly<T>)
    }

    selectors.add(entry)

    return () => {
      selectors.delete(entry)
    }
  }

  /**
   * Батчинг уведомлений: несколько set в одном тике схлопываются в одно
   * уведомление через queueMicrotask. Все подписчики увидят финальное состояние.
   */
  function scheduleNotify(): void {
    if (notifyScheduled) return

    notifyScheduled = true
    queueMicrotask(() => {
      notifyScheduled = false
      notifyObservers()
    })
  }

  function notifyObservers(): void {
    const snapshot = state as unknown as DeepReadonly<T>

    observers.forEach(observer => {
      observer(snapshot)
    })

    selectors.forEach(entry => {
      const next = entry.selector(snapshot)
      if (entry.hasValue && Object.is(entry.last, next)) return

      entry.hasValue = true
      entry.last = next
      entry.listener(next, snapshot)
    })
  }

  return {
    state: state as unknown as DeepReadonly<T>,
    get,
    set,
    add,
    remove,
    subscribe
  }
}
