export type Colour = string | CanvasGradient;
export class Paint {
  c: CanvasRenderingContext2D;
  constructor(canvas: HTMLCanvasElement) {
    this.c = canvas.getContext('2d')!;
    this.c.lineJoin = this.c.lineCap = 'round';
  }
  at(x: number, y: number, angle = 0, sx = 1, sy = sx) {
    this.c.save();
    this.c.translate(x, y);
    this.c.rotate(angle);
    this.c.scale(sx, sy);
  }
  end() { this.c.restore(); }
  oval(x: number, y: number, rx: number, ry: number, fill: Colour, angle = 0) {
    const c = this.c;
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(x, y, rx, ry, angle, 0, 2 * Math.PI);
    c.fill();
  }
  path(d: string, fill: Colour, stroke?: Colour, w = 2) {
    const c = this.c, p = new Path2D(d);
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = w; c.stroke(p); }
  }
  line(d: string, colour: Colour, width = 3) { this.path(d, '', colour, width); }
  grad(y: number, y2: number, ...colours: string[]) {
    const g = this.c.createLinearGradient(0, y, 0, y2);
    colours.forEach((f, i) => g.addColorStop(i / (colours.length - 1), f));
    return g;
  }
  halo(x: number, y: number, r: number, col: string, height = r) {
    this.at(x, y, 0, 1, height / r);
    const g = this.c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, col);
    g.addColorStop(1, col.slice(0, 7) + '00');
    this.oval(0, 0, r, r, g);
    this.end();
  }
  star(x: number, y: number, r: number, colour: Colour, a = 0) {
    this.at(x, y, a, r / 10);
    this.path('M0 -12 Q1 -2 10 0 Q1 2 0 12 Q-1 2 -10 0 Q-1 -2 0 -12', colour);
    this.end();
  }
}
