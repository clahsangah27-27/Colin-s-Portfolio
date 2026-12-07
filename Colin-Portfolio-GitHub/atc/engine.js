/* VECTOR / ATC: Rush Hour. A fictional, time-compressed radar game. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.VectorATC = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const MOTION = 4;
  const WORLD = { left: -30, right: 30, top: -25, bottom: 25 };
  const RUNWAYS = {
    '09': { id: '09', heading: 90, threshold: { x: -1, y: 0 }, end: { x: 1.1, y: 0 }, fix: 'WESTF' },
    '36': { id: '36', heading: 0, threshold: { x: 0, y: 1 }, end: { x: 0, y: -1.1 }, fix: 'SOUTHF' }
  };
  const FIXES = {
    WESTF: { x: -13, y: 0, name: 'WESTF', runway: '09' },
    SOUTHF: { x: 0, y: 13, name: 'SOUTHF', runway: '36' },
    NORTH: { x: -9, y: -23, name: 'NORTH', exit: true },
    EAST: { x: 28, y: -7, name: 'EAST', exit: true },
    SOUTH: { x: 11, y: 23, name: 'SOUTH', exit: true },
    WEST: { x: -28, y: -10, name: 'WEST', exit: true }
  };
  const TYPES = {
    A320: { label: 'Airbus A320', min: 140, max: 290, land: 145, climb: 2100, turn: 2.6, wake: 'JET' },
    B738: { label: 'Boeing 737', min: 140, max: 290, land: 145, climb: 2000, turn: 2.5, wake: 'JET' },
    E175: { label: 'Embraer 175', min: 130, max: 270, land: 135, climb: 2000, turn: 2.8, wake: 'JET' },
    AT72: { label: 'Regional turboprop', min: 110, max: 230, land: 115, climb: 1500, turn: 3.0, wake: 'PROP' },
    PA28: { label: 'Piper Archer', min: 85, max: 150, land: 90, climb: 850, turn: 3.4, wake: 'LIGHT' }
  };
  const DIFFICULTIES = {
    relaxed: { label: 'Relaxed', max: 6, interval: 1.35, strikes: 6 },
    controller: { label: 'Controller', max: 9, interval: 1, strikes: 4 },
    expert: { label: 'Expert', max: 12, interval: 0.78, strikes: 3 }
  };
  const PHASES = [
    { title: 'Opening the sector', short: 'OPENING', description: 'Build your first arrival sequence.', target: 5 },
    { title: 'The commuter push', short: 'THE PUSH', description: 'Keep arrivals flowing and make space for departures.', target: 12 },
    { title: 'Weather on the scope', short: 'WEATHER', description: 'Route around cells. Watch for priority traffic.', target: 20 },
    { title: 'Rush hour', short: 'RUSH HOUR', description: 'The busiest part of the shift. Plan two moves ahead.', target: 30 },
    { title: 'Bring them home', short: 'FINAL PUSH', description: 'Stay sharp. Finish the sector safely.', target: 40 }
  ];
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const norm = h => ((h % 360) + 360) % 360;
  const turnDelta = (from, to) => ((to - from + 540) % 360) - 180;
  const unit = h => ({ x: Math.sin(h * Math.PI / 180), y: -Math.cos(h * Math.PI / 180) });
  const bearing = (a, b) => norm(Math.atan2(b.x - a.x, a.y - b.y) * 180 / Math.PI);
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const headingText = h => String(Math.round(norm(h)) % 360 || 360).padStart(3, '0');
  const finite = n => typeof n === 'number' && Number.isFinite(n);

  function geometry(p, runway) {
    const r = typeof runway === 'string' ? RUNWAYS[runway] : runway, v = unit(r.heading);
    const dx = p.x - r.threshold.x, dy = p.y - r.threshold.y;
    return { along: -(dx * v.x + dy * v.y), cross: dx * -v.y + dy * v.x };
  }
  function fresh(options = {}) {
    const difficulty = DIFFICULTIES[options.difficulty] ? options.difficulty : 'controller';
    return {
      version: 1, difficulty, training: !!options.training, duration: options.training ? 300 : 1800,
      seed: (options.seed ?? Math.floor(Math.random() * 4294967296)) >>> 0,
      time: 0, started: false, paused: true, ended: false, endReason: '', rate: 1,
      score: 0, safety: 100, streak: 0, selected: null, aircraft: [], departures: [],
      stats: { landed: 0, departed: 0, lost: 0, goArounds: 0, warnings: 0, critical: 0, weather: 0, priority: 0, commands: 0 },
      runwayBusyUntil: 0, closures: { '09': 0, '36': 0 }, wind: { from: 70, speed: 8 },
      cells: [], messages: [], seq: 0, serial: 0, nextArrival: options.training ? 130 : 65,
      nextDeparture: options.training ? 190 : 105, weatherClock: 0, nextConflictCheck: 0,
      conflicts: [], predicted: [], pairs: {}, events: {}, milestones: [], phase: 0,
      tutorial: options.training ? 1 : 0
    };
  }

  class Sector {
    constructor(options = {}, saved = null) {
      this.state = saved ? this.restore(saved) : fresh(options);
      if (!this.state.aircraft.length && !this.state.started) this.seedSector();
    }
    restore(saved) {
      const valid = saved && saved.version === 1 && finite(saved.time) && saved.time >= 0
        && [300, 1800].includes(saved.duration) && DIFFICULTIES[saved.difficulty]
        && Array.isArray(saved.aircraft) && Array.isArray(saved.departures)
        && saved.aircraft.every(p => p && TYPES[p.type] && ['arrival', 'departure'].includes(p.kind)
          && ['x', 'y', 'heading', 'altitude', 'speed', 'targetHeading', 'targetAltitude', 'targetSpeed', 'fuel'].every(k => finite(p[k])));
      if (!valid) return fresh();
      const s = { ...fresh(saved), ...JSON.parse(JSON.stringify(saved)), paused: true };
      s.stats = { ...fresh().stats, ...s.stats };
      s.cells = Array.isArray(s.cells) ? s.cells : [];
      s.messages = Array.isArray(s.messages) ? s.messages.slice(0, 80) : [];
      s.events ||= {}; s.pairs ||= {}; s.milestones ||= []; s.conflicts ||= []; s.predicted ||= [];
      s.aircraft.forEach(p => { p.trail ||= []; p.mode ||= 'vector'; p.ticks ||= {}; });
      return s;
    }
    random() { this.state.seed = (Math.imul(1664525, this.state.seed) + 1013904223) >>> 0; return this.state.seed / 4294967296; }
    pick(items) { return items[Math.floor(this.random() * items.length)]; }
    number(min, max) { return Math.floor(this.random() * (max - min + 1)) + min; }
    message(text, level = 'info', speaker = 'BAY APP') {
      const s = this.state;
      s.messages.unshift({ id: ++s.seq, time: s.time, text, level, speaker });
      s.messages = s.messages.slice(0, 80);
    }
    makePlane(data) {
      const s = this.state, type = data.type || this.pick(['A320', 'B738', 'E175', 'AT72']);
      const p = {
        id: `ac-${++s.serial}`, callsign: data.callsign || `${this.pick(['SKY', 'JET', 'BAY', 'SUN', 'VEC'])}${this.number(101, 998)}`,
        type, kind: 'arrival', mode: 'vector', x: -26, y: 0, heading: 90, altitude: 6500,
        speed: Math.min(220, TYPES[type].max), targetHeading: 90, targetAltitude: 6500,
        targetSpeed: Math.min(220, TYPES[type].max), fuel: this.number(570, 780), emergency: false,
        runway: null, directFix: null, holdCenter: null, handoffArmed: false,
        created: s.time, trail: [], trailClock: 0, ticks: {}, infractions: 0, ...data
      };
      p.targetHeading = data.targetHeading ?? p.heading;
      p.targetAltitude = data.targetAltitude ?? p.altitude;
      p.targetSpeed = data.targetSpeed ?? p.speed;
      return p;
    }
    seedSector() {
      const s = this.state;
      s.aircraft.push(this.makePlane({ callsign: 'SKY214', type: 'A320', x: -16, y: 0, heading: 90, altitude: 4000, speed: 190 }));
      if (!s.training) s.aircraft.push(this.makePlane({ callsign: 'BAY708', type: 'AT72', x: 0, y: 22, heading: 0, altitude: 6500, speed: 185 }));
      this.queueDeparture('VEC302'); s.selected = s.aircraft[0].id;
      this.message('Sector is yours. SKY214 is lined up west of runway 09. Review the track, then clear the approach.', 'info');
    }
    start() { const s = this.state; if (s.ended) return; s.started = true; s.paused = false; }
    pause() { this.state.paused = true; }
    setRate(rate) { if (![1, 2, 4].includes(rate)) throw new Error('Choose 1×, 2×, or 4×.'); this.state.rate = rate; }
    plane(id) { const p = this.state.aircraft.find(p => p.id === id); if (!p) throw new Error('That aircraft is no longer in your sector.'); return p; }
    select(id) { if (!this.state.aircraft.some(p => p.id === id) && !this.state.departures.some(p => p.id === id)) throw new Error('Select an active aircraft.'); this.state.selected = id; }
    commandable(p) {
      if (this.state.ended) throw new Error('This shift has ended.');
      if (p.mode === 'approach') throw new Error('Approach guidance is active. Issue a go-around before changing vectors.');
    }
    clearance(id, { heading, altitude, speed }) {
      const p = this.plane(id); this.commandable(p); const t = TYPES[p.type];
      if (![heading, altitude, speed].every(finite)) throw new Error('Use valid heading, altitude, and speed values.');
      if (heading < 0 || heading > 360) throw new Error('Heading must be between 000 and 360.');
      if (altitude < 1000 || altitude > 12000 || altitude % 500 !== 0) throw new Error('Assign 1,000–12,000 feet in 500-foot steps.');
      if (speed < t.min || speed > t.max) throw new Error(`${p.type} accepts ${t.min}–${t.max} knots in this game.`);
      p.targetHeading = norm(heading); p.targetAltitude = altitude; p.targetSpeed = speed;
      p.mode = 'vector'; p.directFix = null; p.holdCenter = null; p.runway = null;
      this.state.stats.commands++;
      this.message(`Heading ${headingText(heading)}, ${altitude < p.altitude ? 'descend' : altitude > p.altitude ? 'climb' : 'maintain'} ${altitude.toLocaleString()} feet, ${speed} knots.`, 'radio', p.callsign);
    }
    vector(id, point) {
      if (!point || !finite(point.x) || !finite(point.y)) throw new Error('Choose a point on the radar.');
      const p = this.plane(id);
      this.clearance(id, { heading: Math.round(bearing(p, point)), altitude: p.targetAltitude, speed: p.targetSpeed });
    }
    level(id, altitude) {
      const p = this.plane(id); this.commandable(p);
      if (!finite(altitude) || altitude < 1000 || altitude > 12000 || altitude % 500 !== 0) throw new Error('Assign 1,000–12,000 feet in 500-foot steps.');
      p.targetAltitude = altitude; this.state.stats.commands++;
      this.message(`${altitude < p.altitude ? 'Descend' : altitude > p.altitude ? 'Climb' : 'Maintain'} ${altitude.toLocaleString()} feet. Continue current routing.`, 'radio', p.callsign);
    }
    direct(id, fix) {
      const p = this.plane(id); this.commandable(p);
      if (!FIXES[fix]) throw new Error('Unknown navigation fix.');
      p.mode = 'direct'; p.directFix = fix; p.holdCenter = null; p.targetHeading = bearing(p, FIXES[fix]);
      this.state.stats.commands++;
      this.message(`Direct ${fix}. ${FIXES[fix].runway ? 'At the fix, continue inbound. Approach clearance is still required.' : 'Maintain your assigned altitude.'}`, 'radio', p.callsign);
    }
    hold(id) {
      const p = this.plane(id); this.commandable(p);
      if (p.mode === 'hold') {
        p.mode = 'vector'; p.targetHeading = p.heading; p.holdCenter = null;
        this.message('Leaving the hold. Awaiting your next vector.', 'radio', p.callsign);
      } else {
        const v = unit(p.heading + 90);
        p.mode = 'hold'; p.directFix = null; p.holdCenter = { x: p.x + v.x * 2.8, y: p.y + v.y * 2.8 };
        p.targetSpeed = Math.min(p.targetSpeed, Math.max(TYPES[p.type].min, 170));
        this.message('Entering a right-hand hold at the current altitude. Fuel continues to burn.', 'radio', p.callsign);
      }
      this.state.stats.commands++;
    }
    preferredRunway() {
      const w = this.state.wind;
      return Object.values(RUNWAYS).sort((a, b) => Math.cos((w.from - b.heading) * Math.PI / 180) - Math.cos((w.from - a.heading) * Math.PI / 180))[0].id;
    }
    eta(p, runway = p.runway) {
      if (!RUNWAYS[runway]) return Infinity;
      return Math.max(0, geometry(p, runway).along) / (Math.max(TYPES[p.type].land, 90) / 3600 * MOTION);
    }
    approachCheck(id, runway) {
      const p = this.plane(id), s = this.state, r = RUNWAYS[runway];
      if (!r) throw new Error('Choose runway 09 or 36.');
      const g = geometry(p, r), eta = this.eta(p, runway);
      const spacing = !s.aircraft.some(other => other.id !== p.id && other.mode === 'approach' && Math.abs(this.eta(other) - eta) < 28);
      const open = s.closures[runway] <= s.time;
      const plannedClosure = !s.training && runway === '09' && s.time < 1080 && s.time + eta >= 1080 && s.time + eta <= 1160;
      const items = [
        { ok: p.kind === 'arrival', label: 'Arrival aircraft' },
        { ok: g.along >= 3 && g.along <= 18 && Math.abs(g.cross) <= 2.5, label: `3–18 NM before ${runway}; within 2.5 NM of centerline` },
        { ok: Math.abs(turnDelta(p.heading, r.heading)) <= 50, label: `Heading within 50° of ${headingText(r.heading)}` },
        { ok: p.altitude <= Math.min(4500, Math.max(1800, g.along * 600)), label: `At or below ${Math.round(Math.min(4500, Math.max(1800, g.along * 600)) / 100) * 100} ft` },
        { ok: p.speed <= 220, label: '220 knots or slower' },
        { ok: open && !plannedClosure, label: open && !plannedClosure ? 'Runway open for your arrival' : 'Runway closed or closure overlaps your ETA' },
        { ok: spacing && s.runwayBusyUntil < s.time + eta - 8, label: 'Landing slot clear of other traffic' }
      ];
      return { ready: items.every(x => x.ok) && p.mode !== 'approach', items, geometry: g, eta };
    }
    approach(id, runway) {
      const p = this.plane(id); this.commandable(p);
      const check = this.approachCheck(id, runway);
      if (!check.ready) throw new Error(check.items.filter(x => !x.ok).map(x => x.label).join(' · '));
      p.mode = 'approach'; p.runway = runway; p.directFix = null; p.holdCenter = null;
      p.targetSpeed = TYPES[p.type].land;
      this.state.stats.commands++;
      if (this.state.training) this.state.tutorial = Math.max(this.state.tutorial, 2);
      this.message(`Cleared approach runway ${runway}. Following the centerline and descent guidance.`, 'radio', p.callsign);
    }
    goAround(id, reason = 'Controller instructed', automatic = false) {
      const p = this.plane(id);
      if (p.kind !== 'arrival') throw new Error('Go-around is for arrival aircraft.');
      const runway = p.runway || this.preferredRunway();
      p.mode = 'vector'; p.runway = null; p.directFix = null; p.holdCenter = null;
      p.targetHeading = RUNWAYS[runway].heading; p.targetAltitude = 5000; p.targetSpeed = Math.min(210, TYPES[p.type].max);
      this.state.stats.goArounds++;
      if (automatic) this.state.score -= 20;
      this.message(`Going around. ${reason}. Runway heading, climb 5,000. Re-vector for another approach.`, 'warning', p.callsign);
    }
    queueDeparture(callsign) {
      const s = this.state;
      if (s.departures.length >= 3) return;
      const p = this.makePlane({ callsign, kind: 'departure', exit: this.pick(['NORTH', 'EAST', 'SOUTH', 'WEST']), altitude: 0, targetAltitude: 5000 });
      s.departures.push(p);
      if (s.started) this.message(`Ready for departure to ${p.exit}.`, 'radio', p.callsign);
    }
    releaseCheck(runway) {
      const s = this.state;
      return s.closures[runway] <= s.time && s.runwayBusyUntil <= s.time
        && s.aircraft.length < DIFFICULTIES[s.difficulty].max
        && !s.aircraft.some(p => p.mode === 'approach' && this.eta(p) < 42)
        && !s.aircraft.some(p => distance(p, { x: 0, y: 0 }) < 3 && p.altitude < 2000);
    }
    release(id, runway) {
      const s = this.state, p = s.departures.find(p => p.id === id), r = RUNWAYS[runway];
      if (!p || !r) throw new Error('Select a waiting departure and a runway.');
      if (!this.releaseCheck(runway)) throw new Error('Departure blocked: check runway status, nearby aircraft, short-final traffic, and sector capacity.');
      Object.assign(p, { x: r.end.x, y: r.end.y, heading: r.heading, targetHeading: r.heading,
        altitude: 600, targetAltitude: 5000, speed: TYPES[p.type].min, targetSpeed: Math.min(220, TYPES[p.type].max),
        mode: 'vector', created: s.time, fuel: 1200, trail: [], ticks: {} });
      s.departures = s.departures.filter(q => q.id !== id); s.aircraft.push(p); s.runwayBusyUntil = s.time + 24;
      s.stats.commands++;
      if (s.training) s.tutorial = Math.max(s.tutorial, 3);
      this.message(`Airborne runway ${runway}. Climbing 5,000. Request higher and routing to ${p.exit}.`, 'radio', p.callsign);
    }
    handoff(id) {
      const p = this.plane(id);
      if (p.kind !== 'departure') throw new Error('Arrivals stay with you until they land.');
      p.handoffArmed = !p.handoffArmed; this.state.stats.commands++;
      this.message(p.handoffArmed ? `Handoff armed. Route me within 6 NM of ${p.exit} at 7,000 feet or higher.` : 'Handoff canceled. Staying on your frequency.', 'radio', p.callsign);
    }
    remove(p) {
      const s = this.state; s.aircraft = s.aircraft.filter(x => x.id !== p.id);
      if (s.selected === p.id) s.selected = s.aircraft.find(x => x.emergency)?.id || s.aircraft[0]?.id || s.departures[0]?.id || null;
    }
    success(p, kind) {
      const s = this.state, priority = p.emergency;
      s.stats[kind]++; s.streak++; s.score += (kind === 'landed' ? 120 : 100) + (p.infractions ? 0 : 25) + (priority ? 100 : 0);
      if (priority) s.stats.priority++;
      if (s.streak % 5 === 0) { s.score += 100; this.message(`${s.streak} handled in sequence. Flow bonus +100.`, 'success'); }
      s.safety = Math.min(100, s.safety + 1);
      this.message(kind === 'landed' ? `Landed runway ${p.runway}. ${priority ? 'Priority arrival safe. ' : ''}Thanks for the vectors.` : `Handed to center at ${p.exit}. Good day.`, 'success', p.callsign);
      if (kind === 'landed') { s.runwayBusyUntil = Math.max(s.runwayBusyUntil, s.time + 18); if (s.training) s.tutorial = Math.max(s.tutorial, 3); }
      this.remove(p);
      const total = s.stats.landed + s.stats.departed;
      for (const phase of PHASES) if (total >= phase.target && !s.milestones.includes(phase.target)) {
        s.milestones.push(phase.target); s.score += 200;
        this.message(`${phase.target} aircraft handled. Milestone +200.`, 'success');
      }
    }
    lose(p, reason) {
      const s = this.state; s.stats.lost++; s.score -= p.emergency ? 150 : 80; s.safety = Math.max(0, s.safety - (p.emergency ? 12 : 5)); s.streak = 0;
      this.message(reason, 'warning', p.callsign); this.remove(p);
    }
    spawnArrival(priority = false) {
      const s = this.state;
      if (s.aircraft.length >= DIFFICULTIES[s.difficulty].max) return false;
      for (let attempt = 0; attempt < 12; attempt++) {
        const gate = priority ? { x: -23, y: 1, heading: 90 } : this.pick([
          { x: -28, y: this.number(-9, 6), heading: 90 },
          { x: this.number(-18, -7), y: -24, heading: 170 },
          { x: this.number(-3, 10), y: 24, heading: 350 },
          { x: 29, y: this.number(6, 16), heading: 260 }
        ]);
        const altitude = priority ? 4500 : this.pick([4500, 5500, 6500, 7500, 8500]);
        const point = { ...gate, altitude };
        if (s.aircraft.some(p => distance(p, point) < 6 && Math.abs(p.altitude - altitude) < 1500)) continue;
        if (s.cells.some(cell => s.time >= cell.activeAt && distance(cell, point) < cell.radius + 2)) continue;
        const p = this.makePlane({ ...gate, altitude, emergency: priority, fuel: priority ? 240 : this.number(570, 780), type: priority ? 'E175' : this.pick(['A320', 'B738', 'E175', 'AT72', 'PA28']) });
        p.speed = Math.min(p.speed, TYPES[p.type].max); p.targetSpeed = p.speed;
        s.aircraft.push(p);
        this.message(priority ? 'Medical priority. Request an expedited landing. Four minutes of priority fuel remaining.' : `Checking in ${Math.round(altitude).toLocaleString()} feet. Request vectors for landing.`, priority ? 'urgent' : 'radio', p.callsign);
        return true;
      }
      return false;
    }
    once(key, condition, fn) { if (condition && !this.state.events[key]) { this.state.events[key] = true; fn(); } }
    scenarios() {
      const s = this.state;
      if (s.training) return;
      this.once('wind1', s.time >= 360, () => { s.wind = { from: 350, speed: 11 }; this.message('Wind now 350 at 11. Runway 36 is favored. Both runways remain available.', 'info'); });
      this.once('cell1', s.time >= 660, () => {
        s.cells.push({ id: 'wx1', x: 12, y: -7, radius: 4.1, activeAt: s.time + 40, dx: -0.002, dy: 0.001 });
        this.message('Weather cell developing northeast of the field. Active in 40 seconds. Route clear of the shaded area.', 'warning');
      });
      if (s.time >= 800 && !s.events.priority1 && !s.aircraft.some(p => p.emergency)) s.events.priority1 = this.spawnArrival(true);
      this.once('closureNotice', s.time >= 1020, () => { this.message('Runway 09 inspection starts in one minute. Expect an 80-second closure. Plan runway 36 or hold.', 'urgent'); });
      this.once('closure', s.time >= 1080, () => {
        s.closures['09'] = 1160;
        this.message('Runway 09 CLOSED for inspection. Use runway 36. Runway 09 reopens at shift 19:20.', 'urgent');
        for (const p of [...s.aircraft]) if (p.mode === 'approach' && p.runway === '09') this.goAround(p.id, 'Runway inspection closure', true);
      });
      this.once('reopen', s.time >= 1160, () => { this.message('Runway 09 is open again. Both runways available.', 'success'); });
      this.once('cell2', s.time >= 1260, () => {
        s.cells.push({ id: 'wx2', x: -17, y: -11, radius: 3.3, activeAt: s.time + 40, dx: 0.001, dy: -0.001 });
        s.wind = { from: 40, speed: 13 };
        this.message('Second weather cell building northwest. Wind 040 at 13. Keep the final corridors clear.', 'warning');
      });
      if (s.time >= 1450 && !s.events.priority2 && !s.aircraft.some(p => p.emergency)) s.events.priority2 = this.spawnArrival(true);
      this.once('closing', s.time >= 1710, () => { this.message('Final 90 seconds. No new arrivals. Finish your sequence; remaining safe traffic passes to the next controller.', 'info'); });
    }
    movePlane(p, dt) {
      const s = this.state, type = TYPES[p.type];
      p.fuel -= dt;
      if (p.fuel <= 0) { this.lose(p, 'Fuel exhausted in the game. Aircraft diverted out of the sector; priority not completed.'); return; }
      if (p.fuel < 100 && !p.ticks.lowFuel) {
        p.ticks.lowFuel = true; p.emergency = true;
        this.message('Minimum fuel. Request priority vectors to a runway.', 'urgent', p.callsign);
      }
      if (p.mode === 'direct' && FIXES[p.directFix]) {
        const fix = FIXES[p.directFix]; p.targetHeading = bearing(p, fix);
        if (distance(p, fix) < 0.8) {
          if (fix.runway) {
            p.mode = 'vector'; p.targetHeading = RUNWAYS[fix.runway].heading;
            this.message(`At ${fix.name}, turning inbound. Request approach clearance runway ${fix.runway}.`, 'radio', p.callsign);
          } else { p.mode = 'vector'; p.targetHeading = bearing({ x: 0, y: 0 }, fix); }
          p.directFix = null;
        }
      }
      if (p.mode === 'hold' && p.holdCenter) {
        p.targetHeading = norm(bearing(p.holdCenter, p) + 90 + clamp((distance(p, p.holdCenter) - 2.8) * 18, -35, 35));
      }
      if (p.mode === 'approach') {
        const runway = RUNWAYS[p.runway], g = geometry(p, runway), v = unit(runway.heading);
        const ahead = Math.max(-0.8, g.along - 2.2);
        p.targetHeading = bearing(p, { x: runway.threshold.x - v.x * ahead, y: runway.threshold.y - v.y * ahead });
        p.targetAltitude = Math.max(0, Math.min(p.altitude, g.along * 340));
        p.targetSpeed = type.land;
      }
      p.heading = norm(p.heading + clamp(turnDelta(p.heading, p.targetHeading), -type.turn * MOTION * dt, type.turn * MOTION * dt));
      p.altitude = Math.max(0, p.altitude + clamp(p.targetAltitude - p.altitude, -type.climb / 60 * MOTION * dt, type.climb / 60 * MOTION * dt));
      p.speed += clamp(p.targetSpeed - p.speed, -4 * dt, 4 * dt);
      const v = unit(p.heading), travel = p.speed / 3600 * MOTION * dt;
      p.x += v.x * travel; p.y += v.y * travel;
      p.trailClock += dt;
      if (p.trailClock >= 2) { p.trailClock = 0; p.trail.push({ x: p.x, y: p.y }); p.trail = p.trail.slice(-14); }
      if (p.mode === 'approach') {
        const g = geometry(p, p.runway);
        if (g.along <= 0.25) {
          if (Math.abs(g.cross) < 0.65 && p.altitude <= 1100 && p.speed <= 180 && s.runwayBusyUntil <= s.time && s.closures[p.runway] <= s.time) this.success(p, 'landed');
          else this.goAround(p.id, 'Unstable approach or occupied runway', true);
          return;
        }
      }
      if (p.kind === 'departure' && p.handoffArmed && p.altitude >= 7000 && distance(p, FIXES[p.exit]) < 6) { this.success(p, 'departed'); return; }
      if (p.x < WORLD.left - 2 || p.x > WORLD.right + 2 || p.y < WORLD.top - 2 || p.y > WORLD.bottom + 2) {
        this.lose(p, p.kind === 'departure' ? 'Left the sector without a completed handoff. Route to the assigned exit at 7,000+ feet and arm the transfer.' : 'Left the sector without landing. Keep arrivals inside your airspace.'); return;
      }
      for (const cell of s.cells) if (s.time >= cell.activeAt && distance(cell, p) < cell.radius && (p.ticks[cell.id] === undefined || s.time - p.ticks[cell.id] > 50)) {
        p.ticks[cell.id] = s.time; p.infractions++; s.stats.weather++; s.score -= 25; s.safety = Math.max(0, s.safety - 3); s.streak = 0;
        this.message('Inside weather. Request an immediate vector clear of the cell.', 'warning', p.callsign);
      }
    }
    separation() {
      const s = this.state, aircraft = s.aircraft; s.conflicts = []; s.predicted = [];
      const seen = new Set();
      for (let i = 0; i < aircraft.length; i++) for (let j = i + 1; j < aircraft.length; j++) {
        const a = aircraft[i], b = aircraft[j], key = [a.id, b.id].sort().join('/'); seen.add(key);
        const d = distance(a, b), vertical = Math.abs(a.altitude - b.altitude);
        const old = s.pairs[key] || { warning: false, critical: false, time: -100 };
        const conflict = d < 3 && vertical < 1000;
        if (conflict) {
          s.conflicts.push({ a: a.id, b: b.id, distance: d, vertical, critical: d < 0.75 && vertical < 450 });
          if (!old.warning) {
            old.warning = true; old.time = s.time; s.stats.warnings++; s.score -= 50; s.safety = Math.max(0, s.safety - 5); s.streak = 0; a.infractions++; b.infractions++;
            this.message(`${a.callsign} / ${b.callsign}: separation lost. Turn or change altitude now.`, 'urgent');
          }
          if (d < 0.75 && vertical < 450 && !old.critical) {
            old.critical = true; s.stats.critical++; s.score -= 180; s.safety = Math.max(0, s.safety - 20);
            this.message(`Critical proximity: ${a.callsign} / ${b.callsign}. Incident ${s.stats.critical} of ${DIFFICULTIES[s.difficulty].strikes}.`, 'urgent');
          }
          s.pairs[key] = old;
        } else if (d > 4 || vertical >= 1500) delete s.pairs[key];
        if (!conflict) {
          const av = unit(a.heading), bv = unit(b.heading), scale = MOTION / 3600;
          const vx = (bv.x * b.speed - av.x * a.speed) * scale, vy = (bv.y * b.speed - av.y * a.speed) * scale;
          const rx = b.x - a.x, ry = b.y - a.y, vv = vx * vx + vy * vy;
          const t = vv > 0.000001 ? clamp(-(rx * vx + ry * vy) / vv, 0, 30) : 0;
          const closest = Math.hypot(rx + vx * t, ry + vy * t);
          const altitudeAt = p => p.altitude + clamp(p.targetAltitude - p.altitude, -TYPES[p.type].climb / 60 * MOTION * t, TYPES[p.type].climb / 60 * MOTION * t);
          if (t > 2 && closest < 3 && Math.abs(altitudeAt(a) - altitudeAt(b)) < 1000) s.predicted.push({ a: a.id, b: b.id, seconds: t, distance: closest });
        }
      }
      for (const key of Object.keys(s.pairs)) if (!seen.has(key)) delete s.pairs[key];
      if (!s.training && s.stats.critical >= DIFFICULTIES[s.difficulty].strikes) this.finish('suspended');
    }
    finish(reason = 'complete') { const s = this.state; s.ended = true; s.paused = true; s.endReason = reason; this.message(reason === 'complete' ? 'Shift complete. The next controller has the sector.' : 'Shift suspended after repeated critical proximity incidents.', reason === 'complete' ? 'success' : 'urgent'); }
    step(dt) {
      const s = this.state;
      if (!s.started || s.paused || s.ended) return;
      if (!finite(dt) || dt <= 0 || dt > 1) throw new Error('Simulation steps must be greater than zero and no more than one second.');
      s.time = Math.min(s.duration, s.time + dt);
      const phase = Math.min(4, Math.floor(s.time / 360));
      if (phase !== s.phase && !s.training) { s.phase = phase; this.message(`${PHASES[phase].title}. ${PHASES[phase].description}`, 'info'); }
      this.scenarios();
      for (const cell of s.cells) { cell.x += cell.dx * dt; cell.y += cell.dy * dt; }
      for (const p of [...s.aircraft]) this.movePlane(p, dt);
      if (s.time >= s.nextConflictCheck) { this.separation(); s.nextConflictCheck = s.time + 0.5; }
      if (s.time >= s.nextArrival && s.time < s.duration - 90) {
        const interval = s.training ? 120 : [90, 66, 54, 42, 48][s.phase] * DIFFICULTIES[s.difficulty].interval;
        const spawned = this.spawnArrival();
        s.nextArrival = s.time + (spawned ? interval + this.number(-7, 7) : 10);
      }
      if (s.time >= s.nextDeparture && s.time < s.duration - 90) {
        this.queueDeparture(); s.nextDeparture = s.time + (s.training ? 120 : 95 * DIFFICULTIES[s.difficulty].interval);
      }
      if (!s.ended && s.time >= s.duration) this.finish();
    }
    report() {
      const s = this.state, total = s.stats.landed + s.stats.departed;
      const grade = s.endReason === 'suspended' ? 'REVIEW REQUIRED' : s.safety >= 90 && total >= (s.training ? 2 : 35) ? 'SECTOR MASTER' : s.safety >= 75 && total >= (s.training ? 1 : 22) ? 'SENIOR CONTROLLER' : s.safety >= 55 ? 'CONTROLLER' : 'KEEP TRAINING';
      return { grade, total, score: s.score, safety: s.safety, stats: { ...s.stats }, duration: s.time, remaining: s.aircraft.length };
    }
  }
  return { Sector, fresh, RUNWAYS, FIXES, TYPES, DIFFICULTIES, PHASES, WORLD, MOTION, norm, unit, bearing, distance, turnDelta, geometry, headingText, clamp };
});
