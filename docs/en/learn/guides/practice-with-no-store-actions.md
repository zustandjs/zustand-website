---
title: Practice with no store actions
description: Define Zustand actions at module level with setState instead of colocating them inside the store.
---

The recommended usage is to colocate actions and states within the store (let your actions be located together with your state).

For example:

```js
import { create } from 'zustand'

export const useBoundStore = create((set) => ({
  count: 0,
  text: 'hello',
  inc: () => set((state) => ({ count: state.count + 1 })),
  setText: (text) => set({ text }),
}))
```

This creates a self-contained store with data and actions together.

---

An alternative approach is to define actions at module level, external to the store.

```js
import { create } from 'zustand'

export const useBoundStore = create(() => ({
  count: 0,
  text: 'hello',
}))

export const inc = () => useBoundStore.setState((state) => ({ count: state.count + 1 }))

export const setText = (text) => useBoundStore.setState({ text })
```

This has a few advantages:

- It doesn't require a hook to call an action;
- It facilitates code splitting.

While this pattern doesn't offer any downsides, some may prefer colocating due to its encapsulated nature.

## See also

- [Flux-inspired practice](./flux-inspired-practice.md): the recommended patterns, with actions in the store.
- [`create`](../../reference/apis/create.md): `getState`, `setState` and `subscribe`.
