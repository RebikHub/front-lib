import { component } from "crs-arch";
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

  return component({
    class: "perf-help",
    children: [
      component({ tag: "h2", content: "Как читать метрики" }),
      component({
        tag: "ul",
        class: "perf-metrics",
        children: items.map(([term, description]) =>
          component({
            tag: "li",
            children: [
              component({ tag: "strong", content: term }),
              component({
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
  return component({
    class: "perf-page",
    children: [
      component({ tag: "h1", content: "Лаборатория производительности" }),
      component({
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
