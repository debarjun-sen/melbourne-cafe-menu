import finishedP from '../assets/parfait/finished.webp'

// Berry Cloud Parfait: filmed layer by layer; the clips are played by src/photo/ParfaitStage.jsx (no 3D model).
export default {
  id: 'parfait', cat: 'All-Day Breakfast', name: 'Berry Cloud Parfait', price: 299, base: 99,
  tagline: 'Granola, Greek yogurt and berry compote, layered by hand under a whipped cloud.',
  look: 'blush', // light pink set: dark text and berry buttons (.food.blush in style.css)
  finished: { ar: 745 / 383, stack: [{ src: finishedP, box: [0, 0, 1, 1] }] }, // photo for the menu page, cut from the film
  layers: [
    { id: 'jar', vessel: true, name: 'Glass jar', desc: 'A 350 ml mason jar, so you can see every layer.', add: 0 },
    { id: 'granola', name: 'House-made granola', desc: 'Oats, almonds and honey, slow-toasted in-house. 60 g.', add: 35 },
    { id: 'yogurt', name: 'Greek yogurt', desc: 'Thick, strained full-cream Greek yogurt. 100 g.', add: 40 },
    { id: 'compote', name: 'Berry compote', desc: 'Strawberries and raspberries, gently cooked down. 80 g.', add: 35 },
    { id: 'honey', name: 'Wildflower honey', desc: 'Raw wildflower honey from the Yarra Valley. 15 g.', add: 15 },
    { id: 'cloud', name: 'Yogurt cloud', desc: 'Greek yogurt whipped until light and airy. 100 g.', add: 30 },
    { id: 'berries', name: 'Fresh berries', desc: 'Raspberries and halved strawberries. 30 g.', add: 30 },
    { id: 'crunch', name: 'The crunch', desc: 'Granola crumble, chopped pistachio and fresh mint. 8 g.', add: 15 },
  ],
}
