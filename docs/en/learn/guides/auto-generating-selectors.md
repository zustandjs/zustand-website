---
title: Auto-generating selectors
description: Generate typed selector hooks automatically for every property and action in a Zustand store.
---

We recommend using selectors when using either the properties or actions from the store. You can access values from the store like so:

```ts
const bears = useBearStore((state) => state.bears)
```

However, writing these could be tedious. If that is the case for you, you can auto-generate your selectors.

## Create the following function: `createSelectors`

```ts title="src/create-selectors.ts"
import { StoreApi, UseBoundStore } from 'zustand'

type WithSelectors<S> = S extends { getState: () => infer T }
  ? S & { use: { [K in keyof T]: () => T[K] } }
  : never

export const createSelectors = <S extends UseBoundStore<StoreApi<object>>>(_store: S) => {
  const store = _store as WithSelectors<typeof _store>
  store.use = {}
  for (const k of Object.keys(store.getState())) {
    ;(store.use as any)[k] = () => store((s) => s[k as keyof typeof s])
  }

  return store
}
```

If you have a store like this:

```ts title="src/store.ts"
import { create } from 'zustand'

interface BearState {
  bears: number
  increase: (by: number) => void
  increment: () => void
}

export const useBearStoreBase = create<BearState>()((set) => ({
  bears: 0,
  increase: (by) => set((state) => ({ bears: state.bears + by })),
  increment: () => set((state) => ({ bears: state.bears + 1 })),
}))
```

Apply that function to your store:

```ts title="src/use-bear-store.ts"
import { createSelectors } from './create-selectors'
import { useBearStoreBase } from './store'

export const useBearStore = createSelectors(useBearStoreBase)
```

Now the selectors are auto generated and you can access them directly:

```ts
// get the property
const bears = useBearStore.use.bears()

// get the action
const increment = useBearStore.use.increment()
```

## Vanilla Store

If you are using a vanilla store, use the following `createSelectors` function:

```ts title="src/create-selectors.ts"
import { StoreApi, useStore } from 'zustand'

type WithSelectors<S> = S extends { getState: () => infer T }
  ? S & { use: { [K in keyof T]: () => T[K] } }
  : never

export const createSelectors = <S extends StoreApi<object>>(_store: S) => {
  const store = _store as WithSelectors<typeof _store>
  store.use = {}
  for (const k of Object.keys(store.getState())) {
    ;(store.use as any)[k] = () => useStore(_store, (s) => s[k as keyof typeof s])
  }

  return store
}
```

The usage is the same as a React store. If you have a store like this:

```ts title="src/vanilla-store.ts"
import { createStore } from 'zustand'

interface BearState {
  bears: number
  increase: (by: number) => void
  increment: () => void
}

export const store = createStore<BearState>()((set) => ({
  bears: 0,
  increase: (by) => set((state) => ({ bears: state.bears + by })),
  increment: () => set((state) => ({ bears: state.bears + 1 })),
}))
```

Apply that function to your store:

```ts title="src/use-bear-store.ts"
import { createSelectors } from './create-selectors'
import { store } from './vanilla-store'

export const useBearStore = createSelectors(store)
```

Now the selectors are auto generated and you can access them directly:

```ts
// get the property
const bears = useBearStore.use.bears()

// get the action
const increment = useBearStore.use.increment()
```

## Live Demo

For a working example of this, see the [CodeSandbox](https://codesandbox.io/s/zustand-auto-generate-selectors-forked-rl8v5e?file=/src/selectors.ts).

## Third-party Libraries

- [auto-zustand-selectors-hook](https://github.com/Albert-Gao/auto-zustand-selectors-hook)
- [react-hooks-global-state](https://github.com/dai-shi/react-hooks-global-state)
- [zustood](https://github.com/udecode/zustood)
- [@davstack/store](https://github.com/DawidWraga/davstack)

## See also

- [Prevent re-renders with useShallow](./prevent-rerenders-with-use-shallow.md): selecting several values at once.
- [`create`](../../reference/apis/create.md): the API the selectors wrap.
- [Advanced TypeScript guide](./advanced-typescript.md#bounded-usestore-hook-for-vanilla-stores): a typed hook for vanilla stores.
