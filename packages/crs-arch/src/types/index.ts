export type ChildElement =
  | HTMLElement
  | DocumentFragment
  | string
  | number
  | null
  | undefined
  | ChildElement[]
  | (() => ChildElement);

export type Writable<T> = {
  -readonly [P in keyof T]: T[P];
};

export type DeepReadonly<T> = T extends (...args: any[]) => any
  ? T
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;

export type Observer<T> = (state: DeepReadonly<T>) => void;

export interface StateReturn<T extends Record<string, any>> {
  readonly state: DeepReadonly<T>;
  readonly get: () => DeepReadonly<T>;
  readonly set: (newState: Partial<T>) => void;
  readonly add: (name: string, observer: Observer<T>) => void;
  readonly remove: (name: string) => void;
  readonly subscribe: <S>(
    selector: (state: DeepReadonly<T>) => S,
    listener: (value: S, state: DeepReadonly<T>) => void,
    options?: SubscribeOptions<S>,
  ) => () => void;
}

export interface SubscribeOptions<S> {
  equals?: (previous: S, next: S) => boolean;
  immediate?: boolean;
}

export type ObserveProps<
  S extends Record<string, any>,
  T extends keyof HTMLElementTagNameMap,
> = {
  select?: (state: DeepReadonly<S>) => unknown;
} & (
  | {
      store: StateReturn<S>;
      render: {
        bivarianceHack(state: DeepReadonly<S>): ComponentOptions<T>;
      }["bivarianceHack"];
    }
  | {
      store?: never;
      render?: never;
    }
);

export type ComponentOptions<T extends keyof HTMLElementTagNameMap> = {
  tag?: T;
  content?: string;
  children?: ChildElement[];
  events?: ComponentEvents;
} & (T extends "a"
  ? AnchorAttributes
  : T extends "img"
    ? ImageAttributes
    : T extends "input"
      ? InputAttributes
      : T extends "form"
        ? FormAttributes
        : T extends "button"
          ? ButtonAttributes
          : T extends "label"
            ? LabelAttributes
            : T extends "div"
              ? DivAttributes
              : T extends "video"
                ? VideoAttributes
                : T extends "audio"
                  ? AudioAttributes
                  : T extends "select"
                    ? SelectAttributes
                    : T extends "option"
                      ? OptionAttributes
                      : T extends "textarea"
                        ? TextareaAttributes
                        : HTMLAttributesBase);

export type ComponentEvent =
  | EventListener
  | {
      listener: EventListener;
      options?: AddEventListenerOptions;
    }
  | null;

export type ComponentEvents = {
  [key in keyof GlobalEventHandlersEventMap]?: ComponentEvent;
};

export type HTMLAllAttributes =
  | AnchorAttributes
  | ImageAttributes
  | InputAttributes
  | FormAttributes
  | ButtonAttributes
  | LabelAttributes
  | DivAttributes
  | VideoAttributes
  | AudioAttributes
  | SelectAttributes
  | OptionAttributes
  | TextareaAttributes;

export interface HTMLAttributesBase {
  class?: string;
  classes?: string[];
  id?: string;
  style?: string;
  title?: string;
  lang?: string;
  dir?: string;
  hidden?: boolean;
  tabindex?: number;
  accesskey?: string;
  contenteditable?: boolean;
  draggable?: boolean;
  spellcheck?: boolean;
}

export interface AnchorAttributes extends HTMLAttributesBase {
  href?: string;
  target?: "_blank" | "_self" | "_parent" | "_top";
  download?: string;
  rel?: string;
  type?: string;
}

export interface ImageAttributes extends HTMLAttributesBase {
  src?: string;
  alt?: string;
  width?: number;
  height?: number;
  loading?: "lazy" | "eager";
}

export interface InputAttributes extends HTMLAttributesBase {
  type?:
    | "text"
    | "password"
    | "number"
    | "checkbox"
    | "radio"
    | "submit"
    | "reset"
    | "file"
    | "button"
    | "date"
    | "email"
    | "url"
    | "tel"
    | "search"
    | "color";
  name?: string;
  value?: string | number;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  readonly?: boolean;
  checked?: boolean;
  min?: string | number;
  max?: string | number;
  step?: string | number;
  pattern?: string;
  autocomplete?: string;
  autofocus?: boolean;
  multiple?: boolean;
  size?: number;
  accept?: string;
  capture?: string;
}

export interface FormAttributes extends HTMLAttributesBase {
  action?: string;
  method?: "get" | "post";
  enctype?:
    | "application/x-www-form-urlencoded"
    | "multipart/form-data"
    | "text/plain";
  novalidate?: boolean;
}

export interface ButtonAttributes extends HTMLAttributesBase {
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  autofocus?: boolean;
  form?: string;
  formaction?: string;
  formenctype?: string;
  formmethod?: string;
  formnovalidate?: boolean;
  formtarget?: string;
  name?: string;
  value?: string;
}

export interface LabelAttributes extends HTMLAttributesBase {
  for?: string;
}

export interface DivAttributes extends HTMLAttributesBase {
  role?: "button" | "tabpanel" | "presentation" | "none";
  "aria-label"?: string;
  "aria-hidden"?: boolean;
  "aria-expanded"?: boolean;
}

export interface VideoAttributes extends HTMLAttributesBase {
  src?: string;
  autoplay?: boolean;
  controls?: boolean;
  loop?: boolean;
  muted?: boolean;
  poster?: string;
  preload?: "none" | "metadata" | "auto";
  width?: number;
  height?: number;
}

export interface AudioAttributes extends HTMLAttributesBase {
  src?: string;
  autoplay?: boolean;
  controls?: boolean;
  loop?: boolean;
  muted?: boolean;
  preload?: "none" | "metadata" | "auto";
}

export interface SelectAttributes extends HTMLAttributesBase {
  name?: string;
  multiple?: boolean;
  size?: number;
  required?: boolean;
  disabled?: boolean;
  autofocus?: boolean;
  form?: string;
}

export interface OptionAttributes extends HTMLAttributesBase {
  value?: string;
  label?: string;
  selected?: boolean;
  disabled?: boolean;
}

export interface TextareaAttributes extends HTMLAttributesBase {
  name?: string;
  rows?: number;
  cols?: number;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  readonly?: boolean;
  autofocus?: boolean;
  maxlength?: number;
  minlength?: number;
  wrap?: "soft" | "hard";
}

export interface SelectorEntry<T> {
  selector: (state: DeepReadonly<T>) => any
  listener: (value: any, state: DeepReadonly<T>) => void
  equals: (previous: any, next: any) => boolean;
  hasValue: boolean
  last: any
}

export interface RouteEntry {
  pathRegex: RegExp;
  paramNames: string[];
  callback: (params: Record<string, string>) => Node;
}
