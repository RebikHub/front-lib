import { describe, it, expect } from "vitest";
import { createState } from "../components/state";
import { observe } from "../components/component";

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

  it("обновляет содержимое при изменении стора", () => {
    const store = createState({ count: 0 });
    const el = observe({
      store,
      props: { tag: "p" },
      render: (s) => ({ content: `count: ${s.count}` }),
    });

    store.set({ count: 3 });

    expect(el.textContent).toBe("count: 3");
  });

  it("не обновляет элемент после удаления подписки", () => {
    const store = createState({ count: 0 });
    const el = observe({
      store,
      props: { tag: "p" },
      render: (s) => ({ content: `count: ${s.count}` }),
    });
    const key = el.getAttribute("data-key") as string;

    store.remove(key);
    store.set({ count: 9 });

    expect(el.textContent).toBe("");
  });
});
