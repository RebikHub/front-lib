import { component } from "crs-arch";

export function Title(): HTMLElement {
  return component({
    tag: "h1",
    class: "fa",
    content: "Hello Vanilla!",
  });
}
