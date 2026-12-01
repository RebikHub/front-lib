import { observe } from "crs-arch";
import { createRenderMeter, onReset } from "./metrics";
import { counterStore, CounterState } from "./perf-store";

export function StaticWidget(): HTMLElement {
  const meter = createRenderMeter<CounterState>("static", () => null);
  let renders = 0;

  const element = observe({
    store: counterStore,
    props: {
      tag: "div",
      class: "perf-static",
      content: "Без зависимостей от состояния · ререндеров: 0",
    },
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
