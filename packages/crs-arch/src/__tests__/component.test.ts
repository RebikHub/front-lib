import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { component, initApp } from "../components/component";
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

describe("component", () => {
  it("создаёт элемент нужного тега и div по умолчанию", () => {
    expect(component({ tag: "section" }).tagName).toBe("SECTION");
    expect(component({}).tagName).toBe("DIV");
  });

  it("нормализует class и classes, сохраняя значимые пробелы атрибутов", () => {
    const input = component({
      tag: "input",
      value: "  text with spaces  ",
      placeholder: "  placeholder  ",
      class: " main wide ",
      classes: ["a b", "", "   "],
    });

    expect(input.value).toBe("  text with spaces  ");
    expect(input.placeholder).toBe("  placeholder  ");
    expect(input.className).toBe("main wide a b");
  });

  it("использует form-свойства и корректные boolean/enumerated-атрибуты", () => {
    const input = component({
      tag: "input",
      type: "checkbox",
      checked: true,
      required: true,
      disabled: false,
      "aria-hidden": false,
      draggable: true,
      spellcheck: false,
      contenteditable: true,
    } as any);

    expect(input.checked).toBe(true);
    expect(input.hasAttribute("required")).toBe(true);
    expect(input.hasAttribute("disabled")).toBe(false);
    expect(input.getAttribute("aria-hidden")).toBe("false");
    expect(input.getAttribute("draggable")).toBe("true");
    expect(input.getAttribute("spellcheck")).toBe("false");
    expect(input.getAttribute("contenteditable")).toBe("true");
  });

  it("сохраняет content у статических вложенных компонентов", () => {
    const empty = component({ tag: "p" });
    const element = component({
      children: [component({ tag: "p", content: "About us" }), empty],
    });

    runFrame();

    expect(element.textContent).toBe("About us");
    expect(element.contains(empty)).toBe(true);
  });

  it("при конфликте content/children выбирает children и предупреждает", () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    const child = document.createElement("span");
    child.textContent = "child";
    const element = component({ content: "text", children: [child] });

    runFrame();

    expect(element.textContent).toBe("child");
    expect(element.contains(child)).toBe(true);
    expect(warning).toHaveBeenCalledOnce();
  });
});

describe("component update diff", () => {
  it("выполняет начальный render сразу", () => {
    const store = createState({ count: 3 });
    const element = component({ tag: "p", content: "static" }, {
      store,
      render: (state) => ({ content: String(state.count) }),
    });

    expect(element.textContent).toBe("3");
  });

  it("удаляет управляемый атрибут через null, не трогая внешний", async () => {
    interface State { title: string | null }
    const store = createState<State>({ title: "managed" });
    const element = component<State, "div">({ "aria-label": "external" } as any, {
      store,
      render: (state) => ({ title: state.title } as any),
    });
    element.setAttribute("data-external", "keep");

    store.set({ title: null });
    await flush();

    expect(element.hasAttribute("title")).toBe(false);
    expect(element.getAttribute("data-external")).toBe("keep");
    expect(element.getAttribute("aria-label")).toBe("external");
  });

  it("удаляет старые управляемые классы и сохраняет внешние", async () => {
    const store = createState({ className: "old shared" });
    const element = component({}, {
      store,
      render: (state) => ({ class: state.className }),
    });
    element.classList.add("external");

    store.set({ className: "new" });
    await flush();

    expect(element.classList.contains("old")).toBe(false);
    expect(element.classList.contains("shared")).toBe(false);
    expect(element.classList.contains("new")).toBe(true);
    expect(element.classList.contains("external")).toBe(true);
  });

  it("считает events полным набором и поддерживает null", async () => {
    const first = vi.fn();
    const second = vi.fn();
    const store = createState({ mode: 0 });
    const element = component({}, {
      store,
      render: (state) => ({
        events: state.mode === 0
          ? { click: first, focus: second }
          : state.mode === 1 ? { click: first } : { click: null },
      }),
    });
    element.click();
    element.dispatchEvent(new Event("focus"));
    expect(first).toHaveBeenCalledOnce();
    expect(second).toHaveBeenCalledOnce();

    store.set({ mode: 1 });
    await flush();
    element.click();
    element.dispatchEvent(new Event("focus"));
    expect(first).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenCalledOnce();

    store.set({ mode: 2 });
    await flush();
    element.click();
    expect(first).toHaveBeenCalledTimes(2);
  });

  it("не заменяет неизменный обработчик", async () => {
    const listener = vi.fn();
    const store = createState({ count: 0 });
    const element = component({}, {
      store,
      render: () => ({ events: { click: listener } }),
    });
    const add = vi.spyOn(element, "addEventListener");
    const remove = vi.spyOn(element, "removeEventListener");

    store.set({ count: 1 });
    await flush();

    expect(add).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });

  it("content: \"\" очищает текст, а children: [] удаляет детей", async () => {
    const contentStore = createState({ content: "text" });
    const text = component({}, {
      store: contentStore,
      render: (state) => ({ content: state.content }),
    });
    contentStore.set({ content: "" });
    await flush();
    expect(text.textContent).toBe("");

    const child = document.createElement("span");
    const listStore = createState({ visible: true });
    const list = component({}, {
      store: listStore,
      render: (state) => ({ children: state.visible ? [child] : [] }),
    });
    runFrame();
    expect(list.contains(child)).toBe(true);
    listStore.set({ visible: false });
    await flush();
    expect(list.childNodes).toHaveLength(0);
  });

  it("пустой патч не меняет DOM", async () => {
    const store = createState({ count: 0 });
    const child = document.createElement("span");
    const element = component({ content: "static" }, {
      store,
      render: () => ({}),
    });
    element.append(child);
    store.set({ count: 1 });
    await flush();

    expect(element.contains(child)).toBe(true);
    expect(element.textContent).toBe("static");
  });

  it("обновляет input.value и input.checked как текущие свойства", async () => {
    interface State { value: string; checked: boolean }
    const store = createState<State>({ value: "first", checked: false });
    const input = component<State, "input">({ tag: "input", type: "checkbox" }, {
      store,
      render: (state) => ({ value: state.value, checked: state.checked }),
    });
    input.value = "user input";
    input.checked = false;

    store.set({ value: "  controlled  ", checked: true });
    await flush();

    expect(input.value).toBe("  controlled  ");
    expect(input.checked).toBe(true);
  });
});

describe("initApp", () => {
  it("бросает понятную ошибку при отсутствии контейнера", () => {
    expect(() => initApp("missing")).toThrow('Parent element "missing" not found');
  });

  it("replace очищает контейнер, повторный вызов без replace добавляет детей", async () => {
    const app = document.createElement("main");
    app.id = "app";
    app.append(document.createTextNode("old"));
    document.body.append(app);

    const first = initApp("app", ["first"], { replace: true });
    runFrame();
    await first;
    expect(app.textContent).toBe("first");

    const second = initApp("app", ["second"]);
    runFrame();
    await second;
    expect(app.textContent).toBe("firstsecond");

    const third = initApp("app", [], { replace: true });
    await third;
    expect(app.childNodes).toHaveLength(0);
  });
});
