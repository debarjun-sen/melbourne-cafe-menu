import finishedP from '../assets/cappuccino/finished.webp'

// Hot Cappuccino: photo-built by src/photo/CappuccinoStage.jsx (no 3D model). Price and descriptions are placeholders.
export default {
  id: 'cappuccino', cat: 'Hot Coffee', drink: true, name: 'Hot Cappuccino', price: 5,
  tagline: 'Double espresso under silky steamed milk, finished with hand-poured latte art.',
  finished: { ar: 890 / 1180, stack: [{ src: finishedP, box: [0, 0, 1, 1] }] },
  layers: [
    { id: 'cup', vessel: true, name: 'Stoneware cup', desc: 'A warmed stoneware cup on a walnut saucer, so the coffee stays hot for longer.' },
    { id: 'beans', name: 'Coffee beans', desc: 'Roasted until deep brown and ground just before brewing.' },
    { id: 'espresso', name: 'Double espresso', desc: 'Two shots, pulled slowly for a thick golden crema.' },
    { id: 'milk', name: 'Steamed milk', desc: 'Whole milk, steamed until it is sweet and glossy.' },
    { id: 'foam', name: 'Velvet microfoam', desc: 'Fine, silky foam, poured by hand into a rosetta.' },
  ],
}
