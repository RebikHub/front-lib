import { component } from "crs-arch";
import { createRenderMeter, onReset } from "./metrics";
import type { CounterField, CounterState } from "./perf-store";
import { bump, counterStore } from "./perf-store";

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

  const card = component({
    tag: "div",
    class: `perf-counter perf-counter--${tone}`,
    content: cardContent(label, counterStore.state[field], 0),
  },{
    store: counterStore,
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

  return component({
    class: "perf-counter-slot",
    children: [
      card,
      component({
        tag: "button",
        content: `+ ${label}`,
        events: {
          click: () => bump(field),
        },
      }),
    ],
  });
}
