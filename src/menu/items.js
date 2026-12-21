// The menu's categories in the order they are printed, with the items that have no animation.
// Animated dishes (src/dishes) are not listed here: each joins the category named in its `cat`, above these items.
// An item is { name, desc?, price? }; leave the price out and none is shown.
// SAMPLE ITEMS: placeholder names, priced from the café's printed menu where it has the same or a similar item.
// ESTIMATED PRICES, to be confirmed: Smashed Avocado Toast, Garden Vegetable Pizza, Smoked Chicken Pizza, Vanilla Cream Cold Brew, Baked Cheesecake, Tiramisu,
// and the animated pizza, parfait and cake.
export default [
  { name: 'All-Day Breakfast', items: [{ name: 'Smashed Avocado Toast', price: 349 }, { name: 'Masala Omelette', price: 199 }, { name: 'Buttermilk Pancakes', price: 299 }] },
  { name: 'Burgers', items: [{ name: 'Crispy Chicken Burger', price: 349 }, { name: 'Paneer Tikka Burger', price: 349 }] },
  { name: 'Wood-fired', items: [{ name: 'Garden Vegetable Pizza', price: 429 }, { name: 'Smoked Chicken Pizza', price: 449 }] },
  { name: 'Hot Coffee', items: [{ name: 'Espresso', price: 109 }, { name: 'Flat White', price: 229 }, { name: 'Café Latte', price: 209 }, { name: 'Mocha', price: 229 }] },
  { name: 'Cold Brew', items: [{ name: 'Classic Cold Brew', price: 199 }, { name: 'Vanilla Cream Cold Brew', price: 249 }, { name: 'Orange Cold Brew', price: 249 }] },
  { name: 'Matcha', items: [{ name: 'Matcha Latte', price: 289 }, { name: 'Iced Matcha', price: 289 }, { name: 'Strawberry Matcha', price: 289 }] },
  { name: 'Desserts', items: [{ name: 'Baked Cheesecake', price: 249 }, { name: 'Tiramisu', price: 249 }] },
]
