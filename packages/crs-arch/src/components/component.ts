import type {
  ChildElement,
  ComponentEvent,
  ComponentEvents,
  ComponentOptions,
  HTMLAllAttributes,
  ObserveProps,
} from "../types";
import { generateUUID } from "../utils";
import { createMutationObserver } from "./observer";

const renderTokens = new WeakMap<HTMLElement, object>();
const previousPatches = new WeakMap<HTMLElement, ComponentOptions<any>>();
const cleanupFunctions = new WeakMap<HTMLElement, () => void>();
const managedClasses = new WeakMap<HTMLElement, { class: Set<string>; classes: Set<string> }>();

interface RegisteredListener {
  listener: EventListener;
  options?: AddEventListenerOptions;
}

const elementListeners = new WeakMap<HTMLElement, Map<string, RegisteredListener>>();

function scheduleFrame(callback: () => void): void {
  if (typeof requestAnimationFrame === "function") {
    requestAnimationFrame(callback);
  } else {
    queueMicrotask(callback);
  }
}

function cancelRender(element: HTMLElement): void {
  renderTokens.set(element, {});
}

function isRenderableNode(value: unknown): value is HTMLElement | DocumentFragment {
  if (value === null || typeof value !== "object") return false;
  const nodeType = (value as Node).nodeType;
  return nodeType === 1 || nodeType === 11;
}

function render(
  children: ChildElement | ChildElement[],
  element: HTMLElement,
  chunkSize: number = 50,
  onComplete?: () => void,
): void {
  const pending: ChildElement[] = Array.isArray(children) ? [...children].reverse() : [children];
  const resolved: Node[] = [];
  const token = {};
  renderTokens.set(element, token);

  function processChunk(): void {
    if (renderTokens.get(element) !== token) return;

    let processed = 0;
    while (pending.length > 0 && processed < chunkSize) {
      const child = pending.pop();
      if (child == null) continue;

      if (Array.isArray(child)) {
        for (let index = child.length - 1; index >= 0; index -= 1) {
          pending.push(child[index]);
        }
      } else if (typeof child === "function") {
        pending.push(child());
      } else if (typeof child === "string" || typeof child === "number") {
        resolved.push(document.createTextNode(String(child)));
        processed += 1;
      } else if (isRenderableNode(child)) {
        resolved.push(child);
        processed += 1;
      } else {
        console.warn("Unsupported component child:", child);
      }
    }

    if (pending.length > 0) {
      scheduleFrame(processChunk);
      return;
    }

    if (renderTokens.get(element) !== token) return;
    const fragment = document.createDocumentFragment();
    resolved.forEach((child) => { fragment.appendChild(child); });
    element.appendChild(fragment);
    renderTokens.delete(element);
    onComplete?.();
  }

  scheduleFrame(processChunk);
}

function classTokens(value: string | string[] | undefined): Set<string> {
  const tokens = new Set<string>();
  const values = Array.isArray(value) ? value : value == null ? [] : [value];
  values.forEach((item) => {
    item.trim().split(/\s+/).forEach((token) => {
      if (token) tokens.add(token);
    });
  });
  return tokens;
}

function setElementClasses(
  element: HTMLElement,
  props: Pick<HTMLAllAttributes, "class" | "classes">,
): void {
  const managed = managedClasses.get(element) ?? { class: new Set<string>(), classes: new Set<string>() };
  (["class", "classes"] as const).forEach((key) => {
    if (!Object.prototype.hasOwnProperty.call(props, key)) return;

    const previous = managed[key];
    const next = classTokens(props[key]);
    const other = managed[key === "class" ? "classes" : "class"];
    previous.forEach((token) => {
      if (!next.has(token) && !other.has(token)) element.classList.remove(token);
    });
    next.forEach((token) => { element.classList.add(token); });
    managed[key] = next;
  });
  managedClasses.set(element, managed);
}

const formProperties: Record<string, string> = {
  value: "value",
  checked: "checked",
  selected: "selected",
  disabled: "disabled",
  readonly: "readOnly",
  readOnly: "readOnly",
  multiple: "multiple",
  autofocus: "autofocus",
};

const booleanAttributes = new Set([
  "allowfullscreen", "async", "autofocus", "autoplay", "checked", "controls",
  "default", "defer", "disabled", "formnovalidate", "hidden", "inert", "ismap",
  "itemscope", "loop", "multiple", "muted", "nomodule", "novalidate", "open",
  "playsinline", "readonly", "required", "reversed", "selected",
]);

function setFormProperty(element: HTMLElement, key: string, value: unknown): boolean {
  const property = formProperties[key];
  if (!property || !(property in element)) return false;

  const next = value == null
    ? property === "value" ? "" : false
    : property === "value" ? String(value) : Boolean(value);
  (element as unknown as Record<string, unknown>)[property] = next;
  if (value == null || (booleanAttributes.has(key) && !next)) {
    element.removeAttribute(key);
  }
  return true;
}

function setElementAttribute(element: HTMLElement, key: string, value: unknown): void {
  if (setFormProperty(element, key, value)) return;

  if (value == null) {
    element.removeAttribute(key);
  } else if (key.startsWith("aria-") || key === "draggable" || key === "spellcheck" || key === "contenteditable") {
    element.setAttribute(key, typeof value === "boolean" ? String(value) : String(value));
  } else if (typeof value === "boolean") {
    if (value) element.setAttribute(key, "");
    else element.removeAttribute(key);
  } else {
    element.setAttribute(key, String(value));
  }
}

