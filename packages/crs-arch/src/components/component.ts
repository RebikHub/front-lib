import { generateUUID } from "../utils";
import {
  ChildElement,
  ComponentOptions,
  HTMLAllAttributes,
  ObserveProps,
} from "../types";
import { createMutationObserver } from "./observer";

export function createComponent<T extends keyof HTMLElementTagNameMap>({
  tag = "div" as T,
  content = "",
  children = [],
  events,
  ...props
}: ComponentOptions<T>): HTMLElementTagNameMap[T] {
  const element = document.createElement(tag);

  setElementClasses(element, props);
  setElementAttributes(element, props);
  setElementEvents(element, events);

  if (content != null) {
    element.textContent = content;
  }

  if (children.length > 0) {
    render(children, element);
  }

  return element;
}

function setElementClasses(
  element: HTMLElement,
  props: HTMLAllAttributes,
): void {
  if (props.class != null && typeof props.class === "string") {
    element.className = props.class.trim();
  }
  if (props.classes != null && Array.isArray(props.classes)) {
    props.classes.forEach((item) => element.classList.add(item.trim()));
  }
}

function setElementAttributes(
  element: HTMLElement,
  props: HTMLAllAttributes,
): void {
  Object.keys(props).forEach((key) => {
    if (key === "class" || key === "classes") return;
    const typedKey = key.trim() as keyof HTMLAllAttributes;
    const value = props[typedKey];

    if (value != null) {
      if (typeof value === "string") {
        element.setAttribute(key, value.trim());
      } else if (typeof value === "boolean") {
        value ? element.setAttribute(key, "") : element.removeAttribute(key);
      } else {
        element.setAttribute(key, String(value));
      }
    }
  });
}

const elementListeners = new WeakMap<HTMLElement, Map<string, EventListener>>();

function setElementEvents(
  element: HTMLElement,
  events: { [key: string]: EventListener } | undefined,
): void {
  if (events == null) return;

  const registered =
    elementListeners.get(element) ?? new Map<string, EventListener>();

  Object.keys(events).forEach((key) => {
    const listener = events[key];
    if (listener == null) return;

    const previous = registered.get(key);
    if (previous) element.removeEventListener(key, previous);

    element.addEventListener(key, listener);
    registered.set(key, listener);
  });

  elementListeners.set(element, registered);
}

export function observe<
  S extends Record<string, any>,
  T extends keyof HTMLElementTagNameMap,
>({ store, props, render }: ObserveProps<S, T>): HTMLElement {
  const element = createComponent(props);
  const key = generateUUID();

  element.setAttribute("data-key", key);

  store.add(key, (state) => {
    if (typeof render !== "function") {
      console.error("Render is not a function:", render);
      return;
    }

    update(element, render(state as unknown as S));
  });

  const observerManager = createMutationObserver(key, store);
  observerManager.observe(document.body);

  return element;
}

export function update<T extends keyof HTMLElementTagNameMap>(
  element: HTMLElement,
  {
    tag = "div" as T,
    content = "",
    children = [],
    events,
    ...props
  }: ComponentOptions<T>,
): HTMLElement {
  if (props.class != null) {
    setElementClasses(element, { class: props.class });
  }

  if (props.classes != null) {
    setElementClasses(element, { classes: props.classes });
  }

  if (content) {
    element.textContent = content;
  }

  if (events != null) {
    setElementEvents(element, events);
  }

  setElementAttributes(element, props);

  if (children.length > 0) {
    element.replaceChildren();
    render(children, element);
  }

  return element;
}

const renderTokens = new WeakMap<HTMLElement, object>();

function render(
  children: ChildElement | ChildElement[],
  element: HTMLElement,
  chunkSize: number = 50,
): void {
  const fragment = document.createDocumentFragment();
  const queue: ChildElement[] = [];

  function enqueue(items: ChildElement | ChildElement[]): void {
    if (Array.isArray(items)) {
      items.forEach((item) => enqueue(item));
    } else if (
      items instanceof HTMLElement ||
      items instanceof DocumentFragment
    ) {
      queue.push(items);
    } else if (typeof items === "function") {
      enqueue(items());
    }
  }

  enqueue(children);

  // Новый рендер отменяет незавершённый предыдущий для того же элемента
  const token = {};
  renderTokens.set(element, token);

  function processChunk(): void {
    if (renderTokens.get(element) !== token) return;

    const chunk = queue.splice(0, chunkSize);
    chunk.forEach((child) => {
      if (child instanceof HTMLElement || child instanceof DocumentFragment) {
        fragment.appendChild(child);
      }
    });

    if (queue.length > 0) {
      requestAnimationFrame(processChunk);
    } else {
      element.appendChild(fragment);
      renderTokens.delete(element);
    }
  }

  requestAnimationFrame(processChunk);
}

export function initApp(parentId: string, children: ChildElement[] = []): void {
  const app = document.getElementById(parentId);

  if (app instanceof HTMLElement) {
    if (children.length > 0) {
      render(children, app);
    }
  } else {
    console.error("Parent element not found");
  }
}
