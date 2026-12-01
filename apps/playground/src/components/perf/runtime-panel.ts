import { createComponent } from "crs-arch";
import { resetStats } from "./metrics";

export function RuntimePanel(): HTMLElement {
  const fpsValue = createComponent({
    tag: "span",
    class: "perf-badge",
    content: "—",
  });
  const nodesValue = createComponent({
    tag: "span",
    class: "perf-badge",
    content: "—",
  });
  const observedValue = createComponent({
    tag: "span",
    class: "perf-badge",
    content: "—",
  });

  const element = createComponent({
    class: "perf-runtime",
    children: [
      createComponent({ tag: "span", content: "FPS" }),
      fpsValue,
      createComponent({ tag: "span", content: "DOM-узлов" }),
      nodesValue,
      createComponent({ tag: "span", content: "наблюдаемых узлов" }),
      observedValue,
      createComponent({
        tag: "button",
        content: "Сбросить метрики",
        events: { click: resetStats },
      }),
    ],
  });

  let frames = 0;
  let sampleStart = performance.now();
  let lastSample = sampleStart;
  let mounted = false;
  let attempts = 0;

  const loop = (now: number): void => {
    if (element.isConnected) {
      mounted = true;
    } else if (mounted) {
      return;
    } else {
      attempts += 1;
      if (attempts > 600) return;
    }

    frames += 1;

    if (now - lastSample >= 500) {
      const elapsed = now - sampleStart;
      const fps = elapsed > 0 ? Math.round((frames * 1000) / elapsed) : 0;

      fpsValue.textContent = String(fps);
      nodesValue.textContent = String(
        document.getElementsByTagName("*").length,
      );
      observedValue.textContent = String(
        document.querySelectorAll("[data-key]").length,
      );

      frames = 0;
      sampleStart = now;
      lastSample = now;
    }

    requestAnimationFrame(loop);
  };

  requestAnimationFrame(loop);

  return element;
}