function setElementAttributes(element: HTMLElement, props: HTMLAllAttributes): void {
  Object.keys(props).forEach((key) => {
    if (key === "class" || key === "classes") return;
    setElementAttribute(element, key, props[key as keyof HTMLAllAttributes]);
  });
}

function normalizeEvent(event: ComponentEvent | undefined): RegisteredListener | null {
  if (event == null) return null;
  return typeof event === "function" ? { listener: event } : event;
}

function sameOptions(left?: AddEventListenerOptions, right?: AddEventListenerOptions): boolean {
  return left?.capture === right?.capture &&
    left?.once === right?.once &&
    left?.passive === right?.passive &&
    left?.signal === right?.signal;
}

function setElementEvents(element: HTMLElement, events: ComponentEvents | undefined): void {
  if (events == null) return;

  const registered = elementListeners.get(element) ?? new Map<string, RegisteredListener>();
  const nextKeys = new Set(Object.keys(events));

  registered.forEach((entry, key) => {
    if (nextKeys.has(key) && events[key as keyof ComponentEvents] != null) return;
    element.removeEventListener(key, entry.listener, entry.options);
    registered.delete(key);
  });

  Object.keys(events).forEach((key) => {
    const next = normalizeEvent(events[key as keyof ComponentEvents]);
    const previous = registered.get(key);
    if (!next) {
      if (previous) {
        element.removeEventListener(key, previous.listener, previous.options);
        registered.delete(key);
      }
      return;
    }
    if (previous?.listener === next.listener && sameOptions(previous.options, next.options)) return;
    if (previous) element.removeEventListener(key, previous.listener, previous.options);

    element.addEventListener(key, next.listener, next.options);
    registered.set(key, next);
  });

  elementListeners.set(element, registered);
}

function applyPatch<T extends keyof HTMLElementTagNameMap>(
  element: HTMLElementTagNameMap[T],
  options: ComponentOptions<T>,
): HTMLElementTagNameMap[T] {
  if (Object.keys(options).length === 0) return element;

  const { content, children, events, ...props } = options;
  delete props.tag;
  setElementClasses(element, props);
  setElementAttributes(element, props);
  setElementEvents(element, events);

  const hasContent = Object.prototype.hasOwnProperty.call(options, "content");
  const hasChildren = Object.prototype.hasOwnProperty.call(options, "children");
  if (hasContent && hasChildren) {
    console.warn("Component received both content and children; children take precedence.");
  }

  if (hasChildren) {
    cancelRender(element);
    element.replaceChildren();
    if (children && children.length > 0) render(children, element);
  } else if (hasContent) {
    cancelRender(element);
    element.textContent = content ?? "";
  }

  return element;
}

function rememberPatch<T extends keyof HTMLElementTagNameMap>(
  element: HTMLElementTagNameMap[T],
  options: ComponentOptions<T>,
): void {
  const previous = previousPatches.get(element);
  previousPatches.set(element, { ...previous, ...options });
}

function update<T extends keyof HTMLElementTagNameMap>(
  element: HTMLElementTagNameMap[T],
  options: ComponentOptions<T>,
): HTMLElementTagNameMap[T] {
  if (Object.keys(options).length === 0) return element;
  applyPatch(element, options);
  rememberPatch(element, options);
  return element;
}

export function createComponent<T extends keyof HTMLElementTagNameMap>(
  options: ComponentOptions<T>,
): HTMLElementTagNameMap[T] {
  const element = document.createElement(options.tag ?? "div") as HTMLElementTagNameMap[T];
  applyPatch(element, options);
  rememberPatch(element, options);
  return element;
}

export function unmount(element: HTMLElement): void {
  cleanupFunctions.get(element)?.();
  cancelRender(element);
}

export function component<
  S extends Record<string, any> = Record<string, any>,
  T extends keyof HTMLElementTagNameMap = "div",
>(props: ComponentOptions<T>, observeProps?: ObserveProps<S, T>): HTMLElementTagNameMap[T] {
  const element = createComponent(props);
  if (!observeProps?.store || !observeProps.render) return element;

  const { store, render: renderComponent, select } = observeProps;
  const key = generateUUID();
  if (!element.hasAttribute("data-key")) element.setAttribute("data-key", key);
  element.setAttribute("data-crs-key", key);

  let observerManager: ReturnType<typeof createMutationObserver<S>> | undefined;
  let unsubscribe: () => void;
  let disposed = false;
  const cleanup = (): void => {
    if (disposed) return;
    disposed = true;
    unsubscribe();
    cancelRender(element);
    cleanupFunctions.delete(element);
    observerManager?.disconnect();
  };

  unsubscribe = select
    ? store.subscribe(select, (_, state) => {
        update(element, renderComponent(state));
      })
    : (() => {
        store.add(key, (state) => {
          update(element, renderComponent(state));
        });
        return () => { store.remove(key); };
      })();

  cleanupFunctions.set(element, cleanup);
  observerManager = createMutationObserver(key, store, cleanup);
  observerManager.observe(element);

  update(element, renderComponent(store.get()));
  return element;
}

export interface InitAppOptions {
  replace?: boolean;
}

export function initApp(
  parentId: string,
  children: ChildElement[] = [],
  options: InitAppOptions = {},
): Promise<void> {
  const app = document.getElementById(parentId);
  if (!app || app.nodeType !== 1) {
    throw new Error(`Parent element "${parentId}" not found`);
  }

  if (options.replace) {
    cancelRender(app);
    app.replaceChildren();
  }
  if (children.length === 0) return Promise.resolve();

  return new Promise<void>((resolve) => {
    render(children, app, 50, resolve);
  });
}
