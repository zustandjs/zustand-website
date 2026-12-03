---
title: Prevent re-renders with useShallow
description: Use useShallow to avoid re-renders when a selector returns a new but shallowly equal value.
---

When you need to subscribe to a computed state from a store, the recommended way is to
use a selector.

The computed selector will cause a re-render if the output has changed according to [Object.is](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/is),.

In this case you might want to use `useShallow` to avoid a re-render if the computed value is always shallow
equal to the previous one.

## Example

We have a store that associates to each bear a meal and we want to render their names.

```jsx
import { create } from 'zustand'

const useMeals = create(() => ({
  papaBear: 'large porridge-pot',
  mamaBear: 'middle-size porridge pot',
  littleBear: 'A little, small, wee pot',
}))

export const BearNames = () => {
  const names = useMeals((state) => Object.keys(state))

  return <div>{names.join(', ')}</div>
}
```

Now papa bear wants a pizza instead:

```js
useMeals.setState({
  papaBear: 'a large pizza',
})
```

This change causes `BearNames` to re-render even though the actual output of `names` has not changed according to shallow equal.

We can fix that using `useShallow`!

```jsx
import { create } from 'zustand'
import { useShallow } from 'zustand/react/shallow'

const useMeals = create(() => ({
  papaBear: 'large porridge-pot',
  mamaBear: 'middle-size porridge pot',
  littleBear: 'A little, small, wee pot',
}))

export const BearNames = () => {
  const names = useMeals(useShallow((state) => Object.keys(state)))

  return <div>{names.join(', ')}</div>
}
```

Now they can all order other meals without causing unnecessary re-renders of our `BearNames` component.

## See also

- [`useShallow`](../../reference/hooks/use-shallow.md): the API reference.
- [`shallow`](../../reference/apis/shallow.md): the comparison function behind it.
- [Auto-generating selectors](./auto-generating-selectors.md): one hook per property.
