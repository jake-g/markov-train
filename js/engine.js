/**
 * Markov Train Simulation Engine (1906 Philosophical Transactions Formalism)
 *
 * Implements Eqs. (1)-(8) of Gake Jarrison's "On the Markov Train":
 *   (1) Modular State Consist: T_t = (v_t, C_t, Phi_t), C_t = c_1 (+) ... (+) c_k
 *   (2) Switch-Point Markov Transition Law: Pi_{vu}(C_t, Phi_t)
 *   (3) Cartographic Plasticity: rust decay lambda, flux reinforcement alpha*J,
 *       frontier laying E_new, spur pruning w_e < epsilon
 *   (4) Recursive Auto-Forge Operator R: elevating efficiency eta(Phi) and
 *       forging/coupling new carriages (+c*)
 *   (5)-(8) Yard Composition, Geodesic Double-Tracking, Constrained Relief & Yield
 *
 * Also incorporates Leibnizian modular monad composition (Conscious Fusion &
 * Shunting Fission at Classification Yards) and relativistic geodesic contraction
 * on double-tracked mainlines.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MarkovTrainEngine = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MAP_WIDTH = 960;
  const MAP_HEIGHT = 600;
  const MARGIN = 52;

  const CARRIAGE_SPECS = {
    M: {
      code: 'M',
      symbol: 'c_M',
      name: 'Logic Mill',
      short: 'Mill',
      color: '#2c241d',
      fill: '#e6d8be',
      accent: '#231d18',
      desc: 'Sharpens switch-point selectivity (boiler potential beta).'
    },
    S: {
      code: 'S',
      symbol: 'c_S',
      name: 'Memory Vault',
      short: 'Store',
      color: '#23475c',
      fill: '#d7e2e4',
      accent: '#1f4959',
      desc: 'Retains recent junction history to prevent sterile backtracking.'
    },
    V: {
      code: 'V',
      symbol: 'c_V',
      name: 'Vanguard Surveyor',
      short: 'Survey',
      color: '#2f5a41',
      fill: '#dae4d6',
      accent: '#2c5940',
      desc: 'Surveys Terra Incognita and spikes fresh iron tracks (E_new).'
    },
    F: {
      code: 'F',
      symbol: 'c_F',
      name: 'Auto-Forge Foundry',
      short: 'Forge',
      color: '#8f2d1e',
      fill: '#edd8cf',
      accent: '#943121',
      desc: 'Executes recursive refit R to elevate efficiency eta and couple +c*.'
    },
    R: {
      code: 'R',
      symbol: 'c_R',
      name: 'Monad Relay',
      short: 'Relay',
      color: '#8a5d1c',
      fill: '#efe0be',
      accent: '#92631c',
      desc: 'Enables conscious fusion (+) and shunting fission at roundhouses.'
    }
  };

  const STATION_NAMES = [
    'Meridian Depot',
    'Babbage Crossing',
    'Leibniz Yard',
    'Rayleigh Siding',
    'Carnot Junction',
    'Monad Roundhouse',
    'Laplace Switch',
    'Gauss Terminus',
    'Euler Viaduct',
    'Faraday Signal',
    'Maxwell Bank',
    'Noether Spur',
    'Hertz Cut',
    'Poincare Bridge',
    'Kelvin Works',
    'Helmholtz Gate',
    'Boltzmann Mill',
    'Fourier Wharf',
    'Hamilton Halt',
    'Lagrangian Curve',
    'Gibbs Foundry',
    'Clausius Siding',
    'Riemann Summit',
    'Cantor Reach'
  ];

  const TRAIN_NAMES = [
    'HMS Calculus',
    'The Iron Monad',
    'Vanguard Sovereign',
    'Lord Rayleigh',
    'The Pneumatic Mind',
    'Carnot Express',
    'Leibniz Pioneer',
    'The Brass Geodesic',
    'Royal Surveyor',
    'Auto-Forge Regent',
    'Laplace Demon',
    'The Semaphore Crown',
    'Maxwell Flyer',
    'Babbage Mill-Train',
    'The Ether Vanguard',
    'Noether Consist'
  ];

  const ROMAN_NUMERALS = [
    'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X',
    'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'
  ];

  function toRoman(n) {
    if (n <= 0) return '0';
    if (n <= ROMAN_NUMERALS.length) return ROMAN_NUMERALS[n - 1];
    return String(n);
  }

  function createRng(seed) {
    let s = (seed >>> 0) || 1889;
    return function rand() {
      s += 0x6d2b79f5;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(val, min, max) {
    return val < min ? min : (val > max ? max : val);
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  function segmentIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
    const ccw = function (p1x, p1y, p2x, p2y, p3x, p3y) {
      return (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
    };
    return (
      ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
      ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy)
    );
  }

  const DEFAULT_PARAMS = {
    rustDecay: 0.034,        // lambda: track weight decay per epoch
    reinforceAlpha: 0.38,    // alpha: traffic flux reinforcement
    pruneEpsilon: 0.30,      // epsilon: rust threshold for edge pruning
    surveyDrive: 0.58,       // vanguard probability of laying E_new
    forgeCadence: 0.58,      // rate multiplier for Auto-Forge refits R
    couplingAffinity: 0.58,  // tendency for conscious fusion / fission
    potentialBeta: 1.95,     // sharpness of steam potential psi_u
    driftBasins: false,      // whether resource basins drift over time
    maxTrains: 10,
    maxVertices: 44
  };

  const PRESETS = {
    genesis: {
      id: 'genesis',
      title: 'I. Genesis Depot',
      subtitle: 'A solitary pioneer consist bootstraps a continental railway mind.',
      seed: 1889,
      params: {
        rustDecay: 0.030,
        reinforceAlpha: 0.38,
        surveyDrive: 0.68,
        forgeCadence: 0.62,
        couplingAffinity: 0.56,
        potentialBeta: 1.9,
        driftBasins: false
      }
    },
    twin_monads: {
      id: 'twin_monads',
      title: 'II. Twin Monads',
      subtitle: 'Opposite consists survey toward one another to fuse and compete.',
      seed: 1891,
      params: {
        rustDecay: 0.032,
        reinforceAlpha: 0.40,
        surveyDrive: 0.66,
        forgeCadence: 0.58,
        couplingAffinity: 0.86,
        potentialBeta: 2.1,
        driftBasins: false
      }
    },
    singularity: {
      id: 'singularity',
      title: 'III. Auto-Forge Singularity',
      subtitle: 'Accelerated recursive self-refinement driving compounding yield.',
      seed: 1894,
      params: {
        rustDecay: 0.028,
        reinforceAlpha: 0.44,
        surveyDrive: 0.72,
        forgeCadence: 0.92,
        couplingAffinity: 0.70,
        potentialBeta: 2.25,
        driftBasins: false
      }
    },
    archipelago: {
      id: 'archipelago',
      title: 'IV. Shifting Archipelago',
      subtitle: 'Drifting resource seams compel continuous pruning and re-mapping.',
      seed: 1885,
      params: {
        rustDecay: 0.056,
        reinforceAlpha: 0.38,
        surveyDrive: 0.78,
        forgeCadence: 0.58,
        couplingAffinity: 0.55,
        potentialBeta: 2.2,
        driftBasins: true
      }
    },
    metropolis: {
      id: 'metropolis',
      title: 'V. Royal Classification Grid',
      subtitle: 'Pre-laid trunk lines with six diverse consists demonstrating fusion.',
      seed: 1888,
      params: {
        rustDecay: 0.038,
        reinforceAlpha: 0.40,
        surveyDrive: 0.52,
        forgeCadence: 0.60,
        couplingAffinity: 0.78,
        potentialBeta: 2.0,
        driftBasins: false
      }
    },
    alpine_sea: {
      id: 'alpine_sea',
      title: 'VI. Alpine Inland Sea',
      subtitle: 'Lakes and alpine ranges force trains to route around shores and thread mountain passes.',
      seed: 1889,
      params: {
        rustDecay: 0.032,
        reinforceAlpha: 0.42,
        surveyDrive: 0.72,
        forgeCadence: 0.68,
        couplingAffinity: 0.66,
        potentialBeta: 2.05,
        driftBasins: false
      }
    }
  };

  function pointInPolygon(x, y, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i].x, yi = pts[i].y;
      const xj = pts[j].x, yj = pts[j].y;
      const intersect = ((yi > y) !== (yj > y)) &&
        (x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  class MarkovTrainSimulation {
    constructor(presetId, customParams) {
      this.width = MAP_WIDTH;
      this.height = MAP_HEIGHT;
      this.presetId = presetId || 'alpine_sea';
      this.params = Object.assign({}, DEFAULT_PARAMS, customParams || {});
      this.reset(this.presetId, customParams);
    }

    reset(presetId, customParams) {
      if (presetId && PRESETS[presetId]) {
        this.presetId = presetId;
      }
      const preset = PRESETS[this.presetId] || PRESETS.alpine_sea;
      this.params = Object.assign(
        {},
        DEFAULT_PARAMS,
        preset.params,
        customParams || {}
      );
      this.rng = createRng(preset.seed);

      this.time = 0;
      this.epoch = 0;
      this.epochAccumulator = 0;

      this.nextVertexId = 0;
      this.nextEdgeId = 0;
      this.nextTrainId = 1;
      this.nextBasinId = 1;

      this.vertices = [];
      this.edges = [];
      this.prunedGhosts = [];
      this.trains = [];
      this.basins = [];
      this.obstacles = [];
      this.effects = [];
      this.steamParticles = [];
      this.chronicle = [];
      this.history = [];

      this.cumulativeYieldK = 0;
      this.totalRefits = 0;
      this.totalFusions = 0;
      this.totalFissions = 0;
      this.totalTracksLaid = 0;
      this.totalTracksPruned = 0;
      this.selectedTrainId = null;

      this._initPreset(this.presetId);
      this._recordTelemetryPoint();
    }

    addObstacle(kind, name, cx, cy, rx, ry, seedOffset) {
      const pts = [];
      const steps = 22;
      const s = seedOffset || 1;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const wob = 1.0 +
          0.13 * Math.sin(a * 3 + s * 1.7) +
          0.08 * Math.cos(a * 5 - s * 2.3) +
          0.05 * Math.sin(a * 2 + s * 0.9);
        pts.push({
          x: cx + Math.cos(a) * rx * wob,
          y: cy + Math.sin(a) * ry * wob
        });
      }
      const obs = {
        id: this.obstacles.length + 1,
        kind: kind, // 'lake' | 'mountain'
        name: name,
        x: cx,
        y: cy,
        rx: rx,
        ry: ry,
        pts: pts
      };
      this.obstacles.push(obs);
      return obs;
    }

    isPointBlocked(x, y, pad) {
      const margin = pad || 12;
      for (let i = 0; i < this.obstacles.length; i++) {
        const ob = this.obstacles[i];
        // Quick bounding check first
        if (
          Math.abs(x - ob.x) > ob.rx * 1.35 + margin ||
          Math.abs(y - ob.y) > ob.ry * 1.35 + margin
        ) {
          continue;
        }
        if (pointInPolygon(x, y, ob.pts)) return ob;
        if (margin > 0) {
          for (let k = 0; k < ob.pts.length; k++) {
            if (dist(x, y, ob.pts[k].x, ob.pts[k].y) < margin) return ob;
          }
        }
      }
      return null;
    }

    isSegmentBlocked(ax, ay, bx, by) {
      if (this.obstacles.length === 0) return false;
      const steps = 12;
      for (let s = 1; s < steps; s++) {
        const u = s / steps;
        if (this.isPointBlocked(ax + (bx - ax) * u, ay + (by - ay) * u, 8)) {
          return true;
        }
      }
      for (let i = 0; i < this.obstacles.length; i++) {
        const pts = this.obstacles[i].pts;
        for (let k = 0; k < pts.length; k++) {
          const p1 = pts[k];
          const p2 = pts[(k + 1) % pts.length];
          if (segmentIntersect(ax, ay, bx, by, p1.x, p1.y, p2.x, p2.y)) {
            return true;
          }
        }
      }
      return false;
    }

    _log(message, kind) {
      this.chronicle.unshift({
        epoch: this.epoch,
        time: this.time,
        kind: kind || 'info',
        message: message
      });
      if (this.chronicle.length > 48) {
        this.chronicle.length = 48;
      }
    }

    _addEffect(x, y, type, label, color) {
      this.effects.push({
        x: x,
        y: y,
        type: type,
        label: label || '',
        color: color || '#8f2d1e',
        age: 0,
        maxAge: type === 'refit' ? 1.8 : 1.5
      });
    }

    addBasin(x, y, richness, radius) {
      const id = this.nextBasinId++;
      const r = radius || (54 + this.rng() * 34);
      const rich = richness || (0.85 + this.rng() * 0.45);
      const angle = this.rng() * Math.PI * 2;
      const speed = 5 + this.rng() * 7;
      const basin = {
        id: id,
        x: clamp(x, MARGIN + 24, this.width - MARGIN - 24),
        y: clamp(y, MARGIN + 24, this.height - MARGIN - 24),
        radius: r,
        richness: rich,
        maxRichness: rich,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        phase: this.rng() * Math.PI * 2,
        name: 'Seam ' + toRoman(id)
      };
      this.basins.push(basin);
      return basin;
    }

    addVertex(x, y, customName) {
      const id = this.nextVertexId++;
      const label = 'v' + id;
      const name = customName || STATION_NAMES[id % STATION_NAMES.length];
      const v = {
        id: id,
        label: label,
        name: name,
        x: clamp(x, MARGIN, this.width - MARGIN),
        y: clamp(y, MARGIN, this.height - MARGIN),
        visits: 0,
        isHub: false,
        pulse: 1.0,
        createdAt: this.time,
        potential: 0
      };
      this.vertices.push(v);
      return v;
    }

    getVertex(id) {
      for (let i = 0; i < this.vertices.length; i++) {
        if (this.vertices[i].id === id) return this.vertices[i];
      }
      return null;
    }

    getEdgeBetween(uId, vId) {
      for (let i = 0; i < this.edges.length; i++) {
        const e = this.edges[i];
        if ((e.u === uId && e.v === vId) || (e.u === vId && e.v === uId)) {
          return e;
        }
      }
      return null;
    }

    getAdjacentEdges(vertexId) {
      const res = [];
      for (let i = 0; i < this.edges.length; i++) {
        const e = this.edges[i];
        if (e.u === vertexId || e.v === vertexId) {
          res.push(e);
        }
      }
      return res;
    }

    addEdge(uId, vId, initialWeight, isFrontier) {
      if (uId === vId) return null;
      const existing = this.getEdgeBetween(uId, vId);
      if (existing) {
        existing.weight = Math.min(4.2, existing.weight + 0.35);
        return existing;
      }
      const u = this.getVertex(uId);
      const v = this.getVertex(vId);
      if (!u || !v) return null;

      const edge = {
        id: this.nextEdgeId++,
        u: uId,
        v: vId,
        length: Math.max(24, dist(u.x, u.y, v.x, v.y)),
        weight: initialWeight != null ? initialWeight : 1.0,
        flux: 0,
        doubleTracked: false,
        isFrontier: Boolean(isFrontier),
        frontierTimer: isFrontier ? 2.6 : 0,
        createdAt: this.time
      };
      this.edges.push(edge);
      this.totalTracksLaid++;
      return edge;
    }

    _makeCarriage(code, generation) {
      return {
        code: code,
        generation: generation || 1
      };
    }

    spawnTrain(vertexId, carriageCodes, opts) {
      const v = this.getVertex(vertexId);
      if (!v) return null;
      const options = opts || {};
      const id = this.nextTrainId++;
      const codes = carriageCodes && carriageCodes.length
        ? carriageCodes
        : ['M', 'S', 'V', 'F'];
      const carriages = codes.map((c) => this._makeCarriage(c, options.generation || 1));

      const train = {
        id: id,
        name: options.name || (TRAIN_NAMES[(id - 1) % TRAIN_NAMES.length] + ' ' + toRoman(id)),
        currentVertexId: v.id,
        targetVertexId: null,
        edgeId: null,
        progress: 0,
        x: v.x,
        y: v.y,
        angle: options.angle != null ? options.angle : 0,
        carriages: carriages,
        efficiency: options.efficiency != null ? options.efficiency : 1.0,
        refitEpoch: options.generation || 1,
        steamLogs: options.steamLogs != null ? options.steamLogs : 0,
        refitThreshold: 4.5,
        properTime: 0,
        cognitiveYield: 0,
        memory: [v.id],
        lastTransitionProbs: [],
        trail: [],
        dwellTimer: 0.08,
        steamTimer: 0,
        refitGlow: 0,
        fissionCooldown: 8.0,
        fusionCooldown: 4.0,
        active: true
      };

      // Seed initial trail behind locomotive so carriages render cleanly immediately
      for (let i = 0; i < 42; i++) {
        train.trail.push({
          x: v.x - Math.cos(train.angle) * i * 3,
          y: v.y - Math.sin(train.angle) * i * 3,
          angle: train.angle
        });
      }

      this.trains.push(train);
      if (this.selectedTrainId === null) {
        this.selectedTrainId = train.id;
      }
      return train;
    }

    _initPreset(presetId) {
      // Seed topographic basins first
      if (presetId === 'twin_monads') {
        this.addBasin(240, 175, 1.15, 72);
        this.addBasin(720, 425, 1.15, 72);
        this.addBasin(480, 295, 1.40, 88);
        this.addBasin(740, 165, 1.05, 68);
        this.addBasin(235, 435, 1.05, 68);
        this.addBasin(485, 115, 0.95, 60);
        this.addBasin(475, 490, 0.95, 60);

        const a0 = this.addVertex(145, 295, 'West Meridian');
        const a1 = this.addVertex(235, 245, 'Leibniz Crossing');
        const a2 = this.addVertex(240, 355, 'Babbage Spur');
        this.addEdge(a0.id, a1.id, 1.45, false);
        this.addEdge(a0.id, a2.id, 1.35, false);
        this.addEdge(a1.id, a2.id, 1.25, false);

        const b0 = this.addVertex(815, 305, 'East Meridian');
        const b1 = this.addVertex(725, 245, 'Rayleigh Gate');
        const b2 = this.addVertex(720, 360, 'Carnot Yard');
        this.addEdge(b0.id, b1.id, 1.45, false);
        this.addEdge(b0.id, b2.id, 1.35, false);
        this.addEdge(b1.id, b2.id, 1.25, false);

        this.spawnTrain(a0.id, ['M', 'S', 'V', 'F', 'R'], {
          name: 'Occident Monad',
          angle: 0,
          efficiency: 1.05
        });
        this.spawnTrain(b0.id, ['M', 'S', 'V', 'F', 'R'], {
          name: 'Orient Monad',
          angle: Math.PI,
          efficiency: 1.05
        });
        this._log('Two rival consists depart opposite meridians into Terra Incognita.', 'system');
      } else if (presetId === 'metropolis') {
        this.addBasin(210, 155, 1.15, 70);
        this.addBasin(755, 155, 1.15, 70);
        this.addBasin(480, 300, 1.35, 84);
        this.addBasin(200, 450, 1.10, 68);
        this.addBasin(760, 445, 1.20, 72);
        this.addBasin(480, 110, 1.00, 58);
        this.addBasin(480, 495, 1.00, 58);

        const c = this.addVertex(480, 300, 'Grand Classification Yard');
        c.isHub = true;
        const ringCoords = [
          [325, 210], [480, 155], [635, 210],
          [645, 385], [480, 445], [315, 385]
        ];
        const ringIds = ringCoords.map((pt) => this.addVertex(pt[0], pt[1]).id);
        for (let i = 0; i < ringIds.length; i++) {
          this.addEdge(c.id, ringIds[i], 1.65, false);
          this.addEdge(ringIds[i], ringIds[(i + 1) % ringIds.length], 1.25, false);
        }
        // Two outer spurs
        const w0 = this.addVertex(185, 295, 'Western Outpost');
        const e0 = this.addVertex(780, 295, 'Eastern Outpost');
        this.addEdge(ringIds[0], w0.id, 1.1, false);
        this.addEdge(ringIds[5], w0.id, 1.0, false);
        this.addEdge(ringIds[2], e0.id, 1.1, false);
        this.addEdge(ringIds[3], e0.id, 1.0, false);

        this.spawnTrain(c.id, ['M', 'S', 'F', 'R'], { efficiency: 1.15 });
        this.spawnTrain(ringIds[0], ['M', 'V', 'S'], { efficiency: 1.0 });
        this.spawnTrain(ringIds[2], ['S', 'V', 'F'], { efficiency: 1.05 });
        this.spawnTrain(ringIds[4], ['M', 'F', 'R'], { efficiency: 1.1 });
        this.spawnTrain(w0.id, ['V', 'S', 'M'], { efficiency: 0.98 });
        this.spawnTrain(e0.id, ['V', 'F', 'R'], { efficiency: 1.02 });
        this._log('Royal Classification Grid commissioned with six active consists.', 'system');
      } else if (presetId === 'singularity') {
        this.addBasin(300, 200, 1.25, 76);
        this.addBasin(660, 200, 1.25, 76);
        this.addBasin(480, 315, 1.45, 86);
        this.addBasin(265, 435, 1.20, 72);
        this.addBasin(695, 435, 1.20, 72);
        this.addBasin(145, 300, 1.10, 64);
        this.addBasin(815, 300, 1.10, 64);

        const v0 = this.addVertex(410, 300, 'Foundry Depot');
        const v1 = this.addVertex(545, 270, 'Carnot Switch');
        const v2 = this.addVertex(515, 365, 'Steam-Log Vault');
        this.addEdge(v0.id, v1.id, 1.6, false);
        this.addEdge(v1.id, v2.id, 1.5, false);
        this.addEdge(v2.id, v0.id, 1.5, false);

        this.spawnTrain(v0.id, ['M', 'S', 'V', 'F', 'F', 'R'], {
          name: 'Auto-Forge Prime',
          efficiency: 1.18
        });
        this.spawnTrain(v1.id, ['S', 'V', 'F', 'R'], {
          name: 'Recursive Scout',
          efficiency: 1.08
        });
        this._log('Dual Auto-Forge consists engaged for accelerated refit study.', 'system');
      } else if (presetId === 'archipelago') {
        for (let i = 0; i < 7; i++) {
          const angle = (i / 7) * Math.PI * 2;
          const bx = this.width / 2 + Math.cos(angle) * (170 + this.rng() * 140);
          const by = this.height / 2 + Math.sin(angle) * (115 + this.rng() * 95);
          this.addBasin(bx, by, 1.15 + this.rng() * 0.25, 68 + this.rng() * 20);
        }

        const v0 = this.addVertex(480, 300, 'Archipelago Anchor');
        const v1 = this.addVertex(375, 250, 'North Barometer');
        const v2 = this.addVertex(585, 255, 'East Barometer');
        const v3 = this.addVertex(480, 395, 'South Barometer');
        this.addEdge(v0.id, v1.id, 1.4, false);
        this.addEdge(v0.id, v2.id, 1.4, false);
        this.addEdge(v0.id, v3.id, 1.4, false);
        this.addEdge(v1.id, v2.id, 1.1, false);

        this.spawnTrain(v0.id, ['M', 'S', 'V', 'F', 'R'], { efficiency: 1.05 });
        this.spawnTrain(v2.id, ['S', 'V', 'V', 'F'], { efficiency: 1.0 });
        this.spawnTrain(v3.id, ['M', 'S', 'V', 'R'], { efficiency: 1.0 });
        this._log('Drifting Archipelago initialized: seams migrate across epochs.', 'system');
      } else if (presetId === 'alpine_sea') {
        // Impassable antique geographic obstacles: Inland Sea + two Alpine Ranges
        this.addObstacle('lake', 'Lake Carnot', 330, 310, 108, 84, 2);
        this.addObstacle('mountain', 'Mt. Laplace', 645, 220, 96, 70, 5);
        this.addObstacle('mountain', 'Southern Alps', 690, 468, 80, 54, 9);

        // Scenic coal/ether seams tucked in coves, passes, and outer valleys
        this.addBasin(145, 160, 1.25, 68);
        this.addBasin(468, 114, 1.20, 66);
        this.addBasin(826, 152, 1.30, 70);
        this.addBasin(492, 336, 1.35, 72);
        this.addBasin(835, 355, 1.30, 72);
        this.addBasin(158, 462, 1.20, 68);
        this.addBasin(468, 496, 1.20, 68);

        // Coastal ring around Lake Carnot + mountain-pass trunk threading east
        const v0 = this.addVertex(164, 300, 'West Shore Depot');
        const v1 = this.addVertex(196, 186, 'North Cove Switch');
        const v2 = this.addVertex(350, 168, 'North Shore Crossing');
        const v3 = this.addVertex(484, 218, 'Isthmus North Gate');
        const v4 = this.addVertex(494, 344, 'Central Pass Roundhouse');
        v4.isHub = true;
        const v5 = this.addVertex(348, 456, 'South Shore Crossing');
        const v6 = this.addVertex(194, 424, 'South Bay Switch');
        const v7 = this.addVertex(628, 356, 'Alpine Pass Switch');
        const v8 = this.addVertex(785, 344, 'East Valley Terminus');

        this.addEdge(v0.id, v1.id, 1.45, false);
        this.addEdge(v1.id, v2.id, 1.50, false);
        this.addEdge(v2.id, v3.id, 1.60, false);
        this.addEdge(v3.id, v4.id, 1.75, false);
        this.addEdge(v4.id, v5.id, 1.55, false);
        this.addEdge(v5.id, v6.id, 1.45, false);
        this.addEdge(v6.id, v0.id, 1.40, false);
        this.addEdge(v4.id, v7.id, 1.70, false);
        this.addEdge(v7.id, v8.id, 1.50, false);

        this.spawnTrain(v0.id, ['M', 'S', 'V', 'F', 'R'], {
          name: 'Alpine Sovereign',
          efficiency: 1.08
        });
        this.spawnTrain(v4.id, ['M', 'S', 'F', 'R'], {
          name: 'Isthmus Express',
          efficiency: 1.12
        });
        this.spawnTrain(v2.id, ['S', 'V', 'V', 'F'], {
          name: 'Shoreline Surveyor',
          efficiency: 1.02
        });
        this.spawnTrain(v8.id, ['M', 'S', 'V', 'R'], {
          name: 'Valley Pioneer',
          efficiency: 1.04
        });
        this._log('Alpine Inland Sea charted: consists route around Lake Carnot and Mt. Laplace.', 'system');
      } else {
        // Default: Genesis Depot
        this.addBasin(235, 190, 1.20, 74);
        this.addBasin(465, 155, 1.15, 70);
        this.addBasin(725, 195, 1.30, 82);
        this.addBasin(670, 425, 1.25, 78);
        this.addBasin(365, 445, 1.15, 72);
        this.addBasin(825, 315, 1.10, 64);
        this.addBasin(175, 390, 1.05, 62);

        const v0 = this.addVertex(270, 305, 'Meridian Depot');
        const v1 = this.addVertex(390, 260, 'Babbage Crossing');
        const v2 = this.addVertex(395, 355, 'Leibniz Yard');
        const v3 = this.addVertex(515, 305, 'Frontier Signal');
        this.addEdge(v0.id, v1.id, 1.55, false);
        this.addEdge(v0.id, v2.id, 1.35, false);
        this.addEdge(v1.id, v3.id, 1.45, false);
        this.addEdge(v2.id, v3.id, 1.20, false);

        this.spawnTrain(v0.id, ['M', 'S', 'V', 'F', 'R'], {
          name: 'Pioneer Consist I',
          efficiency: 1.0
        });
        this.spawnTrain(v2.id, ['S', 'V', 'F'], {
          name: 'Surveyor II',
          efficiency: 0.96
        });
        this._log('Meridian Depot inaugurated. Consists dispatched into Terra Incognita.', 'system');
      }

      this._updateVertexPotentials();
    }

    sampleFieldPotential(x, y) {
      let sum = 0;
      for (let i = 0; i < this.basins.length; i++) {
        const b = this.basins[i];
        const d = dist(x, y, b.x, b.y);
        const norm = d / (b.radius * 1.45);
        sum += b.richness * Math.exp(-norm * norm);
      }
      return sum;
    }

    _harvestNear(x, y, efficiency) {
      let yieldAmt = 0;
      for (let i = 0; i < this.basins.length; i++) {
        const b = this.basins[i];
        const d = dist(x, y, b.x, b.y);
        if (d < b.radius * 1.65) {
          const proximity = Math.exp(-Math.pow(d / (b.radius * 1.15), 2));
          const take = Math.min(b.richness * 0.22, 0.24 * proximity * Math.sqrt(efficiency));
          b.richness = Math.max(0.12, b.richness - take);
          yieldAmt += take * 2.6;
        }
      }
      return yieldAmt;
    }

    _updateVertexPotentials() {
      for (let i = 0; i < this.vertices.length; i++) {
        const v = this.vertices[i];
        v.potential = this.sampleFieldPotential(v.x, v.y);
        const deg = this.getAdjacentEdges(v.id).length;
        v.isHub = deg >= 3 && v.visits >= 4;
      }
    }

    _countCarriage(train, code) {
      let c = 0;
      for (let i = 0; i < train.carriages.length; i++) {
        if (train.carriages[i].code === code) c++;
      }
      return c;
    }

    /**
     * Eq. (2): Compute exact switch-point Markov transition probabilities
     * Pi_{v_t u}(C_t, Phi_t) over outgoing tracks N(v_t).
     */
    computeTransitionDistribution(train, vertexId) {
      const adj = this.getAdjacentEdges(vertexId);
      if (adj.length === 0) return [];

      const nMill = this._countCarriage(train, 'M');
      const nMem = this._countCarriage(train, 'S');
      const nRelay = this._countCarriage(train, 'R');

      const beta = this.params.potentialBeta * (0.75 + 0.35 * nMill) * (0.85 + 0.15 * train.efficiency);
      const memLen = Math.max(1, nMem * 2);
      const recent = train.memory.slice(-memLen);
      const prevVertexId = train.memory.length >= 2
        ? train.memory[train.memory.length - 2]
        : null;

      const scores = [];
      let maxLog = -Infinity;

      for (let i = 0; i < adj.length; i++) {
        const edge = adj[i];
        const targetId = edge.u === vertexId ? edge.v : edge.u;
        const target = this.getVertex(targetId);
        if (!target) continue;

        let psi = target.potential * 1.15;

        // Memory Vault momentum: penalize immediate backtracking and recently visited loops
        if (targetId === prevVertexId && adj.length > 1) {
          psi -= (0.65 + 0.55 * nMem);
        } else if (recent.indexOf(targetId) !== -1 && adj.length > 1) {
          psi -= 0.25 * nMem;
        } else {
          // Novelty bonus for exploring less-visited junctions
          psi += 0.32 / (1 + target.visits * 0.18);
        }

        // Monad Couplers are softly drawn toward active Classification Yards
        if (nRelay > 0 && target.isHub) {
          psi += 0.22 * nRelay * this.params.couplingAffinity;
        }

        // Frontier tracks get a slight survey curiosity draw
        if (edge.isFrontier) {
          psi += 0.38;
        }

        const logWeight = Math.log(Math.max(0.08, edge.weight)) * 0.85 + beta * psi;
        if (logWeight > maxLog) maxLog = logWeight;
        scores.push({
          edge: edge,
          targetId: targetId,
          targetLabel: target.label,
          logWeight: logWeight,
          psi: psi
        });
      }

      let sumExp = 0;
      for (let i = 0; i < scores.length; i++) {
        scores[i].raw = Math.exp(clamp(scores[i].logWeight - maxLog, -20, 20));
        sumExp += scores[i].raw;
      }

      for (let i = 0; i < scores.length; i++) {
        scores[i].prob = sumExp > 0 ? scores[i].raw / sumExp : 1 / scores.length;
      }

      scores.sort((a, b) => b.prob - a.prob);
      return scores;
    }

    /**
     * Eq. (3) Vanguard Frontier Extension E_new(T_t):
     * Surveys Terra Incognita around v_t and spikes a new rail toward high-yield
     * unmapped basins, or links to a nearby junction to close an arterial circuit.
     */
    _maybeLayFrontierTrack(train, vertex) {
      const nSurvey = this._countCarriage(train, 'V');
      if (nSurvey <= 0) return null;

      const adj = this.getAdjacentEdges(vertex.id);
      if (adj.length >= 5) return null;

      const surveyChance = clamp(
        this.params.surveyDrive * (0.28 + 0.24 * nSurvey) * (adj.length <= 2 ? 1.25 : 0.65),
        0,
        0.92
      );
      if (this.rng() > surveyChance) return null;

      // Option A: Close a local railway loop if a nearby unconnected junction exists
      let bestLink = null;
      let bestLinkScore = 0;
      for (let i = 0; i < this.vertices.length; i++) {
        const other = this.vertices[i];
        if (other.id === vertex.id) continue;
        if (this.getEdgeBetween(vertex.id, other.id)) continue;
        const d = dist(vertex.x, vertex.y, other.x, other.y);
        if (d > 68 && d < 165 && this.getAdjacentEdges(other.id).length < 5) {
          if (
            !this._edgeCrossesExisting(vertex.x, vertex.y, other.x, other.y, vertex.id, other.id) &&
            !this.isSegmentBlocked(vertex.x, vertex.y, other.x, other.y)
          ) {
            const score = (165 - d) / 165 + other.potential * 0.6;
            if (score > bestLinkScore) {
              bestLinkScore = score;
              bestLink = other;
            }
          }
        }
      }

      if (bestLink && (this.vertices.length >= this.params.maxVertices || this.rng() < 0.36)) {
        const edge = this.addEdge(vertex.id, bestLink.id, 0.95, true);
        if (edge) {
          this._addEffect(
            (vertex.x + bestLink.x) * 0.5,
            (vertex.y + bestLink.y) * 0.5,
            'survey',
            'E_new',
            '#2c5940'
          );
          this._log(
            train.name + ' joined circuit ' + vertex.label + ' — ' + bestLink.label + '.',
            'survey'
          );
          return { edge: edge, targetId: bestLink.id };
        }
      }

      if (this.vertices.length >= this.params.maxVertices) return null;

      // Option B: Survey a fresh vertex into uncharted Terra Incognita toward rich basins
      let bestCandidate = null;
      let bestCandScore = -Infinity;
      const maxAttempts = this.obstacles.length > 0 ? 24 : 14;

      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const theta = this.rng() * Math.PI * 2;
        const stepLen = 82 + this.rng() * 58;
        const nx = vertex.x + Math.cos(theta) * stepLen;
        const ny = vertex.y + Math.sin(theta) * stepLen;

        if (nx < MARGIN + 10 || nx > this.width - MARGIN - 10) continue;
        if (ny < MARGIN + 10 || ny > this.height - MARGIN - 10) continue;
        if (this.isPointBlocked(nx, ny, 14)) continue;
        if (this.isSegmentBlocked(vertex.x, vertex.y, nx, ny)) continue;

        let minVertDist = Infinity;
        for (let j = 0; j < this.vertices.length; j++) {
          const d = dist(nx, ny, this.vertices[j].x, this.vertices[j].y);
          if (d < minVertDist) minVertDist = d;
        }
        if (minVertDist < 66) continue;

        if (this._edgeCrossesExisting(vertex.x, vertex.y, nx, ny, vertex.id, -1)) {
          continue;
        }

        const pot = this.sampleFieldPotential(nx, ny);
        const spreadBonus = clamp((minVertDist - 66) / 110, 0, 1.0);
        const centerBias = 1.0 - dist(nx, ny, this.width / 2, this.height / 2) / 620;
        const score = pot * 1.7 + spreadBonus * 0.9 + centerBias * 0.25 + this.rng() * 0.25;

        if (score > bestCandScore) {
          bestCandScore = score;
          bestCandidate = { x: nx, y: ny };
        }
      }

      if (!bestCandidate) return null;

      const newV = this.addVertex(bestCandidate.x, bestCandidate.y);
      newV.potential = this.sampleFieldPotential(newV.x, newV.y);
      const newEdge = this.addEdge(vertex.id, newV.id, 1.05, true);
      if (newEdge) {
        // Award cartographic discovery gain Delta I
        const deltaI = 0.85 + newV.potential * 1.1;
        train.steamLogs += deltaI * 0.85;
        const dK = train.efficiency * train.carriages.length * deltaI;
        train.cognitiveYield += dK;
        this.cumulativeYieldK += dK;

        this._addEffect(newV.x, newV.y, 'survey', '+ ' + newV.label, '#2c5940');
        this._log(
          train.name + ' spiked frontier rail ' + vertex.label + ' → ' + newV.label +
            ' (' + newV.name + ').',
          'survey'
        );
        return { edge: newEdge, targetId: newV.id };
      }

      return null;
    }

    _edgeCrossesExisting(ax, ay, bx, by, ignoreU, ignoreV) {
      for (let i = 0; i < this.edges.length; i++) {
        const e = this.edges[i];
        if (e.u === ignoreU || e.v === ignoreU || e.u === ignoreV || e.v === ignoreV) {
          continue;
        }
        const eu = this.getVertex(e.u);
        const ev = this.getVertex(e.v);
        if (!eu || !ev) continue;
        if (segmentIntersect(ax, ay, bx, by, eu.x, eu.y, ev.x, ev.y)) {
          return true;
        }
      }
      return false;
    }

    /**
     * Eq. (4): Recursive Auto-Forge operator R(C_t, Phi_t, H_t)
     * Strictly elevates boiler-governor efficiency eta(Phi) and forges/couples
     * an adaptive new carriage (+c*) or refits existing stock.
     */
    triggerAutoForge(train, forced) {
      const nForge = this._countCarriage(train, 'F');
      if (!forced && nForge <= 0) return false;
      if (!forced && train.steamLogs < train.refitThreshold) return false;

      train.steamLogs = Math.max(0, train.steamLogs - train.refitThreshold);
      train.refitThreshold = Math.min(11.0, train.refitThreshold * 1.16);

      const oldEta = train.efficiency;
      const gain = (0.11 + 0.045 * Math.max(1, nForge)) / (1 + (oldEta - 1) * 0.35);
      train.efficiency = Number((oldEta + gain).toFixed(3));
      train.refitEpoch += 1;
      train.refitGlow = 1.0;
      this.totalRefits += 1;

      let addedDesc = 'cylinders re-bored';
      if (train.carriages.length < 8) {
        // Choose most needed carriage adaptively
        const counts = {
          M: this._countCarriage(train, 'M'),
          S: this._countCarriage(train, 'S'),
          V: this._countCarriage(train, 'V'),
          F: this._countCarriage(train, 'F'),
          R: this._countCarriage(train, 'R')
        };
        const order = ['S', 'V', 'M', 'R', 'F'];
        let pick = order[0];
        let minVal = Infinity;
        for (let i = 0; i < order.length; i++) {
          const code = order[i];
          const weighted = counts[code] + this.rng() * 0.65;
          if (weighted < minVal) {
            minVal = weighted;
            pick = code;
          }
        }
        train.carriages.push(this._makeCarriage(pick, train.refitEpoch));
        addedDesc = '+c_' + pick + ' (' + CARRIAGE_SPECS[pick].short + ') coupled';
      } else {
        // Upgrade generation of the oldest carriage
        let oldest = train.carriages[0];
        for (let i = 1; i < train.carriages.length; i++) {
          if (train.carriages[i].generation < oldest.generation) {
            oldest = train.carriages[i];
          }
        }
        oldest.generation = train.refitEpoch;
        addedDesc = 'Mark ' + toRoman(train.refitEpoch) + ' refit';
      }

      this._addEffect(
        train.x,
        train.y,
        'refit',
        'ℜ η→' + train.efficiency.toFixed(2),
        '#8f2d1e'
      );
      this._log(
        'Auto-Forge ℜ on ' + train.name + ': η ' + oldEta.toFixed(2) + ' → ' +
          train.efficiency.toFixed(2) + ' (' + addedDesc + ').',
        'refit'
      );
      return true;
    }

    /**
     * Conscious Consist Coupling (Fusion +) & Shunting (Fission -) at junctions.
     */
    _handleYardDynamics(train, vertex) {
      const nRelay = this._countCarriage(train, 'R');
      if (this.params.couplingAffinity <= 0.05) return;

      // 1. Check for Conscious Fusion with another train near the same junction
      if (train.fusionCooldown <= 0 && nRelay > 0) {
        for (let i = 0; i < this.trains.length; i++) {
          const other = this.trains[i];
          if (!other.active || other.id === train.id || other.fusionCooldown > 0) {
            continue;
          }
          const nearSameYard = (
            other.currentVertexId === vertex.id ||
            (other.targetVertexId === vertex.id && other.progress > 0.78) ||
            dist(train.x, train.y, other.x, other.y) < 28
          );
          if (!nearSameYard) continue;

          const combinedLen = train.carriages.length + other.carriages.length;
          if (combinedLen <= 8 && this.trains.length > 1) {
            const fuseProb = this.params.couplingAffinity * (vertex.isHub ? 0.55 : 0.28);
            if (this.rng() < fuseProb) {
              // Fuse other into train
              const mergedCarriages = train.carriages.concat(other.carriages).slice(0, 9);
              train.carriages = mergedCarriages;
              train.efficiency = Number(
                (Math.max(train.efficiency, other.efficiency) * 1.07).toFixed(3)
              );
              train.steamLogs += other.steamLogs * 0.75;
              train.refitEpoch = Math.max(train.refitEpoch, other.refitEpoch) + 1;
              train.fusionCooldown = 14.0;
              train.fissionCooldown = 10.0;
              train.refitGlow = 1.0;

              // Merge memories
              train.memory = train.memory.concat(other.memory.slice(-3)).slice(-10);
              other.active = false;
              if (this.selectedTrainId === other.id) {
                this.selectedTrainId = train.id;
              }

              this.totalFusions += 1;
              this._addEffect(vertex.x, vertex.y, 'fusion', '⊕ Fusion', '#8a5d1c');
              this._log(
                'Conscious Fusion at ' + vertex.name + ': ' + train.name + ' ⊕ ' +
                  other.name + ' (dim 𝒞 = ' + train.carriages.length + ').',
                'fusion'
              );
              return;
            }
          }
        }
      }

      // 2. Check for Shunting Fission (spawning a daughter scout consist)
      if (
        train.fissionCooldown <= 0 &&
        train.carriages.length >= 6 &&
        this.trains.length < this.params.maxTrains &&
        (vertex.isHub || this.getAdjacentEdges(vertex.id).length >= 3)
      ) {
        const splitProb = this.params.couplingAffinity * 0.34;
        if (this.rng() < splitProb) {
          const keepCount = Math.ceil(train.carriages.length / 2);
          const childCarriages = train.carriages.splice(keepCount);
          // Ensure child always has at least one Surveyor or Mill
          const childCodes = childCarriages.map((c) => c.code);
          if (childCodes.indexOf('V') === -1) childCodes.push('V');

          const child = this.spawnTrain(vertex.id, childCodes, {
            efficiency: Number((train.efficiency * 0.96).toFixed(3)),
            generation: train.refitEpoch,
            angle: train.angle + Math.PI * 0.5
          });
          if (child) {
            child.fusionCooldown = 12.0;
            child.fissionCooldown = 14.0;
            train.fissionCooldown = 16.0;
            train.fusionCooldown = 10.0;
            this.totalFissions += 1;

            this._addEffect(vertex.x, vertex.y, 'fission', '⊖ Shunt', '#23475c');
            this._log(
              'Shunting Fission at ' + vertex.name + ': ' + train.name +
                ' dispatched daughter ' + child.name + '.',
              'fusion'
            );
          }
        }
      }
    }

    _chooseNextDeparture(train) {
      const vertex = this.getVertex(train.currentVertexId);
      if (!vertex) return;

      vertex.visits += 1;
      vertex.pulse = 1.0;

      // Harvest local information/coal seams & accumulate Eq. (8) cognitive yield
      const deltaI = 0.25 + this._harvestNear(vertex.x, vertex.y, train.efficiency);
      const forgeBoost = 1 + 0.35 * this._countCarriage(train, 'F');
      train.steamLogs += deltaI * this.params.forgeCadence * forgeBoost;

      const dK = train.efficiency * train.carriages.length * deltaI;
      train.cognitiveYield += dK;
      this.cumulativeYieldK += dK;

      // Check Eq. (4) Auto-Forge refit
      this.triggerAutoForge(train, false);

      // Check Monad Coupling / Shunting Fission
      this._handleYardDynamics(train, vertex);
      if (!train.active) return;

      // Eq. (3) Vanguard Frontier Track-Laying
      const laid = this._maybeLayFrontierTrack(train, vertex);
      if (laid && laid.edge) {
        this._departAlong(train, laid.edge, laid.targetId, [
          {
            edge: laid.edge,
            targetId: laid.targetId,
            targetLabel: this.getVertex(laid.targetId).label,
            prob: 1.0,
            psi: 1.0
          }
        ]);
        return;
      }

      // Eq. (2) Switch-point Markov transition sampling
      const distList = this.computeTransitionDistribution(train, vertex.id);
      train.lastTransitionProbs = distList.map((item) => ({
        edgeId: item.edge.id,
        targetId: item.targetId,
        targetLabel: item.targetLabel,
        prob: item.prob
      }));

      if (distList.length === 0) return;

      let r = this.rng();
      let chosen = distList[distList.length - 1];
      for (let i = 0; i < distList.length; i++) {
        r -= distList[i].prob;
        if (r <= 0) {
          chosen = distList[i];
          break;
        }
      }

      this._departAlong(train, chosen.edge, chosen.targetId, distList);
    }

    _departAlong(train, edge, targetId) {
      train.edgeId = edge.id;
      train.targetVertexId = targetId;
      train.progress = 0;

      // Reinforce edge traffic flux J_vu (Eq. 3)
      const fluxAdd = (0.45 + 0.14 * train.carriages.length) * Math.sqrt(train.efficiency);
      edge.flux += fluxAdd;
      edge.weight = Math.min(4.2, edge.weight + this.params.reinforceAlpha * fluxAdd);

      if (!edge.doubleTracked && edge.weight >= 2.35) {
        edge.doubleTracked = true;
        const u = this.getVertex(edge.u);
        const v = this.getVertex(edge.v);
        if (u && v) {
          this._addEffect((u.x + v.x) * 0.5, (u.y + v.y) * 0.5, 'double', 'Double-Track', '#231d18');
          this._log(
            'Mainline ' + u.label + ' ⇄ ' + v.label + ' upgraded to double-track.',
            'track'
          );
        }
      }
    }

    /**
     * Advance the entire system by dt seconds.
     */
    step(dt) {
      const safeDt = clamp(dt, 0.001, 0.08);
      this.time += safeDt;

      // 1. Update resource basins (regeneration + optional Archipelago drift)
      for (let i = 0; i < this.basins.length; i++) {
        const b = this.basins[i];
        b.richness = Math.min(b.maxRichness, b.richness + 0.035 * safeDt);
        b.phase += safeDt * 0.7;
        if (this.params.driftBasins) {
          b.x += b.vx * safeDt;
          b.y += b.vy * safeDt;
          if (b.x < MARGIN + 35 || b.x > this.width - MARGIN - 35) b.vx *= -1;
          if (b.y < MARGIN + 35 || b.y > this.height - MARGIN - 35) b.vy *= -1;
        }
      }

      // 2. Update vertices & edges timers
      for (let i = 0; i < this.vertices.length; i++) {
        this.vertices[i].pulse = Math.max(0, this.vertices[i].pulse - safeDt * 1.4);
      }
      for (let i = 0; i < this.edges.length; i++) {
        const e = this.edges[i];
        if (e.frontierTimer > 0) {
          e.frontierTimer = Math.max(0, e.frontierTimer - safeDt);
          if (e.frontierTimer === 0) e.isFrontier = false;
        }
        e.flux = Math.max(0, e.flux * Math.exp(-safeDt * 0.65));
      }

      // 3. Advance all active Markov Trains
      for (let i = 0; i < this.trains.length; i++) {
        const tr = this.trains[i];
        if (!tr.active) continue;

        tr.fusionCooldown = Math.max(0, tr.fusionCooldown - safeDt);
        tr.fissionCooldown = Math.max(0, tr.fissionCooldown - safeDt);
        tr.refitGlow = Math.max(0, tr.refitGlow - safeDt * 0.85);

        if (tr.edgeId === null) {
          tr.dwellTimer -= safeDt;
          if (tr.dwellTimer <= 0) {
            this._chooseNextDeparture(tr);
          }
          continue;
        }

        const edge = this._getEdgeById(tr.edgeId);
        const startV = this.getVertex(tr.currentVertexId);
        const endV = this.getVertex(tr.targetVertexId);

        if (!edge || !startV || !endV) {
          tr.edgeId = null;
          tr.targetVertexId = null;
          continue;
        }

        // Locomotive speed: scales with boiler efficiency eta & double-track geodesic bonus
        const massFactor = 1 / (1 + Math.max(0, tr.carriages.length - 3) * 0.045);
        const geodesicBonus = edge.doubleTracked ? 1.38 : 1.0;
        const speedPx = 68 * Math.pow(tr.efficiency, 0.72) * massFactor * geodesicBonus;

        tr.progress += (speedPx * safeDt) / edge.length;
        tr.properTime += safeDt * tr.efficiency * geodesicBonus;

        const clampedP = clamp(tr.progress, 0, 1);
        const nx = startV.x + (endV.x - startV.x) * clampedP;
        const ny = startV.y + (endV.y - startV.y) * clampedP;
        tr.angle = Math.atan2(endV.y - startV.y, endV.x - startV.x);
        tr.x = nx;
        tr.y = ny;

        // Record smooth spatial trail for articulated coupled carriages
        const lastPt = tr.trail[0];
        if (!lastPt || dist(nx, ny, lastPt.x, lastPt.y) >= 2.5) {
          tr.trail.unshift({ x: nx, y: ny, angle: tr.angle });
          if (tr.trail.length > 96) tr.trail.length = 96;
        }

        // Emit subtle sepia steam wisps
        tr.steamTimer -= safeDt;
        if (tr.steamTimer <= 0) {
          tr.steamTimer = clamp(0.16 / Math.sqrt(tr.efficiency), 0.06, 0.22);
          this.steamParticles.push({
            x: nx + Math.cos(tr.angle) * 5,
            y: ny + Math.sin(tr.angle) * 5,
            vx: -Math.cos(tr.angle) * 6 + (this.rng() - 0.5) * 8,
            vy: -Math.sin(tr.angle) * 6 - 7 + (this.rng() - 0.5) * 5,
            r: 2.2 + this.rng() * 1.8,
            age: 0,
            maxAge: 0.9 + this.rng() * 0.5
          });
        }

        // Arrival at target signal-box junction
        if (tr.progress >= 1.0) {
          tr.currentVertexId = endV.id;
          tr.targetVertexId = null;
          tr.edgeId = null;
          tr.progress = 0;
          tr.x = endV.x;
          tr.y = endV.y;
          tr.dwellTimer = 0.05;

          tr.memory.push(endV.id);
          if (tr.memory.length > 14) tr.memory.shift();
        }
      }

      // Remove fused inactive trains
      this.trains = this.trains.filter((t) => t.active);

      // 4. Epoch boundary: Eq. (3) Rust Decay & Spur Pruning + Telemetry
      this.epochAccumulator += safeDt;
      if (this.epochAccumulator >= 1.0) {
        this.epochAccumulator -= 1.0;
        this._advanceEpoch();
      }

      // 5. Update effects, pruned ghosts, and steam particles
      for (let i = this.effects.length - 1; i >= 0; i--) {
        this.effects[i].age += safeDt;
        if (this.effects[i].age >= this.effects[i].maxAge) {
          this.effects.splice(i, 1);
        }
      }
      for (let i = this.prunedGhosts.length - 1; i >= 0; i--) {
        this.prunedGhosts[i].age += safeDt;
        if (this.prunedGhosts[i].age >= 2.2) {
          this.prunedGhosts.splice(i, 1);
        }
      }
      for (let i = this.steamParticles.length - 1; i >= 0; i--) {
        const p = this.steamParticles[i];
        p.age += safeDt;
        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.r += safeDt * 3.4;
        if (p.age >= p.maxAge) {
          this.steamParticles.splice(i, 1);
        }
      }
      if (this.steamParticles.length > 160) {
        this.steamParticles.splice(0, this.steamParticles.length - 160);
      }
    }

    _getEdgeById(id) {
      for (let i = 0; i < this.edges.length; i++) {
        if (this.edges[i].id === id) return this.edges[i];
      }
      return null;
    }

    _advanceEpoch() {
      this.epoch += 1;
      this._updateVertexPotentials();

      // Track busy edges so we never prune a rail underneath a rolling train
      const occupiedEdges = new Set();
      const occupiedVertices = new Set();
      for (let i = 0; i < this.trains.length; i++) {
        const t = this.trains[i];
        if (t.edgeId !== null) occupiedEdges.add(t.edgeId);
        if (t.currentVertexId !== null) occupiedVertices.add(t.currentVertexId);
        if (t.targetVertexId !== null) occupiedVertices.add(t.targetVertexId);
      }

      const lambda = this.params.rustDecay;
      const eps = this.params.pruneEpsilon;

      for (let i = this.edges.length - 1; i >= 0; i--) {
        const e = this.edges[i];
        e.weight = (1 - lambda) * e.weight;
        if (e.weight < 1.85) {
          e.doubleTracked = false;
        }
        // Only prune if weight < epsilon, not occupied, and leaves enough connectivity
        if (e.weight < eps && !occupiedEdges.has(e.id) && this.edges.length > 3) {
          const u = this.getVertex(e.u);
          const v = this.getVertex(e.v);
          const uDeg = this.getAdjacentEdges(e.u).length;
          const vDeg = this.getAdjacentEdges(e.v).length;
          // Don't maroon an occupied vertex
          if ((uDeg <= 1 && occupiedVertices.has(e.u)) || (vDeg <= 1 && occupiedVertices.has(e.v))) {
            e.weight = eps + 0.08;
            continue;
          }
          if (u && v) {
            this.prunedGhosts.push({ x1: u.x, y1: u.y, x2: v.x, y2: v.y, age: 0 });
            this._log('Spur ' + u.label + ' — ' + v.label + ' rusted below ε and pruned.', 'prune');
          }
          this.edges.splice(i, 1);
          this.totalTracksPruned += 1;
        }
      }

      // Prune completely isolated, unoccupied vertices
      for (let i = this.vertices.length - 1; i >= 0; i--) {
        const v = this.vertices[i];
        if (this.getAdjacentEdges(v.id).length === 0 && !occupiedVertices.has(v.id)) {
          this.vertices.splice(i, 1);
        }
      }

      this._recordTelemetryPoint();
    }

    _recordTelemetryPoint() {
      const stats = this.getStats();
      this.history.push({
        epoch: this.epoch,
        K: stats.cumulativeYieldK,
        meanEta: stats.meanEfficiency,
        edges: stats.edgeCount,
        carriages: stats.totalCarriages,
        doubleTracks: stats.doubleTrackCount
      });
      if (this.history.length > 140) {
        this.history.shift();
      }
    }

    getStats() {
      let etaSum = 0;
      let totalCarriages = 0;
      let doubleTracks = 0;
      for (let i = 0; i < this.trains.length; i++) {
        etaSum += this.trains[i].efficiency;
        totalCarriages += this.trains[i].carriages.length;
      }
      for (let i = 0; i < this.edges.length; i++) {
        if (this.edges[i].doubleTracked) doubleTracks++;
      }
      return {
        epoch: this.epoch,
        trainCount: this.trains.length,
        totalCarriages: totalCarriages,
        vertexCount: this.vertices.length,
        edgeCount: this.edges.length,
        doubleTrackCount: doubleTracks,
        meanEfficiency: this.trains.length > 0 ? etaSum / this.trains.length : 1.0,
        cumulativeYieldK: this.cumulativeYieldK,
        totalRefits: this.totalRefits,
        totalFusions: this.totalFusions,
        totalFissions: this.totalFissions,
        totalTracksLaid: this.totalTracksLaid,
        totalTracksPruned: this.totalTracksPruned
      };
    }

    dispatchPioneerAtNearestHub() {
      if (this.vertices.length === 0) return null;
      let hub = this.vertices[0];
      for (let i = 1; i < this.vertices.length; i++) {
        if (this.vertices[i].visits > hub.visits) hub = this.vertices[i];
      }
      const train = this.spawnTrain(hub.id, ['M', 'S', 'V', 'F', 'R'], {
        efficiency: Number((this.getStats().meanEfficiency * 0.98).toFixed(3))
      });
      if (train) {
        this.selectedTrainId = train.id;
        this._addEffect(hub.x, hub.y, 'survey', '+ Pioneer', '#2c5940');
        this._log('Dispatched ' + train.name + ' from ' + hub.name + '.', 'system');
      }
      return train;
    }

    placeJunctionAndConnect(x, y) {
      const blockedBy = this.isPointBlocked(x, y, 10);
      if (blockedBy) {
        this._addEffect(x, y, 'fission', 'Impassable (' + blockedBy.name + ')', '#8f2d1e');
        this._log('Cannot place Signal-Box inside ' + blockedBy.name + '.', 'prune');
        return null;
      }

      const v = this.addVertex(x, y);
      // Connect to up to 2 nearest reachable vertices without crossing water/peaks
      const candidates = this.vertices
        .filter((other) => other.id !== v.id)
        .map((other) => ({ other: other, d: dist(v.x, v.y, other.x, other.y) }))
        .sort((a, b) => a.d - b.d);

      let linked = 0;
      for (let i = 0; i < candidates.length && linked < 2; i++) {
        const other = candidates[i].other;
        if (this.isSegmentBlocked(v.x, v.y, other.x, other.y)) continue;
        if (candidates[i].d < 260 || linked === 0) {
          this.addEdge(v.id, other.id, 1.25, true);
          linked++;
        }
      }
      if (linked === 0) {
        // Remove unreachable isolated vertex cleanly
        this.vertices.pop();
        this._addEffect(x, y, 'fission', 'No clear rail corridor', '#8f2d1e');
        return null;
      }
      this._updateVertexPotentials();
      this._addEffect(v.x, v.y, 'survey', '+ ' + v.label, '#231d18');
      this._log('Surveyed new Signal-Box ' + v.label + ' (' + v.name + ').', 'survey');
      return v;
    }

    findTrainAt(x, y, radius) {
      const r = radius || 22;
      let best = null;
      let bestD = r;
      for (let i = 0; i < this.trains.length; i++) {
        const t = this.trains[i];
        const d = dist(x, y, t.x, t.y);
        if (d < bestD) {
          bestD = d;
          best = t;
        }
      }
      return best;
    }

    getSelectedTrain() {
      for (let i = 0; i < this.trains.length; i++) {
        if (this.trains[i].id === this.selectedTrainId) return this.trains[i];
      }
      return this.trains[0] || null;
    }

    cycleSelectedTrain() {
      if (this.trains.length === 0) return null;
      const curIdx = this.trains.findIndex((t) => t.id === this.selectedTrainId);
      const next = this.trains[(curIdx + 1) % this.trains.length];
      this.selectedTrainId = next.id;
      return next;
    }

    coupleCarriage(train, code) {
      if (!train || !CARRIAGE_SPECS[code]) return false;
      if (train.carriages.length >= 9) return false;
      train.carriages.push(this._makeCarriage(code, train.refitEpoch));
      const spec = CARRIAGE_SPECS[code];
      const distList = this.computeTransitionDistribution(train, train.currentVertexId);
      train.lastTransitionProbs = distList.map((item) => ({
        edgeId: item.edge.id,
        targetId: item.targetId,
        targetLabel: item.targetLabel,
        prob: item.prob
      }));
      this._addEffect(train.x, train.y, 'survey', '+ c_' + code, spec.accent);
      this._log(
        'Coupled ' + spec.name + ' (c_' + code + ') onto ' + train.name + '.',
        'system'
      );
      return true;
    }

    uncoupleLastCarriage(train) {
      if (!train || train.carriages.length <= 1) return false;
      const removed = train.carriages.pop();
      const spec = CARRIAGE_SPECS[removed.code] || CARRIAGE_SPECS.M;
      const distList = this.computeTransitionDistribution(train, train.currentVertexId);
      train.lastTransitionProbs = distList.map((item) => ({
        edgeId: item.edge.id,
        targetId: item.targetId,
        targetLabel: item.targetLabel,
        prob: item.prob
      }));
      this._addEffect(train.x, train.y, 'fission', '− c_' + removed.code, '#4a3f35');
      this._log(
        'Shunted off ' + spec.name + ' (c_' + removed.code + ') from ' + train.name + '.',
        'system'
      );
      return true;
    }

    inspectAt(x, y) {
      const tr = this.findTrainAt(x, y, 22);
      if (tr) return { kind: 'train', item: tr };

      for (let i = 0; i < this.vertices.length; i++) {
        const v = this.vertices[i];
        if (dist(x, y, v.x, v.y) <= (v.isHub ? 14 : 10)) {
          return {
            kind: 'vertex',
            item: v,
            degree: this.getAdjacentEdges(v.id).length
          };
        }
      }

      for (let i = 0; i < this.basins.length; i++) {
        const b = this.basins[i];
        if (dist(x, y, b.x, b.y) <= b.radius * 0.72) {
          return { kind: 'basin', item: b };
        }
      }

      const obs = this.isPointBlocked(x, y, 0);
      if (obs) {
        return { kind: 'obstacle', item: obs };
      }
      return null;
    }

    /**
     * Export a compact snapshot for external rendering or GIF capture.
     */
    snapshot() {
      return {
        epoch: this.epoch,
        time: Number(this.time.toFixed(2)),
        stats: this.getStats(),
        obstacles: this.obstacles.map((ob) => ({
          id: ob.id,
          kind: ob.kind,
          name: ob.name,
          x: Number(ob.x.toFixed(1)),
          y: Number(ob.y.toFixed(1)),
          rx: Number(ob.rx.toFixed(1)),
          ry: Number(ob.ry.toFixed(1)),
          pts: ob.pts.map((p) => ({
            x: Number(p.x.toFixed(1)),
            y: Number(p.y.toFixed(1))
          }))
        })),
        basins: this.basins.map((b) => ({
          x: Number(b.x.toFixed(1)),
          y: Number(b.y.toFixed(1)),
          r: Number(b.radius.toFixed(1)),
          richness: Number(b.richness.toFixed(2))
        })),
        vertices: this.vertices.map((v) => ({
          id: v.id,
          label: v.label,
          x: Number(v.x.toFixed(1)),
          y: Number(v.y.toFixed(1)),
          isHub: v.isHub,
          pulse: Number(v.pulse.toFixed(2))
        })),
        edges: this.edges.map((e) => ({
          u: e.u,
          v: e.v,
          weight: Number(e.weight.toFixed(2)),
          doubleTracked: e.doubleTracked,
          isFrontier: e.isFrontier
        })),
        trains: this.trains.map((t) => {
          const sampleDist = (targetD) => {
            if (!t.trail || t.trail.length === 0) {
              return { x: t.x, y: t.y, angle: t.angle };
            }
            let acc = 0;
            for (let i = 0; i < t.trail.length - 1; i++) {
              const a = t.trail[i];
              const b = t.trail[i + 1];
              const seg = dist(a.x, a.y, b.x, b.y);
              if (acc + seg >= targetD && seg > 0.001) {
                const u = (targetD - acc) / seg;
                return {
                  x: a.x + (b.x - a.x) * u,
                  y: a.y + (b.y - a.y) * u,
                  angle: Math.atan2(a.y - b.y, a.x - b.x)
                };
              }
              acc += seg;
            }
            const last = t.trail[t.trail.length - 1];
            return { x: last.x, y: last.y, angle: last.angle };
          };

          return {
            id: t.id,
            name: t.name,
            x: Number(t.x.toFixed(1)),
            y: Number(t.y.toFixed(1)),
            angle: Number(t.angle.toFixed(3)),
            efficiency: t.efficiency,
            refitGlow: Number(t.refitGlow.toFixed(2)),
            carriages: t.carriages.map((c, idx) => {
              const pt = sampleDist(15.5 + idx * 14.5);
              return {
                code: c.code,
                x: Number(pt.x.toFixed(1)),
                y: Number(pt.y.toFixed(1)),
                angle: Number(pt.angle.toFixed(3))
              };
            })
          };
        }),
        effects: this.effects.map((ef) => ({
          x: Number(ef.x.toFixed(1)),
          y: Number(ef.y.toFixed(1)),
          type: ef.type,
          label: ef.label,
          color: ef.color,
          p: Number((ef.age / ef.maxAge).toFixed(2))
        }))
      };
    }
  }

  return {
    MAP_WIDTH: MAP_WIDTH,
    MAP_HEIGHT: MAP_HEIGHT,
    CARRIAGE_SPECS: CARRIAGE_SPECS,
    DEFAULT_PARAMS: DEFAULT_PARAMS,
    PRESETS: PRESETS,
    MarkovTrainSimulation: MarkovTrainSimulation,
    toRoman: toRoman
  };
}));
