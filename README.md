# CRS-Arch

CRS-Arch is a lightweight DOM library without a virtual DOM. Components are regular `HTMLElement` instances created with `document.createElement`; state-driven updates are applied directly to the existing DOM as partial patches.

## Installation

```bash
npm install crs-arch
```

```ts
import {
  component,
  createRouter,
  createState,
  initApp,
  unmount,
} from "crs-arch";
```

Public types are available through the secondary entry point:

```ts
import type {
  ChildElement,
  ComponentOptions,
  DeepReadonly,
  StateReturn,
} from "crs-arch/types";
```

---

## State management

### `createState<T>(initialState: T): StateReturn<T>`

Creates a state store.

```ts
const store = createState({
  count: 0,
  user: { name: "Ada" },
  filters: ["active"],
});
```

The returned object contains:

| Member | Description |
| --- | --- |
| `state` | Live state object, typed as `DeepReadonly<T>` |
| `get()` | Returns the same live state object |
| `set(patch)` | Applies a partial update |
| `add(name, observer)` | Subscribes to every state change |
| `remove(name)` | Removes an observer registered with `add` |
| `subscribe(selector, listener, options?)` | Subscribes to a selected value and returns an unsubscribe function |

`DeepReadonly` is a compile-time constraint only. The state object is not frozen at runtime and must not be mutated directly.

### `set(patch)`

```ts
store.set({ count: 1 });
store.set({ user: { name: "Grace" } });
```

Update rules:

- Only plain objects are merged recursively.
- Arrays are treated as whole values, cloned and replaced.
- `Date`, `Map`, `Set`, `RegExp`, class instances and other non-plain objects are atomic values. They are replaced as a whole and their internals are never merged.
- The initial state and mutable plain objects/arrays from a patch are cloned, so store data does not alias user-provided objects.
- New plain objects and arrays are structurally compared with current values. A patch that does not structurally change the state does not notify subscribers.
- Atomic/non-plain values are compared with `Object.is`.
- Multiple `set` calls in the same tick are batched into one notification through `queueMicrotask`; observers receive the final state.
- `set` never removes top-level keys because keys absent from the patch are preserved.

### `add(name, observer)` and `remove(name)`

```ts
store.add("logger", (state) => {
  console.log(state.count);
});

store.set({ count: 1 });
store.remove("logger");
```

The observer receives the complete live state. Calling `add` again with the same name replaces the previous observer.

Exceptions thrown by an observer are caught and logged so that one failing observer does not prevent the others from running.

### `subscribe(selector, listener, options?)`

```ts
const unsubscribe = store.subscribe(
  (state) => state.count,
  (count, state) => {
    console.log(`count=${count}`);
  },
);

unsubscribe();
```

By default the selected value is compared with `Object.is`.

For selectors that return objects, provide custom equality:

```ts
const unsubscribe = store.subscribe(
  (state) => ({ name: state.user.name }),
  (value) => console.log(value.name),
  {
    equals: (previous, next) => previous.name === next.name,
  },
);
```

Available options:

```ts
interface SubscribeOptions<S> {
  equals?: (previous: S, next: S) => boolean;
  immediate?: boolean;
}
```

- `equals` controls when the listener is invoked.
- `immediate: true` invokes the listener synchronously once during subscription.

Errors thrown by selectors, equality functions or listeners are isolated and logged; remaining subscribers still run.

---

## Components

### `component(props, observeProps?)`

`component` is the single primary API for creating DOM elements. It handles both static and reactive components:

- without the second argument it creates a static element;
- with `{ store, render }` it creates a reactive element subscribed to the store and immediately performs the initial render;
- with `{ store, select, render }` it re-renders only when the selected value changes.

A static component:

```ts
const button = component({
  tag: "button",
  type: "button",
  class: "primary large",
  content: "Save",
  events: {
    click: () => console.log("saved"),
  },
});
```

