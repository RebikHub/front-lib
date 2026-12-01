import { observe } from "crs-arch";
import { createRenderMeter } from "./metrics";
import { listStore, ListState } from "./perf-store";

export function ListSummary(): HTMLElement {
  const meter = createRenderMeter<ListState>(
    "list:summary",
    (state) => state.items.length,
  );

  return observe({
    store: listStore,
    props: {
      tag: "p",
      class: "perf-hint",
      content: `Отрисовано элементов: ${listStore.state.items.length}`,
    },
    render: (state) =>
      meter(state, (next) => ({
        content: `Отрисовано элементов: ${next.items.length}`,
      })),
  });
}
