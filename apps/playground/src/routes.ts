import { createRouter } from "crs-arch";
import { App } from "./observeMain";
import { About } from "./pages/about";
import { Home } from "./pages/home";
import { Main } from "./pages/main/view/main";
import { PerfPage } from "./pages/perf/perf-page";

export const { add, layout, navigate, start } = createRouter();

[
  { route: "/switch", component: App },
  { route: "/about", component: About },
  { route: "/main", component: Main },
  { route: "/perf", component: PerfPage },
  { route: "/", component: Home },
].forEach(({ route, component }) => { add(route, component) });
