import { component } from "crs-arch";
import { totalStore } from "../../store";

export function Summ(): HTMLElement {
  return component({
    content: "Total summ",
    children: [
      component( {
        tag: "h3",
        content: `Summ ${totalStore.state.count % 2 === 0 ? "odd" : "even"}`,
      },{
        store: totalStore,
        render: (state) => ({
          content: `Summ ${state.count % 2 === 0 ? "odd" : "even"}`,
        }),
      }),
    ],
  });
}
