/** The drawings a person can have as their picture, in the order they are shown: no two of one colour side by side. What they look like is in src/parts/drawings.ts. */
export const DRAWINGS = ["potsy", "sunflower", "strawberry", "carrot", "frog", "cactus", "tomato", "bee", "avocado", "aubergine", "mushroom", "lemon", "snail", "radish", "tulip", "ladybird", "peas", "corn", "can", "pumpkin"] as const
export type Drawing = (typeof DRAWINGS)[number]
export const isDrawing = (v: unknown): v is Drawing => DRAWINGS.includes(v as Drawing)
