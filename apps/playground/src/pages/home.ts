import { component } from "crs-arch";
import { ButtonsGroup } from "../components/buttons-group/buttons-group";
import { Total } from "../components/total/total";

export function Home(): HTMLElement {
  console.log('home')
  return component({
    tag: "div",
    children: ["This is a custom lib for UI", Total, ButtonsGroup],
  });
}
