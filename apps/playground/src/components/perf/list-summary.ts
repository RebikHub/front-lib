import { component } from "crs-arch";
import { createRenderMeter } from "./metrics";
import { listStore } from "./perf-store";
import type { ListState } from "./perf-store";

export function ListSummary(): HTMLElement {
  const meter = createRenderMeter<ListState>(
    "list:summary",
    (state) => state.items.length,
  );

  return component({
    tag: "p",
    class: "perf-hint",
    content: `Отрисовано элементов: ${listStore.state.items.length}`,
  },{
    store: listStore,
    render: (state) =>
      meter(state, (next) => ({
        content: `Отрисовано элементов: ${next.items.length}`,
      })),
  });
}
