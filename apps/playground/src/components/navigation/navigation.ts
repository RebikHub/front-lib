import { component } from "crs-arch";
import { Button } from "../button/button";
import "./navigation.css";
import { navigate } from "../../routes";

export function Navigation(): HTMLElement {
  return component({
    tag: "header",
    class: "navigation",
    children: [
      Button({
        title: "Switch",
        onClick: () => navigate("/switch"),
      }),
      Button({
        title: "About",
        onClick: () => navigate("/about"),
      }),
      Button({
        title: "Main",
        onClick: () => navigate("/main"),
      }),
      Button({
        title: "Perf",
        onClick: () => navigate("/perf"),
      }),
      Button({
        title: "Home",
        onClick: () => navigate("/"),
      }),
    ],
  });
}
