import { StateReturn } from "../types";

const activeObservers = new Map<string, () => void>();
let globalObserver: MutationObserver | null = null;

function ensureGlobalObserver() {
  if (globalObserver) return;

  globalObserver = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.removedNodes.forEach((node) => {
        if (node instanceof HTMLElement) {
          const elements = node.querySelectorAll("[data-key]");
          const allElements = [node, ...Array.from(elements)];

          allElements.forEach((item) => {
            if (item instanceof HTMLElement && item.hasAttribute("data-key")) {
              const nodeKey = item.getAttribute("data-key");
              if (nodeKey && activeObservers.has(nodeKey)) {
                const cleanup = activeObservers.get(nodeKey);
                if (cleanup) cleanup();
                activeObservers.delete(nodeKey);
              }
            }
          });
        }
      });
    });
  });

  globalObserver.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["data-key"],
  });
}

export const createMutationObserver = <S extends Record<string, any>>(
  key: string,
  store: StateReturn<S>,
): {
  observe: (target: Node) => void;
  disconnect: () => void;
} => {
  ensureGlobalObserver();

  const cleanup = () => {
    store.remove(key);
  };

  activeObservers.set(key, cleanup);

  const observe = (target: Node): void => {
    // Target is observed by the global observer on document.body,
    // but we ensure attribute/childList checking is covered.
    if (!target.isConnected && target instanceof HTMLElement) {
      target.setAttribute("data-key", key);
    }
  };

  const disconnect = (): void => {
    const cleanupFn = activeObservers.get(key);
    if (cleanupFn) cleanupFn();
    activeObservers.delete(key);
  };

  return {
    observe,
    disconnect,
  };
};
