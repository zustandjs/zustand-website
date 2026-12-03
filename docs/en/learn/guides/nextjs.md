---
title: Setup with Next.js
description: How to set up Zustand in Next.js with the App Router and Pages Router, with a store per request or a global store that is never written on the server
---

[Next.js](https://nextjs.org) renders your components on the server and then hydrates them in the
browser. That includes Client Components: a file marked `'use client'` still runs on the server to
produce the initial HTML. Two things follow for Zustand:

- **A module-level store is shared across requests.** A store created with `create` at the top of
  a module lives as long as the server process. If anything writes to it on the server, the next
  request, possibly from another user, sees that state.
- **Server Components can't use the store.** They can't call hooks or read context, and they
  aren't meant to hold state. Read data in Server Components and pass it to Client Components as
  props instead.

There are two ways to set up a store that respect these rules:

| Setup                                                                            | Use it when                                                                                                                    |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| [A store per request, provided with context](#a-store-per-request) (recommended) | The initial state comes from the server (cookies, the user, route params, fetched data), or a store should belong to one route |
| [A global store](#a-global-store)                                                | The initial state is always the same and the store is only updated in the browser                                              |

## A store per request

Create the store inside a React component instead of at the top of a module. The server renders a
new tree for every request, so every request gets its own store. Context passes the store down;
it holds the store itself, not its state, so components still re-render only when the values they
select change.

### Create a store factory

Export a function that creates the store from an initial state. Use
[`createStore`](../../reference/apis/create-store.md) from `zustand/vanilla`, because the store is
passed through context instead of being used as a global hook.

```ts title="src/stores/counter-store.ts"
import { createStore } from 'zustand/vanilla'

export type CounterState = {
  count: number
}

export type CounterActions = {
  decrementCount: () => void
  incrementCount: () => void
}

export type CounterStore = CounterState & CounterActions

export const defaultInitState: CounterState = {
  count: 0,
}

export const createCounterStore = (initState: CounterState = defaultInitState) => {
  return createStore<CounterStore>()((set) => ({
    ...initState,
    decrementCount: () => set((state) => ({ count: state.count - 1 })),
    incrementCount: () => set((state) => ({ count: state.count + 1 })),
  }))
}
```

### Provide the store

The provider creates the store once, in a `useState` initializer, and accepts an optional
`initState`. Components read from the store with [`useStore`](../../reference/hooks/use-store.md)
through a `useCounterStore` hook.

```tsx title="src/providers/counter-store-provider.tsx"
'use client'

import { type ReactNode, createContext, useState, useContext } from 'react'
import { useStore } from 'zustand'

import { type CounterState, type CounterStore, createCounterStore } from '@/stores/counter-store'

export type CounterStoreApi = ReturnType<typeof createCounterStore>

export const CounterStoreContext = createContext<CounterStoreApi | undefined>(undefined)

export interface CounterStoreProviderProps {
  initState?: CounterState
  children: ReactNode
}

export const CounterStoreProvider = ({ initState, children }: CounterStoreProviderProps) => {
  const [store] = useState(() => createCounterStore(initState))
  return <CounterStoreContext.Provider value={store}>{children}</CounterStoreContext.Provider>
}

export const useCounterStore = <T,>(selector: (store: CounterStore) => T): T => {
  const counterStoreContext = useContext(CounterStoreContext)
  if (!counterStoreContext) {
    throw new Error('useCounterStore must be used within CounterStoreProvider')
  }

  return useStore(counterStoreContext, selector)
}
```

> [!NOTE]
> The `useState` initializer runs only on the first render, so the store is created once per
> mount: once per request on the server, and once in the browser. Re-renders of the provider, for
> example when a parent's state changes, keep the same store. Don't create the store with
> `useMemo`: React may discard memoized values and create a new store.

The examples use the `@/*` path alias that `create-next-app` sets up; use relative imports if your
project doesn't have it.

### Use the store in a component

Components that read the store are Client Components:

```tsx title="src/components/counter.tsx"
'use client'

import { useCounterStore } from '@/providers/counter-store-provider'

export const Counter = () => {
  const count = useCounterStore((state) => state.count)
  const incrementCount = useCounterStore((state) => state.incrementCount)
  const decrementCount = useCounterStore((state) => state.decrementCount)

  return (
    <div>
      Count: {count}
      <hr />
      <button type="button" onClick={incrementCount}>
        Increment count
      </button>
      <button type="button" onClick={decrementCount}>
        Decrement count
      </button>
    </div>
  )
}
```

### App Router

To share one store across the whole app, render the provider in the root layout. The layout is a
Server Component; it can render the provider, a Client Component, but not read the store itself.

```tsx title="src/app/layout.tsx"
import type { ReactNode } from 'react'

import { CounterStoreProvider } from '@/providers/counter-store-provider'

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <CounterStoreProvider>{children}</CounterStoreProvider>
      </body>
    </html>
  )
}
```

```tsx title="src/app/page.tsx"
import { Counter } from '@/components/counter'

export default function Home() {
  return <Counter />
}
```

When the initial state comes from the server, load it in a Server Component and pass it to the
provider. Rendering the provider in a page also scopes the store to that route: it's created when
the page mounts and discarded when you navigate away.

```tsx title="src/app/page.tsx"
import { Counter } from '@/components/counter'
import { CounterStoreProvider } from '@/providers/counter-store-provider'

async function getInitialCount() {
  // Read from a database, an API, cookies...
  return 5
}

export default async function Home() {
  const count = await getInitialCount()

  return (
    <CounterStoreProvider initState={{ count }}>
      <Counter />
    </CounterStoreProvider>
  )
}
```

Props passed from a Server Component to a Client Component must be serializable, so pass only
data, never the store or its actions.

### Pages Router

Render the provider in `_app` to share one store across all pages:

```tsx title="src/pages/_app.tsx"
import type { AppProps } from 'next/app'

import { CounterStoreProvider } from '@/providers/counter-store-provider'

export default function App({ Component, pageProps }: AppProps) {
  return (
    <CounterStoreProvider>
      <Component {...pageProps} />
    </CounterStoreProvider>
  )
}
```

```tsx title="src/pages/index.tsx"
import { Counter } from '@/components/counter'

export default function Home() {
  return <Counter />
}
```

To start from server data or to scope the store to one page, render the provider in the page and
pass it the props from `getServerSideProps` or `getStaticProps`:

```tsx title="src/pages/index.tsx"
import type { GetServerSideProps, InferGetServerSidePropsType } from 'next'

import { Counter } from '@/components/counter'
import { CounterStoreProvider } from '@/providers/counter-store-provider'

export const getServerSideProps = (async () => {
  // Read from a database, an API, cookies...
  return { props: { count: 5 } }
}) satisfies GetServerSideProps<{ count: number }>

export default function Home({ count }: InferGetServerSidePropsType<typeof getServerSideProps>) {
  return (
    <CounterStoreProvider initState={{ count }}>
      <Counter />
    </CounterStoreProvider>
  )
}
```

## A global store

A store created with `create` at module level is safe in Next.js as long as nothing writes to it
on the server. Then its state on the server is always the initial state, so there is nothing to
leak between requests. In practice, this means:

- The initial state doesn't depend on the request. It is the same for every user.
- The store is only updated from event handlers and effects, which run only in the browser. Never
  call `setState` or an action while rendering, in a Server Component, or in a route handler.

```ts title="src/stores/use-counter-store.ts"
import { create } from 'zustand'

type CounterStore = {
  count: number
  incrementCount: () => void
}

export const useCounterStore = create<CounterStore>()((set) => ({
  count: 0,
  incrementCount: () => set((state) => ({ count: state.count + 1 })),
}))
```

Marking this module with `'use client'` doesn't make it browser-only: Client Components are also
rendered on the server, and they import the same module there.

If the initial state depends on the request, or a store should be reset when you leave a route,
use [a store per request](#a-store-per-request) instead.

### Prevent writes on the server

The experimental `unstable_ssrSafe` middleware turns the rule above into an error. On the server,
it replaces `set` and `setState` with functions that throw
`Cannot set state of Zustand store in SSR`, so a write during server rendering fails loudly
instead of leaking state. In the browser, the store works as usual.

```ts title="src/stores/use-counter-store.ts"
import { create } from 'zustand'
import { unstable_ssrSafe as ssrSafe } from 'zustand/middleware'

type CounterStore = {
  count: number
  incrementCount: () => void
}

export const useCounterStore = create<CounterStore>()(
  ssrSafe((set) => ({
    count: 0,
    incrementCount: () => set((state) => ({ count: state.count + 1 })),
  })),
)
```

> [!WARNING]
> `unstable_ssrSafe` is experimental, and its name and behavior may change in a minor release.
> Its second argument, `isSSR`, defaults to `typeof window === 'undefined'`.

## Avoid hydration errors

The first render in the browser must match the HTML from the server. With a store per request,
create the browser store from the same `initState` the server used: that's what passing server
data through props does. With either setup, don't read browser-only values such as `localStorage`
or `window` during render. If you use the [`persist`](../../reference/middlewares/persist.md)
middleware, see
[Hydration mismatch errors with server-side rendering](../../reference/middlewares/persist.md#hydration-mismatch-errors-with-server-side-rendering).

For how server rendering and hydration work with Zustand outside of a framework, see
[SSR and hydration](./ssr-and-hydration.md).

## See also

- [SSR and hydration](./ssr-and-hydration.md): the same rules in a plain React server-rendering
  setup.
- [Initialize state with props](./initialize-state-with-props.md): more on creating stores from
  props with context.
- [`createStore`](../../reference/apis/create-store.md) and
  [`useStore`](../../reference/hooks/use-store.md): the APIs used for a store per request.
