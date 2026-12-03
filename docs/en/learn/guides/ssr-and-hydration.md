---
title: SSR and hydration
description: How to render a Zustand app on the server and hydrate it on the client without sharing state between requests or causing hydration mismatches
nav: 16
---

Server-side rendering (SSR) renders your components into HTML on the server and sends it to the
browser, so users see content before any JavaScript runs. Hydration then attaches React to that
HTML on the client and makes it interactive.

Zustand works with SSR, but three rules apply:

- **Create a store per request.** A module-level store lives as long as the server process, so
  every request (and every user) would share it. Create the store inside the request instead and
  pass it down with React context.
- **Start the client with the server's state.** The first client render must produce the same HTML
  as the server. Send the state the server rendered with to the browser, and create the client
  store from it.
- **Read browser-only data after hydration.** Values from `localStorage`, `window` or the current
  time differ between the server and the client. Apply them after the component has mounted.

This guide builds a small app with [Express](https://expressjs.com) and
[`react-dom/server`](https://react.dev/reference/react-dom/server) that follows these rules. If you
use Next.js, see [Setup with Next.js](./nextjs.md), which applies the same ideas to the framework.

## Set up the project

Install the dependencies. This guide uses [esbuild](https://esbuild.github.io) to bundle the client
code and [tsx](https://tsx.is) to run the server, but any bundler and runtime work:

```bash
npm install zustand react react-dom express
npm install -D typescript @types/react @types/react-dom @types/express esbuild tsx
```

```json title="tsconfig.json"
{
  "compilerOptions": {
    "target": "esnext",
    "module": "esnext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "lib": ["dom", "esnext"],
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "noEmit": true
  },
  "include": ["src"]
}
```

## Create a store factory

Export a function that creates a store, instead of a store. The server calls it once per request
and the client calls it once on load. It uses [`createStore`](../../reference/apis/create-store.md)
from `zustand/vanilla` because the store is passed around through context rather than used as a
global hook.

```ts title="src/counter-store.ts"
import { createStore } from 'zustand/vanilla'

export type CounterState = {
  count: number
}

export type CounterActions = {
  increment: () => void
}

export type CounterStore = CounterState & CounterActions

export const createCounterStore = (initState: CounterState) => {
  return createStore<CounterStore>()((set) => ({
    ...initState,
    increment: () => set((state) => ({ count: state.count + 1 })),
  }))
}
```

`initState` holds only data. Actions are functions, which can't be sent from the server to the
browser, so the factory adds them on both sides.

## Provide the store with context

Create the store once per React tree, in a `useState` initializer, and share it through context.
Components read from it with [`useStore`](../../reference/hooks/use-store.md):

```tsx title="src/counter-store-provider.tsx"
import { createContext, useContext, useState, type ReactNode } from 'react'
import { useStore } from 'zustand'

import { createCounterStore, type CounterState, type CounterStore } from './counter-store'

type CounterStoreApi = ReturnType<typeof createCounterStore>

const CounterStoreContext = createContext<CounterStoreApi | null>(null)

type CounterStoreProviderProps = {
  initState: CounterState
  children: ReactNode
}

export function CounterStoreProvider({ initState, children }: CounterStoreProviderProps) {
  const [store] = useState(() => createCounterStore(initState))
  return <CounterStoreContext.Provider value={store}>{children}</CounterStoreContext.Provider>
}

export function useCounterStore<T>(selector: (state: CounterStore) => T): T {
  const store = useContext(CounterStoreContext)
  if (!store) {
    throw new Error('useCounterStore must be used within CounterStoreProvider')
  }
  return useStore(store, selector)
}
```

Because the server renders a new tree for every request, each request gets its own store.

## Build the app

The app renders the whole document, so both the server and the client render the same component:

```tsx title="src/app.tsx"
import { CounterStoreProvider, useCounterStore } from './counter-store-provider'
import type { CounterState } from './counter-store'

function Counter() {
  const count = useCounterStore((state) => state.count)
  const increment = useCounterStore((state) => state.increment)

  return (
    <button type="button" onClick={increment}>
      Count: {count}
    </button>
  )
}

export function App({ initState }: { initState: CounterState }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Zustand SSR</title>
      </head>
      <body>
        <CounterStoreProvider initState={initState}>
          <Counter />
        </CounterStoreProvider>
      </body>
    </html>
  )
}
```

## Render on the server

For each request, the server works out the initial state (here from the query string; in a real
app, often from a database), renders the app with it, and embeds the same state in the page for the
client. It also serves the client bundle that hydrates the page:

```tsx title="src/server.tsx"
import express from 'express'
import { renderToPipeableStream } from 'react-dom/server'

import { App } from './app'
import type { CounterState } from './counter-store'

const port = Number.parseInt(process.env.PORT || '3000', 10)
const app = express()

// Serve the client bundle built into dist/main.js
app.use(express.static('dist'))

app.get('/', (req, res) => {
  const initState: CounterState = { count: Number(req.query.count) || 0 }

  // Escape `<` so the state can't close the script tag early
  const serializedState = JSON.stringify(initState).replace(/</g, '\\u003c')

  const { pipe } = renderToPipeableStream(<App initState={initState} />, {
    bootstrapScriptContent: `window.__INITIAL_STATE__ = ${serializedState}`,
    bootstrapScripts: ['/main.js'],
    onShellReady() {
      res.setHeader('content-type', 'text/html')
      pipe(res)
    },
    onShellError() {
      res.status(500).send('Something went wrong')
    },
  })
})

app.listen(port, () => {
  console.log(`Server is listening at http://localhost:${port}`)
})
```

## Hydrate on the client

The client reads the state the server embedded and passes it to the same `App`. The client store
starts with exactly the state the server rendered, so the HTML matches:

```tsx title="src/main.tsx"
import { hydrateRoot } from 'react-dom/client'

import { App } from './app'
import type { CounterState } from './counter-store'

declare global {
  interface Window {
    __INITIAL_STATE__: CounterState
  }
}

hydrateRoot(document, <App initState={window.__INITIAL_STATE__} />)
```

## Run it

Bundle the client code, then start the server:

```bash
npx esbuild src/main.tsx --bundle --outfile=dist/main.js
npx tsx src/server.tsx
```

Open `http://localhost:3000/?count=5`. The page arrives with `Count: 5` already in the HTML, and the
button starts counting from 5 once the page has hydrated.

## Avoid hydration mismatches

The tree you pass to `hydrateRoot` must render the same output as it did on the server. React
reports a mismatch with errors such as "Hydration failed because the initial UI does not match what
was rendered on the server". The most common causes are:

- Creating the client store with different state than the server used, for example from defaults
  instead of the embedded state.
- Reading browser-only APIs, such as `localStorage` or `window.matchMedia`, or checking
  `typeof window !== 'undefined'` while rendering.
- Rendering values that change between the two renders, such as `Date.now()` or `Math.random()`.
- Extra whitespace (like newlines) around the React-generated HTML inside the root node.

React recovers from some mismatches, but treat them as bugs: at best they slow the page down, and
at worst event handlers end up attached to the wrong elements. See
[`hydrateRoot`](https://react.dev/reference/react-dom/client/hydrateRoot) for the full list of
caveats.

### Persisted state

The [`persist`](../../reference/middlewares/persist.md) middleware reads from `localStorage`, which
doesn't exist on the server. With a synchronous storage, the client store is hydrated from storage
as soon as it is created, so the first client render shows the persisted state while the server
rendered the initial state. Set `skipHydration` and call `rehydrate()` after mount, as shown in
[Hydration mismatch errors with server-side rendering](../../reference/middlewares/persist.md#hydration-mismatch-errors-with-server-side-rendering).

## See also

- [Setup with Next.js](./nextjs.md): the same per-request store pattern in the Pages Router and App
  Router.
- [Initialize state with props](./initialize-state-with-props.md): more on creating stores from
  props with context.
- [`createStore`](../../reference/apis/create-store.md) and
  [`useStore`](../../reference/hooks/use-store.md): the APIs used in this guide.
