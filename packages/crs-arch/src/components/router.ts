interface RouteEntry {
  pathRegex: RegExp;
  paramNames: string[];
  callback: (params: Record<string, string>) => Node;
}

export function createRouter(): {
  add: (
    route: string,
    callback: (params: Record<string, string>) => Node,
  ) => void;
  navigate: (route: string) => void;
  render: (route: string) => void;
  start: () => void;
  handlePopState: (event: PopStateEvent) => void;
  layout: (node: HTMLElement) => HTMLElement;
  destroy: () => void;
} {
  const routes: RouteEntry[] = [];
  let element: HTMLElement | null = null;

  function add(
    route: string,
    callback: (params: Record<string, string>) => Node,
  ): void {
    if (route != null && typeof callback === "function") {
      const paramNames: string[] = [];
      const escapeRegex = (text: string): string =>
        text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      const body = route
        .split("/")
        .map((segment) => {
          if (segment.startsWith(":")) {
            const optional = segment.endsWith("?");
            paramNames.push(segment.slice(1).replace(/\?$/, ""));
            return optional ? "(?:/([^/]*))?" : "/([^/]+)";
          }
          return segment === "" ? "" : "/" + escapeRegex(segment);
        })
        .join("");

      const pathRegex = new RegExp(`^${body || "/"}$`);
      routes.push({ pathRegex, paramNames, callback });
    } else {
      console.error("Invalid route or callback");
    }
  }

  function navigate(route: string): void {
    window.history.pushState({ route }, "", route);
    render(route);
  }

  function render(routePath: string): void {
    if (element == null) {
      console.error("Router element (layout) not found");
      return;
    }

    let matchedRoute: RouteEntry | undefined;
    let match: RegExpExecArray | null = null;

    for (const r of routes) {
      match = r.pathRegex.exec(routePath);
      if (match) {
        matchedRoute = r;
        break;
      }
    }

    if (matchedRoute && match) {
      const params: Record<string, string> = {};
      matchedRoute.paramNames.forEach((name, index) => {
        const cleanName = name.replace(/\?$/, "");
        params[cleanName] = match ? match[index + 1] || "" : "";
      });

      element.innerHTML = "";
      const content = matchedRoute.callback(params);
      if (content instanceof Node) {
        element.appendChild(content);
      } else {
        console.error("Route callback did not return a DOM node");
      }
    } else {
      console.error("Route not found:", routePath);
    }
  }

  function start(): void {
    window.addEventListener("popstate", handlePopState);
    render(window.location.pathname);
  }

  function handlePopState(event: PopStateEvent): void {
    const route =
      event.state?.route !== undefined && event.state?.route !== null
        ? event.state.route
        : window.location.pathname;
    render(route);
  }

  function layout(node: HTMLElement): HTMLElement {
    element = node;
    return node;
  }

  function destroy(): void {
    window.removeEventListener("popstate", handlePopState);
    element = null;
  }

  return {
    add,
    navigate,
    render,
    start,
    handlePopState,
    layout,
    destroy,
  };
}
