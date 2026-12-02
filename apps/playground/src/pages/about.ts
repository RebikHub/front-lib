import { component } from "crs-arch";

export function About(): HTMLElement {
  const element = component({ tag: "p" });

  return component({
    children: [
      component({
        tag: "p",
        content: "About us",
      }),
      element,
    ],
  });
}
