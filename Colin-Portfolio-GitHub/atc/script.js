/* VECTOR / Interface and radar. No network requests or external dependencies. */
(() => {
  'use strict';
  const { Sector, RUNWAYS, FIXES, TYPES, DIFFICULTIES, PHASES, MOTION, norm, unit, bearing, distance, geometry, headingText, clamp } = VectorATC;
  const $ = id => document.getElementById(id);
  const esc = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const clock = value => `${String(Math.floor(Math.max(0, value) / 60)).padStart(2, '0')}:${String(Math.floor(Math.max(0, value)) % 60).padStart(2, '0')}`;
  const integer = value => Math.round(value).toLocaleString();
  const SAVE_KEY = 'vector-atc-save-v1';
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (_) { /* Storage may be disabled in private/file modes. */ }
  let game = new Sector({}, saved);
  let chosenRunway = '09', controlTab = 'approach', trafficTab = 'airborne', panelKey = '', lastRadio = -1, lastCoach = '';
  let setupDifficulty = game.state.difficulty, resumeAfterModal = false, debriefShown = false;
  let sound = false, audioContext = null, toastTimer, coachDismissed = false, accumulator = 0;
  let lastFrame = 0, lastUI = -1000, lastSave = 0, lastList = -1, mouse = null;
  const layers = { trails: true, weather: true, rings: true };
  const canvas = $('radar'), ctx = canvas.getContext('2d'), modal = $('modal');
  const mono = 'Consolas, "Liberation Mono", "Courier New", "Nimbus Mono PS", monospace';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scope = { w: 900, h: 560, scale: 10, cx: 450, cy: 280, dpr: 1, hits: [], fixes: [] };
  const selected = () => game.state.aircraft.find(p => p.id === game.state.selected) || game.state.departures.find(p => p.id === game.state.selected);
  const isQueued = p => p && game.state.departures.some(q => q.id === p.id);
  const total = () => game.state.stats.landed + game.state.stats.departed;
  const modeText = p => isQueued(p) ? 'AWAITING RELEASE' : p.mode === 'approach' ? `FINAL RWY ${p.runway}` : p.mode === 'hold' ? 'RIGHT-HAND HOLD' : p.mode === 'direct' ? `DIRECT ${p.directFix}` : p.kind === 'departure' ? `OUTBOUND ${p.exit}` : 'RADAR VECTORS';

  function save() {
    if (!game.state.started) return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(game.state)); $('save-status').textContent = 'AUTOSAVED ON THIS DEVICE'; }
    catch (_) { $('save-status').textContent = 'AUTOSAVE UNAVAILABLE · KEEP THIS TAB OPEN'; }
  }
  function toast(message) {
    $('toast').textContent = message; $('toast').classList.add('visible');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('visible'), 4000);
  }
  function beep(urgent = false) {
    if (!sound) return;
    try {
      audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
      audioContext.resume().catch(() => {});
      const osc = audioContext.createOscillator(), gain = audioContext.createGain(), t = audioContext.currentTime;
      osc.type = 'sine'; osc.frequency.setValueAtTime(urgent ? 740 : 520, t);
      gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(0.07, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(gain); gain.connect(audioContext.destination); osc.start(); osc.stop(t + 0.18);
    } catch (_) { sound = false; }
  }
  function perform(fn) {
    try {
      if (game.state.ended) throw new Error('Shift complete. Start a new shift to control more traffic.');
      fn(); panelKey = ''; save(); updateUI(true); beep();
    } catch (error) { toast(error.message); }
  }
  function choose(id) {
    try {
      game.select(id); const p = selected(); trafficTab = isQueued(p) ? 'departures' : 'airborne';
      if (p.runway) chosenRunway = p.runway;
      else if (p.kind === 'arrival') chosenRunway = Math.abs(geometry(p, '09').cross) < Math.abs(geometry(p, '36').cross) ? '09' : '36';
      if (p.kind === 'arrival' && p.mode !== 'approach') controlTab = game.approachCheck(p.id, chosenRunway).ready ? 'approach' : 'vectors';
      panelKey = ''; updateUI(true); $('announcer').textContent = `${p.callsign} selected. ${modeText(p)}.`;
    } catch (error) { toast(error.message); }
  }
  function nextTrack() {
    const list = [...game.state.aircraft, ...game.state.departures];
    if (list.length) choose(list[(list.findIndex(p => p.id === game.state.selected) + 1) % list.length].id);
  }
  function togglePause() {
    if (game.state.ended) { showDebrief(); return; }
    if (!game.state.started) { showSetup(); return; }
    game.state.paused = !game.state.paused; accumulator = 0; save(); updateUI(true);
  }
  function turnBy(delta) {
    const p = selected(); if (!p || isQueued(p)) return;
    perform(() => game.clearance(p.id, { heading: norm(p.targetHeading + delta), altitude: p.targetAltitude, speed: p.targetSpeed }));
  }
  function altitudeBy(delta) {
    const p = selected(); if (!p || isQueued(p)) return;
    perform(() => game.level(p.id, clamp(Math.round(p.targetAltitude / 500) * 500 + delta, 1000, 12000)));
  }

  function aircraftHeader(p) {
    return `<div class="aircraft-heading"><div><h2>${esc(p.callsign)}</h2><p>${esc(TYPES[p.type].label)} · ${p.type}</p></div><span class="aircraft-badge ${p.emergency ? 'emergency' : p.kind === 'departure' ? 'departure' : ''}">${p.emergency ? 'PRIORITY' : p.kind === 'departure' ? 'DEP' : 'ARR'}</span></div>`;
  }
  function renderControl(force = false) {
    const p = selected(), key = p ? `${p.id}/${p.mode}/${isQueued(p)}/${p.emergency}/${p.handoffArmed}/${game.state.ended}` : 'empty';
    if (force || key !== panelKey) {
      panelKey = key;
      if (!p) {
        $('control-state').textContent = 'NO TRACK SELECTED';
        $('control-body').innerHTML = `<div class="no-selection"><div class="empty-radar">◎</div><h3>Your sector is clear.</h3><p>Select an aircraft on the radar or release a waiting departure. New arrivals will check in on frequency.</p><div class="empty-button-row"><button class="secondary-button" data-action="center">Select next aircraft</button></div></div>`;
        return;
      }
      $('control-state').textContent = isQueued(p) ? 'GROUND / READY' : 'TRACK / SELECTED';
      let html = aircraftHeader(p);
      if (isQueued(p)) {
        html += `<div class="departure-plan"><span class="label">DEPARTURE ROUTE</span><strong>BAY → ${p.exit}</strong><p>Release on an open runway. Climb to <b>7,000 ft or higher</b>, send direct <b>${p.exit}</b>, then arm handoff. Transfer completes within 6 NM of the exit.</p></div><div class="subheading">TAKEOFF CLEARANCE <small>CROSSING RUNWAYS</small></div><div class="departure-actions">${Object.keys(RUNWAYS).map(r => `<button class="secondary-button amber" data-release="${r}"><span>Release runway ${r}</span><small id="release-${r}"></small></button>`).join('')}</div><p class="command-help">A release reserves both crossing runways for 24 seconds. Short final and low traffic over the field block takeoff.</p>`;
      } else {
        html += `<div class="current-metrics"><div><small>HEADING</small><strong id="live-heading"></strong></div><div><small>ALTITUDE</small><strong id="live-altitude"></strong></div><div><small>SPEED</small><strong id="live-speed"></strong></div></div><div class="fuel-line${p.emergency ? ' urgent' : ''}"><span>${p.emergency ? 'PRIORITY FUEL' : 'FUEL REMAINING'}</span><strong id="live-fuel"></strong></div>`;
        if (p.mode === 'approach') {
          html += `<div class="approach-active"><strong>↘ CLEARED RUNWAY ${p.runway}</strong><p>Approach guidance controls heading, speed, and descent. Protect the landing slot.</p><p id="approach-eta"></p></div><button class="secondary-button red wide-button" data-action="goaround">Go around · climb 5,000</button><p class="command-help">Use a go-around if the approach becomes unsafe. Re-vector the aircraft for another attempt.</p>`;
        } else {
          const t = TYPES[p.type];
          if (p.kind === 'arrival') html += `<div class="command-tabs"><button data-control-tab="vectors" class="${controlTab === 'vectors' ? 'active' : ''}">Vectors & levels</button><button data-control-tab="approach" id="approach-tab" class="${controlTab === 'approach' ? 'active' : ''}">Approach</button></div>`;
          html += `<div id="vector-controls" ${p.kind === 'arrival' && controlTab !== 'vectors' ? 'hidden' : ''}><form id="clearance-form" class="clearance-form"><label class="field-label" for="cmd-heading">ASSIGNED HEADING</label><div class="heading-field"><button type="button" class="secondary-button" data-turn="-15" aria-label="Turn left 15 degrees">−15°</button><input id="cmd-heading" class="control-input" name="heading" type="number" min="0" max="360" step="1" value="${Math.round(p.targetHeading)}" required><button type="button" class="secondary-button" data-turn="15" aria-label="Turn right 15 degrees">+15°</button></div><div class="form-row"><div><label class="field-label" for="cmd-altitude">ALTITUDE · FT</label><select class="control-input" id="cmd-altitude" name="altitude">${Array.from({ length: 23 }, (_, i) => (i + 2) * 500).map(a => `<option value="${a}"${a === p.targetAltitude ? ' selected' : ''}>${integer(a)}</option>`).join('')}</select></div><div><label class="field-label" for="cmd-speed">SPEED · KT</label><input class="control-input" id="cmd-speed" name="speed" type="number" min="${t.min}" max="${t.max}" step="1" value="${Math.round(p.targetSpeed)}" required></div></div><button class="primary-button wide-button" type="submit">Transmit clearance <span>↗</span></button></form><p class="command-help" id="assignment-hint">${p.mode === 'direct' ? `Flying direct ${p.directFix}. Transmitting a heading cancels direct routing.` : p.mode === 'hold' ? 'Holding at assigned altitude. Any new vector leaves the hold.' : 'Click empty radar to send a heading immediately.'}</p><div class="command-divider"></div><div class="subheading">QUICK ROUTING <small>MAINTAINS ASSIGNED ALTITUDE</small></div><div class="quick-commands">${p.kind === 'arrival' ? '<button class="secondary-button" data-direct="WESTF">WESTF · 09</button><button class="secondary-button" data-direct="SOUTHF">SOUTHF · 36</button>' : `<button class="secondary-button amber" data-direct="${p.exit}">Direct ${p.exit}</button><button class="secondary-button" data-action="climb">Climb 8,000</button>`}</div><button class="secondary-button wide-button" data-action="hold">${p.mode === 'hold' ? 'Leave holding pattern' : 'Enter right-hand hold'}</button></div>`;
          if (p.kind === 'arrival') {
            html += `<div id="approach-controls" ${controlTab !== 'approach' ? 'hidden' : ''}><div class="subheading">APPROACH CLEARANCE <small>SET UP · CHECK · CLEAR</small></div><div class="runway-options">${Object.keys(RUNWAYS).map(r => `<button class="runway-option${r === chosenRunway ? ' active' : ''}" data-runway="${r}">RWY ${r}<small>${r === '09' ? 'WESTF · 090°' : 'SOUTHF · 360°'}</small></button>`).join('')}</div><button class="primary-button wide-button" id="clear-approach" data-action="approach">Clear approach · RWY ${chosenRunway}</button><div id="approach-checklist" class="approach-checklist"></div><p class="command-help">Set 3,000 ft and 170 kt (or your aircraft’s maximum), transmit, then route to the entry fix. Clear only when the checklist is green.</p><button class="secondary-button wide-button" data-control-tab="vectors">Assign vectors & levels →</button></div>`;
          } else {
            html += `<div class="command-divider"></div><div class="departure-plan"><span class="label">CENTER HANDOFF / ${p.exit}</span><p id="handoff-status"></p></div><button class="secondary-button amber wide-button" data-action="handoff">${p.handoffArmed ? '✓ Handoff armed · cancel' : 'Arm handoff to center'}</button><p class="command-help">Keep clear of other tracks and weather on the way out. A handoff requires 7,000+ ft within 6 NM of ${p.exit}.</p>`;
          }
        }
      }
      $('control-body').innerHTML = html;
      if (game.state.ended) $('control-body').querySelectorAll('button,input,select').forEach(e => { e.disabled = true; });
    }
    updateControlLive(p);
  }
  function updateControlLive(p) {
    if (!p) return;
    if (isQueued(p)) {
      for (const r of Object.keys(RUNWAYS)) {
        const ready = game.releaseCheck(r); const button = $('control-body').querySelector(`[data-release="${r}"]`);
        if (button) button.disabled = !ready || game.state.ended;
        if ($(`release-${r}`)) $(`release-${r}`).textContent = ready ? 'AVAILABLE ↗' : 'WAIT / BLOCKED';
      }
      return;
    }
    if ($('live-heading')) $('live-heading').innerHTML = `${headingText(p.heading)}<span>°</span>`;
    if ($('live-altitude')) $('live-altitude').innerHTML = `${integer(Math.round(p.altitude / 100) * 100)}<span>${p.targetAltitude > p.altitude + 100 ? '↑' : p.targetAltitude < p.altitude - 100 ? '↓' : ''}</span>`;
    if ($('live-speed')) $('live-speed').innerHTML = `${Math.round(p.speed)}<span>kt</span>`;
    if ($('live-fuel')) $('live-fuel').textContent = clock(p.fuel);
    if ($('approach-eta')) $('approach-eta').textContent = `Touchdown in about ${Math.ceil(game.eta(p))} shift seconds.`;
    if ($('approach-checklist')) {
      const check = game.approachCheck(p.id, chosenRunway);
      $('approach-checklist').innerHTML = check.items.slice(1).map(item => `<div class="requirement${item.ok ? ' met' : ''}">${esc(item.label)}</div>`).join('');
      if ($('approach-tab')) { $('approach-tab').textContent = check.ready ? 'Approach ✓' : 'Approach'; $('approach-tab').classList.toggle('ready', check.ready); }
      $('clear-approach').disabled = !check.ready || game.state.ended;
      $('clear-approach').textContent = `Clear approach · RWY ${chosenRunway}`;
    }
    if ($('handoff-status')) $('handoff-status').textContent = `${distance(p, FIXES[p.exit]).toFixed(1)} NM to ${p.exit} · ${p.altitude >= 7000 ? 'Altitude ready' : 'Climb to 7,000+'} · ${p.handoffArmed ? 'Transfer armed' : 'Transfer not armed'}`;
  }
  function renderFlights(force = false) {
    const s = game.state;
    $('airborne-tab').innerHTML = `Airborne <span>${s.aircraft.length}</span>`;
    $('departures-tab').innerHTML = `Departure queue <span>${s.departures.length}</span>`;
    document.querySelectorAll('[data-list]').forEach(b => { b.classList.toggle('active', b.dataset.list === trafficTab); b.setAttribute('aria-pressed', String(b.dataset.list === trafficTab)); });
    const now = Math.floor(s.time);
    if (!force && (now === lastList || $('flight-list').contains(document.activeElement))) return;
    lastList = now;
    const list = trafficTab === 'airborne' ? [...s.aircraft].sort((a, b) => Number(b.emergency) - Number(a.emergency) || a.created - b.created) : s.departures;
    $('flight-list').innerHTML = list.length ? list.map(p => `<button class="flight-strip ${p.kind === 'departure' ? 'departure ' : ''}${p.id === s.selected ? 'selected ' : ''}${p.emergency ? 'emergency' : ''}" data-select="${p.id}" aria-pressed="${p.id === s.selected}"><div class="strip-top"><strong>${esc(p.callsign)}</strong><small>${p.type} / ${p.kind === 'arrival' ? 'ARR' : 'DEP'}</small></div><div class="strip-values">${isQueued(p) ? `<span>→ ${p.exit}</span><span>READY</span>` : `<span>${String(Math.round(p.altitude / 100)).padStart(3, '0')}${p.targetAltitude > p.altitude + 100 ? '↑' : p.targetAltitude < p.altitude - 100 ? '↓' : '–'}</span><span>${Math.round(p.speed)} kt</span><span>${headingText(p.heading)}°</span>`}</div><div class="strip-bottom"><span class="${p.emergency ? 'emergency-text' : ''}">${p.emergency ? 'PRIORITY · ' : ''}${esc(modeText(p))}</span>${!isQueued(p) ? `<span>${clock(p.fuel)}</span>` : ''}</div></button>`).join('') : `<div class="traffic-empty">${trafficTab === 'airborne' ? 'No airborne traffic. Watch the radio for your next check-in.' : 'No aircraft waiting. Departures will call when ready.'}</div>`;
  }
  function radioLines(messages) { return messages.map(m => `<div class="radio-line ${esc(m.level)}"><time>${clock(m.time)}</time><strong>${esc(m.speaker)}</strong><p>${esc(m.text)}</p></div>`).join(''); }
  function updateUI(force = false) {
    const s = game.state, phase = PHASES[s.phase], handled = total();
    $('clock').textContent = clock(s.time); $('duration').textContent = `/ ${clock(s.duration)}`;
    $('phase-title').textContent = s.training ? 'Training · learn the sector' : s.ended ? 'Shift debrief' : phase.title;
    $('phase-index').textContent = s.training ? '05 MIN' : `${String(s.phase + 1).padStart(2, '0')} / 05`;
    $('phase-progress').innerHTML = Array.from({ length: 5 }, (_, i) => `<div class="phase-segment"><span style="width:${clamp((s.time - i * s.duration / 5) / (s.duration / 5) * 100, 0, 100)}%"></span></div>`).join('');
    $('handled').textContent = handled; $('score').textContent = integer(s.score); $('safety').innerHTML = `${s.safety}<small>%</small>`;
    $('safety').parentElement.classList.toggle('warning', s.safety < 80 && s.safety >= 50); $('safety').parentElement.classList.toggle('danger', s.safety < 50);
    $('track-count').textContent = `${String(s.aircraft.length).padStart(2, '0')} TRACKS`;
    $('pause').textContent = s.ended ? '↗' : s.paused ? '▶' : 'Ⅱ'; $('pause').setAttribute('aria-label', s.ended ? 'View debrief' : s.paused ? 'Resume simulation' : 'Pause simulation');
    $('radar-pause').hidden = !s.paused || !s.started || s.ended || modal.open;
    document.querySelectorAll('[data-rate]').forEach(b => { b.classList.toggle('active', Number(b.dataset.rate) === s.rate); b.setAttribute('aria-pressed', String(Number(b.dataset.rate) === s.rate)); });
    let alertText = s.ended ? 'SHIFT ENDED · OPEN DEBRIEF TO REVIEW YOUR PERFORMANCE' : s.paused ? 'PAUSED · COMMANDS ARE STILL AVAILABLE' : 'SECTOR NOMINAL · SELECT A TRACK TO ISSUE VECTORS';
    let alertClass = '';
    const pairNames = pair => [pair.a, pair.b].map(id => s.aircraft.find(p => p.id === id)?.callsign || '').join(' / ');
    if (s.conflicts.length) { alertText = `SEPARATION ALERT · ${pairNames(s.conflicts[0])} · ${s.conflicts[0].distance.toFixed(1)} NM`; alertClass = 'urgent'; }
    else if (s.predicted.length) { alertText = `PREDICTED CONFLICT · ${pairNames(s.predicted[0])} · ${Math.ceil(s.predicted[0].seconds)} SEC`; alertClass = 'warning'; }
    else if (s.closures['09'] > s.time) { alertText = `RUNWAY 09 CLOSED · REOPENS IN ${clock(s.closures['09'] - s.time)}`; alertClass = 'warning'; }
    else if (s.aircraft.some(p => p.emergency)) { alertText = 'PRIORITY TRAFFIC ON FREQUENCY · WATCH FUEL AND LANDING SLOTS'; alertClass = 'warning'; }
    $('radar-alert').textContent = alertText; $('radar-alert').className = `radar-alert ${alertClass}`;
    $('runway-strip').innerHTML = Object.keys(RUNWAYS).map(r => {
      const closed = s.closures[r] > s.time, busy = s.runwayBusyUntil > s.time, final = s.aircraft.filter(p => p.runway === r && p.mode === 'approach').length;
      return `<div class="runway-tile${closed ? ' closed' : ''}"><span class="runway-number">${r}</span><div class="runway-details"><strong>${closed ? 'CLOSED / INSPECTION' : busy ? 'CROSSING OCCUPIED' : 'RUNWAY AVAILABLE'}</strong><span>${closed ? `Opens in ${clock(s.closures[r] - s.time)}` : busy ? `Clear in ${Math.ceil(s.runwayBusyUntil - s.time)}s` : `${final} on approach · ${r === '09' ? 'WESTF' : 'SOUTHF'}`}</span></div></div>`;
    }).join('') + `<div class="runway-tile wind-tile"><span class="wind-glyph" style="transform:rotate(${s.wind.from + 180}deg)">↑</span><div class="runway-details"><strong>WIND ${headingText(s.wind.from)} / ${s.wind.speed} KT</strong><span>RWY ${game.preferredRunway()} favored</span></div></div>`;
    renderControl(); renderFlights(force);
    const next = PHASES.find(p => handled < p.target), objective = s.training ? 2 : (next?.target || 50);
    $('objective-panel').innerHTML = `<span class="label">${s.training ? 'TRAINING GOAL' : 'YOUR NEXT MILESTONE'}</span><h3>${s.training ? 'Land an arrival. Hand off a departure.' : next ? `Handle ${objective} aircraft safely.` : 'Keep the flow going.'}</h3><p>${s.training ? 'Use the guide and pause whenever you need. Training runs for five minutes.' : `${phase.description} Milestones award +200 points.`}</p><div class="objective-progress"><span style="width:${clamp(handled / objective * 100, 0, 100)}%"></span></div><div class="objective-footer"><span>${handled} / ${objective} HANDLED</span><span>${s.streak} IN SEQUENCE</span></div>`;
    if (lastRadio !== s.seq) {
      const newMessages = s.messages.filter(m => m.id > lastRadio); if (lastRadio >= 0 && newMessages.some(m => m.level === 'urgent')) beep(true);
      $('radio-log').innerHTML = radioLines(s.messages.slice(0, 3));
      if (newMessages.some(m => m.level === 'urgent')) $('announcer').textContent = newMessages.find(m => m.level === 'urgent').text;
      lastRadio = s.seq;
    }
    updateCoach();
    if (s.ended && !debriefShown) { debriefShown = true; save(); showDebrief(); }
  }
  function updateCoach() {
    const s = game.state;
    const show = s.started && !s.ended && !coachDismissed && (s.training || s.time < 55);
    $('radar-coach').hidden = !show;
    if (!show) return;
    let step = '01 / CLEAR YOUR FIRST ARRIVAL', text = 'SKY214 is already lined up. In Aircraft Control, select RWY 09 and press Clear approach. Then watch it descend and land.';
    if (s.aircraft.find(p => p.callsign === 'SKY214')?.mode === 'approach') { step = '02 / PROTECT THE APPROACH'; text = 'Green guidance takes SKY214 to the runway. Check the departure queue; release only when the runway is available.'; }
    if (s.stats.landed > 0) { step = '03 / GET A DEPARTURE AWAY'; text = 'Select the Departure queue, pick an aircraft, and release it. Then Climb 8,000, Direct its exit, and Arm handoff.'; }
    if (s.stats.departed > 0) { step = '04 / BUILD YOUR SEQUENCE'; text = 'New arrivals need vectors. Set 3,000 ft and 170 kt, transmit, then send them to WESTF or SOUTHF. Clear the approach when the checklist turns green.'; }
    const key = step;
    if (lastCoach !== key) { lastCoach = key; $('radar-coach').innerHTML = `<strong>${step}</strong><p>${text}</p><button class="text-button" data-action="dismiss-coach">Got it · hide tips</button>`; }
  }

  function openModal(html, kind) {
    if (!modal.open) resumeAfterModal = game.state.started && !game.state.paused && !game.state.ended;
    game.pause(); accumulator = 0; save();
    modal.dataset.kind = kind; $('modal-content').innerHTML = html;
    if (!modal.open) modal.showModal();
    $('radar-pause').hidden = true;
  }
  function closeModal() {
    modal.close();
    if (resumeAfterModal && !game.state.ended) game.start();
    resumeAfterModal = false; updateUI(true);
  }
  function modalHeader(label, title, canClose = true) {
    return `<div class="modal-header"><div><span class="label">${label}</span><h2 id="modal-title">${title}</h2></div>${canClose ? '<button class="close-button" data-action="close-modal" aria-label="Close dialog">×</button>' : ''}</div>`;
  }
  function difficultyText() {
    return { relaxed: 'A gentler pace. Up to 6 tracks and 6 critical incidents before suspension.', controller: 'The full shift. Up to 9 tracks and 4 critical incidents before suspension.', expert: 'Fast check-ins. Up to 12 tracks and only 3 critical incidents before suspension.' }[setupDifficulty];
  }
  function showSetup() {
    const active = game.state.started && !game.state.ended;
    openModal(`<div class="modal-inner">${modalHeader('VECTOR / ATC: RUSH HOUR', 'The sector is yours.', game.state.started)}<div class="briefing-grid"><div><p class="briefing-intro">Two crossing runways. A sky that keeps moving. Bring every flight home through a 30-minute shift.</p><div class="briefing-points"><div class="briefing-point"><span class="briefing-number">01</span><div><strong>Take control.</strong><p>Select a track. Assign heading, altitude, and speed, or click the radar to vector.</p></div></div><div class="briefing-point"><span class="briefing-number">02</span><div><strong>Build the flow.</strong><p>Sequence arrivals, release departures, and keep 3 NM or 1,000 ft between aircraft.</p></div></div><div class="briefing-point"><span class="briefing-number">03</span><div><strong>Stay ahead.</strong><p>Weather, priority arrivals, a runway inspection, and the rush-hour wave will test your plan.</p></div></div></div></div><div class="shift-brief-card"><span class="label">BAY APPROACH / SECTOR 04</span><h3>30:00 <small>MINUTE SHIFT</small></h3><div class="shift-facts"><div><span>Airport</span><strong>Bay International</strong></div><div><span>Runways</span><strong>09 / 36 · crossing</strong></div><div><span>Shift</span><strong>5 escalating stages</strong></div><div><span>Pace</span><strong>Pause · 1× · 2× · 4×</strong></div></div><span class="label">TRAFFIC DIFFICULTY</span><div class="difficulty-options">${Object.entries(DIFFICULTIES).map(([key, d]) => `<button data-difficulty="${key}" class="${setupDifficulty === key ? 'active' : ''}">${d.label}</button>`).join('')}</div><p class="difficulty-description" id="difficulty-description">${difficultyText()}</p></div></div><p class="briefing-note">${active ? '<strong>Starting a new shift replaces your current saved shift.</strong> ' : ''}First time on frequency? Try the 5-minute guided training. You can pause and issue commands at any time. A shift lasts 30 real minutes at 1×; aircraft movement is compressed for gameplay. Autosave resumes paused on this device.</p><div class="modal-actions">${active ? '<button class="secondary-button" data-action="close-modal">Return to current shift</button>' : ''}<button class="secondary-button" data-start="training">5-minute training</button><button class="primary-button" data-start="shift">Take the sector <span>↗</span></button></div></div>`, 'setup');
  }
  function startNew(training) {
    game = new Sector({ difficulty: training ? 'relaxed' : setupDifficulty, training });
    chosenRunway = '09'; controlTab = 'approach'; trafficTab = 'airborne'; panelKey = ''; lastRadio = -1; lastList = -1; lastCoach = ''; coachDismissed = false; debriefShown = false; accumulator = 0; resumeAfterModal = false;
    modal.close(); game.start(); save(); updateUI(true); canvas.focus({ preventScroll: true });
  }
  function showResume() {
    const s = game.state;
    openModal(`<div class="modal-inner">${modalHeader('BAY APPROACH / SAVED SHIFT', 'Welcome back, controller.', false)}<p class="briefing-intro">Your sector is paused at <strong>${clock(s.time)}</strong>. ${s.aircraft.length} aircraft are on frequency, and you’ve handled ${total()} so far. Review the radar before resuming.</p><div class="modal-actions"><button class="secondary-button" data-action="new">New shift</button><button class="primary-button" data-action="restore">Return to radar</button></div></div>`, 'resume');
  }
  function showHelp() {
    openModal(`<div class="modal-inner">${modalHeader('CONTROLLER HANDBOOK', 'A good plan buys you time.')}<div class="guide-grid"><div class="guide-card"><h3>01 / Work an arrival</h3><ul><li>Select an aircraft from the radar or flight strips.</li><li>Set <strong>3,000 ft</strong> and <strong>170 kt</strong> (150 maximum for a PA28), then transmit. Check for other traffic before descending.</li><li>Then route to <strong>WESTF for 09</strong> or <strong>SOUTHF for 36</strong>. Use the heading field or click empty radar for custom vectors. A new heading clearance cancels direct routing.</li><li>Near the fix, turn inbound: <strong>090° for 09</strong>, <strong>360° for 36</strong>. When the approach checklist is green, clear the approach.</li><li>Guidance handles the final descent and landing. A vector or hold alone does not clear landing.</li></ul></div><div class="guide-card"><h3>02 / Work a departure</h3><ul><li>Open the <strong>Departure queue</strong>, select a flight, and release it on an available runway.</li><li>Use <strong>Climb 8,000</strong> and <strong>Direct</strong> the assigned exit.</li><li>Press <strong>Arm handoff</strong>. Transfer completes within 6 NM of that exit at 7,000 ft or higher.</li><li>Leaving elsewhere, below 7,000 ft, or without handoff costs points.</li><li>Both runways share an intersection. Takeoffs wait for short-final aircraft and reserve it for 24 seconds.</li></ul></div><div class="guide-card"><h3>03 / Keep the sector safe</h3><p>Maintain <strong>3 NM horizontally OR 1,000 ft vertically</strong>. Dashed amber lines predict conflicts within 30 seconds using current motion; they are estimates. Red lines mean separation is already lost. Use altitude as well as turns. A critical incident is less than 0.75 NM and 450 ft; repeated incidents suspend a full shift.</p><p>Fuel burns while holding. Red priority flights need an early slot. Shaded weather areas cost safety and points if entered at any altitude. Wind is advisory; both runways work when open.</p></div><div class="guide-card"><h3>04 / Manage the rush</h3><p>Watch fuel clocks, radio calls, and approach slots. A hold buys time but uses fuel. Press <strong>Space</strong> to pause and plan. Commands still work while paused. Approach guidance locks vectors; issue a go-around to regain control.</p><p>At 18:00 runway 09 closes for 80 seconds. Expect a warning at 17:00. New scheduled traffic stops in the final 90 seconds. At shift end, remaining aircraft pass to the next controller.</p></div><div class="guide-card wide"><h3>Keyboard shortcuts</h3><div class="key-grid"><div><kbd>Space</kbd> Pause / resume</div><div><kbd>N</kbd> Select next aircraft</div><div><kbd>← →</kbd> Heading ±15°</div><div><kbd>↑ ↓</kbd> Altitude ±1,000 ft</div><div><kbd>A</kbd> Clear selected runway</div><div><kbd>H</kbd> Enter / leave hold</div><div><kbd>G</kbd> Go around</div><div><kbd>D</kbd> Arm / cancel handoff</div></div><p style="margin-top:14px">Shortcuts are inactive while you edit a field or focus a button. Radar labels show callsign, altitude in hundreds of feet, and speed in knots. Green = arrival; amber = departure; red = priority or conflict.</p></div><div class="guide-card wide"><h3>Score the shift</h3><p>Landing +120 · departure +100 · clean flight +25 · priority +100 · every 5 in sequence +100 · handled milestones +200. Separation −50 · critical proximity −180 · weather −25 · lost flight −80 (priority −150). Automatic go-around −20. Safety recovers by 1 per completed flight. Training has no incident suspension. This is a fictional game with compressed aircraft motion, not an operational simulator.</p></div></div><div class="modal-actions"><button class="primary-button" data-action="close-modal">Back to the sector</button></div></div>`, 'help');
  }
  function showDebrief() {
    const s = game.state, r = game.report();
    openModal(`<div class="modal-inner">${modalHeader('END OF SHIFT / BAY APPROACH', s.endReason === 'suspended' ? 'Let’s review the sector.' : 'You have the handover.')}<div class="debrief-rank">${r.grade}</div><p class="debrief-copy">${s.endReason === 'suspended' ? `Your shift stopped after ${s.stats.critical} critical proximity incidents. Use altitude separation, holds, and the pause control to give yourself more time.` : `${s.training ? 'Training' : 'Your 30-minute shift'} is complete. ${r.total} aircraft handled, ${s.stats.priority} priority flights brought home, and ${r.remaining} remaining tracks handed to the next controller.`}</p><div class="debrief-metrics">${[[integer(r.score), 'FINAL SCORE'], [r.total, 'HANDLED'], [`${r.safety}%`, 'SAFETY'], [clock(r.duration), 'ON POSITION']].map(([v, label]) => `<div class="debrief-metric"><strong>${v}</strong><small>${label}</small></div>`).join('')}</div><div class="debrief-details">${[['Arrivals landed', s.stats.landed], ['Departures handed off', s.stats.departed], ['Priority flights completed', s.stats.priority], ['Aircraft lost / diverted', s.stats.lost], ['Separation alerts', s.stats.warnings], ['Critical incidents', s.stats.critical], ['Weather encounters', s.stats.weather], ['Go-arounds', s.stats.goArounds], ['Commands issued', s.stats.commands], ['Milestones achieved', s.milestones.length]].map(([label, v]) => `<div><span>${label}</span><strong>${v}</strong></div>`).join('')}</div><p class="briefing-note">${s.stats.warnings ? 'Next shift: give crossing traffic different altitudes before turning them toward the same area.' : s.stats.lost ? 'Next shift: check fuel and boundary tracks regularly. Arm departures before they reach their exit.' : 'Next shift: try a busier difficulty and keep that sequence clean.'}</p><div class="modal-actions"><button class="secondary-button" data-action="close-modal">Inspect final radar</button><button class="primary-button" data-action="new">Another shift ↗</button></div></div>`, 'debrief');
  }

  function resizeRadar() {
    const rect = canvas.getBoundingClientRect();
    scope.w = Math.max(1, rect.width); scope.h = Math.max(1, rect.height);
    scope.dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(scope.w * scope.dpr); canvas.height = Math.round(scope.h * scope.dpr);
    scope.scale = Math.min((scope.w - 55) / 60, (scope.h - 72) / 50);
    scope.cx = scope.w / 2; scope.cy = scope.h / 2 + 4;
  }
  const screen = point => ({ x: scope.cx + point.x * scope.scale, y: scope.cy + point.y * scope.scale });
  const world = point => ({ x: (point.x - scope.cx) / scope.scale, y: (point.y - scope.cy) / scope.scale });
  function line(points, color, width = 1, dash = []) {
    if (points.length < 2) return;
    ctx.beginPath(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash);
    points.forEach((p, i) => { const q = screen(p); if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y); });
    ctx.stroke(); ctx.setLineDash([]);
  }
  function circle(point, radius, stroke, fill = null, dash = []) {
    const q = screen(point); ctx.beginPath(); ctx.arc(q.x, q.y, radius * scope.scale, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.setLineDash(dash); ctx.stroke(); ctx.setLineDash([]); }
  }
  function label(text, point, color, font = 9, align = 'left') {
    const q = screen(point); ctx.font = `${font}px ${mono}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(text, q.x, q.y); ctx.textAlign = 'left';
  }
  function drawMap() {
    const s = game.state, { w, h, cx, cy, scale } = scope;
    ctx.fillStyle = '#0b1c21'; ctx.fillRect(0, 0, w, h);
    // A schematic coastline, towns, roads, and the airport keep the scope grounded.
    const coast = [{ x: -34, y: -26 }, { x: -6, y: -26 }, { x: -7, y: -21 }, { x: -3, y: -17 }, { x: -4, y: -12 }, { x: 2, y: -10 }, { x: 7, y: -8 }, { x: 11, y: -3 }, { x: 14, y: -2 }, { x: 17, y: 4 }, { x: 14, y: 9 }, { x: 17, y: 13 }, { x: 16, y: 19 }, { x: 21, y: 27 }, { x: -34, y: 27 }];
    ctx.beginPath(); coast.forEach((p, i) => { const q = screen(p); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }); ctx.closePath(); ctx.fillStyle = '#10252a'; ctx.fill();
    line(coast.slice(1, -1), '#294347', 1.2);
    for (let x = -30; x <= 30; x += 5) line([{ x, y: -25 }, { x, y: 25 }], '#4a7b7220');
    for (let y = -25; y <= 25; y += 5) line([{ x: -30, y }, { x: 30, y }], '#4a7b7220');
    const roads = [
      [{ x: -30, y: 10 }, { x: -22, y: 7 }, { x: -15, y: 8 }, { x: -9, y: 6 }, { x: -5, y: 3 }, { x: 3, y: 4 }, { x: 8, y: 7 }, { x: 15, y: 9 }],
      [{ x: -24, y: -25 }, { x: -19, y: -16 }, { x: -20, y: -10 }, { x: -16, y: -5 }, { x: -15, y: 8 }, { x: -10, y: 15 }, { x: -11, y: 25 }],
      [{ x: -30, y: -17 }, { x: -21, y: -18 }, { x: -16, y: -16 }, { x: -8, y: -17 }, { x: -4, y: -13 }]
    ];
    roads.forEach(points => line(points, '#44615b28', 2));
    [[-22, 8, 'WEST BAY'], [-18, -17, 'HIGHLAND'], [-9, 17, 'SOUTH RIDGE']].forEach(([x, y, name]) => { circle({ x, y }, 0.5, '#47665b65'); label(name, { x: x + 1.2, y: y + 0.3 }, '#6c88704d', 8); });
    label('B A Y   W A T E R S', { x: 15, y: 17 }, '#5d8c9645', 9);
    if (layers.rings) {
      [5, 10, 15, 20, 25, 30].forEach(radius => {
        circle({ x: 0, y: 0 }, radius, '#48796f3b');
        if (radius <= 20) label(`${radius} NM`, { x: radius * .71, y: -radius * .71 }, '#649b8a83', 8);
      });
    }
    line([{ x: -30, y: -25 }, { x: 30, y: -25 }, { x: 30, y: 25 }, { x: -30, y: 25 }, { x: -30, y: -25 }], '#59887964', 1, [5, 6]);
    label('N', { x: 0, y: -24 }, '#9bbbac', 10, 'center');
    label('E', { x: 29, y: 0 }, '#618b7f', 9, 'center');
    label('S', { x: 0, y: 24 }, '#618b7f', 9, 'center');
    label('W', { x: -29, y: 0 }, '#618b7f', 9, 'center');
    if (!reducedMotion && s.started && !s.paused && !s.ended) {
      const angle = (s.time % 16) / 16 * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, scale * 30, angle - 0.2, angle); ctx.closePath(); ctx.fillStyle = '#97e5a506'; ctx.fill();
      const sweep = { x: Math.cos(angle) * 30, y: Math.sin(angle) * 30 };
      line([{ x: 0, y: 0 }, sweep], '#93d99d14');
    }
    if (layers.weather) for (const cell of s.cells) {
      const active = s.time >= cell.activeAt;
      circle(cell, cell.radius + .6, active ? '#d3b06b42' : '#a2a57275', active ? '#90873514' : null, active ? [] : [4, 5]);
      circle(cell, cell.radius, active ? '#c8b26c88' : '#adb67555', active ? '#8f8b363b' : '#aaa35411', active ? [] : [3, 4]);
      if (active) {
        circle({ x: cell.x - .3, y: cell.y + .3 }, cell.radius * .68, '#c1b25122', '#b2a33926');
        circle({ x: cell.x - .1, y: cell.y + .5 }, cell.radius * .36, null, '#d3a44820');
      }
      label(active ? 'WX / AVOID' : `WX IN ${Math.ceil(cell.activeAt - s.time)}s`, { x: cell.x, y: cell.y - .3 }, '#d6c998', 9, 'center');
      label(active ? 'ALL ALTITUDES' : 'DEVELOPING', { x: cell.x, y: cell.y + .9 }, '#9fa87f', 7, 'center');
    }
    for (const r of Object.values(RUNWAYS)) {
      const closed = s.closures[r.id] > s.time, v = unit(r.heading), normal = unit(r.heading + 90);
      const start = { x: r.threshold.x - v.x * 18, y: r.threshold.y - v.y * 18 };
      const end = { x: r.threshold.x - v.x * 3, y: r.threshold.y - v.y * 3 };
      const left = { x: start.x + normal.x * 2.5, y: start.y + normal.y * 2.5 }, right = { x: start.x - normal.x * 2.5, y: start.y - normal.y * 2.5 };
      line([left, { x: end.x + normal.x * .7, y: end.y + normal.y * .7 }], closed ? '#c67d6640' : '#85ce9a38', 1, [3, 5]);
      line([right, { x: end.x - normal.x * .7, y: end.y - normal.y * .7 }], closed ? '#c67d6640' : '#85ce9a38', 1, [3, 5]);
      line([start, r.threshold], closed ? '#c77c6a50' : '#9fd4a951', 1, [3, 5]);
      line([r.threshold, r.end], '#07181c', 9); line([r.threshold, r.end], closed ? '#ad7d6a' : '#bdd2b2', 5); line([r.threshold, r.end], '#153227', 1, [2, 2]);
      label(r.id, { x: r.threshold.x + (r.id === '09' ? -1.9 : 1.3), y: r.threshold.y + (r.id === '09' ? -.8 : 1.5) }, closed ? '#d3917c' : '#c8d4b5', 9);
    }
    label('BAY INTL', { x: 2.6, y: 2.5 }, '#b7c8af', 9);
    scope.fixes = [];
    for (const fix of Object.values(FIXES)) {
      const q = screen(fix), p = selected(), active = p?.directFix === fix.name || (p?.kind === 'departure' && p.exit === fix.name);
      const color = active ? '#f4d195' : fix.exit ? '#8baba2' : '#92c2b1';
      ctx.beginPath(); ctx.moveTo(q.x, q.y - 5); ctx.lineTo(q.x - 4.5, q.y + 3.5); ctx.lineTo(q.x + 4.5, q.y + 3.5); ctx.closePath(); ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.stroke();
      const rightSide = q.x < scope.w - 72;
      ctx.fillStyle = color; ctx.font = `8px ${mono}`; ctx.textAlign = rightSide ? 'left' : 'right'; ctx.fillText(fix.name, q.x + (rightSide ? 8 : -8), q.y - 5); ctx.textAlign = 'left';
      scope.fixes.push({ name: fix.name, x: q.x, y: q.y, minX: rightSide ? q.x - 9 : q.x - 62, maxX: rightSide ? q.x + 62 : q.x + 9 });
    }
  }
  function drawAircraft() {
    const s = game.state, pSelected = selected(); scope.hits = [];
    for (const c of s.predicted) {
      const a = s.aircraft.find(p => p.id === c.a), b = s.aircraft.find(p => p.id === c.b);
      if (a && b) { line([a, b], '#edc578a3', 1, [4, 5]); label(`${Math.ceil(c.seconds)}s`, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, '#e3bd79', 9); }
    }
    for (const c of s.conflicts) {
      const a = s.aircraft.find(p => p.id === c.a), b = s.aircraft.find(p => p.id === c.b);
      if (a && b) { line([a, b], '#f7a28c', c.critical ? 2.5 : 1.5); circle(a, 3, '#e785763b'); circle(b, 3, '#e785763b'); }
    }
    const planes = [...s.aircraft].sort((a, b) => Number(a.id === s.selected) - Number(b.id === s.selected));
    const occupied = scope.fixes.map(f => ({ x: f.minX - 2, y: f.y - 14, w: f.maxX - f.minX + 4, h: 23, weight: .65 }));
    const planeDots = planes.map(p => { const q = screen(p); return { x: q.x - 10, y: q.y - 10, w: 20, h: 20, weight: 2 }; });
    for (const p of planes) {
      const q = screen(p), picked = p.id === s.selected, conflict = s.conflicts.some(c => c.a === p.id || c.b === p.id);
      const color = conflict || p.emergency ? '#f4a08c' : p.kind === 'departure' ? '#e6c889' : picked ? '#c1f7db' : '#8dd3b8';
      if (layers.trails) {
        p.trail.forEach((pt, i) => { const tr = screen(pt); ctx.fillStyle = `${color}${Math.round((i + 1) / p.trail.length * 120).toString(16).padStart(2, '0')}`; ctx.fillRect(tr.x - 1, tr.y - 1, 2, 2); });
      }
      const v = unit(p.heading);
      line([p, { x: p.x + v.x * p.speed / 3600 * MOTION * 15, y: p.y + v.y * p.speed / 3600 * MOTION * 15 }], `${color}75`, 1);
      if (picked) {
        circle(p, 1.2, `${color}6b`, `${color}08`);
        if (p.mode === 'direct' && FIXES[p.directFix]) line([p, FIXES[p.directFix]], `${color}80`, 1, [5, 5]);
        else if (p.mode === 'hold' && p.holdCenter) circle(p.holdCenter, 2.8, `${color}80`, null, [5, 5]);
        else if (p.mode === 'approach') line([p, RUNWAYS[p.runway].threshold], '#8be6b977', 1.5, [6, 4]);
        else { const target = unit(p.targetHeading); line([p, { x: p.x + target.x * 9, y: p.y + target.y * 9 }], `${color}75`, 1, [5, 5]); }
      }
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(p.heading * Math.PI / 180);
      ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(2, -1); ctx.lineTo(6, 3); ctx.lineTo(6, 4.5); ctx.lineTo(1.5, 2.5); ctx.lineTo(1.2, 6); ctx.lineTo(3, 7.5); ctx.lineTo(3, 8.5); ctx.lineTo(0, 7); ctx.lineTo(-3, 8.5); ctx.lineTo(-3, 7.5); ctx.lineTo(-1.2, 6); ctx.lineTo(-1.5, 2.5); ctx.lineTo(-6, 4.5); ctx.lineTo(-6, 3); ctx.lineTo(-2, -1); ctx.closePath();
      ctx.fillStyle = color; ctx.fill(); ctx.restore();
      const font = scope.w < 450 ? 9 : 10, boxW = 85, boxH = 34;
      const candidates = [[15, -32], [15, 18], [-boxW - 12, -32], [-boxW - 12, 18], [15, -65], [-boxW - 12, -65], [15, 54], [-boxW - 12, 54]];
      let lx = 0, ly = 0, best = Infinity;
      for (let i = 0; i < candidates.length; i++) {
        const x = clamp(q.x + candidates[i][0], 7, scope.w - boxW - 5), y = clamp(q.y + candidates[i][1], 36, scope.h - boxH - 23);
        const overlap = [...occupied, ...planeDots].reduce((sum, b) => sum + Math.max(0, Math.min(x + boxW, b.x + b.w) - Math.max(x - 4, b.x)) * Math.max(0, Math.min(y + boxH, b.y + b.h) - Math.max(y - 4, b.y)) * b.weight, 0);
        const score = overlap + i * 12;
        if (score < best) { best = score; lx = x; ly = y; }
      }
      occupied.push({ x: lx - 4, y: ly - 4, w: boxW + 4, h: boxH + 4, weight: 1 });
      ctx.beginPath(); ctx.moveTo(q.x + 4, q.y - 3); ctx.lineTo(lx, ly + 9); ctx.strokeStyle = `${color}65`; ctx.lineWidth = .7; ctx.stroke();
      ctx.fillStyle = picked ? '#183830ed' : '#0b1e20bf'; ctx.fillRect(lx - 4, ly - 4, boxW, boxH);
      if (picked) { ctx.strokeStyle = `${color}45`; ctx.strokeRect(lx - 4, ly - 4, boxW, boxH); }
      ctx.font = `${picked ? 'bold ' : ''}${font}px ${mono}`; ctx.fillStyle = color; ctx.fillText(`${p.emergency ? '! ' : ''}${p.callsign}`, lx, ly + 6);
      const alt = String(Math.round(p.altitude / 100)).padStart(3, '0'), trend = p.targetAltitude > p.altitude + 100 ? '↑' : p.targetAltitude < p.altitude - 100 ? '↓' : '–';
      ctx.font = `9px ${mono}`; ctx.fillStyle = picked ? '#c3d7c9' : '#8bada3'; ctx.fillText(`${alt}${trend} ${Math.round(p.speed)}kt`, lx, ly + 20);
      scope.hits.push({ id: p.id, x: q.x, y: q.y, bx: lx - 5, by: ly - 5, bw: boxW + 2, bh: boxH + 2 });
    }
    if (mouse && pSelected && !isQueued(pSelected) && pSelected.mode !== 'approach' && !modal.open && !s.ended) {
      const near = scope.hits.some(h => Math.hypot(h.x - mouse.x, h.y - mouse.y) < 18 || (mouse.x >= h.bx && mouse.x <= h.bx + h.bw && mouse.y >= h.by && mouse.y <= h.by + h.bh));
      if (!near) {
        const pos = world(mouse); line([pSelected, pos], '#d5eed557', 1, [2, 5]);
        ctx.font = `9px ${mono}`; const text = `${headingText(bearing(pSelected, pos))}° / ${distance(pSelected, pos).toFixed(1)} NM`, lx = clamp(mouse.x + 12, 4, scope.w - 115), ly = clamp(mouse.y - 12, 38, scope.h - 15);
        ctx.fillStyle = '#0b2426eb'; ctx.fillRect(lx - 4, ly - 12, 113, 19); ctx.fillStyle = '#bedbca'; ctx.fillText(text, lx, ly);
      }
    }
  }
  function drawRadar() {
    ctx.setTransform(scope.dpr, 0, 0, scope.dpr, 0, 0); ctx.clearRect(0, 0, scope.w, scope.h);
    drawMap(); drawAircraft();
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('button,[data-action]'); if (!button || button.disabled) return;
    if (button.matches('a')) event.preventDefault();
    const data = button.dataset, p = selected();
    if (data.select) { choose(data.select); return; }
    if (data.list) { trafficTab = data.list; renderFlights(true); return; }
    if (data.rate) { game.setRate(Number(data.rate)); updateUI(true); save(); return; }
    if (data.layer) { layers[data.layer] = !layers[data.layer]; button.classList.toggle('active', layers[data.layer]); button.setAttribute('aria-pressed', String(layers[data.layer])); return; }
    if (data.difficulty) {
      setupDifficulty = data.difficulty; document.querySelectorAll('[data-difficulty]').forEach(b => { b.classList.toggle('active', b.dataset.difficulty === setupDifficulty); });
      $('difficulty-description').textContent = difficultyText(); return;
    }
    if (data.start) { startNew(data.start === 'training'); return; }
    if (data.controlTab) { controlTab = data.controlTab; if ($('vector-controls')) $('vector-controls').hidden = controlTab !== 'vectors'; if ($('approach-controls')) $('approach-controls').hidden = controlTab !== 'approach'; document.querySelectorAll('.command-tabs [data-control-tab]').forEach(b => b.classList.toggle('active', b.dataset.controlTab === controlTab)); return; }
    if (data.turn) { turnBy(Number(data.turn)); return; }
    if (data.runway) { chosenRunway = data.runway; document.querySelectorAll('[data-runway]').forEach(b => b.classList.toggle('active', b.dataset.runway === chosenRunway)); updateControlLive(p); return; }
    if (data.direct && p) { perform(() => { game.direct(p.id, data.direct); if (FIXES[data.direct].runway) chosenRunway = FIXES[data.direct].runway; }); return; }
    if (data.release && p) { perform(() => { game.release(p.id, data.release); trafficTab = 'airborne'; }); return; }
    switch (data.action) {
      case 'pause': togglePause(); break;
      case 'new': showSetup(); break;
      case 'help': showHelp(); break;
      case 'close-modal': closeModal(); break;
      case 'restore': resumeAfterModal = false; closeModal(); break;
      case 'center': nextTrack(); break;
      case 'dismiss-coach': coachDismissed = true; updateCoach(); break;
      case 'sound': sound = !sound; button.setAttribute('aria-pressed', String(sound)); button.setAttribute('aria-label', sound ? 'Mute sounds' : 'Enable sounds'); button.title = sound ? 'Mute sounds' : 'Enable sounds'; beep(); break;
      case 'hold': if (p) perform(() => game.hold(p.id)); break;
      case 'approach': if (p) perform(() => game.approach(p.id, chosenRunway)); break;
      case 'goaround': if (p) perform(() => game.goAround(p.id)); break;
      case 'handoff': if (p) perform(() => game.handoff(p.id)); break;
      case 'climb': if (p) perform(() => game.level(p.id, 8000)); break;
      case 'log': openModal(`<div class="modal-inner">${modalHeader('118.700 / BAY APPROACH', 'On frequency.')}<div class="log-full">${radioLines(game.state.messages)}</div><div class="modal-actions"><button class="primary-button" data-action="close-modal">Back to the sector</button></div></div>`, 'log'); break;
    }
  });
  document.addEventListener('submit', event => {
    if (event.target.id !== 'clearance-form') return;
    event.preventDefault(); const p = selected(); if (!p) return;
    perform(() => game.clearance(p.id, { heading: Number($('cmd-heading').value), altitude: Number($('cmd-altitude').value), speed: Number($('cmd-speed').value) }));
  });
  document.addEventListener('keydown', event => {
    if (modal.open || event.ctrlKey || event.metaKey || event.altKey || event.target.closest('input,select,textarea,button,a,[contenteditable]')) return;
    const p = selected(), key = event.key.toLowerCase();
    if (![' ', 'n', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'h', 'a', 'g', 'd'].includes(key)) return;
    event.preventDefault(); if (event.repeat && [' ', 'h', 'a', 'g', 'd'].includes(key)) return;
    if (key === ' ') togglePause();
    else if (key === 'n') nextTrack();
    else if (key === 'arrowleft') turnBy(-15);
    else if (key === 'arrowright') turnBy(15);
    else if (key === 'arrowup') altitudeBy(1000);
    else if (key === 'arrowdown') altitudeBy(-1000);
    else if (p && !isQueued(p)) perform(() => {
      if (key === 'h') game.hold(p.id); if (key === 'a') game.approach(p.id, chosenRunway);
      if (key === 'g') game.goAround(p.id); if (key === 'd') game.handoff(p.id);
    });
  });
  modal.addEventListener('cancel', event => { event.preventDefault(); if (game.state.started) closeModal(); });
  canvas.addEventListener('pointermove', event => { const rect = canvas.getBoundingClientRect(); mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top }; });
  canvas.addEventListener('pointerleave', () => { mouse = null; });
  canvas.addEventListener('click', event => {
    const rect = canvas.getBoundingClientRect(), point = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    canvas.focus({ preventScroll: true });
    const hit = [...scope.hits].reverse().find(h => Math.hypot(h.x - point.x, h.y - point.y) < 17 || (point.x >= h.bx && point.x <= h.bx + h.bw && point.y >= h.by && point.y <= h.by + h.bh));
    if (hit) { choose(hit.id); return; }
    const p = selected(); if (!p || isQueued(p)) { toast('Select an airborne track first.'); return; }
    const fix = scope.fixes.find(f => point.x >= f.minX && point.x <= f.maxX && Math.abs(point.y - f.y) < 13);
    perform(() => { if (fix) { game.direct(p.id, fix.name); if (FIXES[fix.name].runway) chosenRunway = FIXES[fix.name].runway; } else game.vector(p.id, world(point)); });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.state.started && !game.state.ended) { game.pause(); accumulator = 0; resumeAfterModal = false; save(); updateUI(true); }
  });
  window.addEventListener('pagehide', save);
  window.addEventListener('resize', resizeRadar);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resizeRadar).observe($('radar-wrap'));
  function frame(now) {
    const elapsed = lastFrame ? Math.min((now - lastFrame) / 1000, .25) : 0; lastFrame = now;
    if (!game.state.paused && !game.state.ended && game.state.started) {
      accumulator += elapsed * game.state.rate;
      while (accumulator >= .2) { game.step(.2); accumulator -= .2; if (game.state.ended) { accumulator = 0; break; } }
    } else accumulator = 0;
    if (now - lastUI > 250) { updateUI(); lastUI = now; }
    if (now - lastSave > 5000) { save(); lastSave = now; }
    drawRadar(); requestAnimationFrame(frame);
  }
  resizeRadar(); updateUI(true); drawRadar();
  if (!game.state.started) showSetup();
  else if (!game.state.ended) showResume();
  requestAnimationFrame(frame);
})();
