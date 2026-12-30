// What the drawings a person can choose look like, each 72 wide and 72 high on a round ground. One more is an entry here, its name in shared/drawings.ts, and what it is called in every language.
import type { Drawing } from "../../shared/drawings.ts"

export type Shape = [tag: "path" | "ellipse", is: Record<string, string | number>]
export interface Drawn { ground: string; /** Moves and shrinks all of it. */ move?: string; shapes: Shape[] }

const INK = "#3A1A0C", LEAF = "#3FA65A", ACT = "#1B6B3A", POT = "#D97A4E", BLOOM = "#FF7A9C", SUN = "#FFC93C", WHITE = "#FFFFFF", RED = "#E4573D", CREAM = "#FFF3E2", SAND = "#F3CDA6", LIME = "#DCEB9C", SHELL = "#B85F37", CARROT = "#F7924A", RUST = "#E2762F", PEA = "#B4DE78", CAN = "#62A0F5", HANDLE = "#3D7DDB"
/** The grounds. */
const GREEN = "#E4F0E7", YELLOW = "#FFF0C8", PINK = "#FFE1E8", BLUE = "#DFEBFD", CLAY = "#F9E3D8"

/** A shape, a line of that width, and an oval: its middle, how wide and how high from there, how far it is turned. */
const f = (d: string, fill: string): Shape => ["path", { d, fill }]
const l = (d: string, stroke: string, width: number): Shape => ["path", { d, fill: "none", stroke, "stroke-width": width }]
const o = (fill: string, cx: number, cy: number, rx: number, ry = rx, turn = 0): Shape => ["ellipse", { cx, cy, rx, ry, fill, ...(turn && { transform: `rotate(${turn} ${cx} ${cy})` }) }]
/** Two eyes and a smile, `k` times as large as one dot. */
const face = (x: number, y: number, k = 1.15, ink = INK): Shape[] => [o(ink, x - 5.5 * k, y, 1.9 * k), o(ink, x + 5.5 * k, y, 1.9 * k), l(`M${x - 2.8 * k} ${y + 4.2 * k} C${x - k} ${y + 6 * k} ${x + k} ${y + 6 * k} ${x + 2.8 * k} ${y + 4.2 * k}`, ink, 1.7 * k)]
const cheeks = (x: number, y: number, apart: number, colour = BLOOM, r = 2.4): Shape[] => [o(colour, x - apart, y, r, r * 0.75), o(colour, x + apart, y, r, r * 0.75)]

