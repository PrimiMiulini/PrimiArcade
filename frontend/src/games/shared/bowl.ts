import { box, disc, layer, line, poly, type Ctx } from './pixel'

export const BOWL_WIDTH = 240
export const BOWL_HEIGHT = 132

const CX = 120
const RIM_Y = 80
const RIM_X = 88
const RIM_RY = 13
const INK = '#0b0f1c'

/** Everything in the bowl: a picture, where it sits, and how it moves. */
interface Ingredient {
  picture: HTMLCanvasElement
  x: number
  y: number
  phase: number
}

function building(g: Ctx): void {
  box(g, INK, 5, 3, 36, 64)
  box(g, '#e0775a', 6, 6, 34, 60)
  box(g, '#f59c78', 6, 6, 3, 60)
  box(g, '#b6523f', 34, 6, 6, 60)
  for (let y = 0; y < 3; y++) {
    box(g, INK, 3, 3 + y * 19, 40, 5)
    box(g, '#ffe6c7', 4, 4 + y * 19, 38, 3)
    for (let x = 0; x < 2; x++) {
      const lit = (x + y) % 2 === 0
      box(g, '#fff4dc', 11 + x * 13, 10 + y * 19, 9, 10)
      box(g, lit ? '#ffd873' : '#5fb7dc', 12 + x * 13, 11 + y * 19, 7, 8)
      box(g, lit ? '#ffeeb0' : '#b7ecfa', 12 + x * 13, 11 + y * 19, 7, 3)
    }
  }
}

function axe(g: Ctx): void {
  line(g, INK, 8, [
    [10, 66],
    [32, 14],
  ])
  line(g, '#a8683f', 5, [
    [10, 66],
    [32, 14],
  ])
  line(g, '#d08c58', 1.5, [
    [9, 65],
    [30, 15],
  ])
  poly(g, INK, [
    [22, 4],
    [40, 10],
    [54, 4],
    [54, 34],
    [40, 26],
    [24, 24],
  ])
  poly(g, '#a5b4cc', [
    [25, 7],
    [40, 13],
    [51, 8],
    [51, 30],
    [40, 23],
    [27, 21],
  ])
  poly(g, '#eef3fb', [
    [46, 10],
    [51, 8],
    [51, 30],
    [46, 27],
  ])
}

function rocket(g: Ctx): void {
  poly(g, INK, [
    [20, 0],
    [34, 20],
    [34, 44],
    [42, 58],
    [-2, 58],
    [6, 44],
    [6, 20],
  ])
  poly(g, '#e8504f', [
    [8, 42],
    [8, 55],
    [1, 55],
  ])
  poly(g, '#a8303f', [
    [32, 42],
    [32, 55],
    [39, 55],
  ])
  poly(g, '#f4f6fc', [
    [20, 4],
    [31, 21],
    [31, 54],
    [9, 54],
    [9, 21],
  ])
  poly(g, '#c3cde0', [
    [22, 7],
    [31, 21],
    [31, 54],
    [25, 54],
  ])
  poly(g, '#e8504f', [
    [20, 4],
    [29, 18],
    [11, 18],
  ])
  disc(g, INK, 20, 29, 7)
  disc(g, '#5fb7dc', 20, 29, 5)
  disc(g, '#c8f3fb', 18, 27, 2)
}

/** Sky Hop's future hero, as a teaser. */
function hopper(g: Ctx): void {
  disc(g, INK, 20, 24, 19, 17)
  disc(g, INK, 10, 9, 8)
  disc(g, INK, 30, 9, 8)
  disc(g, '#4fb35a', 20, 24, 17, 15)
  disc(g, '#7edb6a', 18, 21, 14, 11)
  disc(g, '#7edb6a', 10, 9, 6)
  disc(g, '#7edb6a', 30, 9, 6)
  disc(g, '#ffffff', 10, 8, 4)
  disc(g, '#ffffff', 30, 8, 4)
  box(g, INK, 10, 7, 3, 4)
  box(g, INK, 29, 7, 3, 4)
  line(g, INK, 1.6, [
    [13, 24],
    [20, 28],
    [27, 24],
  ])
  disc(g, '#ff9fb0', 8, 21, 2.5)
  disc(g, '#ff9fb0', 32, 21, 2.5)
}

function joystick(g: Ctx): void {
  line(g, INK, 8, [
    [18, 40],
    [18, 16],
  ])
  line(g, '#8f9db8', 4, [
    [18, 40],
    [18, 16],
  ])
  disc(g, INK, 18, 11, 11)
  disc(g, '#9b6bff', 18, 11, 9)
  disc(g, '#cdb3ff', 15, 8, 3)
}

