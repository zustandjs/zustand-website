---
title: Persisting store data
description: How to persist Zustand state to localStorage, AsyncStorage, IndexedDB, or custom storage with the persist middleware
nav: 34
---

The `persist` middleware enables you to store your Zustand state in a storage (e.g.,
`localStorage`, `AsyncStorage`, `IndexedDB`, etc.), thus persisting its data.

This guide walks through common persistence tasks. Every option and method is documented in the
[`persist` reference](../middlewares/persist.md).

Note that this middleware supports both synchronous storages, like `localStorage`, and
asynchronous storages, like `AsyncStorage`, but using an asynchronous storage does come with a
cost. See [Hydration and asynchronous storages](#hydration-and-asynchronous-storages) for more
details.

## Simple example

Wrap your state creator with `persist` and give it a unique [`name`](../middlewares/persist.md#name):
the key your state is stored under.

```ts
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

type BearStore = {
  bears: number
  addABear: () => void
}

export const useBearStore = create<BearStore>()(
  persist(
    (set, get) => ({
      bears: 0,
      addABear: () => set({ bears: get().bears + 1 }),
    }),
    {
      name: 'food-storage', // name of the item in the storage (must be unique)
      storage: createJSONStorage(() => sessionStorage), // (optional) by default, 'localStorage' is used
    },
  ),
)
```

Basic TypeScript usage doesn't require anything special except for writing `create<State>()(...)`
instead of `create(...)` (see the [Advanced TypeScript guide](../../learn/guides/advanced-typescript.md)).

## Common tasks

| I want to...                                           | Use                                                                                               |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| Store only some fields                                 | [`partialize`](../middlewares/persist.md#partialize)                                              |
| Rename or reshape persisted fields without losing data | [`version`](../middlewares/persist.md#version) and [`migrate`](../middlewares/persist.md#migrate) |
| Keep nested defaults when hydrating                    | [`merge`](../middlewares/persist.md#merge)                                                        |
| Run code before or after hydration                     | [`onRehydrateStorage`](../middlewares/persist.md#onrehydratestorage)                              |
| Decide when hydration happens                          | [`skipHydration`](../middlewares/persist.md#skiphydration) and `rehydrate()`                      |
| Clear the stored value, or change the key or storage   | [Persist API](../middlewares/persist.md#persist-api)                                              |
| Customize JSON serialization                           | [`createJSONStorage`](../middlewares/persist.md#createjsonstorage)                                |

## Use another storage engine

By default, `persist` uses `localStorage`. Use
[`createJSONStorage`](../middlewares/persist.md#createjsonstorage) to plug in any engine that has
`getItem`, `setItem` and `removeItem`, such as `sessionStorage` (see the simple example above) or
React Native's `AsyncStorage`:

```ts
import AsyncStorage from '@react-native-async-storage/async-storage'
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

type BearStore = {
  bears: number
  addABear: () => void
}

export const useBearStore = create<BearStore>()(
  persist(
    (set, get) => ({
      bears: 0,
      addABear: () => set({ bears: get().bears + 1 }),
    }),
    {
      name: 'food-storage',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
)
```

### How can I use a custom storage engine

If the storage you want to use does not match the expected API, you can create your own
[`StateStorage`](../middlewares/persist.md#storage-types). For example, with IndexedDB through
`idb-keyval`:

```ts
import { create } from 'zustand'
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware'
import { get, set, del } from 'idb-keyval' // can use anything: IndexedDB, Ionic Storage, etc.

// Custom storage object
const storage: StateStorage = {
  getItem: async (name: string): Promise<string | null> => {
    console.log(name, 'has been retrieved')
    return (await get(name)) || null
  },
  setItem: async (name: string, value: string): Promise<void> => {
    console.log(name, 'with value', value, 'has been saved')
    await set(name, value)
  },
  removeItem: async (name: string): Promise<void> => {
    console.log(name, 'has been deleted')
    await del(name)
  },
}

type BearStore = {
  bears: number
  addABear: () => void
}

export const useBearStore = create<BearStore>()(
  persist(
    (set, get) => ({
      bears: 0,
      addABear: () => set({ bears: get().bears + 1 }),
    }),
    {
      name: 'food-storage', // unique name
      storage: createJSONStorage(() => storage),
    },
  ),
)
```

For a synchronous custom storage that keeps state in the URL, see
[Persisting a state with custom storage](../middlewares/persist.md#persisting-a-state-with-custom-storage).

## Persist Maps, Sets, Dates and other non-JSON types

`createJSONStorage` serializes with `JSON.stringify`, which doesn't support types such as `Map`,
`Set`, `Date` or `RegExp`. You have three options:

- Convert them with the `replacer` and `reviver` options of `createJSONStorage`, as shown in
  [Troubleshooting](../middlewares/persist.md#map-set-or-date-values-come-back-as-empty-objects-or-strings-after-a-reload).
- Use a library that serializes data along with its type.
- Write your own [`PersistStorage`](../middlewares/persist.md#storage-types) that converts specific
  fields.

For example, [superjson](https://github.com/blitz-js/superjson) can serialize data along with its
type, allowing the data to be parsed back to its original type upon deserialization:

```ts
import superjson from 'superjson' // can use anything: serialize-javascript, devalue, etc.
import { create } from 'zustand'
import { persist, type PersistStorage } from 'zustand/middleware'

interface BearState {
  bear: Map<string, string>
  fish: Set<string>
  time: Date
  query: RegExp
}

const storage: PersistStorage<BearState> = {
  getItem: (name) => {
    const str = localStorage.getItem(name)
    if (!str) return null
    return superjson.parse(str)
  },
  setItem: (name, value) => {
    localStorage.setItem(name, superjson.stringify(value))
  },
  removeItem: (name) => localStorage.removeItem(name),
}

const initialState: BearState = {
  bear: new Map(),
  fish: new Set(),
  time: new Date(),
  query: new RegExp(''),
}

export const useBearStore = create<BearState>()(
  persist(
    () => ({
      ...initialState,
      // ...
    }),
    {
      name: 'food-storage',
      storage,
    },
  ),
)
```

Or, to convert a single field by hand, say a `Map` of `transactions`, turn it into an array when
writing and back into a `Map` when reading:

```ts
import { create } from 'zustand'
import { persist, type PersistStorage, type StorageValue } from 'zustand/middleware'

type Transaction = { amount: number }

interface BearState {
  transactions: Map<string, Transaction>
}

const storage: PersistStorage<BearState> = {
  getItem: (name) => {
    const str = localStorage.getItem(name)
    if (!str) return null
    const existingValue = JSON.parse(str)
    return {
      ...existingValue,
      state: {
        ...existingValue.state,
        transactions: new Map(existingValue.state.transactions),
      },
    }
  },
  setItem: (name, newValue: StorageValue<BearState>) => {
    // functions cannot be JSON encoded
    const str = JSON.stringify({
      ...newValue,
      state: {
        ...newValue.state,
        transactions: Array.from(newValue.state.transactions.entries()),
      },
    })
    localStorage.setItem(name, str)
  },
  removeItem: (name) => localStorage.removeItem(name),
}

export const useBearStore = create<BearState>()(
  persist(() => ({ transactions: new Map<string, Transaction>() }), {
    name: 'transactions-storage',
    storage,
  }),
)
```

## Hydration and asynchronous storages

To explain what the "cost" of asynchronous storages is, you need to understand what hydration is.

In a nutshell, hydration is a process of retrieving persisted state from the storage and merging
it with the current state.

The `persist` middleware does two kinds of hydration: synchronous and asynchronous. If the given
storage is synchronous (e.g., `localStorage`), hydration will be done synchronously. On the other
hand, if the given storage is asynchronous (e.g., `AsyncStorage`), hydration will be done
asynchronously.

But what's the catch? With synchronous hydration, the Zustand store will already have been
hydrated at its creation. In contrast, with asynchronous hydration, the Zustand store will be
hydrated later on, in a microtask.

Why does it matter? Asynchronous hydration can cause some unexpected behaviors. For instance, if
you use Zustand in a React app, the store will **not** be hydrated at the initial render. In cases
where your app depends on the persisted value at page load, you might want to wait until the store
has been hydrated before showing anything. For example, your app might think the user is not
logged in because it's the default, but in reality the store has not been hydrated yet.

### How can I check if my store has been hydrated

Use [`hasHydrated`, `onHydrate` and `onFinishHydration`](../middlewares/persist.md#persist-api),
or set a flag from [`onRehydrateStorage`](../middlewares/persist.md#onrehydratestorage). Both
approaches, with complete examples, are in
[Troubleshooting](../middlewares/persist.md#the-ui-shows-the-default-state-first-then-jumps-to-the-persisted-state).

## Usage in Next.js

Next.js uses server-side rendering, and it will compare the rendered component on the server with
the one rendered on client. But since you are using data from the browser to change your
component, the two renders will differ and Next.js will throw a warning at you.

The errors usually are:

- Text content does not match server-rendered HTML
- Hydration failed because the initial UI does not match what was rendered on the server
- There was an error while hydrating. Because the error happened outside of a Suspense boundary,
  the entire root will switch to client rendering

One fix is to [skip the automatic hydration and rehydrate after mount](../middlewares/persist.md#hydration-mismatch-errors-with-server-side-rendering).
Another is a custom hook that makes your components wait a render before using persisted data.

Create a file with the following:

```ts title="src/hooks/use-store.ts"
import { useState, useEffect } from 'react'

const useStore = <T, F>(
  store: (callback: (state: T) => unknown) => unknown,
  callback: (state: T) => F,
) => {
  const result = store(callback) as F
  const [data, setData] = useState<F>()

  useEffect(() => {
    setData(result)
  }, [result])

  return data
}

export default useStore
```

The store itself does not need any change:

```ts title="src/stores/use-bear-store.ts"
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

type BearStore = {
  bears: number
  addABear: () => void
}

export const useBearStore = create<BearStore>()(
  persist(
    (set, get) => ({
      bears: 0,
      addABear: () => set({ bears: get().bears + 1 }),
    }),
    {
      name: 'food-storage',
    },
  ),
)
```

Now in your components, you will use the hook a little bit differently. The value is `undefined`
during the first render:

```tsx title="src/components/bear-counter.tsx"
import useStore from '../hooks/use-store'
import { useBearStore } from '../stores/use-bear-store'

export function BearCounter() {
  const bears = useStore(useBearStore, (state) => state.bears)

  return <p>{bears ?? 0} bears</p>
}
```

Credits: [This reply to an issue](https://github.com/pmndrs/zustand/issues/938#issuecomment-1481801942),
which points to [this blog post](https://dev.to/abdulsamad/how-to-use-zustands-persist-middleware-in-nextjs-4lb5).

## Rehydrate on storage events

When the same app is open in several tabs, a tab doesn't see what another tab writes to
`localStorage`. Listen to the browser's `storage` event and call
[`rehydrate()`](../middlewares/persist.md#persist-api) when your key changes:

```ts
import { create, type Mutate, type StoreApi } from 'zustand'
import { persist } from 'zustand/middleware'

type StoreWithPersist<T, U> = Mutate<StoreApi<T>, [['zustand/persist', U]]>

export const withStorageDOMEvents = <T, U>(store: StoreWithPersist<T, U>) => {
  const storageEventCallback = (e: StorageEvent) => {
    if (e.key === store.persist.getOptions().name && e.newValue) {
      void store.persist.rehydrate()
    }
  }

  window.addEventListener('storage', storageEventCallback)

  return () => {
    window.removeEventListener('storage', storageEventCallback)
  }
}

type BearStore = {
  bears: number
  addABear: () => void
}

export const useBearStore = create<BearStore>()(
  persist(
    (set, get) => ({
      bears: 0,
      addABear: () => set({ bears: get().bears + 1 }),
    }),
    { name: 'food-storage' },
  ),
)

withStorageDOMEvents(useBearStore)
```