export const drawings: Record<Drawing, Drawn> = {
  potsy: {
    ground: GREEN, shapes: [
      l("M36 44 C36 37 36 33 36 28", LEAF, 3.4),
      f("M36 31 C26 32 20 26 19 17 C29 16 36 22 36 31 Z", LEAF),
      f("M36 28 C35 19 41 13 52 13 C53 23 46 29 36 28 Z", ACT),
      f("M18 42 L54 42 L51.2 62.6 C50.8 65.6 48.5 67.5 45.7 67.5 L26.3 67.5 C23.5 67.5 21.2 65.6 20.8 62.6 Z", POT),
      ...face(36, 52.5),
    ],
  },
  sunflower: {
    ground: BLUE, shapes: [
      l("M36 48 C36 58 36 66 36 74", ACT, 4),
      f("M36 66 C28 67 22 63 20 56 C29 54 35 58 36 66 Z", LEAF),
      ...Array.from({ length: 12 }, (_, i) => o(SUN, 36 + 17.5 * Math.cos((i * Math.PI) / 6), 33 + 17.5 * Math.sin((i * Math.PI) / 6), 9, 5, i * 30)),
      o(POT, 36, 33, 14),
      ...face(36, 31.5),
    ],
  },
  strawberry: {
    ground: PINK, shapes: [
      f("M36 65 C22 59 11 45 13 31 C14.5 22 25 20 36 23 C47 20 57.5 22 59 31 C61 45 50 59 36 65 Z", RED),
      ...[[20, 33], [52, 33], [36, 32], [22, 46], [50, 46], [31, 56], [41, 56]].map(([x, y]) => o(SUN, x!, y!, 1.3, 1.9)),
      f("M36 26 C29 29 22 27 17 21 C23 17 29 17 33 20 C32.5 15 33.5 10.5 36 8 C38.5 10.5 39.5 15 39 20 C43 17 49 17 55 21 C50 27 43 29 36 26 Z", LEAF),
      ...face(36, 41.5),
    ],
  },
  carrot: {
    ground: BLUE, shapes: [
      f("M36 25 C27 23 21.5 16.5 21 7.5 C30 9 36 15.5 36 25 Z", LEAF),
      f("M36 25 C45 23 50.5 16.5 51 7.5 C42 9 36 15.5 36 25 Z", LEAF),
      f("M36 25 C30.5 18.5 31 9.5 36 3.5 C41 9.5 41.5 18.5 36 25 Z", ACT),
      f("M19.5 31.5 C19.5 25 26 21.5 36 21.5 C46 21.5 52.5 25 52.5 31.5 C52.5 46 44.5 61 38.6 67.8 C37 69.6 35 69.6 33.4 67.8 C27.5 61 19.5 46 19.5 31.5 Z", CARROT),
      l("M21.5 43.5 C24 44.5 26 44.5 28 43.8 M49 49 C46.5 50 44.5 50 42.5 49.3 M29 57 C31 57.8 32.8 57.8 34.5 57.2", RUST, 2),
      ...face(36, 34),
    ],
  },
  frog: {
    ground: PINK, shapes: [
      o(LEAF, 22.5, 25, 9.5),
      o(LEAF, 49.5, 25, 9.5),
      o(LEAF, 36, 43, 26, 20),
      o(WHITE, 22.5, 24.5, 5.6),
      o(WHITE, 49.5, 24.5, 5.6),
      o(INK, 23.4, 25, 2.9),
      o(INK, 48.6, 25, 2.9),
      l("M25 44 C29 51 43 51 47 44", INK, 2.4),
      ...cheeks(36, 42, 18.5, BLOOM, 3),
    ],
  },
  cactus: {
    ground: CLAY, shapes: [
      l("M29 48 H21.5 C18.5 48 17 46.5 17 43.5 V37", LEAF, 8),
      l("M43 42 H50.5 C53.5 42 55 40.5 55 37.5 V31", LEAF, 8),
      f("M25 28 C25 21 29.5 16 36 16 C42.5 16 47 21 47 28 V74 H25 Z", LEAF),
      o(BLOOM, 31.5, 14.5, 4.6, 3.2, 40),
      o(BLOOM, 40.5, 14.5, 4.6, 3.2, -40),
      o(BLOOM, 36, 12, 3.2, 4.8),
      l("M31 24 V27 M41 24 V27 M36 57 V60 M30.5 52 V55 M41.5 52 V55", ACT, 1.8),
      ...face(36, 36),
    ],
  },
  tomato: {
    ground: GREEN, shapes: [
      f("M36 23 C51 18 62.5 28 62.5 43 C62.5 58 51 66 36 66 C21 66 9.5 58 9.5 43 C9.5 28 21 18 36 23 Z", RED),
      o("#F28C78", 19.5, 35.5, 2.8, 5, 32),
      f("M36 26.5 C31 32.5 25 33.5 19.5 31 C22.5 26 27 23.5 31 23.2 C27.5 20.8 25.5 17.5 25.5 13.5 C30.5 14 33.5 16.5 35 20 C35 15.5 36 11 39.5 7.5 C42.5 11.5 42 16.5 39.5 20 C42 17 45.5 15.5 49.5 16 C48.5 20 45.5 22.5 42 23.3 C46 24 50 26.5 52 31 C46.5 33.5 41 32.5 36 26.5 Z", LEAF),
      ...face(36, 43),
      ...cheeks(36, 48.5, 13),
    ],
  },
  bee: {
    ground: BLUE, shapes: [
      o(WHITE, 30, 21, 8, 12.5, -24),
      o(WHITE, 45, 21, 8, 12.5, 24),
      o(SUN, 37, 43, 24, 18),
      f("M42 25.4 C46 30 47.5 37 47.5 43 C47.5 49 46 56 42 60.6 C38.8 61 36 61.1 33.6 60.8 C38 56 39.8 49.6 39.8 43 C39.8 36.4 38 30 33.6 25.2 C36 24.9 39 25 42 25.4 Z", INK),
      f("M52 28.9 C55 33 56 38 56 43 C56 48 55 53 52 57.1 C57.6 53.8 61 48.6 61 43 C61 37.4 57.6 32.2 52 28.9 Z", INK),
      l("M19 29 C17 24 14 22 11 22 M26 26.5 C25 21 23 18 20 17", INK, 2.2),
      ...face(25.5, 41.5),
      ...cheeks(25.5, 47, 9.6, "#FFA64D", 2.2),
    ],
  },
  avocado: {
    ground: YELLOW, shapes: [
      f("M36 8 C45 8 49 17 52 27 C54.5 35.5 59 40 59 48.5 C59 60 49 67 36 67 C23 67 13 60 13 48.5 C13 40 17.5 35.5 20 27 C23 17 27 8 36 8 Z", ACT),
      f("M36 13.5 C42 13.5 45 21 47.5 29.5 C50 37.5 54 41.5 54 48.5 C54 57 46 62 36 62 C26 62 18 57 18 48.5 C18 41.5 22 37.5 24.5 29.5 C27 21 30 13.5 36 13.5 Z", LIME),
      o(POT, 36, 47, 11.5),
      ...face(36, 45, 1.05),
    ],
  },
  aubergine: {
    ground: PINK, shapes: [
      l("M36 17 C36 12.5 37 9.5 40.5 7", ACT, 5),
      f("M36 19 C45.5 19 47.5 28 52 37.5 C58.5 51 51 67.5 36 67.5 C21 67.5 13.5 51 20 37.5 C24.5 28 26.5 19 36 19 Z", "#9468C4"),
      o("#B595DB", 24.5, 45, 2.6, 6, 14),
      f("M22.5 32 C22.5 21.5 28 15.5 36 15.5 C44 15.5 49.5 21.5 49.5 32 C45.5 29.5 43 29.8 41.5 33.5 C39.5 29.5 32.5 29.5 30.5 33.5 C29 29.8 26.5 29.5 22.5 32 Z", LEAF),
      ...face(36, 45),
      ...cheeks(36, 50.5, 11.5),
    ],
  },
  mushroom: {
    ground: GREEN, shapes: [
      f("M25 38 H47 C47 50 49.5 60 51 74 H21 C22.5 60 25 50 25 38 Z", CREAM),
      f("M9.5 36 C9.5 20 21 11 36 11 C51 11 62.5 20 62.5 36 C62.5 40.5 59 42 54 42 H18 C13 42 9.5 40.5 9.5 36 Z", RED),
      o(WHITE, 36, 20.5, 5.2, 4.4),
      o(WHITE, 20.5, 30, 4.6, 4),
      o(WHITE, 51.5, 30, 4.6, 4),
      ...face(36, 51),
    ],
  },
  lemon: {
    ground: BLUE, shapes: [
      f("M7.5 41 C12 39 13 35.5 16 31 C21 23 28 19 36 19 C44 19 51 23 56 31 C59 35.5 60 39 64.5 41 C60 43 59 46.5 56 51 C51 59 44 63 36 63 C28 63 21 59 16 51 C13 46.5 12 43 7.5 41 Z", SUN),
      f("M36 20 C36 11 43 6 54 8 C53.5 17 46 22.5 36 20 Z", LEAF),
      ...face(36, 39),
      ...cheeks(36, 44.5, 12, "#FFA64D"),
    ],
  },
  snail: {
    ground: YELLOW, shapes: [
      l("M16 32 L12.5 20.5 M23 32 L25.5 20.5", SAND, 3.6),
      o(INK, 12.2, 19, 3),
      o(INK, 25.8, 19, 3),
      f("M10 38 C10 32 14 29.5 19.5 29.5 C25 29.5 29 32 29 38 V47 H57 C65 47 67 60 57 60 H25 C15 60 10 54 10 46 Z", SAND),
      o(POT, 43, 37, 18.5),
      l("M43 38 C43 35 47.5 35 47.5 39 C47.5 44 38 45 36.5 38 C35 30.5 43 25.5 49.5 29 C55.5 32 56.5 40 53.5 45.5", SHELL, 3),
      ...face(19.5, 38, .95),
    ],
  },
  radish: {
    ground: BLUE, shapes: [
      f("M35 27 C23 26 16 18.5 17 7.5 C28.5 8 36 16 35 27 Z", LEAF),
      f("M37 27 C49 26 56 18.5 55 7.5 C43.5 8 36 16 37 27 Z", LEAF),
      f("M36 27 C30 19 30.5 10 36 3.5 C41.5 10 42 19 36 27 Z", ACT),
      f("M24 52 L48 52 L48.6 55 C46 57.3 43.5 59.3 41 61 C38.5 63 37.5 66.5 36 70 C34.5 66.5 33.5 63 31 61 C28.5 59.3 26 57.3 23.4 55 Z", WHITE),
      f("M36 24.5 C48 24.5 56.5 31.5 56.5 41.5 C56.5 47.5 53 51.8 48.6 55.2 C41 58.6 31 58.6 23.4 55.2 C19 51.8 15.5 47.5 15.5 41.5 C15.5 31.5 24 24.5 36 24.5 Z", "#EE5C8A"),
      ...face(36, 40),
      ...cheeks(36, 45.5, 12, "#FFA3BF"),
    ],
  },
  tulip: {
    ground: YELLOW, shapes: [
      l("M36 46 C36 58 36 66 36 76", ACT, 4),
      f("M35 70 C24 68 18 58 19 46 C30 49 36 58 35 70 Z", LEAF),
      f("M37 70 C48 68 54 58 53 46 C42 49 36 58 37 70 Z", LEAF),
      f("M19 17 C24 19 27 22 28.5 25.5 C30 19 33 14 36 11 C39 14 42 19 43.5 25.5 C45 22 48 19 53 17 C57 35 50 50 36 50 C22 50 15 35 19 17 Z", BLOOM),
      ...face(36, 34),
    ],
  },
  ladybird: {
    ground: GREEN, shapes: [
      l("M30 16 C29 11 26 9 23 9 M42 16 C43 11 46 9 49 9", INK, 2.2),
      o(INK, 36, 24, 13.5, 11.5),
      o(RED, 36, 45, 23, 20.5),
      l("M36 31 V65", INK, 2.2),
      o(INK, 25, 41, 4),
      o(INK, 47, 41, 4),
      o(INK, 27, 54.5, 3.4),
      o(INK, 45, 54.5, 3.4),
      ...face(36, 19, 1, WHITE),
    ],
  },
  peas: {
    ground: YELLOW, shapes: [
      l("M65 29 C67 26 67.5 23.5 67 20.5", ACT, 3.4),
      f("M5.5 31 C15 23 57 23 66.5 31 C62 57 10 57 5.5 31 Z", LEAF),
      o(PEA, 18.5, 36.5, 9.2),
      o(PEA, 53.5, 36.5, 9.2),
      o(PEA, 36, 37.5, 10.6),
      f("M5.5 31 C9 42 22 46.5 36 46.5 C50 46.5 63 42 66.5 31 C65 53 50 58.5 36 58.5 C22 58.5 7 53 5.5 31 Z", ACT),
      ...face(18.5, 34, .74),
      ...face(36, 34.6, .9),
      ...face(53.5, 34, .74),
    ],
  },
  corn: {
    ground: CLAY, shapes: [
      f("M36 6 C45.5 6 50.5 19 50.5 34 C50.5 51 45 62 36 62 C27 62 21.5 51 21.5 34 C21.5 19 26.5 6 36 6 Z", SUN),
      ...[[36, 11.5], [30.5, 16.5], [36, 18], [41.5, 16.5], [27.5, 23], [33, 24.5], [39, 24.5], [44.5, 23]].map(([x, y]) => o("#EFA62B", x!, y!, 2.1, 1.7)),
      f("M36 70 C19 68 9.5 53 13 34 C24 39.5 33.5 52 36 70 Z", LEAF),
      f("M36 70 C53 68 62.5 53 59 34 C48 39.5 38.5 52 36 70 Z", LEAF),
      f("M36 71 C29.5 66 29.5 57 36 51.5 C42.5 57 42.5 66 36 71 Z", ACT),
      ...face(36, 34.5),
    ],
  },
  can: {
    ground: GREEN, move: "translate(4.32 3.32) scale(.88)", shapes: [
      l("M18.5 34 C16 15 44 13 44 33", HANDLE, 4.8),
      l("M46 55 C54 53 55.5 45 59.5 36.5", HANDLE, 5.5),
      o(HANDLE, 60.5, 33.5, 7.4, 3.4, 24),
      f("M15 32 L46.5 32 C48.4 32 49.8 33.4 50 35.2 L52 61.5 C52.2 64 50.4 66 48 66 L13.5 66 C11 66 9.3 64 9.5 61.5 L11.5 35.2 C11.7 33.4 13.1 32 15 32 Z", CAN),
      l("M12 39 L49.6 39", HANDLE, 2.2),
      f("M65.5 42 C67 44.3 67.8 45.6 67.8 46.9 C67.8 48.2 66.8 49.2 65.5 49.2 C64.2 49.2 63.2 48.2 63.2 46.9 C63.2 45.6 64 44.3 65.5 42 Z", "#2E7DF0"),
      ...face(30.5, 50),
      ...cheeks(30.5, 55.5, 12),
    ],
  },
  pumpkin: {
    ground: YELLOW, shapes: [
      f("M32.5 28 C32.5 20 33.5 15.5 38 10.5 L44.5 14.5 C41 18.5 40 22 40 28 Z", ACT),
      l("M42 22 C48 17 54 18 54.5 22 C55 25.5 50.5 26 50.5 22.8", LEAF, 2.4),
      o(RUST, 20.5, 45.5, 13.5, 18),
      o(RUST, 51.5, 45.5, 13.5, 18),
      o(CARROT, 36, 45.5, 17.5, 20.5),
      ...face(36, 43.5),
      ...cheeks(36, 49, 11.5, "#F26B4A"),
    ],
  },
}