If `tag` is omitted, a `div` is created. The TypeScript return type matches the tag, for example `HTMLButtonElement` for `tag: "button"`.

### Component options

All components support:

```ts
interface CommonOptions<T extends keyof HTMLElementTagNameMap> {
  tag?: T;
  content?: string;
  children?: ChildElement[];
  events?: ComponentEvents;
}
```

Additional attributes depend on the selected tag and include typed interfaces for links, images, inputs, forms, buttons, labels, media elements, selects, options and textareas. Common attributes include `id`, `class`, `classes`, `style`, `title`, `lang`, `dir`, `hidden`, `tabindex`, `accesskey`, `contenteditable`, `draggable` and `spellcheck`.

### Children

A child can be:

- an `HTMLElement`;
- a `DocumentFragment`;
- a string;
- a number;
- `null` or `undefined`;
- a nested array of children;
- a function returning any valid child.

```ts
const list = component({
  tag: "ul",
  children: [
    "First",
    () => component({ tag: "li", content: "Lazy item" }),
    null,
  ],
});
```

Function children are evaluated lazily inside their rendering chunk.

Children are rendered in chunks of 50 nodes through `requestAnimationFrame`. When `requestAnimationFrame` is unavailable, `queueMicrotask` is used. A new child render or a content update cancels the previous unfinished render for the same element.

### Reactive components

Pass `{ store, render }` as the second argument to make the component reactive:

```ts
const store = createState({ count: 0 });

const counter = component(
  {
    tag: "button",
    type: "button",
    events: {
      click: () => store.set({ count: store.state.count + 1 }),
    },
  },
  {
    store,
    render: (state) => ({ content: `Count: ${state.count}` }),
  },
);
```

The initial render uses the current state, so static placeholder content is replaced immediately when the render result differs from it.

The render function receives `DeepReadonly` state and returns `ComponentOptions` — a partial patch applied to the element.

Without `select`, the component renders after every state change. To render only when a selected value changes, provide `select`:

```ts
const counter = component(
  { tag: "p" },
  {
    store,
    select: (state) => state.count,
    render: (state) => ({ content: `Count: ${state.count}` }),
  },
);
```

`select` is a render-frequency optimization. It does not replace the DOM patch rules: the render result is still applied as a partial patch.

### `unmount(element)`

Explicitly removes a reactive component subscription and cancels its pending render.

```ts
unmount(counter);
```

It is safe to call `unmount` more than once and also before the element has ever been inserted into the document. It does not remove the element itself from the DOM.

Reactive subscriptions are also cleaned automatically when a component or its ancestor is removed from the document. Connectivity is checked in a deferred frame, so synchronous moves such as `element.remove(); parent.append(element)` do not destroy the subscription.

A generated `data-crs-key` attribute is available for debugging. A user-provided `data-key` is preserved.

---

## Partial DOM patch semantics

A render function returns `ComponentOptions`. Fields absent from that object do not affect the DOM.

| Patch | Effect |
| --- | --- |
| `{}` | No-op |
| `content: "text"` | Replaces all text/DOM content with text |
| `content: ""` | Clears text and child nodes |
| `children: [...]` | Replaces all children with the new list |
| `children: []` | Removes all children |
| `attribute: null` or `undefined` | Removes that attribute/resets a controlled property |
| field omitted | Leaves the current DOM untouched |

If both `content` and `children` are present, `children` wins and a development warning is printed. Use a string child when both text and elements need to coexist:

```ts
component({
  children: [
    "Intro text",
    component({ tag: "strong", content: "Important" }),
  ],
});
```

### Attributes and properties

Known form values are written to element properties:

- `value` → `.value`
- `checked` → `.checked`
- `selected` → `.selected`
- `disabled` → `.disabled`
- `readonly`/`readOnly` → `.readOnly`
- `multiple` → `.multiple`
- `autofocus` → `.autofocus`

ARIA attributes, `draggable`, `spellcheck` and `contenteditable` receive explicit `"true"`/`"false"` strings. Native boolean attributes such as `hidden` and `required` use presence/absence.

