import { createComponent, observe } from "crs-arch";
import { createRenderMeter } from "./metrics";
import { listStore, ListState, PerfItem } from "./perf-store";

function buildItem(item: Readonly<PerfItem>): HTMLElement {
  return createComponent({
    tag: "li",
    class: "perf-list-item",
    content: `${item.label} — очки ${item.score}`,
  });
}

export function ItemsList(): HTMLElement {
  const meter = createRenderMeter<ListState>(
    "list:items",
    (state) => state.generation,
  );
  let renders = 0;

  return observe({
    store: listStore,
    props: {
      tag: "ul",
      class: "perf-list",
      children: Array.from(listStore.state.items, buildItem),
    },
    render: (state) => {
      renders += 1;
      return meter(state, (next) => ({
        title: `пересборка #${renders}`,
        children: next.items.map(buildItem),
      }));
    },
  });
}
