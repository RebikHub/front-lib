import { createState } from "crs-arch";
import { ensureStat, recordRender } from "./metrics";

export interface CounterState {
  alpha: number;
  beta: number;
  gamma: number;
}

export type CounterField = keyof CounterState;

export const counterStore = createState<CounterState>({
  alpha: 0,
  beta: 0,
  gamma: 0,
});

export function bump(field: CounterField): void {
  counterStore.set({
    [field]: counterStore.state[field] + 1,
  } as Partial<CounterState>);
}

/**
 * Серия последовательных set для одного поля.
 * Благодаря батчингу в crs-arch вся серия схлопывается в одно уведомление
 * (и один рендер на компонент), а не в `times` рендеров.
 */
export function burstField(field: CounterField, times: number): void {
  for (let index = 0; index < times; index += 1) {
    counterStore.set({ [field]: counterStore.state[field] + 1 });
  }
}

export interface PerfItem {
  id: number;
  label: string;
  score: number;
}

export interface ListState {
  items: PerfItem[];
  size: number;
  generation: number;
}

function buildItems(size: number): PerfItem[] {
  return Array.from({ length: size }, (_, index) => ({
    id: index,
    label: `Пользователь #${index + 1}`,
    score: Math.round(Math.random() * 1000),
  }));
}

export const listStore = createState<ListState>({
  items: buildItems(200),
  size: 200,
  generation: 0,
});

const COMMIT_STAT = "list:commit";
ensureStat(COMMIT_STAT);
let commitObserver: MutationObserver | null = null;

/**
 * Полный замер отрисовки списка: от вызова set до момента, когда все <li>
 * действительно оказались в DOM. Библиотека вставляет детей чанками по 50
 * через requestAnimationFrame, поэтому синхронный замер render-функции
 * сильно занижает реальную стоимость больших списков.
 */
function trackCommit(start: number, expected: number): void {
  const list = document.querySelector<HTMLElement>(".perf-list");
  if (list == null) return;

  ensureStat(COMMIT_STAT);
  commitObserver?.disconnect();

  const observer = new MutationObserver(() => {
    if (list.childElementCount < expected) return;

    observer.disconnect();
    if (commitObserver === observer) commitObserver = null;
    recordRender(COMMIT_STAT, performance.now() - start, false);
  });

  commitObserver = observer;
  observer.observe(list, { childList: true });
}

export function setListSize(size: number): void {
  const start = performance.now();
  listStore.set({
    size,
    items: buildItems(size),
    generation: listStore.state.generation + 1,
  });
  trackCommit(start, size);
}

export function regenerateList(): void {
  const start = performance.now();
  listStore.set({
    items: buildItems(listStore.state.size),
    generation: listStore.state.generation + 1,
  });
  trackCommit(start, listStore.state.size);
}
