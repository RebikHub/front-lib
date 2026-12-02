import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { component } from "../components/component";
import { createState } from "../components/state";

let frames: FrameRequestCallback[];

beforeEach(() => {
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.push(callback);
    return frames.length;
  });
});

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function runFrame(): void {
  const callbacks = frames;
  frames = [];
  callbacks.forEach((callback) => { callback(0); });
}

const flush = (): Promise<void> => Promise.resolve();

describe("deferred render", () => {
  it("начальный render с children отменяет детей из исходных props", () => {
    const oldChild = document.createElement("span");
    const newChild = document.createElement("strong");
    const store = createState({ ready: true });
    const element = component({ children: [oldChild] }, {
      store,
      render: () => ({ children: [newChild] }),
    });

    runFrame();

    expect(element.contains(oldChild)).toBe(false);
    expect(element.contains(newChild)).toBe(true);
  });

  it("content инвалидирует ранее запланированных детей", async () => {
    const oldChild = document.createElement("span");
    oldChild.textContent = "old child";
    interface State { mode: "idle" | "children" | "content" }
    const store = createState<State>({ mode: "idle" });
    const element = component<State, "div">({ content: "initial" }, {
      store,
      render: (state) => state.mode === "children"
        ? { children: [oldChild] }
        : state.mode === "content" ? { content: "new text" } : {},
    });

    store.set({ mode: "children" });
    await flush();
    store.set({ mode: "content" });
    await flush();
    runFrame();

    expect(element.textContent).toBe("new text");
    expect(element.contains(oldChild)).toBe(false);
  });

  it("два рендера детей подряд оставляют только последний", async () => {
    const first = document.createElement("span");
    const second = document.createElement("strong");
    const store = createState({ version: 0 });
    const element = component({}, {
      store,
      render: (state) => ({ children: state.version === 1 ? [first] : state.version === 2 ? [second] : [] }),
    });

    store.set({ version: 1 });
    await flush();
    store.set({ version: 2 });
    await flush();
    runFrame();
    runFrame();

    expect(element.contains(first)).toBe(false);
    expect(element.contains(second)).toBe(true);
    expect(element.childNodes).toHaveLength(1);
  });

  it("обрабатывает список больше chunkSize и создаёт функции-детей по чанкам", () => {
    let created = 0;
    const children = Array.from({ length: 120 }, (_, index) => () => {
      created += 1;
      const child = document.createElement("span");
      child.textContent = String(index);
      return child;
    });
    const element = component({ children });

    runFrame();
    expect(created).toBe(50);
    runFrame();
    expect(created).toBe(100);
    runFrame();

    expect(created).toBe(120);
    expect(element.childNodes).toHaveLength(120);
    expect(element.lastChild?.textContent).toBe("119");
  });

  it("работает без requestAnimationFrame через microtask fallback", async () => {
    vi.stubGlobal("requestAnimationFrame", undefined);
    const element = component({ children: ["text", 42] });

    await flush();

    expect(element.textContent).toBe("text42");
  });

  it("render добавляет детей, не очищая существующий контейнер сам по себе", () => {
    const child = document.createElement("span");
    child.textContent = "new";
    const wrapper = component({ children: [child] });
    wrapper.textContent = "existing";

    runFrame();

    expect(wrapper.textContent).toBe("existingnew");
  });
});
