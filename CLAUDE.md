# Buggregator Frontend

## Виды приложения (looks)

Видов три: `today`, `a`, `b` (`src/shared/stores/look`), выбор в Settings › Appearance. Содержимое страниц одно на все виды.

- **Скин**: цвета. Их два: `today` и `brand` (общий для `a` и `b`), атрибут `data-skin` на `<html>`. Значения палитры лежат в `src/assets/skins/palette.mjs`, роли полей в `src/assets/index.css`.
- В компонентах пиши классы палитры (`bg-gray-100`, `theme('colors.gray.100')`) или роли (`var(--f-bg)`), в своих токенах `rgb(var(--gray-100))`. Цвет, написанный руками, скин не перекрасит. Семейства под скином: gray, blue, red/rose, orange/amber, green.
- Из чего сделана страница, называй именами макета: `--card`, `--edge`, `--text-2`, `--link`, `--err`, `--look`… Значения есть в обоих скинах (`src/assets/index.css`). Ширину спрашивай у панели (`@container`), а не у окна.
- Карточка ленты у всех типов одна: `PreviewCard` (`title`, `subtitle`, `hot`, слоты `subtitle` и `facts`). Тип кладёт внутрь только своё. В узкой карточке меток сверху не видно: уровень или статус повтори в `facts` (образцы: Monolog, HTTP).
- Страница события состоит из частей. Тип отдаёт список `EventSection` из composable `use<Тип>Sections(event)`, страница кладёт его в `EventView`. Образцы: `use-sentry-sections.ts`, `use-smtp-sections.ts`.
  - `place: 'main'` это вкладка, `'side'` колонка сбоку, `'top'` стоит над открытой вкладкой. Важное до всего остального (письмо отклонено) идёт в слот `note`.
  - Тип без вкладок (дамп, запись лога): `stacked`, части идут одна под другой; в `tabbed-types.ts` его нет. Дату отдавай в `date`, вкладку в адресе включает `url-fragment`.
  - `lazy: true` для тяжёлых частей: строятся при открытии. Остальные живут и скрытыми, их состояние не теряется.
  - Часть собирай из `SectionCard` (`flush` снимает рамку с кода, дерева и дампа внутри), `KeyValues`, `EventNote` (плашка с важным), `CopyButton`; строки без значения `KeyValues` убирает сам. Пустую часть в список не клади.
  - «Same request» и «Around the same time» встают в колонку сами у каждого типа: их даёт `EventPageMapper` через `provideExtraSections`, данные берёт `useRequestContext` (`src/shared/lib/request-context`). В списке типа их не повторяй.
  - Новый тип: нормализатор в `event-normalizers`, карточка и страница в мапперах, при вкладках ещё `tabbed-types.ts`, строка списка в `event-summary`.
- Строка списка у всех типов одна: `EventRow`. Что в ней сказано, тип отдаёт простой функцией `<тип>Summary(payload)`: `kind`, `title`, `line`, `state` с `tone`. Читает её `eventSummary(event)`.
- Список событий на странице ставь через `EventFeed`: оболочка подставит свой (`Shell.feed`, у «Desk» это `EventStream`, строки по запросам), у Classic и «Calm» карточки `LayoutPreviewEvents`: каждый вид грузит только свой список. Ссылку на событие даёт `eventLink(event)`.
- Открытое событие рисует `EventAlone`, а оболочка может подставить своё (`Shell.event`). У «Desk» это `RequestDesk`: весь запрос события, по разделам. Раздел события открывает его адрес, у раздела без события (`Trace`, `Queries`) в адресе `?section=`. Новый тип события впиши в `SECTION_OF` (`request-desk/request-parts.ts`), иначе раздел назовётся именем типа.
- События одного типа бери через `useKindList(() => type)` (`shared/lib/use-events`), а не фильтром по `store.events`: там 500 самых новых событий всех типов, и редкого типа среди них может не быть. Список типа держит до 5 000, старые приходят прокруткой (`FeedOlder`). На экране такой список один.
- Вид читают только `src/app`, оболочки и `settings-look`. Правило ESLint `look/no-look` это проверяет.
- Оболочка вида: `src/app/lib/shells.ts`. У «Рабочего стола» (`shell-desk`) есть `root`: он стоит вокруг `RouterView` и держит на экране две страницы, список и открытое из него. Где стоит новый маршрут (`list`, `detail`, `full`), скажи в `desk-layout.ts`, `menu-reach.spec.ts` это проверяет.
  - Страница про панель не знает: `useRoute()` и `useRouter()` внутри уже её собственные. `router.currentRoute` и `window.location` дадут чужой адрес, не бери их.
  - Нужна ширина в скрипте: `useRoomFor({ pane, window })`. Заголовок вкладки страницы, которая бывает в панели: `usePaneTitle`. Клавиша на `document`: сначала `usePane()?.ownsKey(e)`. Список сообщает `pane.list`, что из него можно открыть.
  - Размер под палец (40 px, шрифт 16) остаётся за шириной окна, раскладка за шириной панели.
