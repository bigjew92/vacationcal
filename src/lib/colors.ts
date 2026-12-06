// Curated palette: each color has >= 4.5:1 contrast with white text and is
// visually distinct from its neighbours.
export const PALETTE = [
  { hex: '#2563eb', name: 'Blue' },
  { hex: '#dc2626', name: 'Red' },
  { hex: '#15803d', name: 'Green' },
  { hex: '#9333ea', name: 'Purple' },
  { hex: '#c2410c', name: 'Orange' },
  { hex: '#0e7490', name: 'Cyan' },
  { hex: '#be185d', name: 'Pink' },
  { hex: '#a16207', name: 'Amber' },
  { hex: '#4f46e5', name: 'Indigo' },
  { hex: '#0f766e', name: 'Teal' },
  { hex: '#4d7c0f', name: 'Lime' },
  { hex: '#475569', name: 'Slate' },
] as const;

export const PALETTE_HEX: string[] = PALETTE.map((c) => c.hex);

export function isPaletteColor(hex: string): boolean {
  return PALETTE_HEX.includes(hex.toLowerCase());
}

/** Picks the least-used palette color so new members get distinct colors. */
export function pickColor(used: string[]): string {
  const counts = new Map(PALETTE_HEX.map((h) => [h, 0]));
  for (const u of used) if (counts.has(u)) counts.set(u, counts.get(u)! + 1);
  let best = PALETTE_HEX[0];
  for (const h of PALETTE_HEX) if (counts.get(h)! < counts.get(best)!) best = h;
  return best;
}
