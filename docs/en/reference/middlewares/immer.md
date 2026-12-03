---
title: immer
description: How to perform immutable updates in a store without boilerplate code
nav: 31
---

# immer

`immer` middleware lets you perform immutable updates.

> [!WARNING]
> In order to use `immer` from `zustand/middleware/immer` you need to install
> the `immer` library.

```js
const nextStateCreatorFn = immer(stateCreatorFn)
```

This page is the API reference for `immer`. For installation and more examples, see the
[Immer middleware guide](../integrations/immer-middleware.md).

- [Types](#types)
  - [Signature](#signature)
  - [Mutator](#mutator)
- [Reference](#reference)
- [Usage](#usage)
  - [Updating state without boilerplate code](#updating-state-without-boilerplate-code)
- [Troubleshooting](#troubleshooting)
  - [Error: An immer producer returned a new value and modified its draft](#error-an-immer-producer-returned-a-new-value-and-modified-its-draft)
  - [Error: The plugin for 'MapSet' has not been loaded into Immer](#error-the-plugin-for-mapset-has-not-been-loaded-into-immer)
  - [Subscribers aren't called after updating a class instance](#subscribers-arent-called-after-updating-a-class-instance)
  - [Error: Cannot add property, object is not extensible](#error-cannot-add-property-object-is-not-extensible)

## Types

### Signature

```ts nocheck
immer<T>(stateCreatorFn: StateCreator<T, [], []>): StateCreator<T, [['zustand/immer', never]], []>
```

### Mutator

```ts nocheck
;['zustand/immer', never]
```

## Reference

### `immer(stateCreatorFn)`

#### Parameters

- `stateCreatorFn`: A function that takes `set` function, `get` function and `store` as arguments.
  Usually, you will return an object with the methods you want to expose.

#### Returns

`immer` returns a state creator function. In that state creator, and on the resulting store,
`set`/`setState` accept an updater function that receives an Immer
[draft](https://immerjs.github.io/immer/produce) of the state. Mutate the draft and don't return
anything; Immer produces the next immutable state from your changes:

```ts nocheck
set(nextStateOrUpdater: T | Partial<T> | ((state: Draft<T>) => void), shouldReplace?: false)
set(nextStateOrUpdater: T | ((state: Draft<T>) => void), shouldReplace: true)
```

Updater functions are passed to Immer's `produce`. Plain objects are passed to `set` as they are,
so they are merged into the state just like without `immer`.

## Usage

### Updating state without boilerplate code

In the next example, we're going to update the `person` object. Since it's a nested object, we need
to create a copy of the entire object before making the update.

```ts
import { createStore } from 'zustand/vanilla'

type PersonStoreState = {
  person: { firstName: string; lastName: string; email: string }
}

type PersonStoreActions = {
  setPerson: (
    nextPerson:
      | PersonStoreState['person']
      | ((person: PersonStoreState['person']) => PersonStoreState['person']),
  ) => void
}

type PersonStore = PersonStoreState & PersonStoreActions

const personStore = createStore<PersonStore>()((set) => ({
  person: {
    firstName: 'Barbara',
    lastName: 'Hepworth',
    email: 'bhepworth@sculpture.com',
  },
  setPerson: (nextPerson) =>
    set((state) => ({
      person: typeof nextPerson === 'function' ? nextPerson(state.person) : nextPerson,
    })),
}))

const $firstNameInput = document.getElementById('first-name') as HTMLInputElement
const $lastNameInput = document.getElementById('last-name') as HTMLInputElement
const $emailInput = document.getElementById('email') as HTMLInputElement
const $result = document.getElementById('result') as HTMLDivElement

function handleFirstNameChange(event: Event) {
  personStore.getState().setPerson((person) => ({
    ...person,
    firstName: (event.target as any).value,
  }))
}

function handleLastNameChange(event: Event) {
  personStore.getState().setPerson((person) => ({
    ...person,
    lastName: (event.target as any).value,
  }))
}

function handleEmailChange(event: Event) {
  personStore.getState().setPerson((person) => ({
    ...person,
    email: (event.target as any).value,
  }))
}

$firstNameInput.addEventListener('input', handleFirstNameChange)
$lastNameInput.addEventListener('input', handleLastNameChange)
$emailInput.addEventListener('input', handleEmailChange)

const render: Parameters<typeof personStore.subscribe>[0] = (state) => {
  $firstNameInput.value = state.person.firstName
  $lastNameInput.value = state.person.lastName
  $emailInput.value = state.person.email

  $result.innerHTML = `${state.person.firstName} ${state.person.lastName} (${state.person.email})`
}

render(personStore.getInitialState(), personStore.getInitialState())

personStore.subscribe(render)
```

Here's the `html` code:

```html
<label style="display: block">
  First name:
  <input id="first-name" />
</label>
<label style="display: block">
  Last name:
  <input id="last-name" />
</label>
<label style="display: block">
  Email:
  <input id="email" />
</label>
<p id="result"></p>
```

To avoid manually copying the entire object before making updates, we'll use the `immer`
middleware.

```ts
import { createStore } from 'zustand/vanilla'
import { immer } from 'zustand/middleware/immer'

type PersonStoreState = {
  person: { firstName: string; lastName: string; email: string }
}

type PersonStoreActions = {
  setPerson: (
    nextPerson: PersonStoreState['person'] | ((person: PersonStoreState['person']) => void),
  ) => void
}

type PersonStore = PersonStoreState & PersonStoreActions

const personStore = createStore<PersonStore>()(
  immer((set) => ({
    person: {
      firstName: 'Barbara',
      lastName: 'Hepworth',
      email: 'bhepworth@sculpture.com',
    },
    setPerson: (nextPerson) =>
      set((state) => {
        if (typeof nextPerson === 'function') {
          nextPerson(state.person)
        } else {
          state.person = nextPerson
        }
      }),
  })),
)

const $firstNameInput = document.getElementById('first-name') as HTMLInputElement
const $lastNameInput = document.getElementById('last-name') as HTMLInputElement
const $emailInput = document.getElementById('email') as HTMLInputElement
const $result = document.getElementById('result') as HTMLDivElement

function handleFirstNameChange(event: Event) {
  personStore.getState().setPerson((person) => {
    person.firstName = (event.target as any).value
  })
}

function handleLastNameChange(event: Event) {
  personStore.getState().setPerson((person) => {
    person.lastName = (event.target as any).value
  })
}

function handleEmailChange(event: Event) {
  personStore.getState().setPerson((person) => {
    person.email = (event.target as any).value
  })
}

$firstNameInput.addEventListener('input', handleFirstNameChange)
$lastNameInput.addEventListener('input', handleLastNameChange)
$emailInput.addEventListener('input', handleEmailChange)

const render: Parameters<typeof personStore.subscribe>[0] = (state) => {
  $firstNameInput.value = state.person.firstName
  $lastNameInput.value = state.person.lastName
  $emailInput.value = state.person.email

  $result.innerHTML = `${state.person.firstName} ${state.person.lastName} (${state.person.email})`
}

render(personStore.getInitialState(), personStore.getInitialState())

personStore.subscribe(render)
```

## Troubleshooting

### Error: An immer producer returned a new value and modified its draft

The full message is "[Immer] An immer producer returned a new value _and_ modified its draft.
Either return a new value _or_ modify the draft."

An arrow function without braces returns the value of its expression. Here, the updater both
changes the draft (`state.count++`) and returns a number. TypeScript doesn't catch this, because a
function that returns a value is assignable to one that returns `void`:

```ts nocheck
// Wrong: Returns the result of `state.count++`
set((state) => state.count++)
```

Wrap the body in braces so the updater returns `undefined`:

```ts
import { createStore } from 'zustand/vanilla'
import { immer } from 'zustand/middleware/immer'

type CounterStore = {
  count: number
  increment: () => void
}

export const counterStore = createStore<CounterStore>()(
  immer((set) => ({
    count: 0,
    increment: () =>
      set((state) => {
        state.count++
      }),
  })),
)
```

See also [Immer's pitfalls](https://immerjs.github.io/immer/pitfalls).

### Error: The plugin for 'MapSet' has not been loaded into Immer

The full message is "[Immer] The plugin for 'MapSet' has not been loaded into Immer. To enable the
plugin, import and call `enableMapSet()` when initializing your application."

Immer only supports drafting `Map` and `Set` once you enable its
[MapSet plugin](https://immerjs.github.io/immer/map-set). Call `enableMapSet()` once, before the
first update, for example where you create the store:

```ts
import { enableMapSet } from 'immer'
import { createStore } from 'zustand/vanilla'
import { immer } from 'zustand/middleware/immer'

enableMapSet()

type SelectionStore = {
  selectedIds: Set<string>
  toggle: (id: string) => void
}

export const selectionStore = createStore<SelectionStore>()(
  immer((set) => ({
    selectedIds: new Set<string>(),
    toggle: (id) =>
      set((state) => {
        if (state.selectedIds.has(id)) {
          state.selectedIds.delete(id)
        } else {
          state.selectedIds.add(id)
        }
      }),
  })),
)
```

### Subscribers aren't called after updating a class instance

Immer only drafts plain objects, arrays, `Map`s and `Set`s (see
[Immer's complex objects](https://immerjs.github.io/immer/complex-objects)). An instance of your
own class is not drafted: the updater mutates the real object in the current state, Immer sees no
changes and returns the same state, and Zustand skips calling the subscribers because the state
didn't change. Components don't re-render, even though the value has changed.

Mark the class as draftable with `[immerable] = true`:

```ts
import { immerable } from 'immer'
import { createStore } from 'zustand/vanilla'
import { immer } from 'zustand/middleware/immer'

class User {
  [immerable] = true

  constructor(public name: string) {}
}

type UserStore = {
  user: User
  rename: (name: string) => void
}

export const userStore = createStore<UserStore>()(
  immer((set) => ({
    user: new User('Barbara'),
    rename: (name) =>
      set((state) => {
        state.user.name = name
      }),
  })),
)

userStore.subscribe((state) => console.log(state.user.name)) // logs after `rename`
```

### Error: Cannot add property, object is not extensible

You may also see "Cannot assign to read only property". Immer freezes the state it produces, so
after the first update through `set`, the objects in your state are read-only. Mutating them
directly, for example through `get()` or `getState()`, throws:

```ts nocheck
// Wrong: Mutates the frozen state outside of `set`
get().todos.push(todo)
```

Make every change inside a `set` updater, on the draft:

```ts
import { createStore } from 'zustand/vanilla'
import { immer } from 'zustand/middleware/immer'

type Todo = { title: string; done: boolean }

type TodoStore = {
  todos: Todo[]
  addTodo: (todo: Todo) => void
}

export const todoStore = createStore<TodoStore>()(
  immer((set) => ({
    todos: [],
    addTodo: (todo) =>
      set((state) => {
        state.todos.push(todo)
      }),
  })),
)
```