- Первая загрузка: у каждого вида свой предел в `scripts/check-bundle-size.mjs`, CI пишет размеры комментарием в PR. Предел не поднимай: большую часть страницы грузи через `later` (`shared/ui/later`), окно через `lazyWindow`. Клиент сокета тоже приходит после страницы, бери его только через `useCentrifuge()`.
- `index.html` ставит тему и скин до первой отрисовки; `src/app/lib/first-paint.spec.ts` держит его равным сторам.

## Storybook

### Запуск

```bash
yarn storybook   # или yarn sb
```

Storybook запускается на порту `6006`. Версия: **10.3.3**, фреймворк: **Vue 3 + Vite**.

### Конфигурация

| Файл                     | Назначение                                                             |
| ------------------------ | ---------------------------------------------------------------------- |
| `.storybook/main.ts`     | Основной конфиг: пути к stories, аддоны, алиасы Vite, env-переменные   |
| `.storybook/preview.ts`  | Глобальные декораторы, темы (light/dark), инициализация Pinia и Router |
| `.storybook/stories.css` | Фоновый паттерн для canvas                                             |

**Аддоны**: `addon-links`, `addon-docs`.

**Глобальный setup**: Pinia и Vue Router подключаются ко всем stories автоматически через `setup()` в `preview.ts`.

**Темы**: Доступны `light` и `dark` (по умолчанию) через Storybook Backgrounds. Декоратор в preview.ts переключает CSS-класс на `<html>`.

**Вид приложения**: переключатель «Look» в тулбаре (Classic, Calm, Desk) ставит `data-skin` на `<html>`, как `index.html` в приложении.

**Снимки в CI**: снимаются stories изменённых `.vue`. Если изменились токены (`src/assets`), `tailwind.config.js` или оболочка, снимаются ещё 12 эталонных stories в двух скинах и двух темах: список в `.storybook/screenshots/references.mjs`.

### Расположение файлов stories

Stories располагаются **рядом с компонентом** (collocated), файл называется `{component-name}.stories.ts`.

```
src/
├── shared/ui/
│   └── copy-button/
│       ├── copy-button.vue
│       └── copy-button.stories.ts       # title: "Shared/CopyButton"
├── entities/
│   └── ray/ui/
│       └── ray-page/
│           ├── ray-page.vue
│           └── ray-page.stories.ts       # title: "Screens/Ray/RayPage"
├── widgets/ui/
│   └── layout-sidebar/
│       ├── layout-sidebar.vue
│       └── layout-sidebar.stories.ts     # title: "Widgets/LayoutSidebar"
└── pages/
    └── login/ui/
        └── login-page/
            ├── login-page.vue
            └── login-page.stories.ts     # title: "Screens/Login/LoginPage"
```

### Иерархия title

| Слой FSD    | Формат title                                                               | Пример                      |
| ----------- | -------------------------------------------------------------------------- | --------------------------- |
| `shared/ui` | `Shared/{ComponentName}`                                                   | `"Shared/CopyButton"`       |
| `entities`  | `Screens/{Entity}/{ComponentName}` или `Entities/{Entity}/{ComponentName}` | `"Screens/Ray/RayPage"`     |
| `widgets`   | `Widgets/{ComponentName}`                                                  | `"Widgets/LayoutSidebar"`   |
| `pages`     | `Screens/{Page}/{ComponentName}`                                           | `"Screens/Login/LoginPage"` |

### Как писать stories

#### Минимальный пример

```typescript
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import MyComponent from './my-component.vue'

export default {
  title: 'Shared/MyComponent',
  component: MyComponent
} as Meta<typeof MyComponent>

export const Default: StoryObj<typeof MyComponent> = {
  args: {
    label: 'Hello'
  }
}
```

#### Кастомный render (для слотов или обёрток)

