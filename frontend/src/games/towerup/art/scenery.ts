import { box, disc, layer, lcg, line, mixColor, poly, skySteps, TAU, type Ctx, type Point } from '@/games/shared/pixel'
import { cloud, crater, house, LEAF, LEAF2, PINK, planet, puff, stars, tall, tree, type TowerBlockStyle } from './props'
import { H, W } from './size'
/* 12 backgrounds. layers: [canvas, drift px across the 10 floors] */
export interface Scene {
  sky: HTMLCanvasElement
  layers: [canvas: HTMLCanvasElement, drift: number][]
  ground?: HTMLCanvasElement
  front?: HTMLCanvasElement
}
/** A scene as a list of drawings still to be made, so they can be spread over several frames. */
interface ScenePlan {
  sky: () => Generator<undefined, HTMLCanvasElement>
  layers: [draw: () => HTMLCanvasElement, drift: number][]
  ground?: () => HTMLCanvasElement
  front?: () => HTMLCanvasElement
}
/** Same order as WORLDS in config.ts. */
const BUILDERS: readonly (() => ScenePlan)[] = [
  /* Morning park */ () => {
    const r = lcg(5)
    return {
      sky: () =>
        skySteps(
          W,
          H,
          [
            [0, '#58b7ec'],
            [0.45, '#a9e2f5'],
            [0.72, '#ffeec4'],
            [1, '#ffd9a0'],
          ],
          [
            [62, 205, 150, '#fff3b8', 0.95],
            [62, 205, 26, '#ffffff', 1],
          ],
        ),
      layers: [
        [
          () =>
            layer(W, H, (g) => {
              cloud(g, 180, 96, 92, ['#cfe6f5', '#eef8ff', '#ffffff'], r)
              cloud(g, 38, 150, 70, ['#ffe3cf', '#fff3e4', '#ffffff'], r)
              cloud(g, 215, 188, 54, ['#ffe3cf', '#fff3e4', '#ffffff'], r)
            }),
          50,
        ],
        [
          () =>
            layer(W, H, (g) => {
              disc(g, '#a5d8c9', 50, 330, 120, 66)
              disc(g, '#93cdb8', 200, 335, 130, 80)
              for (let i = 0; i < 16; i++) puff(g, i * 16 + 4, 283 + Math.sin(i * 1.3) * 7, 13, 12, ['#6fb79a', '#86c9a4', '#a5dcb0'], r, 7)
            }),
          90,
        ],
        [
          () =>
            layer(W, H, (g) => {
              disc(g, '#7cc96f', 40, 370, 160, 72)
              disc(g, '#8fd67a', 210, 372, 130, 64)
              for (const [x, y, s, p] of [
                [14, 330, 46, 0],
                [218, 326, 52, 0],
                [196, 332, 36, 1],
                [44, 328, 34, 1],
              ])
                tree(g, x, y, s, p ? PINK : LEAF2, r)
            }),
          170,
        ],
      ],
      ground: () =>
        layer(W, 100, (g) => {
          box(g, '#79c95c', 0, 4, W, 96)
          disc(g, '#79c95c', 120, 12, 150, 10)
          for (let i = 0; i < 70; i++) box(g, i % 2 ? '#a5e374' : '#5cb050', r() * W, 8 + r() * 60, 3, 1)
          disc(g, '#4aa3c9', 34, 32, 40, 11)
          disc(g, '#7fd0e8', 34, 31, 37, 9)
          disc(g, '#c8f3fb', 24, 28, 12, 2)
          disc(g, '#c8f3fb', 46, 34, 8, 1.4)
          poly(g, '#e6c79a', [
            [104, 2],
            [138, 2],
            [176, 100],
            [70, 100],
          ])
          poly(g, '#f7e0b5', [
            [109, 2],
            [133, 2],
            [165, 100],
            [84, 100],
          ])
          for (let i = 0; i < 9; i++) box(g, '#e6c79a', 100 + r() * 40, 8 + i * 7, 7, 2)
          for (let i = 0; i < 26; i++) {
            const x = r() * W,
              y = 14 + r() * 30
            if ((x > 80 && x < 172) || (x < 78 && y > 18)) continue
            box(g, '#3f9348', x, y, 1, 4)
            disc(g, ['#ff7f9b', '#fff', '#ffd25e', '#b98cff'][i % 4]!, x + 0.5, y - 1, 2)
            box(g, '#ffd25e', x, y - 1, 1, 1)
          }
        }),
      front: () =>
        layer(W, 120, (g) => {
          puff(g, 6, 78, 20, 15, LEAF, r, 9)
          puff(g, 232, 78, 22, 16, LEAF, r, 9)
          box(g, '#4b5a6b', 187, 28, 2, 54)
          box(g, '#33404f', 184, 80, 8, 3)
          box(g, '#4b5a6b', 182, 24, 12, 3)
          box(g, '#fff0b0', 184, 15, 8, 9)
          box(g, '#4b5a6b', 183, 12, 10, 3)
          box(g, '#b06a42', 196, 68, 28, 3)
          box(g, '#b06a42', 196, 62, 28, 3)
          box(g, '#d58c58', 196, 61, 28, 1)
          box(g, '#4b5a6b', 198, 71, 2, 10)
          box(g, '#4b5a6b', 220, 71, 2, 10)
        }),
    }
  },
  /* Neighborhood */ () => {
    const r = lcg(8),
      RO = ['#d8604f', '#e08a45', '#5a82b8', '#7a5a9a', '#4f9a86'],
      WA = ['#fff0d2', '#ffd9b8', '#e4f0f5', '#fbe3e8', '#f3e6a8']
    const row = (g: Ctx, y: number, s: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const w = (40 + r() * 10) * s,
          x = (i * (W + 20)) / n - 14 + r() * 6
        house(g, x, y + r() * 6, w, (24 + r() * 10) * s, WA[(i * 3 + n) % 5]!, RO[(i * 2 + n) % 5]!, r)
      }
    }
    return {
      sky: () =>
        skySteps(
          W,
          H,
          [
            [0, '#3f9fe6'],
            [0.5, '#8fd3f5'],
            [0.85, '#def4f5'],
            [1, '#f5f7dc'],
          ],
          [[196, 70, 90, '#fff6c8', 0.8]],
        ),
      layers: [
        [
          () =>
            layer(W, H, (g) => {
              disc(g, '#fff3b0', 196, 70, 16)
              disc(g, '#fffbe0', 196, 70, 12)
              cloud(g, 60, 84, 96, ['#c4e2f5', '#eaf6ff', '#fff'], r)
              cloud(g, 190, 140, 64, ['#c4e2f5', '#eaf6ff', '#fff'], r)
              cloud(g, 30, 196, 50, ['#d4eaf5', '#f0faff', '#fff'], r)
            }),
          40,
        ],
        [
          () =>
            layer(W, H, (g) => {
              disc(g, '#9ed3b0', 60, 320, 140, 72)
              disc(g, '#8cc8a2', 210, 325, 120, 82)
              for (let i = 0; i < 9; i++) {
                const x = i * 27 + 4,
                  y = 270 + Math.sin(i) * 9
                box(g, mixColor(WA[i % 5]!, '#9ed3d0', 0.35), x, y, 15, 12)
                poly(g, mixColor(RO[i % 5]!, '#9ed3d0', 0.35), [
                  [x - 2, y],
                  [x + 7.5, y - 8],
                  [x + 17, y],
                ])
              }
              for (let i = 0; i < 12; i++) puff(g, i * 22 + 12, 288 + r() * 8, 10, 8, ['#6fb58a', '#86c896', '#a4dca4'], r, 6)
            }),
          70,
        ],
        [
          () =>
            layer(W, H, (g) => {
              disc(g, '#7cc77a', 120, 362, 200, 58)
              row(g, 334, 0.8, 6)
              for (let i = 0; i < 7; i++) puff(g, i * 38 + 6, 338, 12, 10, LEAF2, r, 7)
            }),
          110,
        ],
        [
          () =>
            layer(W, H, (g) => {
              disc(g, '#8ad66f', 120, 420, 220, 60)
              row(g, 386, 1.15, 4)
              for (let i = 0; i < 5; i++) tree(g, i * 60 + 2, 394, 30, i % 2 ? PINK : LEAF, r)
              for (let i = 0; i < 30; i++) {
                box(g, '#fff', i * 8, 391, 4, 9)
                box(g, '#d6dfe8', i * 8 + 3, 391, 1, 9)
              }
              box(g, '#fff', 0, 394, W, 2)
              line(g, '#5b4a50', 2, [
                [14, 300],
                [14, 396],
              ])
              line(g, '#5b4a50', 2, [
                [6, 308],
                [22, 308],
              ])
              line(g, '#5b4a50', 2, [
                [226, 300],
                [226, 396],
              ])
              line(g, '#5b4a50', 2, [
                [218, 308],
                [234, 308],
              ])
              for (const o of [-7, 7]) {
                g.strokeStyle = '#5b4a50'
                g.lineWidth = 1.3
                g.beginPath()
                g.moveTo(14 + o, 308)
                g.quadraticCurveTo(120, 338, 226 + o, 308)
                g.stroke()
              }
            }),
          150,
        ],
      ],
    }
  },
  /* Skyscrapers */ () => {
    const r = lcg(21)
    const row = (g: Ctx, y: number, n: number, h0: number, h1: number, cols: readonly string[], o: TowerBlockStyle) => {
      for (let i = 0; i < n; i++) {
        const w = (W / n) * (0.8 + r() * 0.45)
        tall(g, (i * W) / n - 6 + r() * 6, y, w, h0 + r() * (h1 - h0), cols[i % cols.length]!, r, o)
      }
    }
    return {
      sky: () =>
        skySteps(
          W,
          H,
          [
            [0, '#4a8fe0'],
            [0.4, '#92c8f0'],
            [0.7, '#ffd9b0'],
            [1, '#ffb58a'],
          ],
          [[50, 250, 150, '#ffe9a8', 0.8]],
        ),
      layers: [
        [
          () =>
            layer(W, H, (g) => {
              disc(g, '#fff6cf', 50, 238, 17)
              cloud(g, 180, 80, 90, ['#d8d5ec', '#f5eaf2', '#fff'], r)
              cloud(g, 60, 136, 60, ['#ffd5c2', '#ffeadb', '#fff'], r)
            }),
          30,
        ],
        [() => layer(W, H, (g) => row(g, H, 9, 120, 210, ['#c3b9dc', '#b5b4de', '#d3bdd6'], {})), 50],
        [
          () => layer(W, H, (g) => row(g, H, 7, 90, 240, ['#8fa3d8', '#a897d2', '#7fa9d6', '#b99fcb'], { win: '#a9bfe8', step: 7, lit: 0.25, on: '#fff0c0' })),
          90,
        ],
        [
          () =>
            layer(W, H, (g) => {
              row(g, H, 5, 70, 190, ['#4f78bd', '#e08a6a', '#4a9ab0', '#7a62b0', '#d9a55a'], { win: '#8fd0ea', step: 8, lit: 0.25 })
            }),
          150,
        ],
      ],
    }
  },
  /* Above the clouds */ () => {
    const r = lcg(33)
    return {
      sky: () =>
        skySteps(
          W,
          H,
          [
            [0, '#2f6fd0'],
            [0.5, '#6db4f0'],
            [0.8, '#c9e8fa'],
            [1, '#ffe6dc'],
          ],
          [[180, 120, 150, '#fff3c8', 0.75]],
        ),
      layers: [
        [
          () =>
            layer(W, H, (g) => {
              disc(g, '#fffbe0', 180, 112, 15)
              for (let i = 0; i < 5; i++) cloud(g, r() * W, 60 + i * 42, 44 + r() * 40, ['#a9d0f2', '#d8ecfb', '#fff'], r)
            }),
          40,
        ],
        [
          () =>
            layer(W, H, (g) => {
              for (let i = 0; i < 7; i++) cloud(g, i * 42 - 6, 318 + r() * 14, 96, ['#a4c4ee', '#cfe2f8', '#f0f7ff'], r)
              box(g, '#a4c4ee', 0, 316, W, 90)
            }),
          60,
        ],
        [
          () =>
            layer(W, H, (g) => {
              tall(g, 18, H, 24, 96, '#7d9bd0', r, { win: '#b4d2f0' })
              line(g, '#5f79b0', 2, [
                [30, 304],
                [30, 276],
              ])
              poly(g, '#6a84c0', [
                [196, H],
                [196, 308],
                [208, 284],
                [220, 308],
                [220, H],
              ])
              line(g, '#5f79b0', 1.6, [
                [208, 286],
                [208, 258],
              ])
              box(g, '#ff6b6b', 207, 256, 3, 3)
              box(g, '#ff6b6b', 29, 274, 3, 3)
              tall(g, 160, H, 18, 68, '#8fa8da', r, { win: '#b4d2f0' })
            }),
          90,
        ],
        [
          () =>
            layer(W, H, (g) => {
              for (let i = 0; i < 7; i++) cloud(g, i * 44 - 10, 366 + r() * 14, 120, ['#b9b8e8', '#e3dff8', '#ffffff'], r)
              box(g, '#b9b8e8', 0, 364, W, 40)
              for (let i = 0; i < 6; i++) cloud(g, i * 52, 402, 110, ['#d5cdf0', '#f3eefc', '#fff'], r)
            }),
          110,
        ],
      ],
    }
  },
  /* Leaving the atmosphere */ () => {
    const r = lcg(44)
    return {
      sky: () =>
        skySteps(
          W,
          H,
          [
            [0, '#070b26'],
            [0.35, '#12235c'],
            [0.62, '#2a5fb8'],
            [0.8, '#7cc8f0'],
            [1, '#e6fbff'],
          ],
          [],
        ),
      layers: [
        [() => layer(W, H, (g) => stars(g, 90, r)), 14],
        [
          () =>
            layer(
              W,
              H,
              (g) => {
                for (let i = 0; i < W; i++) {
                  const y = 170 + Math.sin(i * 0.03) * 26 + Math.sin(i * 0.075) * 9,
                    h = 70 + Math.sin(i * 0.11) * 14 + Math.sin(i * 0.31) * 7
                  const q = g.createLinearGradient(0, y - h, 0, y)
                  q.addColorStop(0, 'rgba(170,110,255,0)')
                  q.addColorStop(0.5, 'rgba(110,190,255,.28)')
                  q.addColorStop(0.92, 'rgba(110,255,200,.6)')
                  q.addColorStop(1, 'rgba(190,255,225,.75)')
                  g.fillStyle = q
                  g.fillRect(i, y - h, 1, h)
                }
              },
              true,
            ),
          30,
        ],
        [
          () =>
            layer(W, H, (g) => {
              disc(g, '#d8f6ff', 120, 690, 372)
              disc(g, '#4fa6e0', 120, 694, 368)
              g.save()
              g.beginPath()
              g.arc(120, 694, 368, 0, TAU)
              g.clip()
              for (let i = 0; i < 9; i++) puff(g, r() * W, 350 + r() * 60, 26, 9, ['#4f9f70', '#6fb97a', '#8fce86'], r, 7)
              for (let i = 0; i < 14; i++) cloud(g, r() * W, 344 + r() * 64, 46, ['#c8e6f8', '#f2fbff'], r)
              g.restore()
            }),
          60,
        ],
      ],
    }
  },
  /* Through the moon */ () => {
    const r = lcg(55),
      M = ['#b8b3cc', '#8f8aad', '#6f6a92']
    return {
      sky: () =>
        skySteps(
          W,
          H,
          [
            [0, '#05071a'],
            [0.6, '#121440'],
            [1, '#2b2560'],
          ],
          [[52, 92, 90, '#4d8fe0', 0.45]],
        ),
      layers: [
        [
          () =>
            layer(W, H, (g) => {
              stars(g, 130, r)
              planet(g, 52, 92, 30, ['#3f8fdc', '#5fbf80'], r)
              for (let i = 0; i < 5; i++) cloud(g, 34 + i * 9, 78 + i * 9, 22, ['#d8f0ff', '#fff'], r)
            }),
          24,
        ],
        [
          () =>
            layer(W, H, (g) => {
              for (let i = 0; i < 9; i++) disc(g, '#5b5788', i * 32, 352 + r() * 14, 30 + r() * 14, 34 + r() * 26)
              box(g, '#5b5788', 0, 354, W, 50)
              for (let i = 0; i < 9; i++) disc(g, '#726da0', i * 32 - 5, 360 + r() * 12, 24, 24)
            }),
          70,
        ],
      ],
      ground: () =>
        layer(W, 170, (g) => {
          g.beginPath()
          g.moveTo(0, 8)
          for (let x = 0; x <= W; x += 8) g.lineTo(x, 8 + Math.sin(x * 0.05) * 3)
          g.lineTo(W, 120)
          for (let x = W; x >= 0; x -= 10) g.lineTo(x, 118 + Math.sin(x * 0.09) * 12 + r() * 14)
          g.closePath()
          g.fillStyle = '#d9d5e6'
          g.fill()
          g.save()
          g.clip()
          box(g, '#c3bed6', 0, 24, W, 30)
          box(g, '#a49fc0', 0, 48, W, 34)
          box(g, '#837da6', 0, 78, W, 30)
          box(g, '#645e8a', 0, 104, W, 60)
          for (let i = 0; i < 50; i++) disc(g, i % 2 ? '#eeebf6' : '#9a94b8', r() * W, 14 + r() * 100, 2 + r() * 4, 1 + r() * 2)
          g.restore()
          crater(g, 34, 22, 22, M)
          crater(g, 206, 26, 26, M)
          crater(g, 70, 42, 10, M)
          crater(g, 232, 50, 12, M)
          disc(g, '#4a4570', 120, 16, 66, 14)
          for (const [a, b] of [
            [62, 30],
            [178, 34],
            [80, 52],
            [164, 58],
          ])
            line(g, '#4a4570', 2, [
              [120, 18],
              [(120 + a) / 2 + 4, (18 + b) / 2 - 3],
              [a, b],
            ])
        }),
      front: () =>
        layer(W, 120, (g) => {
          for (let i = 0; i < 13; i++) {
            const x = 56 + i * 11,
              s = 6 + r() * 8
            if (Math.abs(x - 120) < 36 && i % 2) continue
            poly(g, '#8f8aad', [
              [x - s, 78],
              [x - s * 0.4, 78 - s * 1.3],
              [x + s * 0.5, 78 - s * 0.9],
              [x + s, 79],
            ])
            poly(g, '#e6e2f0', [
              [x - s, 78],
              [x - s * 0.4, 78 - s * 1.3],
              [x, 78 - s * 0.7],
              [x - s * 0.2, 78],
            ])
          }
        }),
    }
  },
  /* Neon alien city */ () => {
    const r = lcg(66)
    const pod = (g: Ctx, x: number, y: number, s: number, c: string, n: string) => {
      const d = mixColor(c, '#1a0f40', 0.4)
      g.fillStyle = c
      g.beginPath()
      g.moveTo(x - s * 0.13, y)
      g.quadraticCurveTo(x - s * 0.02, y - s * 0.6, x - s * 0.08, y - s)
      g.lineTo(x + s * 0.08, y - s)
      g.quadraticCurveTo(x + s * 0.02, y - s * 0.6, x + s * 0.13, y)
      g.fill()
      disc(g, d, x, y - s, s * 0.17, s * 0.08)
      disc(g, c, x, y - s - 2, s * 0.17, s * 0.07)
      disc(g, n, x, y - s - s * 0.07, s * 0.11, s * 0.1)
      disc(g, '#ffffff', x - s * 0.04, y - s - s * 0.12, s * 0.03, s * 0.022)
      for (let i = -2; i < 3; i++) box(g, n, x + i * s * 0.065, y - s + 1, 2, 2)
      for (let i = 1; i < 5; i++) box(g, i % 2 ? n : '#ffe27a', x - 1, y - s * 0.17 * i, 3, 4)
    }
    return {
      sky: () =>
        skySteps(
          W,
          H,
          [
            [0, '#1b0f4a'],
            [0.45, '#5a2a9a'],
            [0.75, '#d8559f'],
            [1, '#ffb27a'],
          ],
          [[180, 120, 110, '#ff9fd0', 0.6]],
        ),
      layers: [
        [
          () =>
            layer(W, H, (g) => {
              stars(g, 60, r)
              disc(g, '#ffe3b0', 180, 120, 24)
              disc(g, '#fff6dc', 178, 118, 20)
              disc(g, '#a5f0ff', 214, 86, 9)
              cloud(g, 60, 176, 90, ['#8f3fa8', '#c45fb8', '#f08fc8'], r)
            }),
          20,
        ],
        [
          () =>
            layer(W, H, (g) => {
              for (let i = 0; i < 8; i++) pod(g, i * 34 + 4, H, 150 + r() * 60, '#8a3f9f', '#ffb0dc')
            }),
          50,
        ],
        [
          () =>
            layer(W, H, (g) => {
              for (let i = 0; i < 5; i++)
                pod(g, i * 56 + 6 + r() * 8, H, 110 + r() * 100, ['#4a2a8a', '#3a3a9a', '#6a2a8a'][i % 3]!, ['#5ef0c8', '#ff8fd8', '#ffe27a'][i % 3]!)
              for (let i = 0; i < 4; i++)
                line(g, '#4a2a8a', 3, [
                  [i * 62 - 6, 330 - i * 9],
                  [i * 62 + 60, 320 - i * 9],
                ])
            }),
          100,
        ],
        [
          () =>
            layer(W, H, (g) => {
              for (let i = 0; i < 7; i++) {
                puff(g, i * 40, 394, 24, 20, ['#1f1550', '#33237a', '#4f3aa8'], r, 7)
                line(g, '#2f8f9a', 2, [
                  [i * 40 + 16, 398],
                  [i * 40 + 14 + r() * 8, 370],
                ])
                disc(g, '#5ef0c8', i * 40 + 18, 368, 4)
              }
            }),
          140,
        ],
      ],
    }
  },
  /* Giant ringed planet */ () => {
    const r = lcg(77)
    const rock = (g: Ctx, x: number, y: number, s: number) => {
      const P = Array.from({ length: 8 }, (_, i): Point => {
        const a = (i / 8) * TAU,
          q = s * (0.75 + r() * 0.35)
        return [x + Math.cos(a) * q, y + Math.sin(a) * q * 0.8]
      })
      poly(g, '#4a3648', P)
      poly(
        g,
        '#8a6464',
        P.map(([a, b]): Point => [x + (a - x) * 0.85 - s * 0.1, y + (b - y) * 0.8 - s * 0.13]),
      )
      poly(
        g,
        '#c9956f',
        P.map(([a, b]): Point => [x + (a - x) * 0.5 - s * 0.25, y + (b - y) * 0.42 - s * 0.3]),
      )
      disc(g, '#5a4250', x + s * 0.25, y + s * 0.05, s * 0.18, s * 0.12)
    }
    const ring = (g: Ctx, f: boolean) => {
      g.save()
      g.translate(128, 190)
      g.rotate(-0.3)
      g.beginPath()
      g.rect(-200, f ? 0 : -100, 400, 100)
      g.clip()
      ;(
        [
          [150, 34, '#f7d59a'],
          [138, 31, '#b87a68'],
          [132, 29, '#ffe9bd'],
          [118, 25, '#d89a78'],
          [108, 22, '#8a5a68'],
        ] as const
      ).forEach(([a, b, c], i) => {
        g.strokeStyle = c
        g.lineWidth = [8, 3, 9, 5, 3][i]!
        g.beginPath()
        g.ellipse(0, 0, a, b, 0, 0, TAU)
        g.stroke()
      })
      g.restore()
    }
    return {
      sky: () =>
        skySteps(
          W,
          H,
          [
            [0, '#0d0a24'],
            [0.5, '#2f1b48'],
            [1, '#7a3a55'],
          ],
          [[128, 190, 170, '#c46a5a', 0.4]],
        ),
      layers: [
        [
          () =>
            layer(W, H, (g) => {
              stars(g, 100, r)
              ring(g, false)
              planet(g, 128, 190, 76, ['#e8a06a', '#f7c98b', '#c9705a', 'rgba(40,10,50,.5)'], r, true)
              ring(g, true)
            }),
          36,
        ],
        [
          () =>
            layer(W, H, (g) => {
              for (let i = 0; i < 9; i++) rock(g, r() * W, 40 + r() * 330, 4 + r() * 6)
            }),
          70,
        ],
        [
          () =>
            layer(W, H, (g) => {
              for (const [x, y, s] of [
                [18, 320, 30],
                [222, 350, 36],
                [210, 70, 15],
                [26, 120, 12],
                [70, 388, 24],
              ])
                rock(g, x, y, s)
            }),
          130,
        ],
      ],
    }
  },
  /* Cosmic jellyfish sea */ () => {
    const r = lcg(88)
    const jelly = (g: Ctx, x: number, y: number, s: number, c: string, l: string) => {
      g.globalAlpha = 0.75
      for (let i = -3; i < 4; i++) {
        g.strokeStyle = i % 2 ? c : l
        g.lineWidth = Math.max(1.2, s * 0.06)
        g.beginPath()
        g.moveTo(x + i * s * 0.22, y)
        g.bezierCurveTo(x + i * s * 0.35 + s * 0.2, y + s * 0.6, x + i * s * 0.15 - s * 0.25, y + s * 1.1, x + i * s * 0.3, y + s * (1.4 + r() * 0.8))
        g.stroke()
      }
      g.globalAlpha = 1
      g.fillStyle = c
      g.beginPath()
      g.moveTo(x - s, y)
      g.bezierCurveTo(x - s, y - s * 1.3, x + s, y - s * 1.3, x + s, y)
      for (let i = 0; i < 5; i++) g.quadraticCurveTo(x + s - s * 0.4 * i - s * 0.2, y + s * 0.24, x + s - s * 0.4 * (i + 1), y)
      g.fill()
      g.fillStyle = l
      g.beginPath()
      g.moveTo(x - s * 0.75, y - s * 0.2)
      g.bezierCurveTo(x - s * 0.7, y - s * 1.05, x + s * 0.3, y - s * 1.05, x + s * 0.35, y - s * 0.55)
      g.bezierCurveTo(x, y - s * 0.8, x - s * 0.5, y - s * 0.6, x - s * 0.75, y - s * 0.2)
      g.fill()
      for (let i = 0; i < 5; i++) disc(g, '#fff', x - s * 0.5 + i * s * 0.25, y - s * 0.22 - (i % 2) * s * 0.12, Math.max(1, s * 0.05))
    }
    return {
      sky: () =>
        skySteps(
          W,
          H,
          [
            [0, '#04122e'],
            [0.4, '#0b3a66'],
            [0.75, '#1f7a94'],
            [1, '#7a4fae'],
          ],
          [
            [60, 140, 130, '#38b8b0', 0.45],
            [200, 290, 120, '#c45fd0', 0.5],
          ],
        ),
      layers: [
        [
          () =>
            layer(W, H, (g) => {
              stars(g, 120, r, ['#9ff5ff', '#fff', '#ffb8f0'])
              for (const [x, y, s] of [
                [30, 70, 9],
                [120, 48, 7],
                [208, 130, 10],
                [90, 150, 6],
              ])
                jelly(g, x, y, s, '#3f9fb0', '#8fe8e8')
            }),
          40,
        ],
        [() => layer(W, H, (g) => jelly(g, 190, 226, 34, '#b04fc0', '#ff9be8')), 80],
        [
          () =>
            layer(W, H, (g) => {
              jelly(g, 38, 190, 44, '#2a8fb0', '#8ff5f0')
              jelly(g, 206, 356, 17, '#e07a9f', '#ffd0d8')
            }),
          120,
        ],
      ],
    }
  },
  /* Star factory */ () => {
    const r = lcg(99)
    return {
      sky: () =>
        skySteps(
          W,
          H,
          [
            [0, '#1a0a14'],
            [0.5, '#5a1f1f'],
            [1, '#d8602a'],
          ],
          [[120, 170, 170, '#ffcf5a', 0.95]],
        ),
      layers: [
        [
          () =>
            layer(W, H, (g) => {
              stars(g, 40, r)
              disc(g, '#ffb03a', 120, 170, 64)
              disc(g, '#ffdc6a', 120, 170, 58)
              disc(g, '#fff6c8', 116, 166, 46)
              for (let i = 0; i < 14; i++) disc(g, '#ffc24a', 84 + r() * 70, 134 + r() * 72, 4 + r() * 7, 1.6)
            }),
          30,
        ],
        [
          () =>
            layer(W, H, (g) => {
              for (let k = 0; k < 3; k++) {
                g.save()
                g.translate(120, 170)
                g.rotate([-0.5, 0.6, 0.05][k]!)
                for (let i = 0; i < 26; i++) {
                  const a = (i / 26) * TAU,
                    x = Math.cos(a) * (98 + k * 7),
                    y = Math.sin(a) * (28 + k * 9)
                  if (Math.sin(a) < -0.1 && Math.abs(x) < 60) continue
                  box(g, '#2a1822', x - 6, y - 5, 12, 10)
                  box(g, '#6a4048', x - 5, y - 4, 10, 8)
                  box(g, '#ffb45e', x - 5, y - 4, 10, 1)
                  box(g, '#3a2430', x - 1, y - 4, 1, 8)
                }
                g.restore()
              }
            }),
          50,
        ],
        [
          () =>
            layer(W, H, (g) => {
              for (let i = 0; i < 6; i++) {
                const x = i * 46 - 8,
                  h = 50 + r() * 90
                box(g, '#2a1520', x, H - h, 34, h)
                box(g, '#4a2830', x, H - h, 8, h)
                box(g, '#ff8a45', x, H - h, 34, 2)
                for (let j = H - h + 9; j < H; j += 11) for (let q = 11; q < 30; q += 8) box(g, r() < 0.6 ? '#ffcf5a' : '#6a3a38', x + q, j, 4, 4)
                if (i % 2) {
                  box(g, '#2a1520', x + 12, H - h - 30, 8, 30)
                  for (let k = 0; k < 4; k++) disc(g, k % 2 ? '#8a4a40' : '#a85f4a', x + 16 + k * 5, H - h - 36 - k * 10, 6 + k * 2)
                }
              }
              line(g, '#4a2830', 5, [
                [0, 372],
                [W, 362],
              ])
              line(g, '#7a4548', 2, [
                [0, 370],
                [W, 360],
              ])
            }),
          110,
        ],
      ],
    }
  },
  /* Black hole */ () => {
    const r = lcg(110)
    const el = (g: Ctx, f: boolean) => {
      g.save()
      g.translate(120, 170)
      g.rotate(-0.16)
      g.beginPath()
      g.rect(-240, f ? 0 : -160, 480, 160)
      g.clip()
      ;(
        [
          [150, 24, '#8a2f5a', 10],
          [136, 21, '#d8502f', 11],
          [118, 18, '#ff8f3a', 11],
          [100, 14, '#ffd06a', 9],
          [86, 11, '#fff3cf', 5],
        ] as const
      ).forEach(([a, b, c, w]) => {
        g.strokeStyle = c
        g.lineWidth = w
        g.beginPath()
        g.ellipse(0, 0, a, b, 0, 0, TAU)
        g.stroke()
      })
      g.restore()
    }
    return {
      sky: () =>
        skySteps(
          W,
          H,
          [
            [0, '#030208'],
            [0.5, '#140a2a'],
            [1, '#3a1440'],
          ],
          [[120, 170, 170, '#a03a5a', 0.6]],
        ),
      layers: [
        [
          () =>
            layer(W, H, (g) => {
              stars(g, 120, r)
              g.globalAlpha = 0.5
              for (let i = 0; i < 18; i++) {
                g.strokeStyle = ['#7a4fae', '#ff9f6a', '#5a8fd0'][i % 3]!
                g.lineWidth = 1.2
                const a = r() * TAU,
                  q = 96 + r() * 80
                g.beginPath()
                g.arc(120, 170, q, a, a + 0.3 + r() * 0.6)
                g.stroke()
              }
              g.globalAlpha = 1
              el(g, false)
              ;(
                [
                  [62, '#d8502f'],
                  [58, '#ffb04a'],
                  [53, '#fff3cf'],
                ] as const
              ).forEach(([q, c]) => disc(g, c, 120, 170, q))
              disc(g, '#020106', 120, 171, 48)
              el(g, true)
            }),
          30,
        ],
        [
          () =>
            layer(W, H, (g) => {
              for (let i = 0; i < 16; i++) {
                const a = r() * TAU,
                  q = 110 + r() * 110,
                  x = 120 + Math.cos(a) * q,
                  y = 200 + Math.sin(a) * q,
                  s = 3 + r() * 7
                poly(g, '#2a2038', [
                  [x - s, y],
                  [x, y - s * 0.8],
                  [x + s, y + s * 0.2],
                  [x + s * 0.2, y + s],
                ])
                poly(g, '#ff9f6a', [
                  [x - s, y],
                  [x, y - s * 0.8],
                  [x + s * 0.4, y - s * 0.2],
                  [x - s * 0.2, y + s * 0.1],
                ])
              }
              // broken satellite dish and a lost shipping container, stretched by gravity
              box(g, '#4a5a8a', 12, 330, 40, 16)
              box(g, '#7a8fc0', 12, 330, 40, 4)
              for (let i = 0; i < 5; i++) box(g, '#35426a', 18 + i * 7, 335, 2, 10)
              disc(g, '#8a8fb0', 212, 80, 14, 8)
              disc(g, '#4a4f70', 212, 79, 10, 5)
              line(g, '#c0c5e0', 2, [
                [212, 79],
                [220, 64],
              ])
            }),
          90,
        ],
      ],
    }
  },
  /* Arcade world 1984 */ () => {
    const r = lcg(121)
    return {
      sky: () =>
        skySteps(
          W,
          H,
          [
            [0, '#120436'],
            [0.45, '#4a1080'],
            [0.66, '#ff4f9f'],
            [0.7, '#ffb84f'],
            [0.71, '#1a0540'],
            [1, '#2a0a5a'],
          ],
          [],
        ),
      layers: [
        [
          () =>
            layer(W, H, (g) => {
              stars(g, 70, r)
              for (let y = -62; y < 63; y++) {
                const w = Math.sqrt(62 * 62 - y * y)
                if (y > 4 && y % 12 < y / 12) continue
                box(g, mixColor('#ffe95a', '#ff3f8f', (y + 62) / 124), 120 - w, 205 + y, w * 2, 1)
              }
            }),
          0,
        ],
        [
          () =>
            layer(W, H, (g) => {
              const P: Point[] = [
                [0, 280],
                [24, 238],
                [46, 262],
                [74, 216],
                [100, 280],
              ]
              poly(g, '#1a0846', P)
              line(g, '#4df0ff', 1.6, P)
              line(g, '#4df0ff', 1, [
                [74, 216],
                [66, 250],
                [82, 280],
              ])
              line(g, '#4df0ff', 1, [
                [24, 238],
                [30, 280],
              ])
              const Q: Point[] = [
                [142, 280],
                [172, 226],
                [196, 258],
                [222, 208],
                [250, 280],
              ]
              poly(g, '#1a0846', Q)
              line(g, '#4df0ff', 1.6, Q)
              line(g, '#4df0ff', 1, [
                [172, 226],
                [166, 256],
                [180, 280],
              ])
              line(g, '#4df0ff', 1, [
                [222, 208],
                [212, 250],
                [228, 280],
              ])
            }),
          0,
        ],
        [
          () =>
            layer(W, H, (g) => {
              box(g, '#1a0540', 0, 280, W, 130)
              for (let i = -14; i < 15; i++)
                line(g, '#ff5fd0', 1.2, [
                  [120 + i * 9, 280],
                  [120 + i * 46, H],
                ])
              for (let k = 0; k < 9; k++) box(g, '#ff5fd0', 0, 280 + k * k * 1.75, W, k > 5 ? 2 : 1)
              for (const [x, c] of [
                [24, '#5ef0c8'],
                [212, '#ffe95a'],
              ] as const) {
                box(g, '#0d0426', x - 19, 300, 38, 74)
                box(g, c, x - 17, 302, 34, 14)
                box(g, '#241060', x - 17, 318, 34, 54)
                box(g, '#0d0426', x - 13, 321, 26, 20)
                box(g, c, x - 9, 325, 4, 4)
                box(g, '#ff5fb8', x + 2, 331, 4, 4)
                box(g, '#fff', x - 2, 336, 6, 2)
                poly(g, c, [
                  [x - 19, 346],
                  [x + 19, 346],
                  [x + 16, 353],
                  [x - 16, 353],
                ])
                disc(g, '#ff4f6f', x - 7, 347, 2.4)
                disc(g, '#4df0ff', x + 6, 349, 2)
              }
            }),
          0,
        ],
      ],
    }
  },
]
/** Draws one picture of a scene per step. The order matters: the pictures share one random sequence. */
function* build(world: number): Generator<undefined, Scene> {
  const plan = BUILDERS[world]!()
  const result: Scene = { sky: yield* plan.sky(), layers: [] }
  for (const [draw, drift] of plan.layers) {
    yield
    result.layers.push([draw(), drift])
  }
  if (plan.ground) {
    yield
    result.ground = plan.ground()
  }
  if (plan.front) {
    yield
    result.front = plan.front()
  }
  return result
}

const cache: (Scene | undefined)[] = []
const started: (Generator<undefined, Scene> | undefined)[] = []

/** Draws the next picture of a scene ahead of time. Returns true once the scene is ready. */
export function prepareScene(world: number): boolean {
  if (cache[world]) return true
  const step = (started[world] ??= build(world)).next()
  if (!step.done) return false
  cache[world] = step.value
  started[world] = undefined
  return true
}

/** The scene of a world. Finishes it on the spot if it wasn't prepared in time. */
export function scene(world: number): Scene {
  while (!prepareScene(world));
  return cache[world]!
}