function coin(g: Ctx): void {
  disc(g, INK, 11, 11, 11)
  disc(g, '#b48a2c', 11, 11, 9.5)
  disc(g, '#ffd25e', 10.4, 10.4, 8.4)
  box(g, '#fff0b0', 6, 6, 3, 7)
  box(g, '#b48a2c', 10, 6, 3, 9)
}

const ingredients: Ingredient[] = [
  { picture: layer(46, 70, building), x: 97, y: 12, phase: 0 },
  { picture: layer(58, 72, axe), x: 44, y: 22, phase: 1.6 },
  { picture: layer(44, 60, rocket), x: 146, y: 24, phase: 3.1 },
  { picture: layer(36, 44, joystick), x: 178, y: 46, phase: 4.4 },
  { picture: layer(40, 42, hopper), x: 76, y: 52, phase: 2.4 },
  { picture: layer(22, 22, coin), x: 132, y: 66, phase: 5.2 },
  { picture: layer(22, 22, coin), x: 40, y: 66, phase: 0.8 },
]

const back = layer(BOWL_WIDTH, BOWL_HEIGHT, (g) => {
  disc(g, INK, CX, RIM_Y, RIM_X + 3, RIM_RY + 3)
  disc(g, '#ff8f6a', CX, RIM_Y, RIM_X, RIM_RY)
  disc(g, '#5a1f35', CX, RIM_Y + 1, RIM_X - 5, RIM_RY - 3)
})

/** The bowl's front. It covers the lower part of the ingredients, so they look half sunk. */
const front = layer(BOWL_WIDTH, BOWL_HEIGHT, (g) => {
  const body = (grow: number, color: string) => {
    g.fillStyle = color
    g.beginPath()
    g.ellipse(CX, RIM_Y, RIM_X + grow, RIM_RY + grow, 0, Math.PI, 0, true)
    g.bezierCurveTo(CX + RIM_X - 4 + grow, RIM_Y + 34, CX + 44, 124 + grow, CX + 30, 124 + grow)
    g.lineTo(CX - 30, 124 + grow)
    g.bezierCurveTo(CX - 44, 124 + grow, CX - RIM_X + 4 - grow, RIM_Y + 34, CX - RIM_X - grow, RIM_Y)
    g.fill()
  }
  box(g, INK, CX - 32, 120, 64, 12)
  box(g, '#a8303f', CX - 29, 120, 58, 9)
  body(3, INK)
  body(0, '#e0475b')
  g.save()
  g.clip()
  disc(g, '#ff7a6e', CX - 40, RIM_Y + 6, 60, 34)
  disc(g, '#e0475b', CX - 26, RIM_Y + 2, 66, 40)
  disc(g, '#a8303f', CX + 84, RIM_Y + 30, 44, 60)
  // Gold key pattern around the bowl.
  for (let i = -6; i <= 6; i++) {
    const x = CX + i * 14
    const y = RIM_Y + 18 + Math.sqrt(Math.max(0, 1 - (i / 7) ** 2)) * 8
    box(g, '#ffd25e', x - 5, y, 10, 2)
    box(g, '#ffd25e', x - 5, y, 2, 8)
    box(g, '#ffd25e', x - 5, y + 7, 8, 2)
    box(g, '#ffd25e', x + 1, y + 4, 2, 4)
  }
  g.restore()
  g.strokeStyle = '#ffb08f'
  g.lineWidth = 3
  g.beginPath()
  g.ellipse(CX, RIM_Y, RIM_X - 1, RIM_RY - 1, 0, 0.04, Math.PI - 0.04)
  g.stroke()
})

export function drawBowl(c: Ctx, t: number): void {
  c.clearRect(0, 0, BOWL_WIDTH, BOWL_HEIGHT)
  c.drawImage(back, 0, 0)
  for (const i of ingredients) c.drawImage(i.picture, i.x, Math.round(i.y + Math.sin(t * 1.8 + i.phase) * 2))
  c.drawImage(front, 0, 0)
  for (let i = 0; i < 9; i++) {
    const twinkle = Math.sin(t * 1.5 + i * 2.1)
    if (twinkle < 0.2) continue
    const a = (i / 9) * Math.PI + Math.PI
    const x = Math.round(CX + Math.cos(a) * 104)
    const y = Math.round(70 + Math.sin(a) * 60)
    const size = twinkle > 0.75 ? 3 : 2
    box(c, i % 2 ? '#ffd25e' : '#6ee7c8', x - size, y, size * 2 + 1, 1)
    box(c, i % 2 ? '#ffd25e' : '#6ee7c8', x, y - size, 1, size * 2 + 1)
  }
}
