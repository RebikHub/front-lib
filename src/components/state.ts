import { DeepReadonly, Observer, StateReturn } from '../types'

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
      notifyObservers()
    }
  }

  function add(name: string, observer: Observer<T>): void {
    observers.set(name, observer)
  }

  function remove(name: string): void {
    observers.delete(name)
  }

  function notifyObservers(): void {
    observers.forEach(observer => {
      observer(state as unknown as DeepReadonly<T>)
    })
  }

  return {
    state: state as unknown as DeepReadonly<T>,
    get,
    set,
    add,
    remove
  }
}
