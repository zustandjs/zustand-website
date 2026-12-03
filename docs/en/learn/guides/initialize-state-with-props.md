---
title: Initialize state with props
description: How to initialize a Zustand store with props using a vanilla store and React context
---

In cases where [dependency injection](https://en.wikipedia.org/wiki/Dependency_injection) is needed, such as when a store should be initialized with props from a component, the recommended approach is to use a vanilla store with React context.

## Store creator with `createStore`

```ts title="src/bear-store.ts"
import { createStore } from 'zustand'

export interface BearProps {
  bears: number
}

export interface BearState extends BearProps {
  addBear: () => void
}

export type BearStore = ReturnType<typeof createBearStore>

export const createBearStore = (initProps?: Partial<BearProps>) => {
  const DEFAULT_PROPS: BearProps = {
    bears: 0,
  }
  return createStore<BearState>()((set) => ({
    ...DEFAULT_PROPS,
    ...initProps,
    addBear: () => set((state) => ({ bears: state.bears + 1 })),
  }))
}
```

## Creating a context with `React.createContext`

```ts title="src/bear-context.ts"
import { createContext } from 'react'
import type { BearStore } from './bear-store'

export const BearContext = createContext<BearStore | null>(null)
```

## Basic component usage

```tsx title="src/app.tsx"
// Provider implementation
import { useState } from 'react'
import { createBearStore } from './bear-store'
import { BearContext } from './bear-context'
import { BasicConsumer } from './basic-consumer'

export function App() {
  const [store] = useState(() => createBearStore())
  return (
    <BearContext.Provider value={store}>
      <BasicConsumer />
    </BearContext.Provider>
  )
}
```

```tsx title="src/basic-consumer.tsx"
// Consumer component
import { useContext } from 'react'
import { useStore } from 'zustand'
import { BearContext } from './bear-context'

export function BasicConsumer() {
  const store = useContext(BearContext)
  if (!store) throw new Error('Missing BearContext.Provider in the tree')

  const bears = useStore(store, (s) => s.bears)
  const addBear = useStore(store, (s) => s.addBear)

  return (
    <>
      <div>{bears} Bears.</div>
      <button onClick={addBear}>Add bear</button>
    </>
  )
}
```

## Common patterns

### Wrapping the context provider

```tsx title="src/bear-provider.tsx"
// Provider wrapper
import { useState, type PropsWithChildren } from 'react'
import { createBearStore, type BearProps } from './bear-store'
import { BearContext } from './bear-context'

type BearProviderProps = PropsWithChildren<BearProps>

export function BearProvider({ children, ...props }: BearProviderProps) {
  const [store] = useState(() => createBearStore(props))
  return <BearContext.Provider value={store}>{children}</BearContext.Provider>
}
```

### Extracting context logic into a custom hook

```ts title="src/use-bear-context.ts"
// Mimic the hook returned by `create`
import { useContext } from 'react'
import { useStore } from 'zustand'
import type { BearState } from './bear-store'
import { BearContext } from './bear-context'

export function useBearContext<T>(selector: (state: BearState) => T): T {
  const store = useContext(BearContext)
  if (!store) throw new Error('Missing BearContext.Provider in the tree')
  return useStore(store, selector)
}
```

```tsx title="src/common-consumer.tsx"
// Consumer usage of the custom hook
import { useBearContext } from './use-bear-context'

export function CommonConsumer() {
  const bears = useBearContext((s) => s.bears)
  const addBear = useBearContext((s) => s.addBear)
  return (
    <>
      <div>{bears} Bears.</div>
      <button onClick={addBear}>Add bear</button>
    </>
  )
}
```

### Optionally use memoized selector for stable outputs

```tsx title="src/common-consumer.tsx"
import { useShallow } from 'zustand/react/shallow'
import { useBearContext } from './use-bear-context'

const meals = ['Salmon', 'Berries', 'Nuts']

export function CommonConsumer() {
  const bearMealsOrder = useBearContext(
    useShallow((s) =>
      Array.from({ length: s.bears }).map((_, index) => meals.at(index % meals.length)),
    ),
  )
  return (
    <>
      Order:
      <ul>
        {bearMealsOrder.map((meal, index) => (
          <li key={index}>{meal}</li>
        ))}
      </ul>
    </>
  )
}
```

### Optionally allow using a custom equality function

```ts title="src/use-bear-context.ts"
// Allow custom equality function by using useStoreWithEqualityFn instead of useStore
import { useContext } from 'react'
import { useStoreWithEqualityFn } from 'zustand/traditional'
import type { BearState } from './bear-store'
import { BearContext } from './bear-context'

export function useBearContext<T>(
  selector: (state: BearState) => T,
  equalityFn?: (left: T, right: T) => boolean,
): T {
  const store = useContext(BearContext)
  if (!store) throw new Error('Missing BearContext.Provider in the tree')
  return useStoreWithEqualityFn(store, selector, equalityFn)
}
```

### Complete example

```tsx title="src/app.tsx"
// Provider wrapper & custom hook consumer
import { BearProvider } from './bear-provider'
import { CommonConsumer } from './common-consumer'

export function App() {
  return (
    <BearProvider bears={2}>
      <CommonConsumer />
    </BearProvider>
  )
}
```

## See also

- [Setup with Next.js](./nextjs.md): a store per request in the App Router and Pages Router.
- [SSR and hydration](./ssr-and-hydration.md): the same pattern with server rendering.
- [`createStore`](../../reference/apis/create-store.md) and [`useStore`](../../reference/hooks/use-store.md): the APIs used in this guide.
