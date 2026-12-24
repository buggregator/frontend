import type { Look } from '@/shared/stores'

// x, y, width, height and the paint: a block of the small picture, 120 × 72.
export type PictureBlock = [x: number, y: number, w: number, h: number, fill: string]

export type LookOption = {
  value: Look
  label: string
  hint: string
  picture: PictureBlock[]
}

// The pictures show each look as it will be, in its own colours: they stay the
// same whatever skin and theme the page has now.
const TODAY = { page: '#111827', card: '#1f2937', line: '#374151', text: '#9ca3af', on: '#3b82f6' }
const BRAND = { page: '#11151e', card: '#1d2638', line: '#2a3650', text: '#94a3bf', on: '#3b82f6' }

const lines = (x: number, ys: number[], w: number, fill: string): PictureBlock[] =>
  ys.map((y) => [x, y, w, 2, fill])

export const LOOK_OPTIONS: LookOption[] = [
  {
    value: 'today',
    label: 'Classic',
    hint: 'Buggregator as you know it.',
    picture: [
      [0, 0, 120, 72, TODAY.page],
      [0, 0, 26, 72, TODAY.card],
      [3, 12, 20, 6, TODAY.line],
      ...lines(5, [7, 14, 23, 30, 37, 44, 51], 14, TODAY.text),
      [26, 0, 94, 8, TODAY.card],
      ...[13, 32, 51].flatMap((y): PictureBlock[] => [
        [31, y, 84, 15, TODAY.card],
        [31, y, 2, 15, TODAY.on],
        ...lines(37, [y + 4, y + 9], 48, TODAY.text)
      ])
    ]
  },
  {
    value: 'a',
    label: 'Calm',
    hint: 'Everything in its place, redrawn.',
    picture: [
      [0, 0, 120, 72, BRAND.page],
      [0, 0, 32, 72, '#0c0e14'],
      [3, 12, 26, 6, '#1b3160'],
      ...lines(5, [7, 14, 23, 30], 18, BRAND.text),
      ...lines(5, [44, 51, 58], 9, BRAND.text),
      ...lines(18, [44, 51, 58], 9, BRAND.text),
      ...lines(37, [5], 26, '#ffffff'),
      [37, 11, 78, 5, BRAND.card],
      ...[21, 38, 55].flatMap((y): PictureBlock[] => [
        [37, y, 78, 13, BRAND.card],
        ...lines(42, [y + 3, y + 8], 44, BRAND.text)
      ])
    ]
  },
  {
    value: 'b',
    label: 'Desk',
    hint: 'The list on the left, one request on the right.',
    picture: [
      [0, 0, 120, 72, '#0c0e14'],
      ...[5, 21, 37, 53].flatMap((x): PictureBlock[] => lines(x, [5], 11, BRAND.text)),
      [3, 12, 40, 57, '#151c2a'],
      [3, 21, 40, 9, '#1b3160'],
      ...lines(7, [16, 25, 34, 43, 52, 61], 26, BRAND.text),
      [46, 12, 71, 57, '#151c2a'],
      ...lines(51, [17], 36, '#ffffff'),
      [51, 24, 61, 18, BRAND.line],
      ...lines(51, [48, 54, 60], 50, BRAND.text)
    ]
  }
]
