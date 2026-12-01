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
    const store = createState({ alpha: 0 });
    const listener = vi.fn();

    const unsubscribe = store.subscribe((state) => state.alpha, listener);
    unsubscribe();
    store.set({ alpha: 1 });
    await flush();

    expect(listener).not.toHaveBeenCalled();
  });
});
