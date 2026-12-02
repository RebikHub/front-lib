import { component } from "crs-arch";
import { totalStore } from "../../store";
import { Summ } from "../summ/Summ";

export function Total(): HTMLElement {
  return component({
    children: [
      component({
        tag: "p",
        content: `Count: ${totalStore.state.count}`,
      },{
        store: totalStore,
        render: (state) => ({ content: `Count: ${state.count}` }),
      }),
      Summ,
    ],
  });
}
