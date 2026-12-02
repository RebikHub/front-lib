import { component } from "crs-arch";
import { createRenderMeter, onReset } from "./metrics";
import type { CounterState } from "./perf-store";
import { counterStore } from "./perf-store";

export function StaticWidget(): HTMLElement {
  const meter = createRenderMeter<CounterState>("static", () => null);
  let renders = 0;

  const element = component({
    tag: "div",
    class: "perf-static",
    content: "Без зависимостей от состояния · ререндеров: 0",
  },{
    store: counterStore,
    render: (state) => {
      renders += 1;
      return meter(state, () => ({
        content: `Без зависимостей от состояния · ререндеров: ${renders}`,
      }));
    },
  });

  onReset(() => {
    renders = 0;
    element.textContent = "Без зависимостей от состояния · ререндеров: 0";
  });

  return element;
}
