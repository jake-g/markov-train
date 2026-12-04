/**
 * Interactive Controller for the 1906 Markov Train Treatise & Apparatus
 */
(function () {
  'use strict';

  const Engine = window.MarkovTrainEngine;
  const Renderer = window.MarkovTrainRenderer;
  const GifLib = window.VintageGifEncoder;

  function $(id) {
    return document.getElementById(id);
  }

  function initApp() {
    const mapCanvas = $('sim-canvas');
    const kymoCanvas = $('kymograph-canvas');
    if (!mapCanvas) return;

    const sim = new Engine.MarkovTrainSimulation('alpine_sea');
    const renderer = new Renderer.PlateRenderer(mapCanvas, kymoCanvas);

    let running = true;
    let speedMultiplier = 1.0;
    let clickTool = 'inspect'; // 'inspect' | 'basin' | 'junction'
    let lastTs = performance.now();
    let uiTimer = 0;

    // Live GIF recorder state
    const gifState = {
      recording: false,
      encoder: null,
      framesCaptured: 0,
      targetFrames: 48,
      frameAccum: 0,
      captureInterval: 0.085, // ~12 fps simulation time per frame
      offCanvas: document.createElement('canvas'),
      offCtx: null,
      w: 640,
      h: 400
    };
    gifState.offCanvas.width = gifState.w;
    gifState.offCanvas.height = gifState.h;
    gifState.offCtx = gifState.offCanvas.getContext('2d', { willReadFrequently: true });

    // --- Populate Preset Selector ---
    const presetBar = $('preset-bar');
    const presetDesc = $('preset-description');

    function renderPresetButtons() {
      if (!presetBar) return;
      presetBar.innerHTML = '';
      Object.keys(Engine.PRESETS).forEach((key) => {
        const p = Engine.PRESETS[key];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'preset-btn' + (sim.presetId === key ? ' active' : '');
        btn.textContent = p.title;
        btn.title = p.subtitle;
        btn.addEventListener('click', () => {
          sim.reset(key);
          syncSlidersFromSim();
          renderPresetButtons();
          updateInspectorAndStats(true);
        });
        presetBar.appendChild(btn);
      });
      const current = Engine.PRESETS[sim.presetId];
      if (presetDesc && current) {
        presetDesc.textContent = current.subtitle;
      }
    }

    // --- Parameter Sliders ---
    const sliderBindings = [
      { id: 'param-rust', key: 'rustDecay', fmt: (v) => v.toFixed(3) },
      { id: 'param-alpha', key: 'reinforceAlpha', fmt: (v) => v.toFixed(2) },
      { id: 'param-survey', key: 'surveyDrive', fmt: (v) => Math.round(v * 100) + '%' },
      { id: 'param-forge', key: 'forgeCadence', fmt: (v) => v.toFixed(2) + '×' },
      { id: 'param-coupling', key: 'couplingAffinity', fmt: (v) => Math.round(v * 100) + '%' },
      { id: 'param-beta', key: 'potentialBeta', fmt: (v) => v.toFixed(2) }
    ];

    function syncSlidersFromSim() {
      sliderBindings.forEach((b) => {
        const input = $(b.id);
        const valEl = $(b.id + '-val');
        if (input) input.value = sim.params[b.key];
        if (valEl) valEl.textContent = b.fmt(sim.params[b.key]);
      });
      const driftToggle = $('param-drift');
      if (driftToggle) driftToggle.checked = Boolean(sim.params.driftBasins);
    }

    sliderBindings.forEach((b) => {
      const input = $(b.id);
      const valEl = $(b.id + '-val');
      if (!input) return;
      input.addEventListener('input', () => {
        const val = parseFloat(input.value);
        sim.params[b.key] = val;
        if (valEl) valEl.textContent = b.fmt(val);
      });
    });

    const driftToggle = $('param-drift');
    if (driftToggle) {
      driftToggle.addEventListener('change', () => {
        sim.params.driftBasins = driftToggle.checked;
      });
    }

    const speedSlider = $('param-speed');
    const speedVal = $('param-speed-val');
    if (speedSlider) {
      speedSlider.addEventListener('input', () => {
        speedMultiplier = parseFloat(speedSlider.value);
        if (speedVal) speedVal.textContent = speedMultiplier.toFixed(2) + '×';
      });
    }

    // Overlay Toggles
    const chkProbs = $('toggle-probs');
    const chkLabels = $('toggle-labels');
    const chkContours = $('toggle-contours');
    if (chkProbs) chkProbs.addEventListener('change', () => { renderer.showProbabilities = chkProbs.checked; });
    if (chkLabels) chkLabels.addEventListener('change', () => { renderer.showLabels = chkLabels.checked; });
    if (chkContours) chkContours.addEventListener('change', () => { renderer.showContours = chkContours.checked; });

    // --- Transport & Action Buttons ---
    const btnPlay = $('btn-play');
    const btnStep = $('btn-step');
    const btnReset = $('btn-reset');
    const btnSpawn = $('btn-spawn');
    const btnForge = $('btn-force-forge');
    const btnRecordGif = $('btn-record-gif');
    const gifStatusEl = $('gif-status');

    function updatePlayButton() {
      if (!btnPlay) return;
      btnPlay.textContent = running ? '❚❚ Halt Steam' : '▶ Resume Steam';
      btnPlay.classList.toggle('active', running);
    }

    if (btnPlay) {
      btnPlay.addEventListener('click', () => {
        running = !running;
        updatePlayButton();
      });
    }

    if (btnStep) {
      btnStep.addEventListener('click', () => {
        running = false;
        updatePlayButton();
        // Step forward one full epoch (1.0s simulated in crisp substeps)
        for (let i = 0; i < 20; i++) sim.step(0.05);
        renderer.render(sim);
        updateInspectorAndStats(true);
      });
    }

    if (btnReset) {
      btnReset.addEventListener('click', () => {
        sim.reset(sim.presetId);
        syncSlidersFromSim();
        renderer.render(sim);
        updateInspectorAndStats(true);
      });
    }

    if (btnSpawn) {
      btnSpawn.addEventListener('click', () => {
        sim.dispatchPioneerAtNearestHub();
        updateInspectorAndStats(true);
      });
    }

    if (btnForge) {
      btnForge.addEventListener('click', () => {
        const sel = sim.getSelectedTrain();
        if (sel) {
          sim.triggerAutoForge(sel, true);
          updateInspectorAndStats(true);
        }
      });
    }

    // --- Canvas Click Tools ---
    const canvasHintEl = $('canvas-hint');
    const TOOL_HINTS = {
      inspect: '<strong>Live Map Controls:</strong> Hover any train, roundhouse, or coal seam for status · Click a train to inspect &amp; modify its cars · Click open ground to drop a coal seam · <kbd>Shift</kbd>+Click to place a Signal-Box.',
      basin: '<strong>Chart Coal Seam Mode:</strong> Click anywhere on the survey map to drop a fertile Coal &amp; Ether Seam and watch nearby trains re-route and lay tracks toward it.',
      junction: '<strong>Lay Signal-Box Mode:</strong> Click anywhere on the survey map to build a new Signal-Box Junction and automatically bolt rails to the two nearest stations.'
    };
    const toolButtons = document.querySelectorAll('[data-tool]');
    toolButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        clickTool = btn.getAttribute('data-tool');
        toolButtons.forEach((b) => b.classList.toggle('active', b === btn));
        mapCanvas.style.cursor = clickTool === 'inspect' ? 'pointer' : 'crosshair';
        if (canvasHintEl && TOOL_HINTS[clickTool]) {
          canvasHintEl.innerHTML = TOOL_HINTS[clickTool];
        }
      });
    });

    mapCanvas.addEventListener('click', (ev) => {
      const rect = mapCanvas.getBoundingClientRect();
      const x = ((ev.clientX - rect.left) / rect.width) * Engine.MAP_WIDTH;
      const y = ((ev.clientY - rect.top) / rect.height) * Engine.MAP_HEIGHT;

      // Always allow selecting a train if clicked directly in inspect mode
      if (clickTool === 'inspect' && !ev.shiftKey) {
        const hit = sim.findTrainAt(x, y, 26);
        if (hit) {
          sim.selectedTrainId = hit.id;
          updateInspectorAndStats(true);
          renderer.render(sim);
          return;
        }
        // Otherwise clicking open dry terrain drops a gentle Empirical Seam
        const blocked = sim.isPointBlocked(x, y, 4);
        if (blocked) {
          sim._addEffect(x, y, 'fission', blocked.name, '#1f4959');
          renderer.render(sim);
          return;
        }
        const b = sim.addBasin(x, y, 1.25, 68);
        sim._addEffect(b.x, b.y, 'survey', '+ ' + b.name, '#8a5d1c');
        sim._log('New Empirical Seam surveyed at (' + Math.round(x) + ', ' + Math.round(y) + ').', 'survey');
        sim._updateVertexPotentials();
        renderer.render(sim);
        return;
      }

      if (clickTool === 'basin') {
        const blocked = sim.isPointBlocked(x, y, 4);
        if (blocked) {
          sim._addEffect(x, y, 'fission', 'Impassable (' + blocked.name + ')', '#8f2d1e');
        } else {
          const b = sim.addBasin(x, y, 1.30, 72);
          sim._addEffect(b.x, b.y, 'survey', '+ ' + b.name, '#8a5d1c');
          sim._log('Empirical Coal & Ether Seam charted: ' + b.name + '.', 'survey');
          sim._updateVertexPotentials();
        }
      } else if (clickTool === 'junction' || ev.shiftKey) {
        sim.placeJunctionAndConnect(x, y);
      }
      updateInspectorAndStats(true);
      renderer.render(sim);
    });

    // --- Live Client-Side GIF Recorder ---
    function startGifRecording() {
      if (gifState.recording) return;
      if (!running) {
        running = true;
        updatePlayButton();
      }
      gifState.recording = true;
      gifState.framesCaptured = 0;
      gifState.frameAccum = 0;
      gifState.encoder = new GifLib.GifEncoder(gifState.w, gifState.h, 8);
      if (btnRecordGif) {
        btnRecordGif.disabled = true;
        btnRecordGif.classList.add('recording');
        btnRecordGif.textContent = '● Recording Plate…';
      }
      if (gifStatusEl) {
        gifStatusEl.textContent = 'Capturing 0 / ' + gifState.targetFrames + ' frames…';
      }
    }

    function finishGifRecording() {
      gifState.recording = false;
      const bytes = gifState.encoder.finish();
      const blob = new Blob([bytes], { type: 'image/gif' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'markov_train_' + sim.presetId + '_epoch_' + sim.epoch + '.gif';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 10000);

      if (btnRecordGif) {
        btnRecordGif.disabled = false;
        btnRecordGif.classList.remove('recording');
        btnRecordGif.textContent = '◎ Engrave Kinetograph (.GIF)';
      }
      if (gifStatusEl) {
        const kb = Math.round(bytes.length / 1024);
        gifStatusEl.textContent = 'Saved animated plate (' + kb + ' KB, ' + gifState.targetFrames + ' frames).';
      }
    }

    if (btnRecordGif) {
      btnRecordGif.addEventListener('click', startGifRecording);
    }

    // --- Telemetry Readouts & Selected Train Inspector ---
    const elEpoch = $('stat-epoch');
    const elTrains = $('stat-trains');
    const elEdges = $('stat-edges');
    const elDouble = $('stat-double');
    const elEta = $('stat-eta');
    const elYield = $('stat-yield');
    const elRefits = $('stat-refits');
    const elFusions = $('stat-fusions');

    const inspName = $('inspector-name');
    const inspMeta = $('inspector-meta');
    const inspConsist = $('inspector-consist');
    const inspLogBar = $('inspector-log-bar');
    const inspLogLabel = $('inspector-log-label');
    const inspProbs = $('inspector-probs');
    const chronicleList = $('chronicle-list');
    let lastChronicleHead = '';

    function updateInspectorAndStats(force) {
      const stats = sim.getStats();
      if (elEpoch) elEpoch.textContent = stats.epoch;
      if (elTrains) elTrains.textContent = stats.trainCount + ' (' + stats.totalCarriages + ' cars)';
      if (elEdges) elEdges.textContent = stats.edgeCount + ' / ' + stats.vertexCount + 'v';
      if (elDouble) elDouble.textContent = stats.doubleTrackCount;
      if (elEta) elEta.textContent = stats.meanEfficiency.toFixed(2);
      if (elYield) elYield.textContent = stats.cumulativeYieldK.toFixed(1);
      if (elRefits) elRefits.textContent = stats.totalRefits;
      if (elFusions) elFusions.textContent = stats.totalFusions + '⊕ / ' + stats.totalFissions + '⊖';

      // Selected Train Inspector
      const sel = sim.getSelectedTrain();
      if (sel && inspName) {
        const curV = sim.getVertex(sel.currentVertexId);
        inspName.textContent = sel.name + ' · Mark ' + Engine.toRoman(sel.refitEpoch);
        if (inspMeta) {
          inspMeta.textContent =
            'Junction ' + (curV ? curV.label : '?') +
            '  |  η(Φ) = ' + sel.efficiency.toFixed(2) +
            '  |  Proper τ = ' + sel.properTime.toFixed(1) + 's' +
            '  |  𝒦 = ' + sel.cognitiveYield.toFixed(1);
        }

        if (inspConsist) {
          let html = '<span class="car-chip engine-chip" title="Boiler-Governor Engine Φₜ">Φₜ Engine</span>';
          for (let i = 0; i < sel.carriages.length; i++) {
            const c = sel.carriages[i];
            const spec = Engine.CARRIAGE_SPECS[c.code] || Engine.CARRIAGE_SPECS.M;
            html +=
              '<span class="car-link">⊕</span>' +
              '<span class="car-chip car-' + c.code + '" title="' + spec.name + ': ' + spec.desc + '">' +
              'c<sub>' + c.code + '</sub> ' + spec.short +
              '</span>';
          }
          inspConsist.innerHTML = html;
        }

        const logPct = Math.min(100, Math.round((sel.steamLogs / sel.refitThreshold) * 100));
        if (inspLogBar) inspLogBar.style.width = logPct + '%';
        if (inspLogLabel) {
          inspLogLabel.textContent =
            'Steam-Log Reservoir ℋₜ: ' + sel.steamLogs.toFixed(1) + ' / ' +
            sel.refitThreshold.toFixed(1) + ' (' + logPct + '% to Auto-Forge ℜ)';
        }

        if (inspProbs) {
          if (sel.lastTransitionProbs && sel.lastTransitionProbs.length > 0) {
            inspProbs.innerHTML = sel.lastTransitionProbs.map((item) => {
              const pct = (item.prob * 100).toFixed(1);
              const chosenCls = item.targetId === sel.targetVertexId ? ' chosen' : '';
              return (
                '<div class="prob-row' + chosenCls + '">' +
                '<span class="prob-label">→ ' + item.targetLabel + '</span>' +
                '<span class="prob-track"><span class="prob-fill" style="width:' + pct + '%"></span></span>' +
                '<span class="prob-num">' + pct + '%</span>' +
                '</div>'
              );
            }).join('');
          } else {
            inspProbs.innerHTML = '<div class="muted-italic">Awaiting switch-point reading…</div>';
          }
        }
      }

      // Telegraph Chronicle Dispatch Log
      if (chronicleList && sim.chronicle.length > 0) {
        const headKey = sim.chronicle[0].epoch + ':' + sim.chronicle[0].message;
        if (force || headKey !== lastChronicleHead) {
          lastChronicleHead = headKey;
          chronicleList.innerHTML = sim.chronicle.slice(0, 12).map((entry) => (
            '<li class="log-' + entry.kind + '">' +
            '<span class="log-epoch">Ep. ' + entry.epoch + '</span> ' +
            '<span class="log-msg">' + entry.message + '</span>' +
            '</li>'
          )).join('');
        }
      }
    }

    // --- Canvas Hover Drafting Tooltips ---
    mapCanvas.addEventListener('mousemove', (ev) => {
      const rect = mapCanvas.getBoundingClientRect();
      const x = ((ev.clientX - rect.left) / rect.width) * Engine.MAP_WIDTH;
      const y = ((ev.clientY - rect.top) / rect.height) * Engine.MAP_HEIGHT;
      const hit = sim.inspectAt(x, y);
      renderer.hoverInfo = hit ? { x: x, y: y, hit: hit } : null;
      if (clickTool === 'inspect') {
        mapCanvas.style.cursor = hit && hit.kind === 'train' ? 'pointer' : 'crosshair';
      }
    });
    mapCanvas.addEventListener('mouseleave', () => {
      renderer.hoverInfo = null;
    });

    // --- Live Carriage Coupler Deck inside Consist Inspector ---
    const coupleBtns = document.querySelectorAll('[data-couple]');
    coupleBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const sel = sim.getSelectedTrain();
        const code = btn.getAttribute('data-couple');
        if (sel && sim.coupleCarriage(sel, code)) {
          updateInspectorAndStats(true);
          renderer.render(sim);
        }
      });
    });

    const btnUncouple = $('btn-uncouple-car');
    if (btnUncouple) {
      btnUncouple.addEventListener('click', () => {
        const sel = sim.getSelectedTrain();
        if (sel && sim.uncoupleLastCarriage(sel)) {
          updateInspectorAndStats(true);
          renderer.render(sim);
        }
      });
    }

    const btnCycleTrain = $('btn-cycle-train');
    if (btnCycleTrain) {
      btnCycleTrain.addEventListener('click', () => {
        sim.cycleSelectedTrain();
        updateInspectorAndStats(true);
        renderer.render(sim);
      });
    }

    // --- Guided Field Experiment Presets ---
    const expButtons = document.querySelectorAll('[data-experiment]');
    expButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const exp = btn.getAttribute('data-experiment');
        if (exp === 'singularity') {
          sim.reset('singularity', { forgeCadence: 1.12, surveyDrive: 0.78 });
          speedMultiplier = 1.5;
        } else if (exp === 'rewire') {
          sim.reset('archipelago', { rustDecay: 0.068, driftBasins: true, surveyDrive: 0.84 });
          speedMultiplier = 1.5;
        } else if (exp === 'fusion') {
          sim.reset('twin_monads', { couplingAffinity: 0.96, surveyDrive: 0.72 });
          speedMultiplier = 1.25;
        } else if (exp === 'memory') {
          sim.reset('genesis', { potentialBeta: 2.35 });
          const sel = sim.getSelectedTrain();
          if (sel) {
            sim.coupleCarriage(sel, 'S');
            sim.coupleCarriage(sel, 'S');
          }
          speedMultiplier = 1.0;
        }
        if (speedSlider) speedSlider.value = speedMultiplier;
        if (speedVal) speedVal.textContent = speedMultiplier.toFixed(2) + '×';
        running = true;
        updatePlayButton();
        syncSlidersFromSim();
        renderPresetButtons();
        updateInspectorAndStats(true);
        renderer.render(sim);
        const apparatusEl = $('apparatus');
        if (apparatusEl) apparatusEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    // --- Universal Archival Folio Lightbox (Manuscript + Animated Plates) ---
    const msModal = $('manuscript-modal');
    const msModalImg = $('modal-img');
    const msModalCap = $('modal-caption');
    const msCloseBtn = $('btn-close-modal');

    function openLightbox(src, alt, caption) {
      if (!msModal || !msModalImg) return;
      msModalImg.src = src;
      msModalImg.alt = alt || 'Archival Plate';
      if (msModalCap) msModalCap.textContent = caption || alt || '';
      msModal.classList.add('open');
    }

    document.querySelectorAll('[data-lightbox-src]').forEach((el) => {
      el.addEventListener('click', () => {
        openLightbox(
          el.getAttribute('data-lightbox-src'),
          el.getAttribute('alt') || '',
          el.getAttribute('data-lightbox-caption') || ''
        );
      });
    });

    if (msCloseBtn && msModal) {
      msCloseBtn.addEventListener('click', () => msModal.classList.remove('open'));
    }
    if (msModal) {
      msModal.addEventListener('click', (ev) => {
        if (ev.target === msModal) msModal.classList.remove('open');
      });
    }

    // --- Tactile Keyboard Shortcuts ---
    document.addEventListener('keydown', (ev) => {
      const tag = (ev.target && ev.target.tagName) ? ev.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (ev.key === 'Escape' && msModal && msModal.classList.contains('open')) {
        msModal.classList.remove('open');
        return;
      }
      if (ev.code === 'Space') {
        ev.preventDefault();
        running = !running;
        updatePlayButton();
      } else if (ev.key === '.') {
        running = false;
        updatePlayButton();
        for (let i = 0; i < 20; i++) sim.step(0.05);
        renderer.render(sim);
        updateInspectorAndStats(true);
      } else if (ev.key === 'f' || ev.key === 'F') {
        const sel = sim.getSelectedTrain();
        if (sel) {
          sim.triggerAutoForge(sel, true);
          updateInspectorAndStats(true);
        }
      } else if (ev.key === 'r' || ev.key === 'R') {
        sim.reset(sim.presetId);
        syncSlidersFromSim();
        renderer.render(sim);
        updateInspectorAndStats(true);
      } else if (ev.key === 'n' || ev.key === 'N') {
        sim.cycleSelectedTrain();
        updateInspectorAndStats(true);
        renderer.render(sim);
      }
    });

    // --- Main Animation Loop ---
    function tick(now) {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      if (running) {
        const scaledDt = rawDt * speedMultiplier;
        const substeps = Math.max(1, Math.ceil(scaledDt / 0.04));
        const subDt = scaledDt / substeps;
        for (let s = 0; s < substeps; s++) {
          sim.step(subDt);
        }
      }

      renderer.render(sim);

      // Capture frame if GIF recorder active
      if (gifState.recording && running) {
        gifState.frameAccum += rawDt * speedMultiplier;
        if (gifState.frameAccum >= gifState.captureInterval) {
          gifState.frameAccum = 0;
          gifState.offCtx.drawImage(mapCanvas, 0, 0, gifState.w, gifState.h);
          const imgData = gifState.offCtx.getImageData(0, 0, gifState.w, gifState.h);
          gifState.encoder.addFrameRgba(imgData.data, 8);
          gifState.framesCaptured += 1;
          if (gifStatusEl) {
            gifStatusEl.textContent =
              'Capturing ' + gifState.framesCaptured + ' / ' + gifState.targetFrames + ' frames…';
          }
          if (gifState.framesCaptured >= gifState.targetFrames) {
            finishGifRecording();
          }
        }
      }

      uiTimer += rawDt;
      if (uiTimer >= 0.2) {
        uiTimer = 0;
        updateInspectorAndStats(false);
      }

      requestAnimationFrame(tick);
    }

    // Pre-warm slightly on first load so Kymograph & Markov probabilities are alive immediately
    for (let w = 0; w < 85; w++) {
      sim.step(0.05);
    }

    renderPresetButtons();
    syncSlidersFromSim();
    updatePlayButton();
    renderer.render(sim);
    updateInspectorAndStats(true);
    requestAnimationFrame(tick);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})();
