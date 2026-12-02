import type { ComponentOptions } from "crs-arch/types";
import type { StateMain } from "../modules";
import { UsersList } from "./components/users-list";
import { store, getUsers } from "../modules";
import { component } from "crs-arch";

export function Main(): HTMLElement {
  const render = (state: StateMain): ComponentOptions<"div"> => {
    if (state.loading) return { content: "Loading..." };
    if (state.error != null) return { content: state.error };
    if (state.users != null) return { children: [UsersList(state.users)] };
    return { content: "Users list" };
  };

  return component({
    children: [
      "Home page",
      component({ content: "list users" },{
        store,
        render,
      }),
      component({
        tag: "button",
        content: "Get users",
        events: {
          click: () => {
            getUsers().catch((error) => {
              console.error(error);
            });
          },
        },
      }),
    ],
  });
}
