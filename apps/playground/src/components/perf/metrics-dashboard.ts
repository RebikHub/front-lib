import { createComponent } from "crs-arch";
import { getStats, getVersion } from "./metrics";

export function MetricsDashboard(): HTMLElement {
  const tbody = createComponent({ tag: "tbody" });
  const summary = createComponent({ tag: "p", class: "perf-hint" });

  const element = createComponent({
    class: "perf-dashboard",
    children: [
      createComponent({ tag: "h2", content: "Дашборд рендеров" }),
      createComponent({
        tag: "p",
        class: "perf-explain",
        content:
          "Сводка по всем инструментированным компонентам. Таблица обновляется только при появлении новых метрик, а не каждый кадр — чтобы сам дашборд не создавал лишнюю нагрузку.",
      }),
      summary,
      createComponent({
        tag: "table",
        class: "perf-table",
        children: [
          createComponent({
            tag: "thead",
            children: [
              createComponent({
                tag: "tr",
                children: [
                  createComponent({ tag: "th", content: "компонент" }),
                  createComponent({ tag: "th", content: "рендеры" }),
                  createComponent({ tag: "th", content: "впустую" }),
                  createComponent({ tag: "th", content: "посл. мс" }),
                  createComponent({ tag: "th", content: "ср. мс" }),
                  createComponent({ tag: "th", content: "макс. мс" }),
                ],
              }),
            ],
          }),
          tbody,
        ],
      }),
    ],
  });

  let renderedVersion = -1;
  let mounted = false;
  let attempts = 0;

  const loop = (): void => {
    if (element.isConnected) {
      mounted = true;
    } else if (mounted) {
      return;
    } else {
      attempts += 1;
      if (attempts > 600) return;
    }

    const version = getVersion();
    if (version !== renderedVersion) {
      renderedVersion = version;
      renderRows(tbody, summary);
    }

    requestAnimationFrame(loop);
  };

  renderedVersion = getVersion();
  renderRows(tbody, summary);
  requestAnimationFrame(loop);

  return element;
}

function renderRows(tbody: HTMLElement, summary: HTMLElement): void {
  const stats = getStats();
  const totalRenders = stats.reduce((sum, stat) => sum + stat.renders, 0);
  const totalWasted = stats.reduce((sum, stat) => sum + stat.wasted, 0);
  const wastedShare =
    totalRenders === 0 ? 0 : Math.round((totalWasted / totalRenders) * 100);

  summary.textContent = `компонентов: ${stats.length} · рендеров: ${totalRenders} · впустую: ${totalWasted} (${wastedShare}%)`;

  tbody.innerHTML = stats
    .map((stat) => {
      const avg = stat.renders === 0 ? "—" : formatMs(stat.totalMs / stat.renders);
      return `<tr><td>${escapeHtml(stat.name)}</td><td>${stat.renders}</td><td>${stat.wasted}</td><td>${formatMs(stat.lastMs)}</td><td>${avg}</td><td>${formatMs(stat.maxMs)}</td></tr>`;
    })
    .join("");
}

/**
 * Время в миллисекундах. Ненулевые, но очень малые значения показываем как
 * «<0.01» — иначе они округляются до 0.00 и создают ложное «ничего не стоит».
 */
function formatMs(value: number): string {
  if (value > 0 && value < 0.01) return "<0.01";
  return value.toFixed(2);
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"]/g, (char) => {
    switch (char) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return char;
    }
  });
}
