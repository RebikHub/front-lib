import { component } from "crs-arch";
import { layout } from "../routes";
import "./style.css";

export function RootLayout(): HTMLElement {
  return layout(
    component({
      class: "layout",
    }),
  );
}
