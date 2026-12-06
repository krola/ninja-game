'use strict';
// Pętla gry ze stałym krokiem fizyki (120 Hz) i przełączanie scen.

const Game = {
  scene: null,
  setScene(s) {
    this.scene = s;
  },
};

(function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  // ostre piksele na ekranach HiDPI
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW_W * dpr;
  canvas.height = VIEW_H * dpr;

  function fit() {
    const s = Math.min(innerWidth / VIEW_W, innerHeight / VIEW_H);
    canvas.style.width = Math.floor(VIEW_W * s) + 'px';
    canvas.style.height = Math.floor(VIEW_H * s) + 'px';
  }
  addEventListener('resize', fit);
  fit();

  Save.load();
  Weapon.load();
  Input.init(canvas);
  Art.init(ctx);
  Game.setScene(new TitleScene());

  const STEP = 1 / 120;
  let last = performance.now(), acc = 0;
  function frame(now) {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= STEP) {
      Game.scene.update(STEP);
      Input.endFrame();
      acc -= STEP;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    Game.scene.draw(ctx);
    drawPaperOverlay(ctx);
    requestAnimationFrame(frame);
  }
  // poczekaj na fonty, żeby karty nie mrugały zastępczą czcionką
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(frame));
})();
