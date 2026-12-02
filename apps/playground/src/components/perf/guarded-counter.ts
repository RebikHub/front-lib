import { component } from "crs-arch";
import { createRenderMeter, onReset } from "./metrics";
import { counterStore } from "./perf-store";
import type { CounterState } from "./perf-store";

/**
 * Пример прикладной оптимизации поверх библиотеки:
 * render всё равно вызывается на каждое изменение стора, но если поле alpha
 * не изменилось — возвращаем пустой патч и НЕ трогаем DOM.
 */
export function GuardedCounter(): HTMLElement {
  const meter = createRenderMeter<CounterState>(
    "guard:alpha",
    (state) => state.alpha,
  );

  let lastAlpha = counterStore.state.alpha;
  let writes = 0;

  const element = component({
    tag: "div",
    class: "perf-guard",
    content: `Альфа под защитой: ${lastAlpha} · записей в DOM: 0`,
  },{
    store: counterStore,
    render: (state) =>
      meter(state, (next) => {
        if (next.alpha === lastAlpha) return {};

        lastAlpha = next.alpha;
        writes += 1;

        return {
          content: `Альфа под защитой: ${next.alpha} · записей в DOM: ${writes}`,
        };
      }),
  });

  onReset(() => {
    writes = 0;
    lastAlpha = counterStore.state.alpha;
    element.textContent = `Альфа под защитой: ${lastAlpha} · записей в DOM: 0`;
  });

  return element;
}
