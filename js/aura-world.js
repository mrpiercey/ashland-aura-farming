/* Ashland Aura Farming - puts the winter world together:
 *   - freezes the school hallways (the floor layout itself comes from maps.js)
 *   - builds Mount Cocoa, the hot cocoa volcano outside the front doors
 *   - decides where every elf, cat, light bulb and hidden item goes
 */
var G = window.G = window.G || {};

(function () {
  var A = G.Art;

  function isWalk(t) { return G.Tiles.isWalkable(t) || A.isWalk(t); }
  function isTrigger(t) { return t === 'door' || t === 'mat' || t === 'stairU' || t === 'stairD'; }

  function makeMap(id, w, h, fill) {
    var grid = [];
    for (var y = 0; y < h; y++) grid.push(new Array(w).fill(fill));
    return {
      id: id, w: w, h: h, grid: grid, doors: {}, stairs: {}, npcs: [], exitList: [],
      set: function (x, y, t) { if (x >= 0 && x < w && y >= 0 && y < h) grid[y][x] = t; },
      get: function (x, y) { return (x >= 0 && x < w && y >= 0 && y < h) ? grid[y][x] : 'void'; },
      rect: function (x, y, rw, rh, t) {
        for (var yy = y; yy < y + rh; yy++) for (var xx = x; xx < x + rw; xx++) this.set(xx, yy, t);
      }
    };
  }

  // ---- MOUNT COCOA --------------------------------------------------------
  var VOLCANO = { x: 11, y: 8, w: 19, h: 12 };      // where the mountain painting sits (tiles)
  var GDOOR = { x: 19, y: 16, w: 3, h: 4 };         // the Giant Door, on the mountain's south face

  function buildVolcano() {
    var W = 41, H = 28;
    var m = makeMap('volcano', W, H, 'snow');
    m.name = 'MOUNT COCOA';
    m.outdoor = true;

    // the school's front wall runs along the top, with the front doors in it
    m.rect(0, 0, W, 2, 'brick');
    m.set(20, 1, 'schooldoor');
    m.set(21, 1, 'schooldoor');
    // pine trees fence the whole yard in
    for (var x = 0; x < W; x++) { m.set(x, H - 1, 'pine'); if (x % 2 === 0) m.set(x, H - 2, 'pine'); }
    for (var y = 2; y < H; y++) { m.set(0, y, 'pine'); m.set(W - 1, y, 'pine'); if (y % 2) { m.set(1, y, 'pine'); m.set(W - 2, y, 'pine'); } }

    // the mountain: solid ground shaped like the painting on top of it
    var cx = VOLCANO.x + VOLCANO.w / 2;
    for (var vy = 0; vy < VOLCANO.h; vy++) {
      var k = (vy + 0.5) / VOLCANO.h;
      var half = 1.6 + (VOLCANO.w / 2 - 1.6) * Math.pow(k, 0.85);
      for (var vx = 0; vx < W; vx++) {
        if (Math.abs(vx + 0.5 - cx) < half - 0.35) m.set(vx, VOLCANO.y + vy, 'vrock');
      }
    }
    // a moat of hot cocoa on both sides of the base
    m.rect(8, 18, 3, 2, 'cocoa');
    m.rect(30, 18, 3, 2, 'cocoa');
    // the Giant Door
    m.rect(GDOOR.x, GDOOR.y, GDOOR.w, GDOOR.h, 'gdoor');

    // a trodden path from the school, around both sides, to the door
    m.rect(20, 2, 2, 5, 'path');
    m.rect(5, 6, 31, 1, 'path');
    m.rect(5, 6, 2, 16, 'path');
    m.rect(34, 6, 2, 16, 'path');
    m.rect(5, 21, 31, 2, 'path');
    m.rect(19, 20, 3, 1, 'path');

    // a frozen pond for skating
    m.rect(9, 23, 9, 3, 'pond');
    // decorations
    [[3, 4], [37, 4], [24, 24], [3, 14], [37, 15], [30, 24]].forEach(function (p) { m.set(p[0], p[1], 'snowman'); });
    [[9, 3], [14, 4], [27, 3], [32, 4], [3, 9], [37, 10], [3, 20], [37, 21], [26, 25], [35, 25]].forEach(function (p) {
      if (m.get(p[0], p[1]) === 'snow') m.set(p[0], p[1], 'pine');
    });
    m.set(23, 3, 'sign');

    m.spawn = { x: 20, y: 2, dir: 'down' };
    m.volcano = VOLCANO;
    m.gdoor = GDOOR;
    return m;
  }

  // ---- finding good spots -------------------------------------------------
  // every tile you can actually walk to from `start`, never crossing `blocked`
  function flood(m, start, blocked) {
    var seen = {}, out = [], q = [[start.x, start.y]];
    while (q.length) {
      var c = q.pop();
      var k = c[0] + ',' + c[1];
      if (seen[k]) continue;
      if (!isWalk(m.get(c[0], c[1]))) continue;
      if (blocked && blocked[k]) continue;
      seen[k] = 1;
      out.push({ x: c[0], y: c[1] });
      q.push([c[0] + 1, c[1]], [c[0] - 1, c[1]], [c[0], c[1] + 1], [c[0], c[1] - 1]);
    }
    return out;
  }

  function nearTrigger(m, x, y) {
    for (var dy = -1; dy <= 1; dy++) {
      for (var dx = -1; dx <= 1; dx++) {
        var t = m.get(x + dx, y + dy);
        if (isTrigger(t) || t === 'purple' || t === 'schooldoor' || t === 'gdoor') return true;
      }
    }
    return false;
  }

  function startOf(mapId) {
    var maps = G.Maps.all, m = maps[mapId];
    var s = G.Maps.entries[mapId + ':0'] || m.spawn;
    if (s && isWalk(m.get(s.x, s.y))) return { x: s.x, y: s.y };
    // the saved spot got painted over: take the walkable tile closest to it
    var best = null, bd = Infinity;
    var sx = s ? s.x : m.w / 2, sy = s ? s.y : m.h / 2;
    for (var y = 0; y < m.h; y++) {
      for (var x = 0; x < m.w; x++) {
        if (!isWalk(m.get(x, y)) || isTrigger(m.get(x, y))) continue;
        var d = (x - sx) * (x - sx) + (y - sy) * (y - sy);
        if (d < bd) { bd = d; best = { x: x, y: y }; }
      }
    }
    return best;
  }

  // ---- build --------------------------------------------------------------
  function setup(seed) {
    G.buildMaps();
    var maps = G.Maps.all;
    var rnd = A.rng(seed);
    var ents = {};
    var blocked = {};   // mapId -> {"x,y": 1} tiles a solid character stands on
    var taken = {};     // mapId -> {"x,y": 1} tiles with anything at all on them

    // remember where the school's own people stood, then clear them out
    var spots = {};
    Object.keys(maps).forEach(function (id) {
      var m = maps[id];
      if (m.npcs && m.npcs.length) spots[id] = { x: m.npcs[0].x, y: m.npcs[0].y };
      m.npcs = [];
      ents[id] = [];
      blocked[id] = {};
      taken[id] = {};
    });

    // freeze the hallways
    ['middle', 'top', 'basement'].forEach(function (id) {
      var m = maps[id];
      for (var y = 0; y < m.h; y++) {
        for (var x = 0; x < m.w; x++) {
          var t = m.grid[y][x];
          if (t === 'floor') m.grid[y][x] = 'iceFloor';
          else if (t === 'green') m.grid[y][x] = 'snowEdge';
          else if (t === 'blue') m.grid[y][x] = 'iceBlue';
        }
      }
    });

    maps.volcano = buildVolcano();
    ents.volcano = []; blocked.volcano = {}; taken.volcano = {};

    // the front doors (the purple ones by the spawn) lead out to the volcano
    var front = [];
    (function (m) {
      for (var y = Math.floor(m.h / 2); y < m.h; y++) {
        for (var x = 0; x < m.w; x++) if (m.grid[y][x] === 'purple') front.push({ x: x, y: y });
      }
    })(maps.middle);
    var frontKeys = {};
    front.forEach(function (f) { frontKeys[f.x + ',' + f.y] = 1; });
    // where you land when you come back inside: just above the middle door
    var backIn = maps.middle.spawn;
    if (front.length) {
      var f0 = front[Math.floor(front.length / 2)];
      for (var up = 1; up < 4; up++) {
        if (isWalk(maps.middle.get(f0.x, f0.y - up))) { backIn = { x: f0.x, y: f0.y - up, dir: 'up' }; break; }
      }
    }

    var reach = {};
    function reachable(id) {
      if (!reach[id]) {
        var st = startOf(id);
        reach[id] = st ? flood(maps[id], st, null) : [];
        reach[id].start = st;
      }
      return reach[id];
    }

    // a solid character may only stand where it cannot wall anything off
    function okSolid(id, x, y) {
      var m = maps[id], r = reachable(id);
      var k = x + ',' + y;
      if (taken[id][k] || isTrigger(m.get(x, y)) || nearTrigger(m, x, y)) return false;
      if (r.start && Math.abs(r.start.x - x) + Math.abs(r.start.y - y) < 2) return false;
      blocked[id][k] = 1;
      var n = flood(m, r.start, blocked[id]).length;
      delete blocked[id][k];
      return n === r.length - Object.keys(blocked[id]).length - 1;
    }
    function okLoose(id, x, y) {
      var m = maps[id];
      var k = x + ',' + y;
      return !taken[id][k] && !isTrigger(m.get(x, y)) && !nearTrigger(m, x, y);
    }

    function place(id, ent, want, solid, filter) {
      var r = reachable(id);
      var test = solid ? okSolid : okLoose;
      var spot = null;
      if (want) {
        // the nearest good tile to where we would like them
        var best = Infinity;
        r.forEach(function (p) {
          var d = (p.x - want.x) * (p.x - want.x) + (p.y - want.y) * (p.y - want.y);
          if (d < best && (!filter || filter(p)) && test(id, p.x, p.y)) { best = d; spot = p; }
        });
      } else {
        for (var tries = 0; tries < 400 && !spot; tries++) {
          var p = r[Math.floor(rnd() * r.length)];
          if (p && (!filter || filter(p)) && test(id, p.x, p.y)) spot = p;
        }
      }
      if (!spot) return null;
      ent.x = spot.x; ent.y = spot.y;
      ent.px = spot.x * 16; ent.py = spot.y * 16;
      ent.map = id;
      ent.solid = !!solid;
      ent.dir = ent.dir || 'down';
      taken[id][spot.x + ',' + spot.y] = 1;
      if (solid) blocked[id][spot.x + ',' + spot.y] = 1;
      ents[id].push(ent);
      return ent;
    }

    // ---- the cast ---------------------------------------------------------
    var sp = startOf('middle');
    maps.middle.spawn = { x: sp.x, y: sp.y, dir: 'up' };
    place('middle', { kind: 'comet', id: 'comet', name: 'COMET' }, { x: sp.x + 2, y: sp.y - 2 }, true);
    place('m-walker', { kind: 'walker', id: 'walker', name: 'MRS. WALKER' }, spots['m-walker'] || { x: 3, y: 6 }, true);
    place('m-caf', { kind: 'sus', id: 'sus', name: 'SUS GUY' }, { x: 5, y: 10 }, true);
    place('t-217', { kind: 'jerry', id: 'jerry', name: 'JERRY III' }, { x: 7, y: 5 }, true);
    place('t-217', { kind: 'piercey', id: 'piercey', name: 'MR. PIERCEY' }, { x: 11, y: 2 }, true);
    place('t-lib', { kind: 'elf', role: 'whiskers', id: 'whiskers', name: 'WHISKERS', look: 5, hat: '#9a6ee0' }, spots['t-lib'] || { x: 9, y: 4 }, true);

    // the elf crew has taken over the gym
    place('basement', { kind: 'elf', role: 'pickle', id: 'dill', name: 'DILL THE ELF', look: 1, hat: '#2e8f57', shirt: '#c43a3a' }, { x: 33, y: 13 }, true);
    place('basement', { kind: 'elf', role: 'twirl', id: 'twirl', name: 'TWIRL THE ELF', look: 2, hat: '#e06a92' }, { x: 29, y: 15 }, true);
    place('basement', { kind: 'elf', role: 'squad', id: 'squad1', name: 'SNOWBALL SQUAD', look: 3 }, { x: 37, y: 14 }, true);
    place('basement', { kind: 'elf', role: 'squad', id: 'squad2', name: 'SNOWBALL SQUAD', look: 4 }, { x: 36, y: 17 }, true);
    place('basement', { kind: 'elf', role: 'flurry', id: 'flurry', name: 'FLURRY THE ELF', look: 6, hat: '#4a9ad4' }, { x: 40, y: 22 }, true);

    // Mount Cocoa: Mr. Richards waits by the door once he is back to normal
    place('volcano', { kind: 'richards', id: 'richards', name: 'MR. RICHARDS' }, { x: 23, y: 21 }, true);

    // skaters glide up and down the icy halls (you can walk right past them)
    function longRun(m, p, dx, dy) {
      var n = 0, x = p.x, y = p.y;
      while (isWalk(m.get(x + dx, y + dy)) && !isTrigger(m.get(x + dx, y + dy)) && n < 60) { x += dx; y += dy; n++; }
      return n;
    }
    function addSkater(id, i, tileFilter) {
      var m = maps[id];
      var e = place(id, { kind: 'skater', id: 'skater' + i, name: 'SKATER', look: i }, null, false, function (p) {
        if (tileFilter && !tileFilter(p)) return false;
        var h = longRun(m, p, 1, 0) + longRun(m, p, -1, 0);
        var v = longRun(m, p, 0, 1) + longRun(m, p, 0, -1);
        return Math.max(h, v) >= 6;
      });
      if (!e) return;
      var h2 = longRun(m, e, 1, 0) + longRun(m, e, -1, 0);
      var v2 = longRun(m, e, 0, 1) + longRun(m, e, 0, -1);
      e.axis = h2 >= v2 ? 'x' : 'y';
      e.sign = rnd() < 0.5 ? 1 : -1;
      e.dir = e.axis === 'x' ? (e.sign > 0 ? 'right' : 'left') : (e.sign > 0 ? 'down' : 'up');
    }
    var iceOnly = function (mapId) {
      return function (p) { return maps[mapId].get(p.x, p.y) === 'iceFloor'; };
    };
    addSkater('middle', 0, iceOnly('middle'));
    addSkater('middle', 1, iceOnly('middle'));
    addSkater('top', 2, iceOnly('top'));
    addSkater('top', 3, iceOnly('top'));
    addSkater('volcano', 4, function (p) { return maps.volcano.get(p.x, p.y) === 'pond'; });

    // ---- rooms to hide things in -----------------------------------------
    var SKIP = { 'm-walker': 1, 'm-eagles': 1 };
    var rooms = Object.keys(G.ROOMS).filter(function (id) {
      return maps[id] && !SKIP[id] && G.Maps.returns[id + ':0'] && reachable(id).length > 12;
    }).sort();
    for (var i = rooms.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var tmp = rooms[i]; rooms[i] = rooms[j]; rooms[j] = tmp;
    }
    var ri = 0;
    function nextRoom(avoid) {
      for (var n = 0; n < rooms.length; n++) {
        var id = rooms[(ri++) % rooms.length];
        if (!avoid || !avoid[id]) return id;
      }
      return rooms[0];
    }

    var CAT_NAMES = ['SNOWBALL', 'PEPPERMINT', 'COCOA', 'FROSTY', 'MITTENS', 'JINGLE'];
    var busy = { 't-217': 1, 't-lib': 1, 'm-caf': 1 };
    CAT_NAMES.forEach(function (nm, c) {
      place(nextRoom(busy), { kind: 'cat', id: 'cat' + c, name: nm, look: c }, null, true);
    });
    for (var hI = 0; hI < 6; hI++) {
      place(nextRoom(), { kind: 'hidden', id: 'hidden' + hI, what: hI % 2 ? 'mug' : 'mitten' }, null, false);
    }
    var ELF_LINES = [
      ["I'm hiding from the snowball squad. Shhh!", 'Did you know the hallways are ICE now? Best. Day. Ever.'],
      ['I tried to count the snowflakes. I got to 12 and then I sneezed.', 'Pro tip: light bulbs are worth AURA. Grab every one you see!'],
      ["I heard there's a GIANT DOOR on Mount Cocoa. It only opens for a PICKLE.", 'Weird lock, right?'],
      ['The SUPER ULTIMATE SWEETS GUY is in the cafeteria.', 'He makes it RAIN sweets. Like, from the ceiling.'],
      ["JERRY THE THIRD is lifting weights in ROOM 217.", "He says nobody can out-lift him. I bet YOU could."],
      ['I lost a mitten somewhere in this school.', 'If you find hidden stuff, keep it! It makes you stronger.'],
      ['Elf fact: we can do forty cartwheels in a row.', 'Okay, four. We can do four.'],
      ['COMET the hedgehog knows where everything is.', 'Go ask him if you ever get stuck!']
    ];
    for (var eI = 0; eI < 7; eI++) {
      place(nextRoom(busy), {
        kind: 'elf', role: 'chat', id: 'chat' + eI, name: 'ELF', look: eI + 7,
        hat: ['#c43a3a', '#2e8f57', '#3a63c4', '#d9a520'][eI % 4], lines: ELF_LINES[eI % ELF_LINES.length]
      }, null, true);
    }
    // light bulbs: most in rooms, some out in the open
    var bulbMaps = ['middle', 'top', 'top', 'basement', 'volcano'];
    for (var bI = 0; bI < 12; bI++) {
      var where = bI < bulbMaps.length ? bulbMaps[bI] : nextRoom();
      place(where, { kind: 'bulb', id: 'bulb' + bI, color: A.BULB_COLORS[bI % A.BULB_COLORS.length] }, null, false,
        where === 'volcano' ? function (p) { return p.y > 18; } : null);
    }

    G.World = {
      ents: ents, blocked: blocked, isWalk: isWalk, isTrigger: isTrigger,
      frontKeys: frontKeys, backIn: backIn, startOf: startOf,
      CAT_TOTAL: 6, BULB_TOTAL: 12, HIDDEN_TOTAL: 6, SKATER_TOTAL: 5,
      find: function (id) {
        var out = null;
        Object.keys(ents).forEach(function (mid) {
          ents[mid].forEach(function (e) { if (e.id === id) out = e; });
        });
        return out;
      },
      // a friendly name for wherever something is, for Comet's hints
      placeName: function (mapId) {
        var m = maps[mapId];
        if (!m) return 'the school';
        if (mapId === 'middle') return 'the MIDDLE FLOOR hallway';
        if (mapId === 'top') return 'the TOP FLOOR hallway';
        if (mapId === 'basement') return 'the LOWER FLOOR';
        if (mapId === 'volcano') return 'MOUNT COCOA';
        return m.name;
      }
    };
  }

  G.setupWorld = setup;
})();