Arbitrary string attributes are not trimmed; significant whitespace in `value`, `placeholder` and similar values is preserved.

### Classes

`class` and each item of `classes` are split on whitespace. Empty class tokens are ignored.

```ts
component({
  class: "card active",
  classes: ["large", "theme-dark"],
});
```

During updates the library removes only class tokens that it previously installed. Classes added externally are preserved.

### Events

An event handler can be a regular listener, an object with listener options, or `null`:

```ts
component({
  events: {
    click: (event) => console.log(event),
    focus: {
      listener: () => console.log("focused"),
      options: { once: true },
    },
  },
});
```

When `events` is present in a patch, it is considered the complete event set for the element:

- listeners missing from the new set are removed;
- `null` removes that listener;
- an unchanged listener/options pair is not re-registered;
- `AddEventListenerOptions`, including `capture`, `once`, `passive` and `signal`, are supported.

If `events` is omitted, existing listeners are left untouched.

---

## Application initialization

### `initApp(parentId, children?, options?)`

```ts
await initApp("app", [App]);
```

Signature behavior:

- `parentId` is the `id` of an existing container;
- `children` defaults to an empty array;
- returns `Promise<void>` that resolves after all children have been inserted;
- throws if the container does not exist.

By default children are appended to the container. Use `replace` to clear it first:

```ts
await initApp("app", [NextApp], { replace: true });
```

Because child rendering is chunked and asynchronous, wait for `initApp` before starting code that expects those elements to exist:

```ts
async function bootstrap(): Promise<void> {
  await initApp("app", [Navigation, RootLayout]);
  router.start();
}

void bootstrap();
```

---

## Router

### `createRouter()`

Creates a small browser-history router.

```ts
const router = createRouter();

router.add("/", () => HomePage());
router.add("/about", () => AboutPage());
router.add("/users/:id", (params) => UserPage(params.id));
router.add("/archive/:year?", (params) => ArchivePage(params.year));
```

Returned methods:

| Method | Description |
| --- | --- |
| `add(route, callback)` | Registers a route |
| `layout(node)` | Registers and returns the layout/container element |
| `start()` | Adds the `popstate` listener and renders the current path |
| `navigate(route)` | Pushes history state and renders the route |
| `render(route)` | Renders a route directly without changing history |
| `handlePopState(event)` | Handles browser navigation events |
| `destroy()` | Removes the `popstate` listener and unregisters the layout |

Route callbacks receive `params` and must return a DOM `Node`. Dynamic parameters use `:name`; optional parameters use `:name?`.

A layout must be registered before `start()` or `render()` is called:

```ts
function RootLayout(): HTMLElement {
  return router.layout(
    component({
      class: "layout",
    }),
  );
}

async function bootstrap(): Promise<void> {
  await initApp("app", [RootLayout]);
  router.start();
}
```

During route rendering the layout content is cleared and the node returned by the matching route callback is appended. Unknown or invalid routes are reported through `console.error`.

---

## Low-level API

### `createComponent(options)`

`createComponent` is the low-level building block used internally by `component`. It creates a static element without any store wiring. It remains exported for advanced use cases, but in application code prefer `component` — it provides the same functionality plus optional reactivity, so there is no practical reason to call `createComponent` directly.

---

## Design notes and limitations

- There is no virtual DOM or keyed reconciliation. Replacing `children` replaces the child list rather than matching nodes by key.
- `render` itself does not clear the target container. Clearing is performed by a patch containing `children`; plain `content` replaces all content through `textContent`.
- A canceled child render does not move already connected nodes; prepared nodes are committed only by the final non-canceled render.
- Reactive cleanup is deferred to a frame so that DOM moves do not look like unmounting.
- `DeepReadonly` prevents accidental writes only at compile time.
- HTML attribute typing covers common elements but is intentionally finite; unsupported custom data attributes may require an explicit type assertion.

## License

MIT
