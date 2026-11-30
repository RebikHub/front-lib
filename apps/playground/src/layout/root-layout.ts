import { createComponent } from "crs-arch";
import { layout } from "../routes";
import "./style.css";

export function RootLayout(): HTMLElement {
  return layout(
    createComponent({
      class: "layout",
    }),
  );
}
