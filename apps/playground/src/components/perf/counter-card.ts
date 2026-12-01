import { createComponent, observe } from "crs-arch";
import { createRenderMeter, onReset } from "./metrics";
import { bump, counterStore, CounterField, CounterState } from "./perf-store";

interface Props {
  field: CounterField;
  label: string;
  tone: CounterField;
}

function cardContent(label: string, value: number, renders: number): string {
  return `${label}: ${value} · ререндеров: ${renders}`;
}

export function CounterCard({ field, label, tone }: Props): HTMLElement {
  const meter = createRenderMeter<CounterState>(
    `counter:${field}`,
    (state) => state[field],
  );

  let renders = 0;

  const card = observe({
    store: counterStore,
    props: {
      tag: "div",
      class: `perf-counter perf-counter--${tone}`,
      content: cardContent(label, counterStore.state[field], 0),
    },
    render: (state) => {
      renders += 1;
      return meter(state, (next) => ({
        content: cardContent(label, next[field], renders),
      }));
    },
  });

  onReset(() => {
    renders = 0;
    card.textContent = cardContent(label, counterStore.state[field], 0);
  });

  return createComponent({
    class: "perf-counter-slot",
    children: [
      card,
      createComponent({
        tag: "button",
        content: `+ ${label}`,
        events: {
          click: () => bump(field),
        },
      }),
    ],
  });
}
