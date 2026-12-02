import "./style.css";
import javascriptLogo from "/javascript.svg?url";
import viteLogo from "/vite.svg?url";
import { createState, component } from "crs-arch";

interface InitialState {
  count: number;
}

const store = createState<InitialState>({
  count: 0,
});

const LinkImage = ({ href, className, alt, srcLogic }: any): HTMLElement =>
  component({
    tag: "a",
    href,
    children: [
      component({
          tag: "img",
          class: className,
          alt,
          src: srcLogic(store.state.count),
      },
        {
          store,
          render: (state: InitialState): {src: any} => ({
          src: srcLogic(state.count),
        }),
        }
      ),
    ],
  });

const CounterButton = (): HTMLElement =>
  component(
    {
      tag: "button",
      id: "counter",
      type: "button",
      content: `count is ${store.state.count}`,
      events: {
        click: () => store.set({ count: store.state.count + 1 }),
      },
    },
    {
    store,
    render: (state: InitialState): { content: string } => ({
      content: `count is ${state.count}`,
    }),
  });

const createUseState = <T>(
  state: T,
): [T, (callback: T | ((prevState: T) => T)) => void] => {
  let curState = state;

  const callback = (prev: T | ((prevState: T) => T)): void => {
    if (typeof prev === "function") {
      curState = (prev as (prevState: T) => T)(curState);
    } else {
      curState = prev;
    }
  };

  return [curState, callback];
};

export const App = (): HTMLElement => {
  const [click, setClick] = createUseState<number>(0);
  console.log("state value: ", click);
  // console.log('state setter: ', setClick)

  return component({
    children: [
      LinkImage({
        href: "https://developer.mozilla.org/en-US/docs/Web/JavaScript",
        className: "logo",
        alt: "Vite logo",
        srcLogic: (count: number) =>
          count % 2 === 0 ? javascriptLogo : viteLogo,
      }),
      LinkImage({
        href: "https://vitejs.dev",
        className: "logo vanilla",
        alt: "JavaScript logo",
        srcLogic: (count: number) =>
          count % 2 !== 0 ? javascriptLogo : viteLogo,
      }),
      component({
        tag: "h5",
        content: "Hello Vite!",
      }),
      component({
        class: "card",
        children: [CounterButton],
      }),
      component({
        tag: "p",
        class: "read-the-docs",
        content: `Click on the Vite logo to learn more & ${click}`,
        events: {
          click: () => {
            console.log("click", click);

            setClick((prev: number): number => {
              console.log("setClick event: ", prev);
              return prev + 1;
            });
          },
        },
      }),
    ],
  });
};
