import { Paint } from './paint';

export const cloth = 'M147 71 Q520 112 969 78 Q930 266 973 505 Q531 478 141 511 Q171 264 147 71Z';

// Painted once. The original Moon Beach peeks through the wings.
export function beach(image: HTMLImageElement) {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 800;
  const p = new Paint(canvas), c = p.c;
  c.drawImage(image, 135, -12, 1280, 800);
  p.at(270, 0, 0, -1, 1);
  c.drawImage(image, 0, 0, 135, 800, 135, -12, 135, 800);
  p.end();
  c.fillStyle = p.grad(0, 800, '#18225edb', '#5240a946', '#a657c03b', '#504596');
  c.fillRect(0, 0, 1280, 800);
  let seed = 91;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 138; i++) {
    const x = rand() * 1280, y = rand() * 345;
    if (i % 6) p.oval(x, y, 1.5, 1.5, '#fffbda8a');
    else p.star(x, y, 3 + rand() * 6, '#fff7e3');
  }
  p.halo(1068, 170, 208, '#fff0bfa8');
  p.oval(1068, 170, 139, 139, '#fff2c179');
  p.halo(585, 548, 640, '#ffd59ce6', 200);
  p.oval(537, 520, 487, 29, '#5744774f');
  // A shallow tidepool with broken edges and reflected lights
  p.path('M-10 640 Q149 599 281 623 T571 621 T931 631 Q1142 661 1320 614 V760 Q1162 712 1060 745 T789 752 Q659 726 490 771 T-10 748Z',
    p.grad(604, 778, '#99b4df85', '#768cce96', '#79cbdf80'));
  for (let i = 0; i < 228; i++) {
    const x = 1280 * rand(), y = 528 + rand() * 270;
    p.oval(x, y, rand() * (y > 661 ? 27 : 6), .6 + rand() * 1.6, i % 3 ? '#fff3dd55' : '#67458332');
  }
  for (const side of [1, -1]) {
    p.at(side === 1 ? 0 : 1280, 0, 0, side, 1);
    p.path('M-15 556 Q114 201 12 -35 H94 Q166 180 94 536 Q53 566 -15 556',
      p.grad(0, 552, '#2d2756', '#75476c', '#413263'));
    p.line('M84 -19 Q146 173 89 491', '#ffac7d67', 9);
    for (let i = 0; i < 7; i++) {
      p.at(66 + 18 * Math.sin(i * .8), 100 + i * 62);
      p.line('M-31 3 Q-4 15 23 6', '#241e4d63', 7);
      p.line('M0 18 L17 14', '#d5828666', 3);
      p.end();
    }
    for (let i = 0; i < 9; i++) {
      p.at(52, 527, i * .33 - 1.3, .66 + rand() * .63);
      p.path('M0 0 C-58 -60 -21 -125 0 -143 C30 -111 38 -26 0 0', p.grad(-140, 0, i%2 ? '#19d5c2' : '#5196ce', '#29346d'));
      p.line('M0 -6 L-3 -108', '#96f4cf57', 3);
      p.end();
    }
    for (let i = 0; i < 4; i++) {
      const x = 27 + i * 34, y = 427 + 53 * Math.sin(i * 2);
      p.line(`M70 515 Q67 423 ${x} ${y}`, '#285c85', 5);
      p.halo(x, y, 36, '#8afff8');
      p.oval(x, y, 10, 13, '#a7ffea');
    }
    for (let i = 0; i < 7; i++) {
      p.at(18, 2, i * .37 - .09, .76 + rand() * .7);
      p.path('M0 0 Q39 -48 127 -13 L105 -9 Q165 -7 183 32 Q112 -2 82 13 L90 4 Q47 21 0 0', p.grad(-19, 26, '#146381', '#17264b'));
      p.end();
    }
    p.end();
  }
  // Ropes, cloth hem and a hand-stitched border
  for (const d of ['M81 53 L212 93 M910 94 L1207 38','M36 531 L192 490 M910 482 L1217 525']) {
    p.line(d, '#4b3557', 11);
    p.line(d, '#d18768', 5);
  }
  p.path(cloth, p.grad(78, 505, '#ffdbab', '#fff3c8', '#ffdfac', '#eda282'), '#733c5d', 7);
  p.path('M150 76 Q181 303 146 504 L187 459 Q169 288 195 122Z M965 84 L924 123 Q912 264 926 455 L968 500 Q929 276 965 84', '#c1666236');
  p.line('M163 90 Q530 132 951 96 Q917 289 955 486 Q567 460 158 493 Q193 273 163 90Z', '#fffae197', 6);
  c.setLineDash([6, 9]);
  p.line('M170 99 Q510 140 944 104 Q909 303 948 479 Q538 456 166 486 Q196 267 170 99Z', '#c2655d8f', 2);
  c.setLineDash([]);
  for (const [x, y] of [[162,88],[951,94],[158,491],[954,486]]) {
    p.oval(x, y, 11, 11, '#ffde87');
    p.oval(x, y, 7, 7, '#613955');
  }
  // Hanging shell lights
  p.line('M75 5 Q580 113 1215 4', '#362552', 5);
  for (let i = 0; i < 16; i++) {
    const u = (i + .5) / 16, x = 75 + 1010*u + 130*u*u, y = 5 + 216*u*(1-u);
    p.at(x, y, .24 - .5*u);
    p.line('M0 0 V10', '#543056', 5);
    const colour = ['#ffe589','#ff9b7c','#82fff0'][i%3];
    p.halo(0, 20, 32, colour+'ad');
    p.oval(0, 19, 8, 11, colour);
    p.oval(-2, 16, 2, 4, '#ffffda');
    p.end();
  }
  // Subtle tooth in the cloth and sand
  for (let i = 0; i < 42500; i++) {
    c.fillStyle = i%2 ? '#6d34430c' : '#fffff621';
    c.fillRect(rand()*1280, rand()*800, rand()*3, 1);
  }
  return canvas;
}
