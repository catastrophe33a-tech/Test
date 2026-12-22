export type Piece = {
  src?: string; // file in public/; leave out for a plain coloured card
  color?: string; // card colour when there is no src
  height?: number; // card height when there is no src
  x: number; // centre, in a 1080x1920 frame
  y: number;
  width: number;
  rotate: number;
  from: 'left' | 'right' | 'top' | 'bottom';
  at: number; // second at which the piece starts to enter
};

// Pieces are listed back to front.
export const scene: {background: string; seconds: number; pieces: Piece[]} = {
  background: '#C8501E',
  seconds: 5,
  pieces: [
    {color: '#F2C230', x: 540, y: 1010, width: 760, height: 900, rotate: -4, from: 'bottom', at: 0.4},
    {src: 'card.png', x: 400, y: 760, width: 560, rotate: -7, from: 'left', at: 1.2},
    {src: 'cutout.png', x: 650, y: 1120, width: 600, rotate: 5, from: 'right', at: 2.1},
    {color: '#1F7A78', x: 540, y: 1500, width: 640, height: 110, rotate: 2, from: 'top', at: 3.0},
  ],
};
