---
name: crs-arch project rules
description: Правила для монорепозитория crs-arch (pnpm, tsdown, Vitest)
alwaysApply: true
---

# Проект crs-arch: правила работы

## Общее
- Отвечай на русском языке. Комментарии в коде и сообщения коммитов тоже на русском.
- Перед правкой файла сначала прочитай его. Не редактируй файлы, содержимое которых не видел.
- Не создавай файлы, которых нет в структуре проекта, без явного запроса.
- Не коммить и не пушь изменения без явной просьбы.

## Структура монорепозитория
- Корень: `package.json` (private), `pnpm-workspace.yaml`, `vitest.config.mts`, `pnpm-lock.yaml`.
- `packages/crs-arch/` — библиотека: исходники в `src/`, сборка в `dist/`.
- `apps/playground/` — песочница на Vite + TypeScript, подключает библиотеку через `workspace:*`.
- Тесты лежат в `packages/crs-arch/src/__tests__/` и проверяют исходники библиотеки.

## Пакетный менеджер
- Используй только `pnpm`. Не используй `npm` и `yarn`, не создавай `package-lock.json` и `yarn.lock`.
- Версия pnpm зафиксирована в поле `packageManager` корневого `package.json`.
- Добавляй зависимости в нужный пакет через `pnpm --filter <имя> add ...` или `pnpm --filter <имя> add -D ...`.
- Тестовые инструменты (`vitest`, `jsdom`, `vite`) ставятся только в корень как devDependencies.

## Библиотека crs-arch (`packages/crs-arch`)
- Поле `dependencies` в библиотеке должно оставаться пустым. Допускаются только devDependencies: `tsdown`, `typescript`.
- Не добавляй тестовые зависимости и тестовую конфигурацию внутрь `packages/crs-arch`. Тестовый стек живёт в корне.
- В npm публикуется только `dist/` (поле `files`). Не меняй это без явной причины.
- Точки входа: `.` и `./types` (оба ведут на ESM-сборку, `./types` — алиас для `import type`). При изменении экспортов обновляй `exports` и `types` в `package.json` и `entry` в `tsdown.config.mts`. `main`/`module` не используем: пакет ESM-only (`"type": "module"`).
- Сборка через `tsdown`, не через `tsup` (он больше не поддерживается). Конфиг: `tsdown.config.mts`.
- Не используй TypeScript 7.x для генерации `.d.ts`: текущая связка tsdown 0.23 с ним не работает. Остаёмся на `typescript` 5.9.x.
- `tsconfig.json` библиотеки исключает `src/**/__tests__`. Не убирай это исключение.
- При создании тестов для `createState`, `createComponent`, `observe` и т.д. используй существующие файлы `*.test.ts` в `__tests__/`.

## Код библиотеки
- Компоненты создаются через нативный DOM (`document.createElement`), без фреймворков.
- Подписки стора хранятся в `Map` по UUID-ключу. Очистка подписок выполняется через `store.remove(key)`.
- Глобальный `MutationObserver` в `observer.ts` следит за атрибутом `data-key`. Не удаляй эту логику без обсуждения.
- Рендер детей идёт пачками по 50 через `requestAnimationFrame`. Новый рендер отменяет незавершённый через `renderTokens`.
- Слушатели событий хранятся в `WeakMap` (`elementListeners`). Перед добавлением нового слушателя того же типа снимай предыдущий.
- Заголовки HTTP-запросов сливаются через `Headers`, а не заменяются целиком.
- Маршруты роутера строятся по сегментам через `split('/')`. Статические сегменты экранируются через `escapeRegex`.
- ARIA-атрибуты в `DivAttributes` записываются в кавычках с дефисом: `"aria-label"`, `"aria-hidden"`, `"aria-expanded"`.

## Тесты
- Запуск: `pnpm test` (из корня). Для разработки: `pnpm test:watch`.
- Vitest работает с `environment: 'jsdom'`, `globals: false`. Импортируй `describe`, `it`, `expect` явно из `vitest`.
- Новые тесты кладёшь в `packages/crs-arch/src/__tests__/` с суффиксом `.test.ts`.
- После изменения кода библиотеки запускай `pnpm test` и `pnpm typecheck`.

## Сборка и проверки
- `pnpm build` — сборка библиотеки через tsdown (только ESM: `dist/index.js` + `dist/index.d.ts`, без CJS и без sourcemap).
- `pnpm typecheck` — проверка типов во всех пакетах.
- Перед тем как считать задачу выполненной, прогони: `pnpm test`, `pnpm typecheck`, `pnpm build`.
- Песочница: `pnpm --filter apps/playground build` собирает её через `tsc --noEmit && vite build`. Для неё нужна собранная `dist/` библиотеки, поэтому сначала запускай `pnpm build`.

## Node.js и CI
- Целевая версия Node.js: 24. Минимум для `jsdom` 31 и `tsdown` 0.23 — 22.18 или 24.11.
- Публикация выполняется через GitHub Actions (`.github/workflows/publish.yml`). Не меняй триггеры публикации и версионирование без запроса.
- Перед повышением версии пакета (`packages/crs-arch/package.json`) сверяйся с пользователем.

## Что не делать
- Не переписывай архитектуру (например, не переводи библиотеку на фреймворк) без явной просьбы.
- Не удаляй существующие тесты, чтобы сделать сборку зелёной.
- Не меняй файлы `pnpm-lock.yaml` вручную. Обновляй его через `pnpm install`.
- Не используй `sed`/`awk` для правок файлов. Используй инструменты редактирования.
---