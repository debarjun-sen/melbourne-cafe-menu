import glassP from '../assets/parfait/glass.webp'
import bGranola from '../assets/parfait/band-granola.webp'
import bYogurt from '../assets/parfait/band-yogurt.webp'
import bCompote from '../assets/parfait/band-compote.webp'
import bHoney from '../assets/parfait/band-honey.webp'
import bCloud from '../assets/parfait/band-cloud.webp'
import bBerries from '../assets/parfait/band-berries.webp'
import bCrunch from '../assets/parfait/band-crunch.webp'
import granolaP from '../assets/parfait/granola.webp'
import yogurtP from '../assets/parfait/yogurt.webp'
import compoteP from '../assets/parfait/compote.webp'
import honeyP from '../assets/parfait/honey.webp'
import cloudP from '../assets/parfait/cloud.webp'
import berriesP from '../assets/parfait/berries.webp'
import crunchP from '../assets/parfait/crunch.webp'

// Shared by ParfaitStage (animated build) and the menu book (finished photo).
export const JAR = 1160 / 600 // jar photo height / width
// bands: [left, top, width, height] as fractions of the jar box; sprite = the falling ingredient (w in jar widths)
export const BANDS = [
  { src: bGranola, box: [0.08, 0.7216, 0.8267, 0.2388], sprite: granolaP, sw: 0.62, sar: 0.633 },
  { src: bYogurt, box: [0.0733, 0.6181, 0.8483, 0.2819], sprite: yogurtP, sw: 0.56, sar: 0.677 },
  { src: bCompote, box: [0.0633, 0.3707, 0.8717, 0.319], sprite: compoteP, sw: 0.6, sar: 0.648 },
  { src: bHoney, box: [0.0633, 0.3448, 0.8733, 0.2172], sprite: honeyP, sw: 0.34, sar: 1.544, honey: true },
  { src: bCloud, box: [0.0467, 0.2034, 0.91, 0.2147], sprite: cloudP, sw: 0.5, sar: 1.253 },
  { src: bBerries, box: [0.0417, 0.0121, 0.9183, 0.256], sprite: berriesP, sw: 0.62, sar: 0.833, land: true },
  { src: bCrunch, box: [0.0417, 0.0121, 0.9167, 0.256], crumbs: true },
]
export { glassP }
