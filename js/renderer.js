/**
 * Antique 1906 Cartographic & Patent-Engraved Canvas2D Renderer
 *
 * Renders the Markov Train Simulation as a Royal Society survey plate with
 * rag-paper grain, topographic contour basins, crosstie railways, double-tracked
 * mainlines, articulated modular trains, live Markov transition callouts, and
 * an Edwardian kymograph signal strip-chart.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./engine.js'));
  } else {
    root.MarkovTrainRenderer = factory(root.MarkovTrainEngine);
  }
}(typeof self !== 'undefined' ? self : this, function (Engine) {
  'use strict';

  const CARRIAGE_SPECS = Engine.CARRIAGE_SPECS;

  function sampleTrailAtDistance(trail, targetDist) {
    if (!trail || trail.length === 0) return null;
    if (targetDist <= 0 || trail.length === 1) return trail[0];

    let acc = 0;
    for (let i = 0; i < trail.length - 1; i++) {
      const a = trail[i];
      const b = trail[i + 1];
      const seg = Math.hypot(b.x - a.x, b.y - a.y);
      if (acc + seg >= targetDist && seg > 0.001) {
        const t = (targetDist - acc) / seg;
        return {
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
          angle: Math.atan2(a.y - b.y, a.x - b.x)
        };
      }
      acc += seg;
    }
    return trail[trail.length - 1];
  }

  class PlateRenderer {
    constructor(canvas, kymographCanvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.kymoCanvas = kymographCanvas || null;
      this.kymoCtx = kymographCanvas ? kymographCanvas.getContext('2d') : null;

      this.width = Engine.MAP_WIDTH;
      this.height = Engine.MAP_HEIGHT;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.showProbabilities = true;
      this.showLabels = true;
      this.showContours = true;

      this._setupCanvasSizing();
      this.paperBuffer = this._buildPaperPlateBuffer();
    }

    _setupCanvasSizing() {
      this.canvas.width = this.width * this.dpr;
      this.canvas.height = this.height * this.dpr;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      if (this.kymoCanvas && this.kymoCtx) {
        const kw = this.kymoCanvas.getAttribute('width') ? Number(this.kymoCanvas.getAttribute('width')) : 960;
        const kh = this.kymoCanvas.getAttribute('height') ? Number(this.kymoCanvas.getAttribute('height')) : 112;
        this.kymoW = kw;
        this.kymoH = kh;
        this.kymoCanvas.width = kw * this.dpr;
        this.kymoCanvas.height = kh * this.dpr;
        this.kymoCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      }
    }

    /**
     * Pre-render the static 1906 rag-paper sheet, fine survey graticules,
     * double border frame, compass rose, and engraved scale bar once.
     */
    _buildPaperPlateBuffer() {
      const off = document.createElement('canvas');
      off.width = this.width;
      off.height = this.height;
      const c = off.getContext('2d');
      const W = this.width;
      const H = this.height;

      // 1. Aged rag-paper radial parchment tone
      const grad = c.createRadialGradient(W * 0.5, H * 0.48, 60, W * 0.5, H * 0.5, W * 0.65);
      grad.addColorStop(0, '#f7efe0');
      grad.addColorStop(0.68, '#efe3ca');
      grad.addColorStop(1, '#dfd0b0');
      c.fillStyle = grad;
      c.fillRect(0, 0, W, H);

      // 2. Subtle deterministic rag-paper grain & foxing marks
      let seed = 19060914;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      for (let i = 0; i < 4200; i++) {
        const x = rand() * W;
        const y = rand() * H;
        const alpha = 0.015 + rand() * 0.03;
        c.fillStyle = rand() > 0.5
          ? 'rgba(108, 84, 52, ' + alpha.toFixed(3) + ')'
          : 'rgba(255, 250, 238, ' + (alpha * 0.8).toFixed(3) + ')';
        c.fillRect(x, y, 1 + rand() * 2, 1);
      }
      // Occasional antique foxing speckles
      for (let i = 0; i < 24; i++) {
        c.beginPath();
        c.arc(rand() * W, rand() * H, 1 + rand() * 2.2, 0, Math.PI * 2);
        c.fillStyle = 'rgba(139, 108, 68, ' + (0.07 + rand() * 0.09).toFixed(3) + ')';
        c.fill();
      }

      // 3. Outer & inner engraved plate borders
      const pad = 16;
      c.strokeStyle = '#231d18';
      c.lineWidth = 1.6;
      c.strokeRect(pad, pad, W - pad * 2, H - pad * 2);

      c.lineWidth = 0.6;
      c.strokeRect(pad + 4, pad + 4, W - (pad + 4) * 2, H - (pad + 4) * 2);

      // 4. Fine survey latitude/longitude graticule & border ticks
      const gridStep = 80;
      c.save();
      c.strokeStyle = 'rgba(35, 29, 24, 0.075)';
      c.lineWidth = 0.6;
      c.font = 'italic 9px "Baskerville", Georgia, serif';
      c.fillStyle = 'rgba(59, 49, 41, 0.58)';
      c.textAlign = 'center';

      let degX = 0;
      for (let x = pad + 44; x < W - pad - 20; x += gridStep) {
        c.beginPath();
        c.moveTo(x, pad + 4);
        c.lineTo(x, H - pad - 4);
        c.stroke();

        // Top & bottom border ticks
        c.strokeStyle = 'rgba(35, 29, 24, 0.45)';
        c.beginPath();
        c.moveTo(x, pad);
        c.lineTo(x, pad + 6);
        c.moveTo(x, H - pad);
        c.lineTo(x, H - pad - 6);
        c.stroke();
        c.strokeStyle = 'rgba(35, 29, 24, 0.075)';

        c.fillText((degX * 5) + '°E', x, pad + 15);
        degX++;
      }

      c.textAlign = 'left';
      const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
      let rIdx = 0;
      for (let y = pad + 56; y < H - pad - 20; y += gridStep) {
        c.beginPath();
        c.moveTo(pad + 4, y);
        c.lineTo(W - pad - 4, y);
        c.stroke();

        c.strokeStyle = 'rgba(35, 29, 24, 0.45)';
        c.beginPath();
        c.moveTo(pad, y);
        c.lineTo(pad + 6, y);
        c.moveTo(W - pad, y);
        c.lineTo(W - pad - 6, y);
        c.stroke();
        c.strokeStyle = 'rgba(35, 29, 24, 0.075)';

        c.fillText(roman[rIdx % roman.length], pad + 9, y - 3);
        rIdx++;
      }
      c.restore();

      // 5. Cartographic watermarks
      c.save();
      c.fillStyle = 'rgba(59, 49, 41, 0.24)';
      c.font = 'italic 13px "Baskerville", Georgia, serif';
      c.textAlign = 'right';
      c.fillText('T E R R A   I N C O G N I T A', W - 34, 48);
      c.textAlign = 'left';
      c.font = '10px "Baskerville", Georgia, serif';
      c.fillStyle = 'rgba(59, 49, 41, 0.55)';
      c.fillText('PLATE IV. — CARTOGRAPHIC RAIL-GRAPH SURVEY Gₜ', 34, 47);
      c.restore();

      // 6. Antique Compass Rose (bottom-left)
      this._drawCompassRose(c, 64, H - 64, 24);

      // 7. Scale bar (bottom-right)
      c.save();
      const sx = W - 182;
      const sy = H - 36;
      c.strokeStyle = 'rgba(35, 29, 24, 0.65)';
      c.fillStyle = 'rgba(35, 29, 24, 0.65)';
      c.lineWidth = 1;
      c.strokeRect(sx, sy, 144, 5);
      for (let i = 0; i < 6; i += 2) {
        c.fillRect(sx + i * 24, sy, 24, 5);
      }
      c.font = 'italic 9px "Baskerville", Georgia, serif';
      c.textAlign = 'center';
      c.fillText('Scale: 100 Inferential Leagues (Gₜ)', sx + 72, sy - 5);
      c.restore();

      return off;
    }

    _drawCompassRose(c, cx, cy, r) {
      c.save();
      c.translate(cx, cy);
      c.strokeStyle = 'rgba(35, 29, 24, 0.52)';
      c.fillStyle = 'rgba(35, 29, 24, 0.55)';
      c.lineWidth = 0.8;

      c.beginPath();
      c.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      c.stroke();

      // Cardinal 4-point star
      for (let i = 0; i < 4; i++) {
        c.save();
        c.rotate((i * Math.PI) / 2);
        c.beginPath();
        c.moveTo(0, -r);
        c.lineTo(3.5, -3.5);
        c.lineTo(0, 0);
        c.closePath();
        c.fill();
        c.beginPath();
        c.moveTo(0, -r);
        c.lineTo(-3.5, -3.5);
        c.lineTo(0, 0);
        c.closePath();
        c.stroke();
        c.restore();
      }

      c.font = 'bold 8.5px "Baskerville", Georgia, serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('N', 0, -r - 7);
      c.fillText('S', 0, r + 7);
      c.fillText('E', r + 7, 0);
      c.fillText('W', -r - 8, 0);
      c.restore();
    }

    render(sim) {
      const ctx = this.ctx;
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // 1. Blit pre-rendered rag-paper plate
      ctx.drawImage(this.paperBuffer, 0, 0);

      // 1b. Antique colored geographic obstacles (Lakes & Alpine Mountains)
      if (sim.obstacles && sim.obstacles.length > 0) {
        this._drawObstacles(ctx, sim);
      }

      // 2. Topographic resource basins (empirical coal & ether seams)
      if (this.showContours) {
        this._drawBasins(ctx, sim);
      }

      // 3. Pruned rust ghosts
      this._drawPrunedGhosts(ctx, sim);

      // 4. Railway tracks (single, double-tracked mainlines, frontier, rusting)
      this._drawEdges(ctx, sim);

      // 5. Switch-point Markov probability callouts (Eq. 2) for selected train
      if (this.showProbabilities) {
        this._drawMarkovProbabilities(ctx, sim);
      }

      // 6. Signal-box junctions & Classification Roundhouses
      this._drawVertices(ctx, sim);

      // 7. Sepia steam plumes
      this._drawSteam(ctx, sim);

      // 8. Articulated modular Markov Trains
      this._drawTrains(ctx, sim);

      // 9. Engraved event callouts (Refits, Fusions, Surveys)
      this._drawEffects(ctx, sim);

      // 10. Subtle epoch stamp in top-right corner
      ctx.save();
      ctx.fillStyle = 'rgba(35, 29, 24, 0.72)';
      ctx.font = 'italic 10.5px "Baskerville", Georgia, serif';
      ctx.textAlign = 'right';
      const stats = sim.getStats();
      ctx.fillText(
        'Epoch ' + stats.epoch + '  ·  |Eₜ| = ' + stats.edgeCount +
          '  ·  η̄ = ' + stats.meanEfficiency.toFixed(2) +
          '  ·  𝒦 = ' + stats.cumulativeYieldK.toFixed(0),
        this.width - 34,
        64
      );
      ctx.restore();

      // 11. Interactive Hover Drafting Tooltip
      if (this.hoverInfo && this.hoverInfo.hit) {
        this._drawHoverTooltip(ctx, this.hoverInfo);
      }

      ctx.restore();

      // Update companion kymograph chart
      if (this.kymoCtx) {
        this.renderKymograph(sim);
      }
    }

    _traceSmoothPolygon(ctx, pts, scale, cx, cy) {
      const s = scale != null ? scale : 1.0;
      const mapped = pts.map((p) => ({
        x: cx + (p.x - cx) * s,
        y: cy + (p.y - cy) * s
      }));
      const n = mapped.length;
      if (n < 3) return;
      ctx.beginPath();
      const firstMidX = (mapped[n - 1].x + mapped[0].x) * 0.5;
      const firstMidY = (mapped[n - 1].y + mapped[0].y) * 0.5;
      ctx.moveTo(firstMidX, firstMidY);
      for (let i = 0; i < n; i++) {
        const cur = mapped[i];
        const nxt = mapped[(i + 1) % n];
        ctx.quadraticCurveTo(cur.x, cur.y, (cur.x + nxt.x) * 0.5, (cur.y + nxt.y) * 0.5);
      }
      ctx.closePath();
    }

    _drawObstacles(ctx, sim) {
      for (let i = 0; i < sim.obstacles.length; i++) {
        const ob = sim.obstacles[i];
        ctx.save();

        if (ob.kind === 'lake') {
          // Hand-tinted 1906 Prussian-cerulean inland sea wash
          this._traceSmoothPolygon(ctx, ob.pts, 1.0, ob.x, ob.y);
          const grad = ctx.createRadialGradient(ob.x, ob.y, 12, ob.x, ob.y, Math.max(ob.rx, ob.ry) * 1.15);
          grad.addColorStop(0, 'rgba(130, 174, 184, 0.58)');
          grad.addColorStop(0.68, 'rgba(164, 198, 202, 0.50)');
          grad.addColorStop(1, 'rgba(186, 212, 210, 0.42)');
          ctx.fillStyle = grad;
          ctx.fill();

          // Subtle antique horizontal water-engraving lines clipped to lake
          ctx.save();
          ctx.clip();
          ctx.strokeStyle = 'rgba(31, 73, 89, 0.16)';
          ctx.lineWidth = 0.7;
          for (let wy = ob.y - ob.ry * 1.25; wy < ob.y + ob.ry * 1.25; wy += 7) {
            ctx.beginPath();
            ctx.moveTo(ob.x - ob.rx * 1.3, wy);
            ctx.lineTo(ob.x + ob.rx * 1.3, wy);
            ctx.stroke();
          }
          ctx.restore();

          // Crisp Prussian coastline & concentric bathymetry shoreline ripples
          this._traceSmoothPolygon(ctx, ob.pts, 1.0, ob.x, ob.y);
          ctx.strokeStyle = '#1f4959';
          ctx.lineWidth = 1.65;
          ctx.stroke();

          this._traceSmoothPolygon(ctx, ob.pts, 0.90, ob.x, ob.y);
          ctx.strokeStyle = 'rgba(31, 73, 89, 0.45)';
          ctx.lineWidth = 0.75;
          ctx.stroke();

          this._traceSmoothPolygon(ctx, ob.pts, 0.80, ob.x, ob.y);
          ctx.strokeStyle = 'rgba(31, 73, 89, 0.25)';
          ctx.lineWidth = 0.6;
          ctx.stroke();

          // Vintage italic nautical label
          ctx.fillStyle = '#173845';
          ctx.font = 'italic bold 13px "Baskerville", Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText(ob.name, ob.x, ob.y - 2);
          ctx.font = '9px "Baskerville", Georgia, serif';
          ctx.fillStyle = 'rgba(23, 56, 69, 0.72)';
          ctx.fillText('I N L A N D   S E A', ob.x, ob.y + 13);
        } else {
          // Hand-tinted 1906 Alpine Mountain Massif
          this._traceSmoothPolygon(ctx, ob.pts, 1.0, ob.x, ob.y);
          const mGrad = ctx.createRadialGradient(ob.x, ob.y, 10, ob.x, ob.y, Math.max(ob.rx, ob.ry) * 1.15);
          mGrad.addColorStop(0, 'rgba(138, 114, 88, 0.46)');
          mGrad.addColorStop(0.7, 'rgba(168, 146, 116, 0.34)');
          mGrad.addColorStop(1, 'rgba(186, 168, 138, 0.16)');
          ctx.fillStyle = mGrad;
          ctx.fill();

          ctx.strokeStyle = 'rgba(74, 58, 42, 0.55)';
          ctx.lineWidth = 1.15;
          ctx.setLineDash([4, 3]);
          ctx.stroke();
          ctx.setLineDash([]);

          // Classic engraved 19th-century mountain peak triangles (sunlit west, hatched east)
          const peaks = [
            { dx: -ob.rx * 0.36, dy: -ob.ry * 0.10, w: 36, h: 30 },
            { dx: ob.rx * 0.28, dy: -ob.ry * 0.16, w: 34, h: 28 },
            { dx: -ob.rx * 0.04, dy: -ob.ry * 0.22, w: 46, h: 40 },
            { dx: -ob.rx * 0.22, dy: ob.ry * 0.24, w: 34, h: 26 },
            { dx: ob.rx * 0.24, dy: ob.ry * 0.20, w: 38, h: 30 }
          ];
          for (let pIdx = 0; pIdx < peaks.length; pIdx++) {
            const pk = peaks[pIdx];
            const px = ob.x + pk.dx;
            const py = ob.y + pk.dy;
            const hw = pk.w * 0.5;

            // Sunlit left slope
            ctx.beginPath();
            ctx.moveTo(px, py - pk.h * 0.65);
            ctx.lineTo(px - hw, py + pk.h * 0.35);
            ctx.lineTo(px + 2, py + pk.h * 0.35);
            ctx.closePath();
            ctx.fillStyle = '#efe2c7';
            ctx.fill();

            // Shaded right slope
            ctx.beginPath();
            ctx.moveTo(px, py - pk.h * 0.65);
            ctx.lineTo(px + 2, py + pk.h * 0.35);
            ctx.lineTo(px + hw, py + pk.h * 0.35);
            ctx.closePath();
            ctx.fillStyle = 'rgba(84, 67, 50, 0.56)';
            ctx.fill();

            // Engraved ridge outline & snow cap notch
            ctx.beginPath();
            ctx.moveTo(px - hw, py + pk.h * 0.35);
            ctx.lineTo(px, py - pk.h * 0.65);
            ctx.lineTo(px + hw, py + pk.h * 0.35);
            ctx.moveTo(px, py - pk.h * 0.65);
            ctx.lineTo(px + 2, py + pk.h * 0.35);
            ctx.strokeStyle = '#3b2e22';
            ctx.lineWidth = 1.05;
            ctx.stroke();

            // Subtle hachure ticks on shaded east face
            ctx.strokeStyle = 'rgba(35, 29, 24, 0.45)';
            ctx.lineWidth = 0.65;
            ctx.beginPath();
            for (let k = 1; k <= 3; k++) {
              const frac = k / 4;
              const rx0 = px + 2 + (hw - 2) * frac * 0.2;
              const ry0 = py - pk.h * 0.65 + pk.h * frac;
              ctx.moveTo(rx0, ry0);
              ctx.lineTo(rx0 + hw * 0.42 * frac, ry0 + 3);
            }
            ctx.stroke();
          }

          // Alpine cartographic label
          ctx.fillStyle = '#3b2e22';
          ctx.font = 'italic bold 11.5px "Baskerville", Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText(ob.name, ob.x, ob.y + ob.ry * 0.72);
        }

        ctx.restore();
      }
    }

    _drawHoverTooltip(ctx, info) {
      const hit = info.hit;
      let title = '';
      let line1 = '';
      let line2 = '';
      let accent = '#231d18';
      let hx = info.x;
      let hy = info.y;

      if (hit.kind === 'train') {
        const tr = hit.item;
        hx = tr.x;
        hy = tr.y;
        accent = '#8f2d1e';
        const cars = tr.carriages.map((c) => c.code).join(' ⊕ ');
        title = tr.name + ' (Mark ' + Engine.toRoman(tr.refitEpoch) + ')';
        line1 = 'Consist: ' + cars + '  ·  η = ' + tr.efficiency.toFixed(2) + '×';
        line2 = 'Click to inspect & couple/shunt carriages';
      } else if (hit.kind === 'vertex') {
        const v = hit.item;
        hx = v.x;
        hy = v.y;
        accent = v.isHub ? '#8a5d1c' : '#231d18';
        title = v.name + ' (' + v.label + ')';
        line1 = (v.isHub ? 'Classification Roundhouse' : 'Signal-Box Junction') +
          '  ·  ' + hit.degree + ' rails';
        line2 = 'Passages: ' + v.visits + '  ·  Seam Potential ψ = ' + v.potential.toFixed(2);
      } else if (hit.kind === 'basin') {
        const b = hit.item;
        hx = b.x;
        hy = b.y;
        accent = '#2c5940';
        const pct = Math.round((b.richness / Math.max(0.1, b.maxRichness)) * 100);
        title = b.name + ' (Coal & Ether Seam)';
        line1 = 'Reserve Richness: ' + pct + '%  ·  Attracts nearby switch-points';
        line2 = 'Harvested logs fuel Auto-Forge refits & yield 𝒦';
      } else if (hit.kind === 'obstacle') {
        const ob = hit.item;
        hx = ob.x;
        hy = ob.y;
        accent = ob.kind === 'lake' ? '#1f4959' : '#5c4a38';
        title = ob.name + (ob.kind === 'lake' ? ' (Inland Sea)' : ' (Alpine Range)');
        line1 = ob.kind === 'lake'
          ? 'Impassable deep water — rails route along shorelines'
          : 'Impassable mountain peaks — rails thread surrounding passes';
        line2 = 'Vanguard surveyors automatically chart clear corridors around it';
      } else {
        return;
      }

      ctx.save();
      // Subtle highlight ring on hovered object (skip on wide terrain obstacles)
      if (hit.kind !== 'obstacle') {
        ctx.beginPath();
        ctx.arc(hx, hy, hit.kind === 'basin' ? 14 : 16, 0, Math.PI * 2);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.font = 'bold 10.5px "Baskerville", Georgia, serif';
      const w0 = ctx.measureText(title).width;
      ctx.font = '10px "Baskerville", Georgia, serif';
      const w1 = ctx.measureText(line1).width;
      ctx.font = 'italic 9.5px "Baskerville", Georgia, serif';
      const w2 = ctx.measureText(line2).width;

      const boxW = Math.max(w0, w1, w2) + 20;
      const boxH = 52;
      let bx = info.x + 16;
      let by = info.y - boxH - 10;
      if (bx + boxW > this.width - 24) bx = info.x - boxW - 16;
      if (by < 24) by = info.y + 18;

      ctx.fillStyle = 'rgba(249, 243, 229, 0.96)';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.2;
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeRect(bx, by, boxW, boxH);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = accent;
      ctx.font = 'bold 10.5px "Baskerville", Georgia, serif';
      ctx.fillText(title, bx + 10, by + 7);

      ctx.fillStyle = '#231d18';
      ctx.font = '10px "Baskerville", Georgia, serif';
      ctx.fillText(line1, bx + 10, by + 22);

      ctx.fillStyle = '#4a3f35';
      ctx.font = 'italic 9.5px "Baskerville", Georgia, serif';
      ctx.fillText(line2, bx + 10, by + 36);
      ctx.restore();
    }

    _drawBasins(ctx, sim) {
      for (let i = 0; i < sim.basins.length; i++) {
        const b = sim.basins[i];
        const intensity = Math.min(1, b.richness / Math.max(0.5, b.maxRichness));

        // Warm ochre topographic wash
        const grad = ctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, b.radius * 1.15);
        grad.addColorStop(0, 'rgba(166, 125, 68, ' + (0.19 * intensity).toFixed(3) + ')');
        grad.addColorStop(0.65, 'rgba(166, 125, 68, ' + (0.08 * intensity).toFixed(3) + ')');
        grad.addColorStop(1, 'rgba(166, 125, 68, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius * 1.15, 0, Math.PI * 2);
        ctx.fill();

        // Three organic engraved elevation isolines
        const rings = [0.42, 0.72, 1.0];
        for (let rIdx = 0; rIdx < rings.length; rIdx++) {
          const rad = b.radius * rings[rIdx];
          ctx.beginPath();
          const steps = 28;
          for (let s = 0; s <= steps; s++) {
            const a = (s / steps) * Math.PI * 2;
            const wobble = 1 + 0.08 * Math.sin(a * 3 + b.id * 1.7 + rIdx) +
              0.05 * Math.cos(a * 2 - b.id * 0.9);
            const px = b.x + Math.cos(a) * rad * wobble;
            const py = b.y + Math.sin(a) * rad * wobble * 0.86;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.strokeStyle = 'rgba(116, 86, 48, ' + ((0.22 - rIdx * 0.04) * (0.4 + 0.6 * intensity)).toFixed(3) + ')';
          ctx.lineWidth = rIdx === 0 ? 0.95 : 0.65;
          ctx.stroke();
        }

        if (this.showLabels) {
          ctx.fillStyle = 'rgba(104, 78, 46, 0.56)';
          ctx.font = 'italic 8.5px "Baskerville", Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText(b.name, b.x, b.y + 3);
        }
      }
    }

    _drawPrunedGhosts(ctx, sim) {
      for (let i = 0; i < sim.prunedGhosts.length; i++) {
        const g = sim.prunedGhosts[i];
        const alpha = Math.max(0, 1 - g.age / 2.2) * 0.42;
        ctx.save();
        ctx.strokeStyle = 'rgba(138, 66, 38, ' + alpha.toFixed(3) + ')';
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 5]);
        ctx.beginPath();
        ctx.moveTo(g.x1, g.y1);
        ctx.lineTo(g.x2, g.y2);
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawEdges(ctx, sim) {
      for (let i = 0; i < sim.edges.length; i++) {
        const e = sim.edges[i];
        const u = sim.getVertex(e.u);
        const v = sim.getVertex(e.v);
        if (!u || !v) continue;

        const dx = v.x - u.x;
        const dy = v.y - u.y;
        const len = Math.hypot(dx, dy);
        if (len < 1) continue;
        const ux = dx / len;
        const uy = dy / len;
        const nx = -uy;
        const ny = ux;

        ctx.save();

        if (e.isFrontier) {
          // Newly surveyed vanguard iron (verdigris dashed line + survey ticks)
          ctx.strokeStyle = '#2c5940';
          ctx.lineWidth = 1.65;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(u.x, u.y);
          ctx.lineTo(v.x, v.y);
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (e.weight < 0.55) {
          // Rusting spur approaching prune threshold epsilon
          const fade = Math.max(0.28, e.weight / 0.55);
          ctx.strokeStyle = 'rgba(135, 72, 42, ' + fade.toFixed(2) + ')';
          ctx.lineWidth = 0.95;
          ctx.setLineDash([3, 4]);
          ctx.beginPath();
          ctx.moveTo(u.x, u.y);
          ctx.lineTo(v.x, v.y);
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (e.doubleTracked) {
          // Heavy Double-Tracked Mainline (ballast + sleepers + twin parallel iron rails)
          ctx.strokeStyle = 'rgba(116, 92, 62, 0.24)';
          ctx.lineWidth = 9.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(u.x, u.y);
          ctx.lineTo(v.x, v.y);
          ctx.stroke();

          // Wooden crossties (sleepers)
          ctx.strokeStyle = 'rgba(35, 29, 24, 0.52)';
          ctx.lineWidth = 0.9;
          const step = 8.5;
          ctx.beginPath();
          for (let d = 10; d < len - 10; d += step) {
            const px = u.x + ux * d;
            const py = u.y + uy * d;
            ctx.moveTo(px - nx * 4.4, py - ny * 4.4);
            ctx.lineTo(px + nx * 4.4, py + ny * 4.4);
          }
          ctx.stroke();

          // Parallel twin rails
          ctx.strokeStyle = '#231d18';
          ctx.lineWidth = 1.45;
          const off = 2.3;
          ctx.beginPath();
          ctx.moveTo(u.x + nx * off, u.y + ny * off);
          ctx.lineTo(v.x + nx * off, v.y + ny * off);
          ctx.moveTo(u.x - nx * off, u.y - ny * off);
          ctx.lineTo(v.x - nx * off, v.y - ny * off);
          ctx.stroke();
        } else {
          // Standard Single-Gauge Iron Rail with subtle sleepers
          const alpha = Math.min(0.92, 0.45 + e.weight * 0.22);
          ctx.strokeStyle = 'rgba(35, 29, 24, ' + (alpha * 0.45).toFixed(2) + ')';
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          for (let d = 11; d < len - 11; d += 11) {
            const px = u.x + ux * d;
            const py = u.y + uy * d;
            ctx.moveTo(px - nx * 2.8, py - ny * 2.8);
            ctx.lineTo(px + nx * 2.8, py + ny * 2.8);
          }
          ctx.stroke();

          ctx.strokeStyle = 'rgba(35, 29, 24, ' + alpha.toFixed(2) + ')';
          ctx.lineWidth = 1.15 + Math.min(0.7, (e.weight - 0.55) * 0.35);
          ctx.beginPath();
          ctx.moveTo(u.x, u.y);
          ctx.lineTo(v.x, v.y);
          ctx.stroke();
        }

        ctx.restore();
      }
    }

    _drawMarkovProbabilities(ctx, sim) {
      const sel = sim.getSelectedTrain();
      if (!sel || !sel.lastTransitionProbs || sel.lastTransitionProbs.length === 0) return;

      const anchorV = sim.getVertex(sel.currentVertexId);
      if (!anchorV) return;

      ctx.save();
      ctx.font = 'italic 9.5px "Baskerville", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let i = 0; i < sel.lastTransitionProbs.length; i++) {
        const item = sel.lastTransitionProbs[i];
        const target = sim.getVertex(item.targetId);
        if (!target) continue;

        const mx = anchorV.x + (target.x - anchorV.x) * 0.44;
        const my = anchorV.y + (target.y - anchorV.y) * 0.44;
        const text = 'Π=' + Math.round(item.prob * 100) + '%';
        const tw = ctx.measureText(text).width + 8;

        ctx.fillStyle = 'rgba(247, 239, 224, 0.90)';
        ctx.strokeStyle = item.targetId === sel.targetVertexId ? '#8f2d1e' : 'rgba(35, 29, 24, 0.45)';
        ctx.lineWidth = item.targetId === sel.targetVertexId ? 1.1 : 0.7;
        ctx.beginPath();
        ctx.rect(mx - tw / 2, my - 7.5, tw, 15);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = item.targetId === sel.targetVertexId ? '#8f2d1e' : '#231d18';
        ctx.fillText(text, mx, my + 0.5);
      }
      ctx.restore();
    }

    _drawVertices(ctx, sim) {
      for (let i = 0; i < sim.vertices.length; i++) {
        const v = sim.vertices[i];

        // Semaphore pulse halo on arrival
        if (v.pulse > 0.02) {
          ctx.beginPath();
          ctx.arc(v.x, v.y, 7 + (1 - v.pulse) * 14, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(143, 45, 30, ' + (v.pulse * 0.45).toFixed(3) + ')';
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }

        if (v.isHub) {
          // Grand Classification Yard / Turntable Roundhouse
          ctx.beginPath();
          ctx.arc(v.x, v.y, 9.5, 0, Math.PI * 2);
          ctx.fillStyle = '#f4e7cb';
          ctx.fill();
          ctx.strokeStyle = '#231d18';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(v.x, v.y, 6.2, 0, Math.PI * 2);
          ctx.strokeStyle = '#8a5d1c';
          ctx.lineWidth = 0.85;
          ctx.setLineDash([2.5, 2]);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.beginPath();
          ctx.arc(v.x, v.y, 2.3, 0, Math.PI * 2);
          ctx.fillStyle = '#231d18';
          ctx.fill();
        } else {
          // Signal-Box Junction
          ctx.beginPath();
          ctx.arc(v.x, v.y, 5.2, 0, Math.PI * 2);
          ctx.fillStyle = '#f7efe0';
          ctx.fill();
          ctx.strokeStyle = '#231d18';
          ctx.lineWidth = 1.2;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(v.x, v.y, 1.7, 0, Math.PI * 2);
          ctx.fillStyle = '#231d18';
          ctx.fill();
        }

        if (this.showLabels) {
          ctx.fillStyle = '#2c241d';
          ctx.font = v.isHub
            ? 'bold 9.5px "Baskerville", Georgia, serif'
            : '9px "Baskerville", Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText(v.label, v.x, v.y + (v.isHub ? 19 : 15));
          if (v.isHub) {
            ctx.fillStyle = 'rgba(74, 63, 53, 0.78)';
            ctx.font = 'italic 8px "Baskerville", Georgia, serif';
            ctx.fillText(v.name, v.x, v.y - 13);
          }
        }
      }
    }

    _drawSteam(ctx, sim) {
      for (let i = 0; i < sim.steamParticles.length; i++) {
        const p = sim.steamParticles[i];
        const t = p.age / p.maxAge;
        const alpha = (1 - t) * 0.28;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(248, 242, 230, ' + (alpha * 1.4).toFixed(3) + ')';
        ctx.fill();
        ctx.strokeStyle = 'rgba(74, 63, 53, ' + (alpha * 0.9).toFixed(3) + ')';
        ctx.lineWidth = 0.65;
        ctx.stroke();
      }
    }

    _drawTrains(ctx, sim) {
      for (let i = 0; i < sim.trains.length; i++) {
        const tr = sim.trains[i];
        const isSelected = tr.id === sim.selectedTrainId;

        // 1. Draw coupled carriages back-to-front along the recorded spatial trail
        const spacing = 14.5;
        let prevPos = { x: tr.x, y: tr.y };

        const carPositions = [];
        for (let cIdx = 0; cIdx < tr.carriages.length; cIdx++) {
          const distBack = 15 + cIdx * spacing;
          const pt = sampleTrailAtDistance(tr.trail, distBack);
          if (!pt) continue;
          carPositions.push({ pt: pt, carriage: tr.carriages[cIdx] });
        }

        // Iron coupling links
        ctx.strokeStyle = '#231d18';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let cIdx = 0; cIdx < carPositions.length; cIdx++) {
          const cur = carPositions[cIdx].pt;
          ctx.moveTo(prevPos.x, prevPos.y);
          ctx.lineTo(cur.x, cur.y);
          prevPos = cur;
        }
        ctx.stroke();

        // Carriages
        for (let cIdx = carPositions.length - 1; cIdx >= 0; cIdx--) {
          const { pt, carriage } = carPositions[cIdx];
          const spec = CARRIAGE_SPECS[carriage.code] || CARRIAGE_SPECS.M;

          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.angle);

          // Carriage body
          ctx.fillStyle = spec.fill;
          ctx.strokeStyle = spec.accent;
          ctx.lineWidth = 1.2;
          ctx.fillRect(-5.8, -4.4, 11.6, 8.8);
          ctx.strokeRect(-5.8, -4.4, 11.6, 8.8);

          // Brass roof ridge
          ctx.strokeStyle = 'rgba(35, 29, 24, 0.35)';
          ctx.lineWidth = 0.5;
          ctx.beginPath();
          ctx.moveTo(-4, 0);
          ctx.lineTo(4, 0);
          ctx.stroke();

          // Tiny upright carriage glyph
          ctx.rotate(-pt.angle);
          ctx.fillStyle = spec.color;
          ctx.font = 'bold 7.5px "Baskerville", Georgia, serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(carriage.code, 0, 0.5);

          ctx.restore();
        }

        // 2. Draw Locomotive Engine (Phi_t)
        ctx.save();
        ctx.translate(tr.x, tr.y);

        // Selection drafting reticle
        if (isSelected) {
          ctx.save();
          ctx.rotate(sim.time * 0.55);
          ctx.strokeStyle = '#8f2d1e';
          ctx.lineWidth = 1.1;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(0, 0, 15.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }

        // Auto-Forge refit glow ring
        if (tr.refitGlow > 0.02) {
          ctx.beginPath();
          ctx.arc(0, 0, 12 + (1 - tr.refitGlow) * 14, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(143, 45, 30, ' + (tr.refitGlow * 0.75).toFixed(3) + ')';
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }

        ctx.rotate(tr.angle);

        // Cowcatcher / Pilot plow at bow
        ctx.beginPath();
        ctx.moveTo(8.5, -4.5);
        ctx.lineTo(13.5, 0);
        ctx.lineTo(8.5, 4.5);
        ctx.closePath();
        ctx.fillStyle = '#8a5d1c';
        ctx.fill();
        ctx.strokeStyle = '#231d18';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Main Boiler & Cab
        ctx.fillStyle = '#231d18';
        ctx.fillRect(-8.5, -5.2, 17, 10.4);

        // Brass boiler bands & cab highlight
        ctx.fillStyle = '#d4b475';
        ctx.fillRect(-7.5, -4, 5.2, 8);
        ctx.strokeStyle = '#d4b475';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(1.5, -4.8);
        ctx.lineTo(1.5, 4.8);
        ctx.moveTo(5.2, -4.8);
        ctx.lineTo(5.2, 4.8);
        ctx.stroke();

        // Smokestack brass rim
        ctx.beginPath();
        ctx.arc(4.2, 0, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = tr.refitGlow > 0.2 ? '#b83c26' : '#3a3028';
        ctx.fill();
        ctx.strokeStyle = '#f4e7cb';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        ctx.restore();

        // Selected train name pennant
        if (isSelected) {
          ctx.save();
          ctx.font = 'bold 9.5px "Baskerville", Georgia, serif';
          const tag = tr.name + ' (η=' + tr.efficiency.toFixed(2) + ')';
          const w = ctx.measureText(tag).width + 10;
          const bx = tr.x - w / 2;
          const by = tr.y - 29;
          ctx.fillStyle = 'rgba(247, 239, 224, 0.94)';
          ctx.strokeStyle = '#8f2d1e';
          ctx.lineWidth = 0.9;
          ctx.fillRect(bx, by, w, 15);
          ctx.strokeRect(bx, by, w, 15);
          ctx.fillStyle = '#231d18';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(tag, tr.x, by + 7.5);
          ctx.restore();
        }
      }
    }

    _drawEffects(ctx, sim) {
      for (let i = 0; i < sim.effects.length; i++) {
        const ef = sim.effects[i];
        const p = ef.age / ef.maxAge;
        const alpha = Math.max(0, 1 - p);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, 7 + p * 22, 0, Math.PI * 2);
        ctx.stroke();

        if (ef.label) {
          ctx.font = 'bold 10px "Baskerville", Georgia, serif';
          ctx.fillStyle = ef.color;
          ctx.textAlign = 'center';
          ctx.fillText(ef.label, ef.x, ef.y - 10 - p * 14);
        }
        ctx.restore();
      }
    }

    /**
     * Render the Victorian Kymograph (antique ink-stylus strip-chart) showing
     * live Cognitive Yield K(T_t), Mean Efficiency eta, and Active Rails |E_t|.
     */
    renderKymograph(sim) {
      const ctx = this.kymoCtx;
      const W = this.kymoW;
      const H = this.kymoH;
      const hist = sim.history;

      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // Smoked-cream graph paper background
      ctx.fillStyle = '#f5ecd9';
      ctx.fillRect(0, 0, W, H);

      // Fine horizontal & vertical rulings
      ctx.strokeStyle = 'rgba(59, 49, 41, 0.10)';
      ctx.lineWidth = 0.6;
      for (let y = 20; y < H - 14; y += 20) {
        ctx.beginPath();
        ctx.moveTo(46, y);
        ctx.lineTo(W - 14, y);
        ctx.stroke();
      }
      for (let x = 46; x < W - 14; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 16);
        ctx.lineTo(x, H - 18);
        ctx.stroke();
      }

      // Outer border
      ctx.strokeStyle = '#231d18';
      ctx.lineWidth = 1;
      ctx.strokeRect(0.5, 0.5, W - 1, H - 1);

      // Legend header
      ctx.font = 'bold 9.5px "Baskerville", Georgia, serif';
      ctx.fillStyle = '#231d18';
      ctx.textAlign = 'left';
      ctx.fillText('KYMOGRAPH RECORDER — REAL-TIME SIGNALS', 12, 13);

      // Legend keys
      const lx = W - 365;
      ctx.font = 'italic 9.5px "Baskerville", Georgia, serif';
      ctx.fillStyle = '#231d18';
      ctx.fillText('━━ 𝒦(𝒯ₜ) Cognitive Yield', lx, 13);
      ctx.fillStyle = '#8f2d1e';
      ctx.fillText('┅┅ η̄(Φₜ) Efficiency', lx + 148, 13);
      ctx.fillStyle = '#2c5940';
      ctx.fillText('··· |Eₜ| Active Rails', lx + 265, 13);

      if (hist.length < 2) {
        ctx.restore();
        return;
      }

      const plotX = 46;
      const plotY = 22;
      const plotW = W - 62;
      const plotH = H - 40;

      let maxK = 50;
      let maxEta = 1.6;
      let maxE = 15;
      for (let i = 0; i < hist.length; i++) {
        if (hist[i].K > maxK) maxK = hist[i].K;
        if (hist[i].meanEta > maxEta) maxEta = hist[i].meanEta;
        if (hist[i].edges > maxE) maxE = hist[i].edges;
      }

      const drawSeries = (getter, minVal, maxVal, color, dash, width) => {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        if (dash) ctx.setLineDash(dash);
        ctx.beginPath();
        for (let i = 0; i < hist.length; i++) {
          const x = plotX + (i / (hist.length - 1)) * plotW;
          const norm = Math.max(0, Math.min(1, (getter(hist[i]) - minVal) / Math.max(0.001, maxVal - minVal)));
          const y = plotY + plotH - norm * plotH;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      };

      // Series 1: Active Rails |E_t| (verdigris dotted)
      drawSeries((h) => h.edges, 0, maxE * 1.12, '#2c5940', [2, 3], 1.3);
      // Series 2: Mean Efficiency eta (vermilion dashed)
      drawSeries((h) => h.meanEta, 0.85, maxEta * 1.08, '#8f2d1e', [5, 3], 1.5);
      // Series 3: Cumulative Yield K (iron-gall solid)
      drawSeries((h) => h.K, 0, maxK * 1.08, '#231d18', null, 1.8);

      // Left axis ticks
      ctx.fillStyle = '#4a3f35';
      ctx.font = '8.5px "Baskerville", Georgia, serif';
      ctx.textAlign = 'right';
      ctx.fillText(maxK.toFixed(0), 40, plotY + 6);
      ctx.fillText((maxK * 0.5).toFixed(0), 40, plotY + plotH / 2 + 3);
      ctx.fillText('0', 40, plotY + plotH + 2);

      // Bottom epoch labels
      ctx.textAlign = 'left';
      ctx.fillText('t=' + hist[0].epoch, plotX, H - 5);
      ctx.textAlign = 'right';
      ctx.fillText('Epoch ' + hist[hist.length - 1].epoch, plotX + plotW, H - 5);

      ctx.restore();
    }
  }

  return {
    PlateRenderer: PlateRenderer,
    sampleTrailAtDistance: sampleTrailAtDistance
  };
}));
