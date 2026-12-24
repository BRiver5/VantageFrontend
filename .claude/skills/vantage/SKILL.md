---
name: vantage
description: Рабочие правила проекта Vantage (фронт VantageFrontend, сервер vantageserver) - запуск, проверки, снимки экрана, worktree, коммит, push и деплой на Vercel и Railway. Используй, когда нужно запустить или посмотреть Vantage в браузере, прогнать тесты, проверить 3D-кубики, подготовить коммит или выкладку, добавить маршрут или миграцию на сервере. Для вида и CSS есть отдельный скил vantage-styles.
---

# Vantage: запуск, проверки, выкладка

Корень `D:\Programering\Vantage` - не git. Внутри два репозитория: `VantageFrontend` (React 19, TypeScript, Vite) и `vantageserver` (FastAPI, Beanie, MongoDB, админка в `frontend/`). Рабочие копии веток лежат в `wt/`.

Карта кода - `ARCHITECTURE.md` в каждом репозитории и README внутри разделов. Начинай с них, а не с поиска по всему `src`. Прежде чем писать помощник, проверь таблицу «Общие модули» там же.

## Главная опасность: боевая база

- Dev-сервер фронта по умолчанию проксирует `/api` **в прод**. Сохранение в локальном интерфейсе меняет боевые данные. В проверках через браузер - только GET, остальное блокируй.
- `vantageserver/.env` указывает на боевую базу. Обычный запуск `uvicorn app.main:app` подключится к ней и тронет индексы. Локально - только с `MONGO_URI` на недоступный адрес.
- Напрямую в базу не ходить, даже на чтение. Данные брать через GET боевого API. Миграция, импорт или скрипт с записью - каждый раз отдельное разрешение пользователя.
- `.env` не выводить и не коммитить.

## Фронт

Путь - с заглавной `D:`. Из `d:\…` Vitest падает с «failed to find the runner».

```powershell
Set-Location 'D:\Programering\Vantage\VantageFrontend'
npx vite --port 5191 --strictPort     # в фоне; 5173, 5180, 5181 и 8010 - порты пользователя
```

Проверки перед сдачей. Они независимы, запускай одновременно:

```bash
npx tsc --noEmit -p tsconfig.app.json   # именно так: корневой tsconfig ничего не проверяет
npx vitest run
npx oxlint                              # предупреждений не больше, чем было
npm run check:ui
```

`npm run build` - перед push. Prettier - только на своих `.ts` и `.tsx`: `npx prettier --single-quote --no-semi --print-width 160`. Файл, который не был отформатирован, целиком не переформатируй.

### Посмотреть глазами

Если есть инструменты браузера, смотри через них. Если нет - снимок headless Chrome, потом открой PNG через Read:

```bash
"C:/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --use-angle=swiftshader \
  --enable-unsafe-swiftshader --ignore-gpu-blocklist --window-size=1400,1000 --virtual-time-budget=15000 \
  --user-data-dir=<scratchpad>/chrome-prof --screenshot=<scratchpad>/shot.png http://localhost:5191/dev/ui
```

- `/dev/ui` - витрина кита, `/demo/scene` - сцена, `/demo/sound` - звук. Комнаты и герои требуют входа; стенды для них - в `scripts/pixcheck/` (запуск описан в шапке каждого файла).
- Кубики: `scripts/dice/liquid.html?preset=liquid-chrome&dice=d20,d6` (модели), `scripts/dice/roll.html?preset=<id>` (бросок), `/dice?preset=<id>` (редактор). Для 3D дай `--virtual-time-budget=25000`. Рваные тонкие линии на хроме - сглаживание SwiftShader, а не дыры в модели.

Останавливай только свой процесс, по PID.

## Сервер

```bash
cd D:/Programering/Vantage/vantageserver
.venv/Scripts/python.exe -m pytest -q -p no:cacheprovider tests/rooms tests/maps   # папки, которых касается правка
```

- Интеграционные тесты (API, база) не писать, это решение пользователя. Юнит-тесты на чистую логику - нужны.
- Старые падения, не регрессия: `tests/next2024`, `tests/engine/test_mech24.py` (нет файлов данных).
- **Локальный venv новее прода** (в проде FastAPI 0.115.6, Python 3.12). Перед push новых маршрутов проверь импорт на боевых версиях:

  ```bash
  uv venv --python 3.12 <scratchpad>/prod && uv pip install --python <scratchpad>/prod -r requirements.txt
  MONGO_URI=mongodb://127.0.0.1:1 <scratchpad>/prod/Scripts/python.exe -c "import app.main"
  ```
- Маршрут с ответом 204 объявляй с `response_model=None`, иначе прод не стартует.
- Миграция: `app/migrations/mNNNN_*.py`. Только `scripts.migrate --only KEY`, сначала с `--dry-run`: среди неприменённых есть чужие.
- Скрипты с паками и картинками запускай из `D:\Programering\Vantage\venv313`.

## Ветки и коммиты

- Отдельная задача - отдельный worktree: `git worktree add D:/Programering/Vantage/wt/<имя> -b feature/<имя> origin/main`, `node_modules` - junction на основную папку. Перед `git worktree remove` убери сам junction через `rmdir`, иначе можно стереть настоящую папку. Чужие worktree не трогать.
- Перед коммитом посмотри `git status`: в папке бывают правки других сессий, добавляй только свои файлы по имени.
- Сообщения - по-русски, по существу. Коммит и push - только когда пользователь попросил.

## Выкладка

- **Фронт, Vercel:** `main` выкладывается сам. Каждый push любой ветки тратит дневной лимит сборок, поэтому собирай правки в один push. Статус: `gh api repos/BRiver5/VantageFrontend/commits/main/status`. «Rate limited» - сайт остаётся на прежней версии до сброса лимита.
- **Сервер, Railway:** после push выкладку вручную подтверждает владелец проекта. Скажи об этом пользователю. Ожидание - не поломка, повторный push не нужен. Готовность проверяй GET-запросом к тому, что изменилось.
- Фронт зависит от нового API - сначала дождись сервера.

## Решения пользователя

- Интерфейс только на русском, без локализации. Склонение - `src/lib/plural.ts`.
- Числа листа героя считает сервер, клиент их только показывает.
- Узоры особых и секретных наборов кубиков сразу добавляй в `SPECIAL_PATTERNS` (`src/dice/design/patterns.ts`): в общем выборе их быть не должно.
- Сеяную случайность (`lib/random.ts`, `app/rand.py`) и порядок её вызовов не менять: от них зависят сохранённые узоры, имена и квесты.
- Субагенты - только для нескольких независимых задач.
