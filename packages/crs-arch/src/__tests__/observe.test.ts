import { describe, it, expect } from "vitest";
import { createState } from "../components/state";
import { observe } from "../components/component";

// Батчинг уведомлений выполняется в microtask — дожидаемся его.
const flush = (): Promise<void> => Promise.resolve();

describe("observe", () => {
  it("создаёт элемент с data-key", () => {
    const store = createState({ count: 0 });
    const el = observe({
      store,
      props: { tag: "p" },
      render: (s) => ({ content: String(s.count) }),
    });

    expect(el.getAttribute("data-key")).toBeTruthy();
  });

  it("обновляет содержимое при изменении стора", async () => {
    const store = createState({ count: 0 });
    const el = observe({
      store,
      props: { tag: "p" },
      render: (s) => ({ content: `count: ${s.count}` }),
    });

    store.set({ count: 3 });
    await flush();

    expect(el.textContent).toBe("count: 3");
  });

  it("не обновляет элемент после удаления подписки", async () => {
    const store = createState({ count: 0 });
    const el = observe({
      store,
      props: { tag: "p" },
      render: (s) => ({ content: `count: ${s.count}` }),
    });
    const key = el.getAttribute("data-key") as string;

    store.remove(key);
    store.set({ count: 9 });
    await flush();

    expect(el.textContent).toBe("");
  });
});
