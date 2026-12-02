import { describe, it, expect, vi } from "vitest";
import { createState } from "../components/state";

// Батчинг уведомлений выполняется в microtask — дожидаемся его.
const flush = (): Promise<void> => Promise.resolve();

describe("createState", () => {
  it("возвращает начальное состояние через get и state", () => {
    const store = createState({ count: 0, user: { name: "a" } });

    expect(store.get().count).toBe(0);
    expect(store.state.user.name).toBe("a");
  });

  it("объединяет частичное обновление через set", async () => {
    const store = createState({ count: 0, title: "x" });

    store.set({ count: 5 });
    await flush();

    expect(store.get().count).toBe(5);
    expect(store.get().title).toBe("x");
  });

  it("уведомляет подписчиков при изменении значения", async () => {
    const store = createState({ count: 0 });
    const observer = vi.fn();

    store.add("test", observer);
    store.set({ count: 1 });
    await flush();

    expect(observer).toHaveBeenCalledTimes(1);
    expect(observer.mock.calls[0][0].count).toBe(1);
  });

  it("не уведомляет подписчиков, если значение не изменилось", async () => {
    const store = createState({ count: 0 });
    const observer = vi.fn();

    store.add("test", observer);
    store.set({ count: 0 });
    await flush();

    expect(observer).not.toHaveBeenCalled();
  });

  it("перестаёт уведомлять после remove", async () => {
    const store = createState({ count: 0 });
    const observer = vi.fn();

    store.add("test", observer);
    store.remove("test");
    store.set({ count: 2 });
    await flush();

    expect(observer).not.toHaveBeenCalled();
  });

  it("схлопывает серию set в одно уведомление (батчинг)", async () => {
    const store = createState({ count: 0 });
    const observer = vi.fn();

    store.add("test", observer);
    for (let index = 0; index < 1000; index += 1) {
      store.set({ count: store.get().count + 1 });
    }
    await flush();

    expect(observer).toHaveBeenCalledTimes(1);
    expect(observer.mock.calls[0][0].count).toBe(1000);
  });
  it("сохраняет Date, Map, Set, RegExp и экземпляры классов атомарными", async () => {
    class Model {
      constructor(readonly value: number) {}
    }

    const initial = {
      date: new Date(0),
      map: new Map([["a", 1]]),
      set: new Set([1]),
      regexp: /a/,
      model: new Model(1),
    };
    const store = createState(initial);
    const next = {
      date: new Date(1000),
      map: new Map([["b", 2]]),
      set: new Set([2]),
      regexp: /b/g,
      model: new Model(2),
    };

    store.set(next);
    await flush();

    expect(store.get()).toEqual(next);
    expect(store.get().date).toBeInstanceOf(Date);
    expect(store.get().date.getTime()).toBe(1000);
    expect(store.get().map.get("b")).toBe(2);
    expect(store.get().set.has(2)).toBe(true);
    expect(store.get().regexp.flags).toBe("g");
    expect(store.get().model).toBeInstanceOf(Model);
    expect(store.get().model.value).toBe(2);
  });

  it("клонирует initial state, массивы и plain-объекты без алиасинга", () => {
    const initial = { nested: { count: 1 }, items: [{ id: 1 }] };
    const store = createState(initial);
    const patch = { nested: { count: 2 }, items: [{ id: 2 }] };

    store.set(patch);
    initial.nested.count = 10;
    initial.items[0].id = 10;
    patch.nested.count = 20;
    patch.items[0].id = 20;

    expect(store.get().nested.count).toBe(2);
    expect(store.get().items).toEqual([{ id: 2 }]);
    expect(store.get().items).not.toBe(patch.items);
    expect(store.get().items[0]).not.toBe(patch.items[0]);

    store.set({ items: [] });
    expect(store.get().items).toEqual([]);
  });

  it("не уведомляет при структурно равных вложенных объектах и массивах", async () => {
    const store = createState({ nested: { count: 1 }, items: [{ id: 1 }] });
    const observer = vi.fn();
    store.add("test", observer);

    store.set({ nested: { count: 1 }, items: [{ id: 1 }] });
    await flush();

    expect(observer).not.toHaveBeenCalled();
  });

  it("работает с замороженным initial state", () => {
    const store = createState(Object.freeze({ count: 0, nested: Object.freeze({ value: 1 }) }));

    store.set({ count: 1, nested: { value: 2 } });

    expect(store.get()).toEqual({ count: 1, nested: { value: 2 } });
  });
});

describe("subscribe (selector)", () => {
  it("вызывает listener с выбранным значением", async () => {
    const store = createState({ alpha: 0, beta: 0 });
    const listener = vi.fn();

    store.subscribe((state) => state.alpha, listener);
    store.set({ alpha: 5 });
    await flush();

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0][0]).toBe(5);
  });

  it("не вызывает listener, если выбранное поле не изменилось", async () => {
    const store = createState({ alpha: 0, beta: 0 });
    const listener = vi.fn();

    store.subscribe((state) => state.alpha, listener);
    store.set({ beta: 1 });
    await flush();

    expect(listener).not.toHaveBeenCalled();
  });

  it("учитывает батчинг: одна серия — один вызов с финальным значением", async () => {
    const store = createState({ alpha: 0 });
    const listener = vi.fn();

    store.subscribe((state) => state.alpha, listener);
    store.set({ alpha: 1 });
    store.set({ alpha: 2 });
    store.set({ alpha: 3 });
    await flush();

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0][0]).toBe(3);
  });

  it("перестаёт вызывать listener после отписки", async () => {
    const store = createState({ count: 0 });
    const listener = vi.fn();
    const unsubscribe = store.subscribe((state) => state.count, listener);

    unsubscribe();
    store.set({ count: 1 });
    await flush();

    expect(listener).not.toHaveBeenCalled();
  });

  it("поддерживает equals для объектного селектора", async () => {
    const store = createState({ user: { name: "a", age: 1 }, noise: 0 });
    const listener = vi.fn();
    store.subscribe(
      (state) => ({ name: state.user.name }),
      listener,
      { equals: (previous, next) => previous.name === next.name },
    );

    store.set({ noise: 1 });
    await flush();
    expect(listener).not.toHaveBeenCalled();

    store.set({ user: { name: "b" } });
    await flush();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0][0]).toEqual({ name: "b" });
  });

  it("immediate вызывает listener сразу с текущим значением", () => {
    const store = createState({ count: 3 });
    const listener = vi.fn();

    store.subscribe((state) => state.count, listener, { immediate: true });

    expect(listener).toHaveBeenCalledWith(3, store.get());
  });

  it("ошибка одного listener не блокирует остальных", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const store = createState({ count: 0 });
    const observer = vi.fn();
    const selectorListener = vi.fn();
    store.add("broken", () => { throw new Error("observer failed"); });
    store.add("working", observer);
    store.subscribe((state) => {
      if (state.count === 1) throw new Error("selector failed");
      return state.count;
    }, vi.fn());
    store.subscribe((state) => state.count, selectorListener);

    store.set({ count: 1 });
    await flush();

    expect(observer).toHaveBeenCalledTimes(1);
    expect(selectorListener).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});
