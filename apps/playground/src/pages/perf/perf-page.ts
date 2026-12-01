import { createComponent } from "crs-arch";
import { CounterLab } from "../../components/perf/counter-lab";
import { ListLab } from "../../components/perf/list-lab";
import { MetricsDashboard } from "../../components/perf/metrics-dashboard";
import { RuntimePanel } from "../../components/perf/runtime-panel";
import "./perf.css";

function MetricsHelp(): HTMLElement {
  const items = [
    ["рендеры", "сколько раз вызывалась render-функция компонента."],
    [
      "впустую",
      "рендер, при котором наблюдаемое поле не изменилось, — бесполезная работа.",
    ],
    [
      "посл. / ср. / макс. мс",
      "время выполнения render-функции: последнее, среднее и максимальное.",
    ],
    ["FPS", "кадров в секунду — насколько плавно отрисовывается страница."],
    ["DOM-узлов", "общее количество элементов на странице."],
    [
      "наблюдаемых узлов",
      "количество элементов с атрибутом data-key (активные подписки observe) — индикатор утечек.",
    ],
  ];

  return createComponent({
    class: "perf-help",
    children: [
      createComponent({ tag: "h2", content: "Как читать метрики" }),
      createComponent({
        tag: "ul",
        class: "perf-metrics",
        children: items.map(([term, description]) =>
          createComponent({
            tag: "li",
            children: [
              createComponent({ tag: "strong", content: term }),
              createComponent({
                tag: "span",
                content: ` — ${description}`,
              }),
            ],
          }),
        ),
      }),
    ],
  });
}

export function PerfPage(): HTMLElement {
  return createComponent({
    class: "perf-page",
    children: [
      createComponent({ tag: "h1", content: "Лаборатория производительности" }),
      createComponent({
        tag: "p",
        class: "perf-hint",
        content:
          "Набор инструментированных компонентов для стресс-тестирования crs-arch: подсчёт ререндеров, «холостых» рендеров (wasted) и замер времени отрисовки. Ниже у каждого теста есть пояснение — что он проверяет и на что смотреть.",
      }),
      MetricsHelp(),
      RuntimePanel(),
      MetricsDashboard(),
      CounterLab(),
      ListLab(),
    ],
  });
}
