import { component } from "crs-arch";
import { regenerateList, setListSize } from "./perf-store";
import { ItemsList } from "./items-list";
import { ListSummary } from "./list-summary";

const SIZES = [50, 200, 1000, 3000];

export function ListLab(): HTMLElement {
  return component({
    class: "perf-lab",
    children: [
      component({
        tag: "h2",
        content: "2 · Стоимость пересборки",
      }),
      component({
        tag: "p",
        class: "perf-explain",
        content:
          "Наблюдаемый список пересоздаёт все <li> при каждом обновлении: библиотека делает replaceChildren и рендерит детей чанками по 50 через requestAnimationFrame. Переключайте размер списка и сравнивайте «посл.» и «макс.» мс в дашборде — так видна цена больших списков.",
      }),
      component({
        class: "perf-row",
        children: [
          ...SIZES.map((size) =>
            component({
              tag: "button",
              content: String(size),
              events: { click: () => setListSize(size) },
            }),
          ),
          component({
            tag: "button",
            content: "Перегенерировать",
            events: { click: regenerateList },
          }),
        ],
      }),
      ListSummary(),
      ItemsList(),
    ],
  });
}
