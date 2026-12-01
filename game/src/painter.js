// The painter: everything Neon Meteor Breaker shows on its canvas.
//
// One draw call paints a whole frame from the simulation state: the neon sky,
// the HUD (score big at top centre, wave and combo top left, hearts, credits
// and best top right), the ship, meteors, bullets, power-ups and particles,
// then the title, pause or game-over panel for the current screen. Nothing
// here touches the simulation; it only reads it.

import { BULLET, PALETTE, POWERUP, SHIP, VIEW } from './settings.js';
import { comboMultiplier } from './simulation.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FONT_TITLE = 'bold 64px "Courier New", monospace';
const FONT_BIG = 'bold 46px "Courier New", monospace';
const FONT_MED = 'bold 26px "Courier New", monospace';
const FONT_SMALL = 'bold 17px "Courier New", monospace';
const FONT_TINY = 'bold 13px "Courier New", monospace';

/** Six-digit score, as the arcade cabinet would print it. */
export function formatScore(score) {
  return String(Math.max(0, Math.floor(score))).padStart(6, '0');
}

/** A heart path centred at (x, y), `size` across. */
function heartPath(ctx, x, y, size) {
  const s = size / 16;
  ctx.beginPath();
  ctx.moveTo(x, y + 5 * s);
  ctx.bezierCurveTo(x - 9 * s, y - 3 * s, x - 5 * s, y - 9 * s, x, y - 4 * s);
  ctx.bezierCurveTo(x + 5 * s, y - 9 * s, x + 9 * s, y - 3 * s, x, y + 5 * s);
  ctx.closePath();
}

