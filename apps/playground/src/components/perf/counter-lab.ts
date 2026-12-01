import { createComponent } from "crs-arch";
import { burstField } from "./perf-store";
import { resetStats } from "./metrics";
import { CounterCard } from "./counter-card";
import { StaticWidget } from "./static-widget";
import { GuardedCounter } from "./guarded-counter";

function runBurst(times: number): void {
  resetStats();
  burstField("alpha", times);
}

export function CounterLab(): HTMLElement {
  return createComponent({
    class: "perf-lab",
    children: [
      createComponent({
        tag: "h2",
        content: "1 · Лишние ререндеры",
      }),
      createComponent({
        tag: "p",
        class: "perf-explain",
        content:
          "Каждый observe-элемент подписан на весь стор: в observe нет селекторов, поэтому любое изменение вызывает рендер всех карточек и даже виджета, который не читает данные. Селекторная подписка store.subscribe(selector, cb) в библиотеке доступна, но observe её не использует — нажимайте кнопки и следите за счётчиками «ререндеров» и колонкой «впустую».",
      }),
      createComponent({
        class: "perf-row",
        children: [
          CounterCard({ field: "alpha", label: "Альфа", tone: "alpha" }),
          CounterCard({ field: "beta", label: "Бета", tone: "beta" }),
          CounterCard({ field: "gamma", label: "Гамма", tone: "gamma" }),
        ],
      }),
      createComponent({
        tag: "p",
        class: "perf-explain",
        content:
          "Виджет ниже вообще не читает стор, но всё равно перерисовывается при каждом изменении — это 100% «холостых» рендеров.",
      }),
      StaticWidget(),
      createComponent({
        tag: "p",
        class: "perf-explain",
        content:
          "А здесь показана прикладная оптимизация: render тоже вызывается на каждое изменение, но если поле alpha не изменилось — возвращается пустой патч и DOM не трогается. Сравните «записей в DOM» с общим числом рендеров.",
      }),
      GuardedCounter(),
      createComponent({
        tag: "p",
        class: "perf-explain",
        content:
          "Кнопки «шума» меняют поля, которые сторожащий счётчик не отслеживает. Его render всё равно срабатывает, но «записей в DOM» остаётся 0 — видно, какие рендеры холостые.",
      }),
      createComponent({
        class: "perf-row",
        children: [
          createComponent({
            tag: "button",
            content: "Шум по Бета ×100",
            events: { click: () => burstField("beta", 100) },
          }),
          createComponent({
            tag: "button",
            content: "Шум по Гамма ×100",
            events: { click: () => burstField("gamma", 100) },
          }),
        ],
      }),
      createComponent({
        tag: "p",
        class: "perf-explain",
        content:
          "Burst-тест: серия последовательных вызовов store.set. Батчинг в библиотеке схлопывает всю серию в одно уведомление через microtask, поэтому ×1000 даёт один рендер на компонент, а не тысячу. Метрики перед серией сбрасываются, чтобы числа отражали только её.",
      }),
      createComponent({
        class: "perf-row",
        children: [
          createComponent({
            tag: "button",
            content: "Серия ×10",
            events: { click: () => runBurst(10) },
          }),
          createComponent({
            tag: "button",
            content: "Серия ×100",
            events: { click: () => runBurst(100) },
          }),
          createComponent({
            tag: "button",
            content: "Серия ×1000",
            events: { click: () => runBurst(1000) },
          }),
        ],
      }),
    ],
  });
}
