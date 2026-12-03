---
title: Calling actions outside a React event handler in pre React 18
description: Wrap Zustand actions called outside React event handlers in unstable_batchedUpdates on React 17 and earlier.
---

Because React handles `setState` synchronously if it's called outside an event handler, updating the state outside an event handler will force React to update the components synchronously. Therefore, there is a risk of encountering the zombie-child effect.
In order to fix this, the action needs to be wrapped in `unstable_batchedUpdates` like so:

```jsx
import { create } from 'zustand'
import { unstable_batchedUpdates } from 'react-dom' // or 'react-native'

const useFishStore = create((set) => ({
  fishes: 0,
  increaseFishes: () => set((prev) => ({ fishes: prev.fishes + 1 })),
}))

const nonReactCallback = () => {
  unstable_batchedUpdates(() => {
    useFishStore.getState().increaseFishes()
  })
}
```

More details: https://github.com/pmndrs/zustand/issues/302

## See also

- [Practice with no store actions](./practice-with-no-store-actions.md): calling actions outside components.
- [`create`](../../reference/apis/create.md): `getState` and `setState`.