```typescript
export default {
  title: 'Shared/FactLine',
  component: FactLine,
  render: (args) => ({
    setup() {
      return { args }
    },
    components: { FactLine },
    template: `
      <FactLine v-bind="args">
        <button>Button</button>
      </FactLine>
    `
  })
} as Meta<typeof FactLine>
```

#### Event handlers через actions

```typescript
import { action } from 'storybook/actions'

export default {
  title: 'Shared/PauseButton',
  component: PauseButton,
  argTypes: {
    onToggleUpdate: action('Toggle pause'),
    onDelete: action('Delete event')
  }
} as Meta<typeof PauseButton>
```

#### Select-контролы для enum/списков

```typescript
export default {
  title: 'Shared/PreviewCardHeader',
  component: PreviewCardHeader,
  argTypes: {
    eventType: {
      control: { type: 'select' },
      options: Object.values(EventTypes),
      mapping: EventTypes
    }
  }
} as Meta<typeof PreviewCardHeader>
```

#### Полноэкранные stories (для страниц)

```typescript
export default {
  title: 'Screens/Login/LoginPage',
  component: LoginPage,
  parameters: {
    layout: 'fullscreen'
  }
} as Meta<typeof LoginPage>
```

#### Использование моков

```typescript
import { useRay } from '../../lib'
import { rayCallerMock } from '../../mocks'

const { normalizeRayEvent } = useRay()

export const Default: StoryObj<typeof RayPage> = {
  args: {
    event: normalizeRayEvent(rayCallerMock)
  }
}
```

### Иконки

Story `Shared/IconSvg` → `AllIcons` показывает весь набор. Имена интерфейсных иконок берутся из `src/shared/ui/icon-svg/icons.ts`.

### Множественные варианты

Каждый экспорт из файла — отдельный вариант компонента:

```typescript
export const Default: StoryObj<typeof StatusPanel> = {
  args: { title: 'No traces match' }
}

export const Failed: StoryObj<typeof StatusPanel> = {
  args: { tone: 'error', title: 'Could not load traces', actionLabel: 'Try again' }
}
```

### Чеклист при добавлении нового story

1. Файл `{component-name}.stories.ts` рядом с `.vue` файлом компонента
2. `title` соответствует слою FSD (см. таблицу выше)
3. Типизация: `Meta<typeof Component>` и `StoryObj<typeof Component>`
4. Как минимум один `Default` экспорт
5. Для страниц: `parameters: { layout: "fullscreen" }`
6. Для событий: `argTypes` с `action()` из `storybook/actions`
7. Для сложных данных: использовать моки из `mocks/` директории entity

## Переиспользование компонентов (правило для нового UI и для ревью)

Сначала переиспользуй, потом пиши новое. Перед новым элементом проверь `src/shared/ui`, `src/widgets/ui` и `setup-help.json`.

- JSON, код, конфиги и команды — через `CodeSnippet` (`language` обязателен, если это не простой текст; `title` — имя файла в шапке) или `JsonTreeView`, никогда голый `<pre>`. Исходник с номерами строк — `CodeLines`. Язык по файлу или Content-Type — `languageOfFile`, `bodyCode` из `shared/lib/highlight`.
- Пустой экран раздела (первый запуск) — `<SetupGuide section-id="…">` из слоя страницы, как в Sentry Exceptions. Текст справки — в `setup-help.json`. Исключение — Mock server: там `MockStart` («Which API does your app call?»), справка открывается кнопкой с книгой.
- «Ничего не найдено» и ошибки — `StatusPanel`; загрузка — `SkeletonLoader`.
- Иконка — только `IconSvg` (`src/shared/ui/icon-svg`), никогда символ («→», «✕», «+ New», эмодзи). Новая — путь 24 × 24 в `icons.ts`, одно значение — одно имя. Размер — `size`: `xs`, `sm`, `md`. Следит ESLint-правило `buggregator/no-text-icons` (`eslint-rules/`); если это правда текст, отключи его для строки и напиши причину.
- Списки «название — значение» — `TableBase` / `TableBaseRow`; блоки с заголовком — `EventDetailSection`; поле фильтра — `SearchBar`.
- Время, длительность, размер и счёт слов — только функции `shared/lib/formats` (`clock`, `clockOrDay`, `fromNow`, `formatRelative`, `durationText`, `formatFileSize`, `numberText`, `countOf`), свои в разделе не пиши; фокус в диалоге — `useDialogFocus`.
- Общему компоненту не хватает возможности — добавь ему проп (с тестом) и напиши об этом в PR. Копию в папку нового раздела не делай.

Ревьюер проверяет это правило в каждом PR с новым UI.
