export type Ramp = [string, string, string];

/** Root, body and sheen of each face of the cloth. */
export interface Palette {
  front: Ramp;
  back: Ramp;
}

/** `front[1]` and `back[1]` must match --front and --back in global.css. */
export const palette: Palette = {
  front: ['#88c0a4', '#b4e3cb', '#e6fff3'],
  back: ['#00251c', '#00614a', '#22bd8d'],
};

export const rgb = (hex: string): [number, number, number, number] => [
  parseInt(hex.slice(1, 3), 16) / 255,
  parseInt(hex.slice(3, 5), 16) / 255,
  parseInt(hex.slice(5, 7), 16) / 255,
  1,
];
