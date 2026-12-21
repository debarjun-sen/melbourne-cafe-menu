import { JAR, BANDS, glassP } from '../photo/parfaitData'

// Berry Cloud Parfait: photo-built in a glass jar by src/photo/ParfaitStage.jsx (no 3D model).
export default {
  id: 'parfait', cat: 'All-Day Breakfast', name: 'Berry Cloud Parfait', price: 10.5, base: 3.5,
  tagline: 'Granola, Greek yogurt and berry compote, layered by hand under a whipped cloud.',
  // finished photo for the menu page: images stacked in one box (ar = height/width, box = left, top, width, height)
  finished: { ar: JAR, stack: [...BANDS, { src: glassP, box: [0, 0, 1, 1] }] },
  layers: [
    { id: 'jar', vessel: true, name: 'Glass jar', short: 'The jar', desc: 'A 350 ml mason jar, so you can see every layer.', add: 0 },
    { id: 'granola', name: 'House-made granola', short: 'Granola', word: 'the base', desc: 'Oats, almonds and honey, slow-toasted in-house. 60 g.', add: 1.2 },
    { id: 'yogurt', name: 'Greek yogurt', short: 'Greek yogurt', word: 'greek yogurt', desc: 'Thick, strained full-cream Greek yogurt. 100 g.', add: 1.4 },
    { id: 'compote', name: 'Berry compote', short: 'Berry compote', word: 'berry swirl', desc: 'Strawberries and raspberries, gently cooked down. 80 g.', add: 1.1 },
    { id: 'honey', name: 'Wildflower honey', short: 'Honey', word: 'honey', desc: 'Raw wildflower honey from the Yarra Valley. 15 g.', add: 0.6 },
    { id: 'cloud', name: 'Yogurt cloud', short: 'Yogurt cloud', word: 'cloud', desc: 'Greek yogurt whipped until light and airy. 100 g.', add: 1.2 },
    { id: 'berries', name: 'Fresh berries', short: 'Fresh berries', word: 'fresh berries', desc: 'Raspberries and halved strawberries. 30 g.', add: 0.8 },
    { id: 'crunch', name: 'The crunch', short: 'The crunch', word: 'the crunch', desc: 'Granola crumble, chopped pistachio and fresh mint. 8 g.', add: 0.7 },
  ],
}
