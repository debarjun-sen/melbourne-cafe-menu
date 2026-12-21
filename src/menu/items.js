// The menu's categories in the order they are printed, with the items that have no animation.
// Animated dishes (src/dishes) are not listed here: each joins the category named in its `cat`, above these items.
// An item is { name, desc?, price? }; leave the price out and none is shown.
// SAMPLE ITEMS: placeholders until the café's real menu arrives.
export default [
  { name: 'All-Day Breakfast', items: [{ name: 'Smashed Avocado Toast' }, { name: 'Masala Omelette' }, { name: 'Buttermilk Pancakes' }] },
  { name: 'Burgers', items: [{ name: 'Crispy Chicken Burger' }, { name: 'Paneer Tikka Burger' }] },
  { name: 'Wood-fired', items: [{ name: 'Garden Vegetable Pizza' }, { name: 'Smoked Chicken Pizza' }] },
  { name: 'Hot Coffee', items: [{ name: 'Espresso' }, { name: 'Cappuccino' }, { name: 'Flat White' }, { name: 'Café Latte' }, { name: 'Mocha' }] },
  { name: 'Cold Brew', items: [{ name: 'Classic Cold Brew' }, { name: 'Vanilla Cream Cold Brew' }, { name: 'Orange Cold Brew' }] },
  { name: 'Matcha', items: [{ name: 'Matcha Latte' }, { name: 'Iced Matcha' }, { name: 'Strawberry Matcha' }] },
  { name: 'Desserts', items: [{ name: 'Baked Cheesecake' }, { name: 'Tiramisu' }] },
]
