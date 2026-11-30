import {
  createComponent,
  createRouter,
  createState,
  initApp,
  observe,
} from 'crs-arch'

// Состояние и реактивный элемент
const store = createState({ count: 0 })

const counter = observe({
  store,
  props: { tag: 'p', class: 'counter', content: 'Счётчик: 0' },
  render: (s) => ({ content: `Счётчик: ${s.count}` }),
})

const incrementButton = createComponent({
  tag: 'button',
  content: '+1',
  events: {
    click: () => store.set({ count: store.get().count + 1 }),
  },
})

// Роутер и layout для страниц
const router = createRouter()
const layout = createComponent({ tag: 'main' })
router.layout(layout)

router.add('/', () => createComponent({ tag: 'h2', content: 'Главная' }))
router.add('/users/:id', (params) =>
  createComponent({ tag: 'h2', content: `Пользователь: ${params.id}` }),
)

const nav = createComponent({
  tag: 'nav',
  children: [
    createComponent({
      tag: 'a',
      href: '/',
      content: 'Главная',
      events: {
        click: (e) => {
          e.preventDefault()
          router.navigate('/')
        },
      },
    }),
    createComponent({
      tag: 'a',
      href: '/users/42',
      content: 'Пользователь 42',
      events: {
        click: (e) => {
          e.preventDefault()
          router.navigate('/users/42')
        },
      },
    }),
  ],
})

initApp('app', [counter, incrementButton, nav, layout])
router.start()