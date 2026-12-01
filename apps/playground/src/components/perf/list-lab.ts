import { createComponent } from "crs-arch";
import { regenerateList, setListSize } from "./perf-store";
import { ItemsList } from "./items-list";
import { ListSummary } from "./list-summary";

const SIZES = [50, 200, 1000, 3000];

export function ListLab(): HTMLElement {
  return createComponent({
    class: "perf-lab",
    children: [
      createComponent({
        tag: "h2",
        content: "2 · Стоимость пересборки",
      }),
      createComponent({
        tag: "p",
        class: "perf-explain",
        content:
          "Наблюдаемый список пересоздаёт все <li> при каждом обновлении: библиотека делает replaceChildren и рендерит детей чанками по 50 через requestAnimationFrame. Переключайте размер списка и сравнивайте «посл.» и «макс.» мс в дашборде — так видна цена больших списков.",
      }),
      createComponent({
        class: "perf-row",
        children: [
          ...SIZES.map((size) =>
            createComponent({
              tag: "button",
              content: String(size),
              events: { click: () => setListSize(size) },
            }),
          ),
          createComponent({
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
