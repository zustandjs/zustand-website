---
title: How to reset state
description: Reset a Zustand store, or several stores at once, back to their initial state.
---

The following pattern can be used to reset the state to its initial value.

```ts
import { create } from 'zustand'

type State = {
  bears: number
}

type Actions = {
  addBear: () => void
  reset: () => void
}

const useSomeStore = create<State & Actions>()((set, get, store) => ({
  bears: 0,
  addBear: () => set((state) => ({ bears: state.bears + 1 })),
  reset: () => {
    set(store.getInitialState(), true)
  },
}))
```

The second argument replaces the current state, so fields added after initialization are removed. The initial state includes the store’s actions.

Resetting multiple stores at once:

```ts
import type { StateCreator } from 'zustand'
import { create as actualCreate } from 'zustand'

const storeResetFns = new Set<() => void>()

const resetAllStores = () => {
  storeResetFns.forEach((resetFn) => {
    resetFn()
  })
}

export const create = (<T>() => {
  return (stateCreator: StateCreator<T>) => {
    const store = actualCreate(stateCreator)
    storeResetFns.add(() => {
      store.setState(store.getInitialState(), true)
    })
    return store
  }
}) as typeof actualCreate
```

## Demo

- Basic: https://stackblitz.com/edit/zustand-how-to-reset-state-basic
- Advanced: https://stackblitz.com/edit/zustand-how-to-reset-state-advanced

## See also

- [Immutable state and merging](./immutable-state-and-merging.md): the `replace` flag of `set`.
- [Testing](./testing.md): resetting every store between tests.
- [Slices pattern](./slices-pattern.md): combining slices into one store.
