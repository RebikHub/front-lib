import type { DeepReadonly } from "crs-arch/types";

export interface RenderStat {
  name: string;
  renders: number;
  wasted: number;
  lastMs: number;
  totalMs: number;
  maxMs: number;
}

const registry = new Map<string, RenderStat>();
const resetListeners = new Set<() => void>();
let version = 0;

function createStat(name: string): RenderStat {
  return { name, renders: 0, wasted: 0, lastMs: 0, totalMs: 0, maxMs: 0 };
}

export function ensureStat(name: string): void {
  if (registry.has(name)) return;
  registry.set(name, createStat(name));
  version += 1;
}

export function recordRender(name: string, ms: number, wasted: boolean): void {
  let stat = registry.get(name);

  if (stat == null) {
    stat = createStat(name);
    registry.set(name, stat);
  }

  stat.renders += 1;
  if (wasted) stat.wasted += 1;
  stat.lastMs = ms;
  stat.totalMs += ms;
  stat.maxMs = Math.max(stat.maxMs, ms);

  version += 1;
}

export function getVersion(): number {
  return version;
}

export function getStats(): RenderStat[] {
  return Array.from(registry.values()).sort((a, b) => b.totalMs - a.totalMs);
}

/**
 * Подписка на сброс метрик. Компоненты держат здесь локальные счётчики,
 * которые не хранятся в registry (например, «ререндеров: N» в тексте карточки),
 * и обнуляют их, когда пользователь жмёт «Сбросить метрики».
 */
export function onReset(listener: () => void): () => void {
  resetListeners.add(listener);
  return () => resetListeners.delete(listener);
}

/**
 * Обнуляет накопленную статистику, сохраняя сами записи компонентов:
 * таблица остаётся на месте, но все счётчики начинают с нуля.
 * После обнуления компоненты синхронизируют видимые счётчики.
 */
export function resetStats(): void {
  registry.forEach((stat) => {
    stat.renders = 0;
    stat.wasted = 0;
    stat.lastMs = 0;
    stat.totalMs = 0;
    stat.maxMs = 0;
  });

  version += 1;

  resetListeners.forEach((listener) => { listener() });
}

/**
 * Обёртка над render-функцией observe.
 * select должен возвращать примитив или стабильную ссылку,
 * иначе сравнение "полезного" рендера будет некорректным.
 */
export function createRenderMeter<S extends Record<string, any>>(
  name: string,
  select: (state: DeepReadonly<S>) => unknown,
): <R>(state: DeepReadonly<S>, render: (state: DeepReadonly<S>) => R) => R {
  ensureStat(name);

  let previous: unknown;
  let initialized = false;

  return <R>(state: DeepReadonly<S>, render: (state: DeepReadonly<S>) => R): R => {
    const next = select(state);
    const wasted = initialized && Object.is(previous, next);

    previous = next;
    initialized = true;

    const start = performance.now();
    const result = render(state);
    const elapsed = performance.now() - start;

    recordRender(name, elapsed, wasted);

    return result;
  };
}
