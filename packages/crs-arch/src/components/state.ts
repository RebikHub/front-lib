import type { DeepReadonly, Observer, SelectorEntry, StateReturn } from "../types";

function isPlainObject(value: unknown): value is Record<string, any> {
  if (value === null || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function cloneValue<T>(value: T, seen = new WeakMap<object, any>()): T {
  if (!Array.isArray(value) && !isPlainObject(value)) return value;
  if (seen.has(value)) return seen.get(value);

  const output: any = Array.isArray(value)
    ? new Array(value.length)
    : Object.create(Object.getPrototypeOf(value));
  seen.set(value, output);

  const source = value as any;
  Object.keys(source).forEach((key) => {
    output[key] = cloneValue(source[key], seen);
  });

  return output;
}

function deepEqual(
  left: unknown,
  right: unknown,
  seen = new WeakMap<object, WeakSet<object>>(),
): boolean {
  if (Object.is(left, right)) return true;
  if (left === null || right === null || typeof left !== "object" || typeof right !== "object") {
    return false;
  }

  const bothArrays = Array.isArray(left) && Array.isArray(right);
  if (!bothArrays && !(isPlainObject(left) && isPlainObject(right))) return false;
  if (left.length !== right.length) return false;

  let rightValues = seen.get(left);
  if (rightValues?.has(right)) return true;
  if (!rightValues) {
    rightValues = new WeakSet<object>();
    seen.set(left, rightValues);
  }
  rightValues.add(right);

  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  if (leftKeys.length !== rightKeys.length) return false;

  const leftRecord = left as any;
  const rightRecord = right as any;
  return leftKeys.every(
    (key) => Object.prototype.hasOwnProperty.call(right, key) && deepEqual(leftRecord[key], rightRecord[key], seen),
  );
}

function mergeValue(target: unknown, source: unknown, seen: WeakMap<object, any>): unknown {
  if (!Array.isArray(source) && !isPlainObject(source)) return source;
  if (seen.has(source)) return seen.get(source);

  const compatibleTarget = Array.isArray(source)
    ? Array.isArray(target) ? target : []
    : isPlainObject(target) ? target : {};
  const output: any = Array.isArray(source)
    ? new Array(source.length)
    : { ...(compatibleTarget as Record<string, any>) };
  seen.set(source, output);

  const targetRecord = compatibleTarget as any;
  const sourceRecord = source as any;
  Object.keys(sourceRecord).forEach((key) => {
    output[key] = mergeValue(targetRecord[key], sourceRecord[key], seen);
  });

  return output;
}

function deepMerge<T extends Record<string, any>>(target: T, source: Partial<T>): T {
  return mergeValue(target, source, new WeakMap()) as T;
}

export function createState<T extends Record<string, any>>(initialState: T): StateReturn<T> {
  const state: T = cloneValue(initialState);
  const observers = new Map<string, Observer<T>>();
  const selectors = new Set<SelectorEntry<T>>();
  let notifyScheduled = false;

  function get(): DeepReadonly<T> {
    return state as unknown as DeepReadonly<T>;
  }

  function set(newState: Partial<T>): void {
    const updatedState = deepMerge(state, newState);
    let hasChanged = false;

    Object.keys(updatedState).forEach((key) => {
      const nextValue = updatedState[key];
      const currentValue = state[key];
      if (!deepEqual(currentValue, nextValue)) {
        (state as Record<string, any>)[key] = nextValue;
        hasChanged = true;
      }
    });

    if (hasChanged) scheduleNotify();
  }

  function add(name: string, observer: Observer<T>): void {
    observers.set(name, observer);
  }

  function remove(name: string): void {
    observers.delete(name);
  }

  function callListener(listener: () => void, name: string): void {
    try {
      listener();
    } catch (error) {
      console.error(`State subscriber "${name}" failed:`, error);
    }
  }

  /**
   * Селекторная подписка. По умолчанию значения сравниваются через Object.is.
   */
  function subscribe<S>(
    selector: (state: DeepReadonly<T>) => S,
    listener: (value: S, state: DeepReadonly<T>) => void,
    options: { equals?: (previous: S, next: S) => boolean; immediate?: boolean } = {},
  ): () => void {
    const equals = options.equals ?? Object.is;
    const entry: SelectorEntry<T> = {
      selector: selector as (state: DeepReadonly<T>) => unknown,
      listener: listener as (value: unknown, state: DeepReadonly<T>) => void,
      equals: equals as (previous: unknown, next: unknown) => boolean,
      hasValue: true,
      last: selector(state as unknown as DeepReadonly<T>),
    };

    selectors.add(entry);

    if (options.immediate) {
      callListener(() => listener(entry.last, get()), "immediate");
    }

    return () => {
      selectors.delete(entry);
    };
  }

  function scheduleNotify(): void {
    if (notifyScheduled) return;

    notifyScheduled = true;
    queueMicrotask(() => {
      notifyScheduled = false;
      notifyObservers();
    });
  }

  function notifyObservers(): void {
    const snapshot = state as unknown as DeepReadonly<T>;

    observers.forEach((observer, name) => {
      callListener(() => observer(snapshot), name);
    });

    selectors.forEach((entry) => {
      callListener(() => {
        const next = entry.selector(snapshot);
        if (entry.hasValue && entry.equals(entry.last, next)) return;

        entry.hasValue = true;
        entry.last = next;
        entry.listener(next, snapshot);
      }, "selector");
    });
  }

  return {
    state: state as unknown as DeepReadonly<T>,
    get,
    set,
    add,
    remove,
    subscribe,
  };
}
