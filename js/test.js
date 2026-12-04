'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const Engine = require('./engine.js');
const GifLib = require('./gif_encoder.js');

const ROOT = path.resolve(__dirname, '..');

test('all JS modules pass Node syntax check', () => {
  const jsDir = path.join(ROOT, 'js');
  const files = fs.readdirSync(jsDir).filter((f) => f.endsWith('.js'));
  assert.ok(files.length >= 4);
  for (const file of files) {
    execFileSync(process.execPath, ['--check', path.join(jsDir, file)]);
  }
});

test('all simulation presets advance cleanly with coupler and shunter', () => {
  for (const presetId of Object.keys(Engine.PRESETS)) {
    const sim = new Engine.MarkovTrainSimulation(presetId);
    const sel = sim.getSelectedTrain();
    assert.ok(sel, `Selected train missing for preset ${presetId}`);

    const beforeCount = sel.carriages.length;
    assert.equal(sim.coupleCarriage(sel, 'S'), true);
    assert.equal(sel.carriages.length, beforeCount + 1);
    assert.equal(sim.uncoupleLastCarriage(sel), true);
    assert.equal(sel.carriages.length, beforeCount);

    sim.cycleSelectedTrain();
    for (let i = 0; i < 200; i += 1) {
      sim.step(0.05);
    }

    const stats = sim.getStats();
    assert.ok(stats.edgeCount >= 3, `${presetId}: expected >= 3 edges`);
    assert.ok(stats.cumulativeYieldK > 0, `${presetId}: expected yield K > 0`);
  }
});

test('alpine_sea routes all tracks around lakes and alpine ranges', () => {
  const sim = new Engine.MarkovTrainSimulation('alpine_sea');
  assert.equal(sim.obstacles.length, 3);

  for (let i = 0; i < 600; i += 1) {
    sim.step(0.05);
  }

  for (const edge of sim.edges) {
    const u = sim.getVertex(edge.u);
    const v = sim.getVertex(edge.v);
    assert.ok(u && v);
    assert.equal(
      sim.isSegmentBlocked(u.x, u.y, v.x, v.y, 4),
      false,
      `Track ${u.label} -> ${v.label} crossed an obstacle`
    );
  }

  const snap = sim.snapshot();
  assert.equal(snap.obstacles.length, 3);
});

test('client-side GifEncoder produces valid GIF89a output', () => {
  const enc = new GifLib.GifEncoder(16, 16, 8);
  enc.addFrameRgba(new Uint8ClampedArray(16 * 16 * 4));
  const bytes = enc.finish();
  const header = Buffer.from(bytes.slice(0, 6)).toString('ascii');
  assert.equal(header, 'GIF89a');
  assert.ok(bytes.length > 32);
});

test('index.html assets, styles.css braces, manuscript SVGs, and GIFs are valid', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const ref = match[1];
    if (
      ref.startsWith('http://') ||
      ref.startsWith('https://') ||
      ref.startsWith('#')
    ) {
      continue;
    }
    assert.ok(
      fs.existsSync(path.join(ROOT, ref)),
      `Missing local asset referenced in index.html: ${ref}`
    );
  }

  const css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
  const opens = (css.match(/\{/g) || []).length;
  const closes = (css.match(/\}/g) || []).length;
  assert.equal(opens, closes, 'Unbalanced braces in styles.css');

  const manuscriptFiles = [
    'assets/markov_train_manuscript.svg',
    'assets/markov_train_manuscript_p2.svg',
    'assets/markov_train_manuscript_p3.svg'
  ];
  for (const rel of manuscriptFiles) {
    const svg = fs.readFileSync(path.join(ROOT, rel), 'utf8').trim();
    assert.ok(svg.startsWith('<svg '), `${rel}: missing opening <svg>`);
    assert.ok(svg.endsWith('</svg>'), `${rel}: missing closing </svg>`);
  }

  const gifFiles = [
    'assets/gifs/plate_1_auto_forge.gif',
    'assets/gifs/plate_2_cartographic.gif',
    'assets/gifs/plate_3_monad_coupling.gif',
    'assets/gifs/plate_4_emergence.gif'
  ];
  for (const rel of gifFiles) {
    const buf = fs.readFileSync(path.join(ROOT, rel));
    assert.equal(buf.subarray(0, 6).toString('ascii'), 'GIF89a', rel);
    assert.ok(buf.length > 1024, `${rel}: unexpectedly small GIF`);
  }
});