/** A jagged rock outline for a meteor, stable for its seed angle. */
function rockPath(ctx, meteor) {
  const points = 9;
  ctx.beginPath();
  for (let i = 0; i <= points; i += 1) {
    const angle = meteor.rot + (i / points) * Math.PI * 2;
    const wobble = 0.82 + 0.18 * Math.sin(angle * 3 + meteor.r);
    const px = meteor.x + Math.cos(angle) * meteor.r * wobble;
    const py = meteor.y + Math.sin(angle) * meteor.r * wobble;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function createPainter(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  function drawSky(state, nowMs) {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    grad.addColorStop(0, PALETTE.backgroundTop);
    grad.addColorStop(1, PALETTE.backgroundBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Faint perspective grid, low on the screen, like a cabinet floor.
    ctx.strokeStyle = PALETTE.gridLine;
    ctx.lineWidth = 1;
    for (let x = 0; x <= VIEW.width; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, 430);
      ctx.lineTo(x + (x - VIEW.width / 2) * 0.25, VIEW.height);
      ctx.stroke();
    }
    for (let y = 470; y < VIEW.height; y += 42) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(VIEW.width, y);
      ctx.stroke();
    }
    // Stars, twinkling on a fixed clock so a staged frame never flickers.
    for (const star of state.stars) {
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(nowMs / 900 + star.phase));
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = PALETTE.star;
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawHearts(state, x, y) {
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < state.lives ? PALETTE.heart : 'rgba(255, 59, 107, 0.22)';
      heartPath(ctx, x + i * 30, y, 22);
      ctx.fill();
    }
  }

  function drawHud(state, best) {
    // Score, big and centred, the first thing the eye finds.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = PALETTE.dimText;
    ctx.font = FONT_TINY;
    ctx.fillText('S C O R E', VIEW.width / 2, 24);
    ctx.fillStyle = PALETTE.text;
    ctx.font = FONT_BIG;
    ctx.shadowColor = '#7a5cff';
    ctx.shadowBlur = 18;
    ctx.fillText(formatScore(state.score), VIEW.width / 2, 66);
    ctx.shadowBlur = 0;
    // Wave and combo, top left.
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.font = FONT_MED;
    ctx.fillText(`WAVE ${state.wave}`, 28, 40);
    const mult = comboMultiplier(state);
    ctx.fillStyle = mult > 1 ? PALETTE.comboGold : PALETTE.dimText;
    ctx.font = FONT_SMALL;
    ctx.fillText(mult > 1 ? `COMBO x${mult}` : 'COMBO x1', 28, 68);
    if (state.ship.spreadUntil > state.elapsed) {
      ctx.fillStyle = PALETTE.shipHull;
      ctx.fillText('SPREAD SHOT', 28, 92);
    }
    // Lives, credits and best, top right.
    drawHearts(state, VIEW.width - 108, 30);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.dimText;
    ctx.font = FONT_SMALL;
    ctx.fillText(`CREDITS ${String(state.credits).padStart(2, '0')}`, VIEW.width - 28, 66);
    ctx.fillText(`BEST ${formatScore(best)}`, VIEW.width - 28, 92);
    ctx.textAlign = 'left';
  }

  function drawShip(state, nowMs) {
    const ship = state.ship;
    if (ship.invuln > 0 && Math.floor(nowMs / 90) % 2 === 0) return; // blink while invulnerable
    const cx = ship.x + ship.width / 2;
    const cy = ship.y + ship.height / 2;
    const flame = 10 + 6 * Math.sin(nowMs / 55);
    ctx.save();
    if (state.shake > 0) {
      ctx.translate((Math.sin(nowMs / 17) * 4), (Math.cos(nowMs / 23) * 3));
    }
    // Engine flame.
    ctx.fillStyle = '#ff9a3d';
    ctx.beginPath();
    ctx.moveTo(cx - 9, ship.y + ship.height - 2);
    ctx.lineTo(cx, ship.y + ship.height + flame);
    ctx.lineTo(cx + 9, ship.y + ship.height - 2);
    ctx.closePath();
    ctx.fill();
    // Hull: a swept dart, cyan with a magenta spine.
    ctx.fillStyle = PALETTE.shipHull;
    ctx.shadowColor = PALETTE.shipHull;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(cx, ship.y - 6);
    ctx.lineTo(cx + ship.width / 2, ship.y + ship.height);
    ctx.lineTo(cx + 12, ship.y + ship.height - 8);
    ctx.lineTo(cx - 12, ship.y + ship.height - 8);
    ctx.lineTo(cx - ship.width / 2, ship.y + ship.height);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.shipTrim;
    ctx.beginPath();
    ctx.moveTo(cx, ship.y - 6);
    ctx.lineTo(cx + 7, ship.y + ship.height - 12);
    ctx.lineTo(cx - 7, ship.y + ship.height - 12);
    ctx.closePath();
    ctx.fill();
    // Cockpit.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, ship.y + 12, 5, 0, Math.PI * 2);
    ctx.fill();
    // Shield ring when a shield is held.
    if (ship.shield) {
      ctx.strokeStyle = 'rgba(55, 244, 255, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 46, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBullets(state) {
    ctx.fillStyle = PALETTE.bullet;
    ctx.shadowColor = PALETTE.bullet;
    ctx.shadowBlur = 10;
    for (const bullet of state.bullets) {
      ctx.fillRect(bullet.x - BULLET.width / 2, bullet.y - BULLET.height / 2, BULLET.width, BULLET.height);
    }
    ctx.shadowBlur = 0;
  }

  function drawMeteors(state) {
    for (const meteor of state.meteors) {
      if (meteor.gold) {
        ctx.shadowColor = PALETTE.gold;
        ctx.shadowBlur = 26;
      }
      rockPath(ctx, meteor);
      ctx.fillStyle = meteor.gold ? PALETTE.gold : PALETTE.meteorRock;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = meteor.gold ? '#fff3b0' : PALETTE.meteorHot;
      ctx.lineWidth = 2;
      ctx.stroke();
      // Craters, and a hit-point pips row on a gold meteor.
      ctx.fillStyle = meteor.gold ? 'rgba(146, 96, 0, 0.55)' : 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.arc(meteor.x - meteor.r * 0.3, meteor.y - meteor.r * 0.2, meteor.r * 0.22, 0, Math.PI * 2);
      ctx.arc(meteor.x + meteor.r * 0.35, meteor.y + meteor.r * 0.25, meteor.r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      if (meteor.gold && meteor.maxHp > 1) {
        // Hit-point pips: one small dot per hit left, under the meteor.
        ctx.fillStyle = '#7a5200';
        const total = meteor.hp * 10;
        const startX = meteor.x - (total - 10) / 2;
        for (let i = 0; i < meteor.hp; i += 1) {
          ctx.beginPath();
          ctx.arc(startX + i * 10, meteor.y + meteor.r + 14, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawPowerups(state, nowMs) {
    for (const drop of state.powerups) {
      const bob = Math.sin(nowMs / 200 + drop.x) * 3;
      const y = drop.y + bob;
      const label = drop.kind === 'spread' ? 'S' : drop.kind === 'shield' ? 'O' : '+';
      const colour = drop.kind === 'life' ? PALETTE.heart : drop.kind === 'shield' ? PALETTE.shipHull : PALETTE.gold;
      ctx.save();
      ctx.shadowColor = colour;
      ctx.shadowBlur = 18;
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(drop.x, y, POWERUP.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0b0620';
      ctx.font = FONT_MED;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, drop.x, y + 1);
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      ctx.restore();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawPanel(title, lines) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(240, 190, 800, 330);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    ctx.strokeRect(240, 190, 800, 330);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = FONT_TITLE;
    ctx.shadowColor = '#7a5cff';
    ctx.shadowBlur = 22;
    ctx.fillText(title, VIEW.width / 2, 268);
    ctx.shadowBlur = 0;
    ctx.font = FONT_MED;
    let y = 330;
    for (const line of lines) {
      ctx.fillText(line, VIEW.width / 2, y);
      y += 42;
    }
    ctx.textAlign = 'left';
  }

  function draw(screen, state, best, nowMs) {
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    drawSky(state, nowMs);
    drawHud(state, best);
    drawMeteors(state);
    drawPowerups(state, nowMs);
    drawBullets(state);
    drawParticles(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawShip(state, nowMs);
    if (state.banner > 0 && screen === SCREEN_PLAY) {
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.text;
      ctx.font = FONT_TITLE;
      ctx.shadowColor = '#ff2fd6';
      ctx.shadowBlur = 26;
      ctx.fillText(`WAVE ${state.wave}`, VIEW.width / 2, 300);
      ctx.shadowBlur = 0;
      ctx.textAlign = 'left';
    }
    if (screen === SCREEN_TITLE) {
      drawPanel('NEON METEOR BREAKER', [
        'Shoot the falling meteors. Clear the wave, climb the combo.',
        'Gold meteors are worth 500 and always drop a power-up.',
        '',
        'ARROWS / MOUSE to move   SPACE / CLICK to fire   P to pause',
        'PRESS SPACE OR CLICK TO START',
      ]);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['Press P or Space to keep playing.']);
    } else if (screen === SCREEN_OVER) {
      drawPanel('GAME OVER', [
        `FINAL SCORE  ${formatScore(state.score)}`,
        `WAVE REACHED  ${state.wave}`,
        `BEST  ${formatScore(best)}`,
        '',
        'PRESS SPACE OR CLICK TO PLAY AGAIN',
      ]);
    }
  }

  return { draw };
}
