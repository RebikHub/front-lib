import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { component, unmount } from "../components/component";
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

describe("component reactivity", () => {
  it("сохраняет пользовательский data-key и добавляет служебный data-crs-key", () => {
    const store = createState({ count: 0 });
    const element = component({ "data-key": "custom" } as any, {
      store,
      render: (state) => ({ content: String(state.count) }),
    });

    expect(element.getAttribute("data-key")).toBe("custom");
    expect(element.getAttribute("data-crs-key")).toBeTruthy();
  });

  it("продолжает обновляться после синхронного remove + append", async () => {
    const store = createState({ count: 0 });
    const element = component({}, {
      store,
      render: (state) => ({ content: String(state.count) }),
    });
    document.body.append(element);

    element.remove();
    document.body.append(element);
    await flush();
    runFrame();
    store.set({ count: 2 });
    await flush();

    expect(element.textContent).toBe("2");
  });

  it("явный unmount отписывает даже никогда не вставленный компонент", async () => {
    const store = createState({ count: 0 });
    const render = vi.fn((state: { readonly count: number }) => ({ content: String(state.count) }));
    const element = component({}, { store, render });

    expect(element.textContent).toBe("0");
    expect(() => unmount(element)).not.toThrow();
    unmount(element);
    store.set({ count: 1 });
    await flush();

    expect(element.textContent).toBe("0");
    expect(render).toHaveBeenCalledOnce();
  });

  it("автоматически отписывает несколько компонентов в удалённом поддереве", async () => {
    const store = createState({ count: 0 });
    const first = component({}, { store, render: (state) => ({ content: `a${state.count}` }) });
    const second = component({}, { store, render: (state) => ({ content: `b${state.count}` }) });
    const parent = document.createElement("section");
    parent.append(first, second);
    document.body.append(parent);

    parent.remove();
    await flush();
    runFrame();
    store.set({ count: 1 });
    await flush();

    expect(first.textContent).toBe("a0");
    expect(second.textContent).toBe("b0");
  });

  it("не размонтирует реактивного ребёнка при его переиспользовании в children", async () => {
    const store = createState({ parent: 0, child: 0 });
    const child = component({}, {
      store,
      select: (state) => state.child,
      render: (state) => ({ content: `child:${state.child}` }),
    });
    const parent = component({}, {
      store,
      select: (state) => state.parent,
      render: (state) => ({ children: state.parent === 0 ? [] : [child] }),
    });
    document.body.append(parent);
    store.set({ parent: 1 });
    await flush();
    runFrame();
    expect(parent.contains(child)).toBe(true);

    store.set({ parent: 2 });
    await flush();
    runFrame();
    store.set({ child: 1 });
    await flush();

    expect(parent.contains(child)).toBe(true);
    expect(child.textContent).toBe("child:1");
  });

  it("select пропускает невыбранные изменения и отписывается при unmount", async () => {
    const store = createState({ selected: 1, ignored: 1 });
    const render = vi.fn((state: { readonly selected: number; readonly ignored: number }) => ({
      content: `${state.selected}:${state.ignored}`,
    }));
    const element = component({}, {
      store,
      select: (state) => state.selected,
      render,
    });
    expect(render).toHaveBeenCalledOnce();

    store.set({ ignored: 2 });
    await flush();
    expect(render).toHaveBeenCalledOnce();
    expect(element.textContent).toBe("1:1");

    store.set({ selected: 2 });
    await flush();
    expect(render).toHaveBeenCalledTimes(2);
    expect(element.textContent).toBe("2:2");

    unmount(element);
    store.set({ selected: 3 });
    await flush();
    expect(render).toHaveBeenCalledTimes(2);
    expect(element.textContent).toBe("2:2");
  });
});
