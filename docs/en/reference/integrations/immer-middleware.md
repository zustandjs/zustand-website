---
title: Immer middleware
description: How to use the Immer middleware to write simpler immutable state updates in Zustand
nav: 35
---

The [Immer](https://github.com/immerjs/immer) middleware enables you
to use immutable state in a more convenient way.
Also, with Immer, you can simplify handling
immutable data structures in Zustand.

This guide shows how to set it up and use it. For the signature and the exact type of `set` with
Immer, see the [`immer` reference](../middlewares/immer.md).

## Installation

In order to use the Immer middleware in Zustand,
you will need to install Immer as a direct dependency.

```bash
npm install immer
```

## Usage

(Notice the extra parentheses after the type parameter as mentioned in the [Advanced TypeScript guide](../../learn/guides/advanced-typescript.md)).

Updating simple states

```ts
import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'

type State = {
  count: number
}

type Actions = {
  increment: (qty: number) => void
  decrement: (qty: number) => void
}

export const useCountStore = create<State & Actions>()(
  immer((set) => ({
    count: 0,
    increment: (qty: number) =>
      set((state) => {
        state.count += qty
      }),
    decrement: (qty: number) =>
      set((state) => {
        state.count -= qty
      }),
  })),
)
```

Updating complex states

```ts
import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'

interface Todo {
  id: string
  title: string
  done: boolean
}

type State = {
  todos: Record<string, Todo>
}

type Actions = {
  toggleTodo: (todoId: string) => void
}

export const useTodoStore = create<State & Actions>()(
  immer((set) => ({
    todos: {
      '82471c5f-4207-4b1d-abcb-b98547e01a3e': {
        id: '82471c5f-4207-4b1d-abcb-b98547e01a3e',
        title: 'Learn Zustand',
        done: false,
      },
      '354ee16c-bfdd-44d3-afa9-e93679bda367': {
        id: '354ee16c-bfdd-44d3-afa9-e93679bda367',
        title: 'Learn Jotai',
        done: false,
      },
      '771c85c5-46ea-4a11-8fed-36cc2c7be344': {
        id: '771c85c5-46ea-4a11-8fed-36cc2c7be344',
        title: 'Learn Valtio',
        done: false,
      },
      '363a4bac-083f-47f7-a0a2-aeeee153a99c': {
        id: '363a4bac-083f-47f7-a0a2-aeeee153a99c',
        title: 'Learn Signals',
        done: false,
      },
    },
    toggleTodo: (todoId: string) =>
      set((state) => {
        state.todos[todoId].done = !state.todos[todoId].done
      }),
  })),
)
```

## Common problems

When using Zustand with Immer, make sure you follow
[the rules of Immer](https://immerjs.github.io/immer/pitfalls). The most common problems, with
their fixes, are covered in the reference's Troubleshooting section:

- [An updater both returns a value and mutates the draft](../middlewares/immer.md#error-an-immer-producer-returned-a-new-value-and-modified-its-draft)
- [Using `Map` or `Set` in the state requires `enableMapSet()`](../middlewares/immer.md#error-the-plugin-for-mapset-has-not-been-loaded-into-immer)
- [Subscriptions aren't called after updating a class instance](../middlewares/immer.md#subscribers-arent-called-after-updating-a-class-instance)
  (add `[immerable] = true` to the class)
- [Mutating state outside of `set` throws because the state is frozen](../middlewares/immer.md#error-cannot-add-property-object-is-not-extensible)

## Demos

- Basic: https://stackblitz.com/edit/vitejs-vite-3sgc4ejy
- Advanced: https://stackblitz.com/edit/vitejs-vite-jxxtuyj3
