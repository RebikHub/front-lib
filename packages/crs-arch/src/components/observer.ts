import type { StateReturn } from "../types";

interface ObserverRecord {
  element?: HTMLElement;
  disconnect: () => void;
}

const activeObservers = new Map<string, ObserverRecord>();
const componentKeys = new WeakMap<HTMLElement, string>();
let globalObserver: MutationObserver | null = null;

function observeDocument(): void {
  if (!globalObserver) return;
  const root = document.documentElement;
  if (root) {
    globalObserver.observe(root, { childList: true, subtree: true });
  } else {
    document.addEventListener("DOMContentLoaded", observeDocument, { once: true });
  }
}

function scheduleRemovalCheck(element: HTMLElement, key: string): void {
  const check = (): void => {
    if (!element.isConnected) activeObservers.get(key)?.disconnect();
  };
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(check);
  else queueMicrotask(check);
}

function collectRemovedComponents(node: Node): void {
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  const element = node as HTMLElement;
  const elements = [element, ...Array.from(element.querySelectorAll("*"))];

  elements.forEach((item) => {
    const htmlElement = item as HTMLElement;
    const key = componentKeys.get(htmlElement);
    if (key) scheduleRemovalCheck(htmlElement, key);
  });
}

function ensureGlobalObserver(): void {
  if (globalObserver) return;

  globalObserver = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.removedNodes.forEach(collectRemovedComponents);
    });
  });
  observeDocument();
}

export const createMutationObserver = <S extends Record<string, any>>(
  key: string,
  store: StateReturn<S>,
  onCleanup?: () => void,
): {
  observe: (target: Node) => void;
  disconnect: () => void;
} => {
  ensureGlobalObserver();

  const disconnect = (): void => {
    const record = activeObservers.get(key);
    if (!record) return;
    activeObservers.delete(key);
    store.remove(key);
    onCleanup?.();
  };

  activeObservers.set(key, { disconnect });

  const observe = (target: Node): void => {
    if (target.nodeType !== Node.ELEMENT_NODE) return;
    const element = target as HTMLElement;
    componentKeys.set(element, key);
    const record = activeObservers.get(key);
    if (record) record.element = element;
  };

  return { observe, disconnect };
};
