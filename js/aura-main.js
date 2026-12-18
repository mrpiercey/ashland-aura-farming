/* Ashland Aura Farming - the main game.
 *
 * Walk around the frozen school, finish tasks, fill the AURA METER, then go
 * tell Mrs. Walker. There is no way to lose.
 */
var G = window.G = window.G || {};

(function () {
  var SW = 320, SH = 240;      // the play area
  var SIDE_W = 112;            // the AURA panel on the right
  var TS = 16;
  // Everything in the game adds up to about 1200 aura, so a student can reach
  // MAXIMUM with about half of it. Nobody has to finish every challenge.
  var MAX_AURA = 600;
  var SAVE_KEY = 'ashland-aura-farming-save-v1';
  var A = G.Art, text = G.Games.text, panel = G.Games.panel, font = G.Games.font;

  var canvas, ctx;
  var state = 'title';         // title | chars | play | game | ending
  var S = null;                // everything that gets saved
  var player = { x: 0, y: 0, dir: 'down', anim: 0, moving: false };
  var mapId = 'middle';
  var playerFrames = null;
  var frameCache = {};
  var transition = null;       // {phase, t, onMid}
  var banner = null;
  var floats = [];             // "+15 AURA" texts drifting up
  var sparks = [];             // sparkles
  var snow = [];
  var dlg = null;              // the talking box
  var game = null;             // the battle being played
  var bumpCool = 0;
  var lastTrigger = null;
  var returnPoint = null;
  var clock = 0;
  var shownAura = 0;
  var doorAnim = null;         // the Giant Door sliding open
  var volcanoArt = null;
  var blobs = [];              // cocoa and marshmallows flying out of the volcano
  var titleSel = 0, charSel = 0, hintIdx = 0;
  var autoWalk = null;         // click-to-walk: {path, i, target}
  var wallSay = null;          // a joke over a clicked wall: {text, x, y, t}
  var wallClicks = 0;
  var santa = null;            // the Santa Skeleton easter egg: {x, y, t, sink}
  var endT = 0, endPhase = 'show';
  var initials = ['A', 'A', 'A'], initCur = 0, initMsg = '', initMsgT = 0;

  // ---- the leaderboard (fastest times, shared by everybody) --------------
  var LB_URL = 'https://firestore.googleapis.com/v1/projects/ashlandthegame/databases/(default)/documents';
  var LB_KEY = 'AIzaSyBVdZf1v3oKmXeI9W7aJHDpXZ7q0D5mMJA';
  // initials nobody is allowed to enter (the same list is in the database rules)
  var BLOCKED = ['ASS', 'AZZ', 'ASZ', 'FUK', 'FUC', 'FCK', 'FUQ', 'FUX', 'FKU', 'FUU', 'FAG', 'FAP', 'SEX', 'SXY', 'XXX',
    'KKK', 'CUM', 'KUM', 'JIZ', 'TIT', 'TTS', 'NIG', 'NGR', 'NGA', 'DIK', 'DIC', 'DCK', 'DIX', 'COK', 'COC', 'KOK', 'PUS',
    'VAG', 'PNS', 'PEN', 'BUT', 'BUM', 'POO', 'PEE', 'PIS', 'PSS', 'SUK', 'SUC', 'SUX', 'NAZ', 'KYS', 'DIE', 'KIL', 'STD',
    'WTF', 'FML', 'FFS', 'POS', 'SOB', 'HOE', 'HOR', 'THC', 'LSD', 'DAM', 'DMN', 'HEL', 'CRP', 'BCH', 'SHT', 'SHI', 'TWT',
    'CNT', 'CUN', 'PRN', 'WNK', 'SLT', 'BJS', 'DTF', 'GAY', 'LEZ', 'HOM', 'JEW', 'FAT', 'UGY', 'DUM', 'IDI', 'LSR'];
  var board = { list: [], status: 'loading', mine: null };
  function fmtTime(secs) {
    secs = Math.max(0, Math.floor(secs));
    var h = Math.floor(secs / 3600), m = Math.floor(secs / 60) % 60, s = secs % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  function localBoard() {
    try { return JSON.parse(localStorage.getItem('aura-board') || '[]'); } catch (e) { return []; }
  }
  function loadBoard() {
    board.status = 'loading';
    if (!window.fetch) { board.list = localBoard(); board.status = 'offline'; return; }
    fetch(LB_URL + '/aura/main:runQuery?key=' + LB_KEY, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'top' }], orderBy: [{ field: { fieldPath: 'secs' }, direction: 'ASCENDING' }], limit: 500 } })
    }).then(function (r) {
      if (!r.ok) throw new Error('board ' + r.status);
      return r.json();
    }).then(function (rows) {
      board.list = rows.filter(function (x) { return x.document; }).map(function (x) {
        return { initials: x.document.fields.initials.stringValue, secs: Number(x.document.fields.secs.integerValue) };
      }).filter(function (x) { return BLOCKED.indexOf(x.initials) < 0; });
      board.status = 'ok';
    }).catch(function () {
      // no internet (or the school filter said no): show this computer's own times
      board.list = localBoard();
      board.status = 'offline';
    });
  }
  function submitScore(ini, secs) {
    var mine = { initials: ini, secs: secs };
    board.mine = mine;
    var loc = localBoard();
    loc.push(mine);
    loc.sort(function (a, b) { return a.secs - b.secs; });
    try { localStorage.setItem('aura-board', JSON.stringify(loc.slice(0, 500))); } catch (e) {}
    if (!window.fetch) { loadBoard(); return; }
    board.status = 'loading';
    fetch(LB_URL + '/aura/main/top?key=' + LB_KEY, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { initials: { stringValue: ini }, secs: { integerValue: String(secs) } } })
    }).catch(function () {}).then(loadBoard);
  }

  var CHARS = [
    { style: 0, skin: 1, hairColor: 1, outfit: 0 },
    { style: 1, skin: 6, hairColor: 0, outfit: 6 },
    { style: 3, skin: 3, hairColor: 4, outfit: 4 },
    { style: 6, skin: 0, hairColor: 6, outfit: 3 },
    { style: 4, skin: 8, hairColor: 0, outfit: 9 },
    { style: 7, skin: 4, hairColor: 2, outfit: 2 },
    { style: 8, skin: 7, hairColor: 0, outfit: 7 },
    { style: 2, skin: 2, hairColor: 5, outfit: 8 }
  ];
  var charFrames = [];

  function map() { return G.Maps.all[mapId]; }
  function isWalk(t) { return G.World.isWalk(t); }

  // ---- saving -------------------------------------------------------------
  function newSave() {
    return {
      seed: Math.floor(Math.random() * 1e9), chr: 0, aura: 0, flags: {}, found: {},
      power: 1, warmth: 3, oops: 0, time: 0
    };
  }
  var testMode = false;        // the #boss test link: nothing is saved or posted
  function save() {
    if (testMode) return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {}
  }
  function loadSave() {
    try {
      var s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (s && typeof s.seed === 'number' && s.flags && s.found) return s;
    } catch (e) {}
    return null;
  }
  function count(prefix) {
    return Object.keys(S.found).filter(function (k) { return k.indexOf(prefix) === 0; }).length;
  }

  // ---- boot ---------------------------------------------------------------
  function boot() {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    G.Input.init();
    CHARS.forEach(function (c) { charFrames.push(G.Sprites.make(G.Sprites.cfgFrom(c))); });
    for (var i = 0; i < 70; i++) {
      snow.push({ x: Math.random() * SW, y: Math.random() * SH, v: 14 + Math.random() * 26, s: Math.random() < 0.3 ? 2 : 1, w: Math.random() * 6 });
    }
    volcanoArt = null;
    fit();
    window.addEventListener('resize', fit);
    titleSel = 0;
    loadBoard();
    // test link: ashland-aura-farming.web.app/#boss jumps straight to the Giant Door
    if (location.hash === '#boss') {
      testMode = true;
      startGame({
        seed: 4242, chr: 0, aura: 400, time: 0, power: 1, warmth: 3, oops: 0, found: {},
        flags: { intro: true, metDill: true, cartwheel: true, snowballWin: true, pickle: true, scored: true }
      });
      var gd = G.Maps.all.volcano.gdoor;
      mapId = 'volcano';
      player.x = (gd.x + 1) * TS; player.y = (gd.y + gd.h) * TS - 3; player.dir = 'up';
      G.Audio.music('volcano');
      showBanner('TEST: THE GIANT DOOR');
      giantDoor();
    }
    window.addEventListener('beforeunload', function () { if (S) save(); });
    requestAnimationFrame(loop);
  }

  function fit() {
    var w = SW + SIDE_W, h = SH;
    var portrait = window.innerHeight > window.innerWidth * 1.15;
    var avail = portrait ? window.innerHeight - 250 : window.innerHeight;
    var scale = Math.min(window.innerWidth / w, Math.max(1, avail) / h);
    if (scale >= 2) scale = Math.floor(scale);
    canvas.style.width = Math.floor(w * scale) + 'px';
    canvas.style.height = Math.floor(h * scale) + 'px';
    document.body.classList.toggle('portrait', portrait);
  }

  function startGame(s) {
    S = s;
    if (typeof S.time !== 'number') S.time = 0;
    S.aura = Math.min(MAX_AURA, S.aura || 0);
    G.setupWorld(S.seed);
    frameCache = {};
    playerFrames = charFrames[S.chr % charFrames.length];
    volcanoArt = A.volcano(G.Maps.all.volcano.volcano.w, G.Maps.all.volcano.volcano.h);
    mapId = 'middle';
    var sp = G.Maps.all.middle.spawn;
    player.x = sp.x * TS; player.y = sp.y * TS; player.dir = 'up';
    shownAura = S.aura;
    state = 'play';
    floats = []; sparks = []; dlg = null; game = null; transition = null; doorAnim = null;
    G.Audio.music('school');
    showBanner('MIDDLE FLOOR');
    G.Input.clearEdges();
    if (!S.flags.intro) {
      S.flags.intro = true;
      save();
      cometIntro();
    }
  }

  // ---- loop ---------------------------------------------------------------
  var lastT = 0;
  function loop(t) {
    var dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
    lastT = t;
    step(dt);
    requestAnimationFrame(loop);
  }
  function step(dt) {
    update(dt);
    draw();
  }

  function update(dt) {
    clock += dt;
    bumpCool -= dt;
    snow.forEach(function (f) {
      f.y += f.v * dt;
      f.x += Math.sin(clock * 1.3 + f.w) * 8 * dt;
      if (f.y > SH) { f.y = -3; f.x = Math.random() * SW; }
    });
    floats = floats.filter(function (f) { f.t += dt; return f.t < 1.6; });
    sparks = sparks.filter(function (p) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; return p.t < p.life; });
    if (S) shownAura += (S.aura - shownAura) * Math.min(1, dt * 4);
    if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }

    if (state === 'title') return updateTitle();
    if (state === 'board') {
      boardKeys();
      if (G.Input.consumeAction()) { state = 'title'; G.Audio.sfx('blip'); G.Input.clearEdges(); }
      return;
    }
    if (state === 'chars') return updateChars();
    if (state === 'ending') return updateEnding(dt);
    // the clock runs until you tell Mrs. Walker
    if (S && !S.flags.ended) {
      var whole = Math.floor(S.time);
      S.time += dt;
      if (Math.floor(S.time) !== whole && Math.floor(S.time) % 15 === 0) save();
    }
    if (state === 'game') {
      if (game) game.update(dt);
      return;
    }

    // ---- exploring the school ----------------------------------------------
    if (transition) {
      transition.t += dt * 2.8;
      if (transition.phase === 'out' && transition.t >= 1) {
        transition.onMid();
        transition.phase = 'in';
        transition.t = 0;
      } else if (transition.phase === 'in' && transition.t >= 1) {
        transition = null;
      }
      return;
    }
    updateEnts(dt);
    updateVolcano(dt);
    updateEggs(dt);
    if (doorAnim) {
      doorAnim.t += dt;
      if (doorAnim.t >= 1.8) { var cb = doorAnim.cb; doorAnim = null; cb(); }
      return;
    }
    if (dlg) { updateDialogue(dt); return; }
    movePlayer(dt);
    if (transition || dlg) return;
    checkPickups();
    if (G.Input.consumeAction()) tryInteract();
  }

  // ---- the people and things in the world ---------------------------------
  function visible(e) {
    if (e.kind === 'bulb' || e.kind === 'hidden' || e.kind === 'cat') return !S.found[e.id];
    if (e.role === 'flurry') return !!S.flags.frenzy;
    if (e.kind === 'richards') return !!S.flags.boss;
    return true;
  }
  function framesFor(e) {
    if (frameCache[e.id]) return frameCache[e.id];
    var f;
    if (e.kind === 'comet') f = A.comet();
    else if (e.kind === 'walker') f = G.Sprites.makeAdult(G.TEACHERS['m-walker'].sprite);
    else if (e.kind === 'piercey') f = G.Sprites.makeAdult(G.PIERCEY.sprite);
    else if (e.kind === 'sus') f = A.susGuy();
    else if (e.kind === 'jerry') f = A.jerry();
    else if (e.kind === 'elf') f = A.elf(e.look || 0, e.hat, e.shirt);
    else if (e.kind === 'skater') f = A.skater(e.look || 0);
    else if (e.kind === 'richards') f = A.richards();
    else if (e.kind === 'cat') f = A.cat(e.look || 0);
    frameCache[e.id] = f;
    return f;
  }

  function updateEnts(dt) {
    var m = map();
    (G.World.ents[mapId] || []).forEach(function (e) {
      if (e.kind !== 'skater') return;
      if (e.trick > 0) { e.trick -= dt; return; }
      if (dlg && dlg.ent === e) return;
      var dx = e.axis === 'x' ? e.sign : 0, dy = e.axis === 'y' ? e.sign : 0;
      var nx = e.px + dx * 26 * dt, ny = e.py + dy * 26 * dt;
      // look one tile ahead of the leading edge
      var ax = Math.floor((nx + 8 + dx * 9) / TS), ay = Math.floor((ny + 8 + dy * 9) / TS);
      var t = m.get(ax, ay);
      if (!isWalk(t) || G.World.isTrigger(t)) {
        e.sign = -e.sign;
      } else {
        e.px = nx; e.py = ny;
        e.x = Math.floor((e.px + 8) / TS); e.y = Math.floor((e.py + 8) / TS);
      }
      e.dir = e.axis === 'x' ? (e.sign > 0 ? 'right' : 'left') : (e.sign > 0 ? 'down' : 'up');
    });
  }

  function updateVolcano(dt) {
    if (mapId !== 'volcano') { blobs.length = 0; return; }
    var v = map().volcano;
    if (Math.random() < dt * 9) {
      blobs.push({
        x: (v.x + v.w / 2) * TS + (Math.random() - 0.5) * 30, y: v.y * TS + 20,
        vx: (Math.random() - 0.5) * 70, vy: -70 - Math.random() * 80, t: 0,
        mallow: Math.random() < 0.35
      });
    }
    blobs = blobs.filter(function (b) {
      b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 150 * dt;
      return b.t < 1.5;
    });
  }

  // ---- collision and walking (same feel as Ashland the Game) --------------
  function solidAt(px, py) {
    var m = map();
    var tx = Math.floor(px / TS), ty = Math.floor(py / TS);
    var t = m.get(tx, ty);
    if (!isWalk(t)) return t || 'void';
    var list = G.World.ents[mapId] || [];
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (!e.solid || !visible(e)) continue;
      if (px >= e.px && px < e.px + TS && py >= e.py && py < e.py + TS) return 'npc';
    }
    return null;
  }
  function boxBlocked(x, y) {
    var pts = [[x + 2, y + 7], [x + 13, y + 7], [x + 2, y + 15], [x + 13, y + 15]];
    for (var i = 0; i < pts.length; i++) {
      var s = solidAt(pts[i][0], pts[i][1]);
      if (s) return s;
    }
    return null;
  }
  function findNudge(test) {
    for (var off = 1; off <= 7; off++) {
      if (!test(off)) return off;
      if (!test(-off)) return -off;
    }
    return null;
  }

  function movePlayer(dt) {
    var held = G.Input.held;
    var speed = (held.run ? 150 : 92) * dt;   // the player: full speed
    var dx = 0, dy = 0;
    if (held.left) { dx = -1; player.dir = 'left'; }
    else if (held.right) { dx = 1; player.dir = 'right'; }
    if (held.up) { dy = -1; if (!dx) player.dir = 'up'; }
    else if (held.down) { dy = 1; if (!dx) player.dir = 'down'; }
    if (dx || dy) autoWalk = null;          // the arrow keys always win
    else if (autoWalk) { updateAutoWalk(dt); return; }
    player.moving = !!(dx || dy);
    if (!player.moving) { player.anim = 0; return; }
    player.anim += dt * (held.run ? 11 : 7);
    if (dx && dy) { dx *= 0.72; dy *= 0.72; }

    if (dx) {
      var nx = player.x + dx * speed;
      var bx = boxBlocked(nx, player.y);
      if (bx) {
        var ny0 = findNudge(function (off) { return boxBlocked(nx, player.y + off); });
        if (ny0 !== null) player.y += Math.sign(ny0) * Math.min(Math.abs(ny0), speed);
        else bump(bx);
      } else player.x = nx;
    }
    if (dy && !transition && !dlg) {
      var ny = player.y + dy * speed;
      var by = boxBlocked(player.x, ny);
      if (by) {
        var nx0 = findNudge(function (off) { return boxBlocked(player.x + off, ny); });
        if (nx0 !== null) player.x += Math.sign(nx0) * Math.min(Math.abs(nx0), speed);
        else bump(by);
      } else player.y = ny;
    }
    if (!transition && !dlg) checkTriggers();
  }

  function playerTile() {
    return { x: Math.floor((player.x + 8) / TS), y: Math.floor((player.y + 11) / TS) };
  }

  function bump(t) {
    if (bumpCool > 0 || dlg || transition) return;
    if (t === 'purple') {
      bumpCool = 1.5;
      var pt = playerTile();
      var nearFront = false;
      Object.keys(G.World.frontKeys).forEach(function (k) {
        var xy = k.split(',');
        if (Math.abs(xy[0] - pt.x) <= 2 && Math.abs(xy[1] - pt.y) <= 2) nearFront = true;
      });
      if (nearFront && mapId === 'middle') {
        var sp = G.Maps.all.volcano.spawn;
        warpTo('volcano', sp.x, sp.y, 'down', 'MOUNT COCOA', 'door');
      } else {
        G.Audio.sfx('locked');
        say(null, ['These doors are snowed shut! The way out to MOUNT COCOA is through the FRONT DOORS on the middle floor.']);
      }
    } else if (t === 'schooldoor') {
      bumpCool = 1.5;
      var b = G.World.backIn;
      warpTo('middle', b.x, b.y, 'up', 'MIDDLE FLOOR', 'door');
    } else if (t === 'gdoor') {
      bumpCool = 1.5;
      giantDoor();
    } else if (t === 'sign') {
      bumpCool = 2;
      readSign();
    }
  }

  function readSign() {
    say(null, ['MOUNT COCOA: the only volcano in the world that erupts HOT COCOA. (Watch out for flying marshmallows.)', 'The GIANT DOOR is on the far side of the mountain. Follow the path around.']);
  }

  // ---- doors and stairs ---------------------------------------------------
  function checkTriggers() {
    var m = map();
    var pt = playerTile();
    var key = pt.x + ',' + pt.y;
    var door = m.doors && m.doors[key];
    var st = m.stairs && m.stairs[key];
    if (!door && !st) { lastTrigger = null; return; }
    if (key === lastTrigger) return;
    lastTrigger = key;
    if (door) enterRoom(door.roomId, door.exitIndex);
    else if (st.passTo) warpTo(mapId, st.passTo.x, st.passTo.y, player.dir, m.name, 'door');
    else if (st.goRoom) goCustomDoor(st.goRoom, st.pairIndex);
    else if (st.exit) leaveRoom(st.roomId, st.exitIndex);
    else if (st.options) takeStairs(st);
  }

  function rememberReturn() {
    var pt = playerTile();
    returnPoint = { map: mapId, x: pt.x, y: pt.y };
  }
  function goCustomDoor(targetId, pairIndex) {
    if (targetId === '_back') {
      var rp = returnPoint || { map: 'middle', x: G.Maps.all.middle.spawn.x, y: G.Maps.all.middle.spawn.y };
      warpTo(rp.map, rp.x, rp.y, 'down', G.Maps.all[rp.map].name, 'door');
      return;
    }
    var tm = G.Maps.all[targetId];
    if (!tm) return;
    if (tm.isHall) {
      rememberReturn();
      warpTo(targetId, tm.spawn.x, tm.spawn.y, tm.spawn.dir, tm.name, 'door');
    } else {
      enterRoom(targetId, pairIndex || 0);
    }
  }
  function enterRoom(roomId, exitIndex) {
    if (roomId === 'm-eagles') {
      if (bumpCool <= 0) {
        bumpCool = 2;
        G.Audio.sfx('locked');
        say(null, ["That's the bookkeeper's office. Students aren't allowed in there, even on a snow day!"]);
      }
      return;
    }
    var entry = G.Maps.entries[roomId + ':' + exitIndex] || G.Maps.entries[roomId + ':0'];
    if (!entry) return;
    rememberReturn();
    warpTo(entry.map, entry.x, entry.y, entry.dir, G.Maps.all[roomId].name, 'door');
  }
  function leaveRoom(roomId, exitIndex) {
    var R = G.Maps.returns;
    var ret = R[roomId + ':' + exitIndex] || R[roomId + ':0'];
    if (!ret) {
      var any = Object.keys(R).filter(function (k) { return k.indexOf(roomId + ':') === 0; })[0];
      if (any) ret = R[any];
    }
    if (!ret && returnPoint && returnPoint.map !== mapId) ret = returnPoint;
    if (!ret) { var sp = G.Maps.all.middle.spawn; ret = { map: 'middle', x: sp.x, y: sp.y, dir: sp.dir }; }
    warpTo(ret.map, ret.x, ret.y, ret.dir || 'down', G.Maps.all[ret.map].name, 'door');
  }
  function takeStairs(st) {
    G.Audio.sfx('door');
    var choices = st.options.map(function (o) {
      return { label: o.label, cb: function () { warpTo(o.map, o.x, o.y, o.dir, o.label, 'stairs'); } };
    });
    choices.push({ label: 'STAY HERE', cb: function () {} });
    say(null, ['You push open the heavy stairwell doors. Where do you want to go?'], null, choices);
  }

  function findOpenNear(tx, ty) {
    var m = map(), queue = [[tx, ty]], seen = {}, best = null;
    while (queue.length) {
      var c = queue.shift();
      var k = c[0] + ',' + c[1];
      if (seen[k] || c[0] < 0 || c[1] < 0 || c[0] >= m.w || c[1] >= m.h) continue;
      seen[k] = 1;
      if (Math.abs(c[0] - tx) > 25 || Math.abs(c[1] - ty) > 25) continue;
      if (!boxBlocked(c[0] * TS, c[1] * TS)) {
        if (!G.World.isTrigger(m.get(c[0], c[1]))) return { x: c[0], y: c[1] };
        if (!best) best = { x: c[0], y: c[1] };
      }
      queue.push([c[0] + 1, c[1]], [c[0] - 1, c[1]], [c[0], c[1] + 1], [c[0], c[1] - 1]);
    }
    return best;
  }

  function warpTo(id, tx, ty, dir, bannerText, sfxName) {
    G.Audio.sfx(sfxName || 'door');
    autoWalk = null;
    santa = null;
    wallSay = null;
    transition = {
      phase: 'out', t: 0,
      onMid: function () {
        mapId = id;
        player.x = tx * TS; player.y = ty * TS;
        player.dir = dir || 'down';
        player.anim = 0;
        if (boxBlocked(player.x, player.y)) {
          var safe = findOpenNear(tx, ty);
          if (safe) { player.x = safe.x * TS; player.y = safe.y * TS; }
        }
        var pt = playerTile();
        lastTrigger = pt.x + ',' + pt.y;
        showBanner(bannerText);
        G.Audio.music(id === 'volcano' ? 'volcano' : 'school');
      }
    };
  }
  function showBanner(t) { if (t) banner = { text: t, t: 2.4 }; }

  // ---- aura! --------------------------------------------------------------
  function addAura(n, why) {
    var before = S.aura;
    S.aura = Math.min(MAX_AURA, S.aura + n);
    G.Audio.sfx('aura');
    floats.push({ text: '+' + n + ' AURA', x: player.x + 8, y: player.y - 14, t: 0, color: '#ffe36a' });
    if (why) floats.push({ text: why, x: player.x + 8, y: player.y - 26, t: 0, color: '#ffffff' });
    burstWorld(player.x + 8, player.y, 10);
    if (before < MAX_AURA && S.aura >= MAX_AURA) {
      G.Audio.sfx('fanfare');
      showBanner('MAXIMUM AURA! GO TELL MRS. WALKER!');
    }
    save();
  }
  function burstWorld(x, y, n) {
    var cam = cameraPos();
    burst(x - cam.x, y - cam.y, n);
  }
  function burst(x, y, n, rainbow) {
    var cols = rainbow ? ['#ff5a7a', '#ffe36a', '#7be36a', '#7fd4ff', '#d77bff'] : ['#ffe36a', '#ffffff', '#d77bff'];
    for (var i = 0; i < n; i++) {
      sparks.push({
        x: x, y: y, vx: (Math.random() - 0.5) * 90, vy: -30 - Math.random() * 70, t: 0,
        life: 0.5 + Math.random() * 0.6, color: cols[Math.floor(Math.random() * cols.length)]
      });
    }
  }

  function checkPickups() {
    var cx = player.x + 8, cy = player.y + 11;
    (G.World.ents[mapId] || []).forEach(function (e) {
      if ((e.kind !== 'bulb' && e.kind !== 'hidden') || S.found[e.id]) return;
      if (Math.abs(e.px + 8 - cx) > 11 || Math.abs(e.py + 8 - cy) > 11) return;
      S.found[e.id] = 1;
      if (e.kind === 'bulb') {
        G.Audio.sfx('bulb');
        var n = count('bulb');
        addAura(15, 'LIGHT BULB ' + n + '/' + G.World.BULB_TOTAL);
        if (n >= G.World.BULB_TOTAL) say('COMET', ['You found EVERY light bulb! Look at those hallways glow!']);
      } else {
        G.Audio.sfx('secret');
        if (e.what === 'mitten') {
          S.power++;
          addAura(15, 'HIDDEN ITEM!');
          say(null, ['You found a hidden POWER MITTEN!', 'Your snowballs now count for MORE. Snowball power: ' + S.power + '!']);
        } else {
          S.warmth++;
          addAura(15, 'HIDDEN ITEM!');
          say(null, ['You found a hidden COCOA MUG!', 'You can stay warm longer in snowball battles. Warmth: ' + S.warmth + '!']);
        }
      }
    });
  }

  // ---- talking ------------------------------------------------------------
  function wrap(s, max) {
    var words = s.split(' '), lines = [], cur = '';
    words.forEach(function (w) {
      if ((cur + ' ' + w).trim().length > max) { lines.push(cur); cur = w; }
      else cur = (cur + ' ' + w).trim();
    });
    if (cur) lines.push(cur);
    return lines;
  }
  // say(name, [lines], onDone, choices). Long lines turn into extra pages.
  function say(name, lines, onDone, choices, ent) {
    var pages = [];
    lines.forEach(function (l) {
      var w = wrap(l, 35);
      for (var i = 0; i < w.length; i += 3) pages.push(w.slice(i, i + 3));
    });
    autoWalk = null;
    dlg = { name: name, pages: pages, i: 0, shown: 0, onDone: onDone, choices: choices, sel: 0, ent: ent };
    G.Input.clearEdges();
  }
  // several people talking in a row: [[name, [lines]], ...]
  function chain(parts, onDone) {
    var i = 0;
    (function next() {
      if (i >= parts.length) { if (onDone) onDone(); return; }
      var p = parts[i++];
      say(p[0], p[1], next);
    })();
  }

  function updateDialogue(dt) {
    var page = dlg.pages[dlg.i];
    var total = page.join(' ').length;
    var was = Math.floor(dlg.shown);
    dlg.shown = Math.min(total, dlg.shown + dt * 70);
    if (Math.floor(dlg.shown) > was && Math.floor(dlg.shown) % 3 === 0) G.Audio.sfx('blip');
    var last = dlg.i === dlg.pages.length - 1;
    var full = dlg.shown >= total;
    if (last && full && dlg.choices) {
      if (G.Input.consumeDir('up')) { dlg.sel = (dlg.sel + dlg.choices.length - 1) % dlg.choices.length; G.Audio.sfx('blip'); }
      if (G.Input.consumeDir('down')) { dlg.sel = (dlg.sel + 1) % dlg.choices.length; G.Audio.sfx('blip'); }
    }
    if (!G.Input.consumeAction()) return;
    if (!full) { dlg.shown = total; return; }
    if (!last) { dlg.i++; dlg.shown = 0; return; }
    var d = dlg;
    dlg = null;
    G.Input.clearEdges();
    if (d.choices) d.choices[d.sel].cb();
    else if (d.onDone) d.onDone();
  }

  function drawDialogue() {
    var bx = 4, by = 172, bw = SW - 8, bh = 64;
    panel(ctx, bx, by, bw, bh);
    if (dlg.name) {
      var nw = dlg.name.length * 8 + 12;
      panel(ctx, bx + 6, by - 13, nw, 16);
      text(ctx, dlg.name, bx + 12, by - 9, 8, '#ffe36a', 'left');
    }
    var page = dlg.pages[dlg.i];
    var left = Math.floor(dlg.shown);
    for (var i = 0; i < page.length; i++) {
      var s = page[i].slice(0, Math.max(0, left));
      left -= page[i].length + 1;
      text(ctx, s, bx + 12, by + 11 + i * 15, 8, '#ffffff', 'left');
    }
    var total = page.join(' ').length;
    var last = dlg.i === dlg.pages.length - 1;
    if (dlg.shown >= total) {
      if (last && dlg.choices) {
        var w = 0;
        dlg.choices.forEach(function (c) { w = Math.max(w, c.label.length); });
        var cw = w * 8 + 34, ch = dlg.choices.length * 15 + 12;
        var cx = SW - cw - 8, cy = by - ch - 4;
        dlg.box = { x: cx, y: cy, w: cw, h: ch };
        panel(ctx, cx, cy, cw, ch);
        dlg.choices.forEach(function (c, ci) {
          if (ci === dlg.sel) text(ctx, '>', cx + 9, cy + 9 + ci * 15, 8, '#ffe36a', 'left');
          text(ctx, c.label, cx + 22, cy + 9 + ci * 15, 8, ci === dlg.sel ? '#ffe36a' : '#ffffff', 'left');
        });
      } else if (Math.floor(clock * 3) % 2) {
        text(ctx, 'v', bx + bw - 14, by + bh - 14, 8, '#7fd4ff', 'left');
      }
    }
  }

  // ---- who says what ------------------------------------------------------
  function cometIntro() {
    say('COMET', [
      "Hey! I'm COMET, the silver hedgehog. Welcome to ASHLAND AURA FARMING!",
      'A blizzard froze the whole school. ELVES moved in. And now there is AURA hiding everywhere!',
      'See the AURA METER on the right? Your job is to fill it ALL the way up.',
      'Win battles, find cats, grab light bulbs... it ALL gives you aura. And you can never lose. Ever.',
      'When the meter hits MAXIMUM, go tell MRS. WALKER. Her office is at the far left end of this floor.',
      'Talk to me any time you want a hint. Now go farm that aura!'
    ]);
  }

  // every task that is still open: {short: for the side panel, long: Comet's hint}
  function openTasks() {
    var W = G.World, out = [];
    function firstOpen(prefix) {
      var hit = null;
      Object.keys(W.ents).forEach(function (mid) {
        W.ents[mid].forEach(function (e) { if (!hit && e.id.indexOf(prefix) === 0 && !S.found[e.id]) hit = e; });
      });
      return hit ? hit.id : null;
    }
    function where(prefix) {
      var id = firstOpen(prefix), hit = id && W.find(id);
      return hit ? W.placeName(hit.map) : null;
    }
    if (S.aura >= MAX_AURA && !S.flags.ended) {
      return [{ target: 'walker', short: 'MAX AURA! GO TELL MRS. WALKER!', long: ['Your aura is at MAXIMUM! Go tell MRS. WALKER! Her office is at the far left end of the MIDDLE FLOOR.'] }];
    }
    if (!S.flags.metDill) out.push({ target: 'dill', short: 'FIND THE ELVES IN THE GYM', long: ['ELVES took over the GYM! Take any stairs to the LOWER FLOOR.', 'An elf named DILL has a GOLDEN PICKLE down there. You are going to want that pickle.'] });
    else if (!S.flags.cartwheel) out.push({ target: 'twirl', short: 'BEAT TWIRL AT CARTWHEELS', long: ['TWIRL THE ELF is in the GYM on the LOWER FLOOR. Beat her in a CARTWHEEL BATTLE!'] });
    else if (!S.flags.pickle) out.push({ target: 'dill', short: 'WIN THE SNOWBALL BATTLE', long: ['Talk to DILL in the GYM. Beat his SNOWBALL SQUAD and the GOLDEN PICKLE is yours!'] });
    else if (!S.flags.boss) out.push({ target: 'gdoor', short: 'OPEN THE GIANT DOOR', long: ['You have the PICKLE! Go out the FRONT DOORS (the purple doors right here by me) to MOUNT COCOA.', 'The GIANT DOOR is on the far side of the volcano. The pickle is the key!'] });
    if (!S.flags.lifting) out.push({ target: 'jerry', short: 'LIFT WITH JERRY III (ROOM 217)', long: ['JERRY THE THIRD is in ROOM 217 on the TOP FLOOR. He wants a WEIGHT LIFTING BATTLE!'] });
    if (!S.flags.sweets) out.push({ target: 'sus', short: 'FIND SUS GUY IN THE CAFETERIA', long: ['The SUPER ULTIMATE SWEETS GUY is in the CAFETERIA on this floor. Go catch some sweets!'] });
    if (!S.flags.catQuest) out.push({ target: 'whiskers', short: 'VISIT THE LIBRARY', long: ['WHISKERS the elf is in the LIBRARY on the TOP FLOOR. She lost something... six somethings.'] });
    else if (count('cat') < W.CAT_TOTAL) out.push({ target: firstOpen('cat'), short: 'FIND THE CATS ' + count('cat') + '/' + W.CAT_TOTAL, long: ['My nose says there is a CAT hiding in ' + where('cat') + '!'] });
    else if (!S.flags.catBonus) out.push({ target: 'whiskers', short: 'TELL WHISKERS YOU FOUND THEM', long: ['You found all six cats! Go tell WHISKERS in the LIBRARY.'] });
    if (count('bulb') < W.BULB_TOTAL) out.push({ target: firstOpen('bulb'), short: 'LIGHT BULBS ' + count('bulb') + '/' + W.BULB_TOTAL, long: ['I spotted a LIGHT BULB in ' + where('bulb') + '. Just walk over it to grab it!'] });
    if (count('skater') < W.SKATER_TOTAL) out.push({ target: firstOpen('skater'), short: 'TALK TO SKATERS ' + count('skater') + '/' + W.SKATER_TOTAL, long: ['Go talk to the SKATERS zooming around! Each one shares some aura. There are ' + W.SKATER_TOTAL + ' of them.'] });
    if (count('hidden') < W.HIDDEN_TOTAL) out.push({ target: firstOpen('hidden'), short: 'HIDDEN ITEMS ' + count('hidden') + '/' + W.HIDDEN_TOTAL, long: ['There is a HIDDEN ITEM somewhere in ' + where('hidden') + '. Look for a tiny sparkle on the floor!'] });
    if (!out.length) out.push({ short: 'PLAY BATTLES AGAIN FOR AURA', long: ['You found everything! Play any battle again for a little more aura.'] });
    return out;
  }

  function talkComet() {
    var tasks = openTasks();
    var t = tasks[hintIdx % tasks.length];
    hintIdx++;
    var lines = t.long.slice();
    if (S.oops > 0 && !S.flags.frenzy && hintIdx % 3 === 0) lines.push('Psst. If you wipe out enough times in battles, something FUN happens. Just saying.');
    say('COMET', lines);
  }

  // run a battle; first win pays `first`, every win after pays `again`
  function playGame(name, flag, first, again, label, after) {
    state = 'game';
    G.Audio.music(name === 'boss' ? 'battle' : name === 'sweets' ? 'party' : 'battle');
    game = G.Games.start(name, { frames: playerFrames, power: S.power, warmth: S.warmth }, function (r) {
      game = null;
      state = 'play';
      G.Audio.music(mapId === 'volcano' ? 'volcano' : 'school');
      G.Input.clearEdges();
      S.oops += r.oops || 0;
      var pay;
      if (name === 'frenzy') pay = Math.max(5, Math.min(60, r.score * 5));
      else pay = S.flags[flag] ? again : first;
      var wasFirst = !S.flags[flag];
      if (flag) S.flags[flag] = true;
      addAura(pay, label);
      var finish = function () {
        // "if you lose enough, you get to throw snowballs at elves"
        if (S.oops >= 3 && !S.flags.frenzy) {
          S.flags.frenzy = true;
          save();
          say('COMET', ['Whoa, you wiped out a few times out there. You know what that means?', 'SNOWBALL FRENZY! The elves line up and you get FREE THROWS. They can not throw back!'], function () {
            playGame('frenzy', null, 0, 0, 'SNOWBALL FRENZY!', function () {
              say('COMET', ['Want to do that again? FLURRY THE ELF is in the GYM now. Talk to him any time!']);
            });
          });
        }
      };
      if (after) after(wasFirst, finish); else finish();
    });
  }

  function replayMenu(name, who, line, start) {
    say(who, [line], null, [
      { label: 'PLAY AGAIN', cb: start },
      { label: 'NOT NOW', cb: function () {} }
    ]);
  }

  function talk(e) {
    var W = G.World;
    if (e.dir !== undefined && e.kind !== 'cat' && e.kind !== 'comet' && e.kind !== 'skater') {
      e.dir = { up: 'down', down: 'up', left: 'right', right: 'left' }[player.dir];
    }
    G.Audio.sfx('blip');
    switch (e.kind) {
      case 'comet': talkComet(); break;

      case 'walker':
        if (S.flags.ended) {
          say('MRS. WALKER', ['There is our official AURA FARMER! Your time was ' + fmtTime(S.time) + '.', 'Keep exploring. I hear there is always more aura out there!']);
        } else if (S.aura >= MAX_AURA) {
          say('MRS. WALKER', [
            'Well, hello there!',
            'Wait a second... what is that GLOW?',
            'Your AURA METER is at MAXIMUM! I have never seen anything like it!',
            'You won every battle with a smile and spread good vibes all over this school.',
            'I hereby declare you the official AURA FARMER of ASHLAND ELEMENTARY!'
          ], function () {
            S.flags.ended = true;
            save();
            state = 'ending';
            endT = 0;
            endPhase = 'show';
            initials = ['A', 'A', 'A']; initCur = 0; initMsg = '';
            G.Audio.music('party');
            G.Audio.sfx('fanfare');
          });
        } else {
          say('MRS. WALKER', [
            'Hello! I hear you are farming AURA today. What a great snow day project!',
            'Your meter is at ' + Math.floor(S.aura / MAX_AURA * 100) + ' percent. Come back and tell me when it reaches MAXIMUM!'
          ]);
        }
        break;

      case 'piercey':
        if (!S.flags.metPiercey) {
          S.flags.metPiercey = true;
          say('MR. PIERCEY', [
            'Hey, you made it to ROOM 217! Welcome to my classroom.',
            'Did you know my class came up with this WHOLE game? The pickle, the volcano, the Giant Elf... all of it.',
            'I am very proud of them. That kind of teamwork has serious aura.',
            'Here, have some aura from me. Now go fill that meter!'
          ], function () { addAura(25, 'TEACHER BONUS!'); });
        } else {
          say('MR. PIERCEY', [[
            S.flags.lifting ? 'You out-lifted JERRY THE THIRD in MY room? I saw the whole thing. Amazing!' : 'JERRY THE THIRD keeps asking for a WEIGHT LIFTING BATTLE. Think you can take him?',
            'Remember: you can never lose in this game. So try everything!',
            'If you get stuck, go ask COMET. That hedgehog knows everything.'
          ][hintIdx++ % 3]]);
        }
        break;

      case 'sus':
        var sweets = function () {
          playGame('sweets', 'sweets', 100, 20, 'RAINING SWEETS!', function (first, fin) {
            say('SUS GUY', first
              ? ['SWEET catch! Get it? SWEET?', 'Fun fact: when it rains sweets in a snowball battle, catching them charges up your SUPER SONIC SNOWBALLS.']
              : ['Still raining. Still delicious.'], fin);
          });
        };
        if (!S.flags.sweets) {
          say('SUS GUY', ['I am the SUPER ULTIMATE SWEETS GUY! You can call me SUS GUY.', 'My super power? I make it RAIN SWEETS. Candy. Donuts. Cupcakes. From the sky!', 'Grab a basket and catch as many as you can!'], sweets);
        } else replayMenu('sweets', 'SUS GUY', 'Want me to make it rain sweets again?', sweets);
        break;

      case 'jerry':
        var lift = function () {
          playGame('lifting', 'lifting', 100, 20, 'WEIGHT LIFTING!', function (first, fin) {
            say('JERRY III', first
              ? ['WHOA. You out-lifted ME? JERRY THE THIRD?', 'My dad, Jerry the Second, is never going to believe this. Respect. Take some aura.']
              : ['Again?! You have got to show me your workout.'], fin);
          });
        };
        if (!S.flags.lifting) {
          say('JERRY III', ["Name's JERRY. JERRY THE THIRD.", 'I lift candy cane barbells with GIANT GUMDROPS on them. Nobody in this school can out-lift me.', '...You think YOU can? Okay. WEIGHT LIFTING BATTLE. Right now!'], lift);
        } else replayMenu('lifting', 'JERRY III', 'Ready for a rematch? I have been practicing.', lift);
        break;

      case 'cat':
        S.found[e.id] = 1;
        G.Audio.sfx('meow');
        var nc = count('cat');
        addAura(25, 'CAT ' + nc + '/' + W.CAT_TOTAL);
        say(e.name, ['Meow!'], function () {
          say(null, ['You found ' + e.name + ' the cat! (' + nc + ' of ' + W.CAT_TOTAL + ')',
            nc >= W.CAT_TOTAL ? 'That is ALL of them! Go tell WHISKERS in the LIBRARY.' : e.name + ' trots off to the library to wait for the others.']);
        });
        break;

      case 'skater':
        if (!S.found[e.id]) {
          S.found[e.id] = 1;
          e.trick = 1.2;
          G.Audio.sfx('good');
          addAura(15, 'SKATER ' + count('skater') + '/' + W.SKATER_TOTAL);
          say('SKATER', ['Check out this spin! WHOOSH!', 'Your aura is looking good. Here, have some of mine!'], null, null, e);
        } else {
          say('SKATER', [['The hallways are the best skating rink EVER.', 'Can not stop. Will not stop. Okay, I stopped.', 'Watch out for the dark blue ice. So slick!'][e.look % 3]], null, null, e);
        }
        break;

      case 'richards':
        replayMenu('boss', 'MR. RICHARDS', 'Ha! That snowball showdown was the best. Want a rematch? I will eat another Super Ultimate Sweet.', bossFight);
        break;

      case 'elf': talkElf(e); break;
    }
  }

  function talkElf(e) {
    var W = G.World;
    if (e.role === 'chat') return say('ELF', e.lines);
    if (e.role === 'squad') {
      return say('SNOWBALL SQUAD', [S.flags.pickle ? 'Good game! You throw FAST.' : 'We are the SNOWBALL SQUAD. We guard the pickle. With snowballs.']);
    }
    if (e.role === 'whiskers') {
      var nc = count('cat');
      if (!S.flags.catQuest) {
        S.flags.catQuest = true;
        save();
        return say('WHISKERS', ["Oh no, oh no. I am WHISKERS, the cat-sitter elf. And I lost ALL SIX of my cats!", 'Snowball, Peppermint, Cocoa, Frosty, Mittens and Jingle. They are hiding in rooms all over the school.', 'If you find one, just walk up and say hi. Every cat is worth 25 AURA!']);
      }
      if (nc >= W.CAT_TOTAL && !S.flags.catBonus) {
        S.flags.catBonus = true;
        addAura(50, 'ALL CATS FOUND!');
        return say('WHISKERS', ['You found ALL SIX! Snowball, Peppermint, Cocoa, Frosty, Mittens AND Jingle!', 'You are officially a cat hero. Here is a big bonus!']);
      }
      if (S.flags.catBonus) return say('WHISKERS', ['All six cats are napping in a sunbeam. Thank you again!']);
      return say('WHISKERS', ['You found ' + nc + ' of my ' + W.CAT_TOTAL + ' cats so far. Keep looking in the classrooms!', 'COMET has a very good nose. Ask him for a hint!']);
    }
    if (e.role === 'twirl') {
      var cw = function () {
        playGame('cartwheel', 'cartwheel', 100, 20, 'CARTWHEEL BATTLE!', function (first, fin) {
          say('TWIRL THE ELF', first
            ? ['The... room... is... spinning...', 'Okay, you win! You are the CARTWHEEL CHAMPION. Go tell DILL he has to let you fight the SNOWBALL SQUAD.']
            : ['So... dizzy... again...'], fin);
        });
      };
      if (!S.flags.metDill) return say('TWIRL THE ELF', ['Wheee! I am TWIRL. I do cartwheels ALL day.', 'Looking for the GOLDEN PICKLE? Talk to DILL first. He is the one in the green hat.']);
      if (!S.flags.cartwheel) return say('TWIRL THE ELF', ['So YOU want the pickle. Then you have to get past ME first.', 'CARTWHEEL BATTLE! Nobody cartwheels better than an elf!'], cw);
      return replayMenu('cartwheel', 'TWIRL THE ELF', 'Want another CARTWHEEL BATTLE? I think I can beat you this time!', cw);
    }
    if (e.role === 'pickle') {
      var sb = function () {
        playGame('snowball', 'snowballWin', 100, 20, 'SNOWBALL BATTLE!', function (first, fin) {
          if (!S.flags.pickle) {
            S.flags.pickle = true;
            say(null, ['The whole SNOWBALL SQUAD is rolling in the snow, laughing.', 'DILL is laughing so hard he drops the pickle. You grab it!'], function () {
              G.Audio.sfx('secret');
              addAura(50, 'GOLDEN PICKLE!');
              chain([
                [null, ['YOU STOLE THE GOLDEN PICKLE!']],
                ['DILL THE ELF', ['Hey! My pickle!', '...Okay, that was pretty slick. You earned it. Keep it.', 'I hear it opens the GIANT DOOR on MOUNT COCOA. Go out the FRONT DOORS on the middle floor.']]
              ], fin);
            });
          } else {
            say('DILL THE ELF', ['Good game! My squad wants a rematch any time.'], fin);
          }
        });
      };
      if (!S.flags.metDill) {
        S.flags.metDill = true;
        save();
        return say('DILL THE ELF', ['Hee hee! I am DILL. Check out my GOLDEN PICKLE. Shiny, right?', 'I found it in the cafeteria. Finders keepers!', 'You want it? Then you have to win TWO battles. First, beat TWIRL in a CARTWHEEL BATTLE. She is right over there.', 'THEN you have to get past my SNOWBALL SQUAD. Good luck!']);
      }
      if (!S.flags.cartwheel) return say('DILL THE ELF', ['No cartwheel win, no snowball battle. Go beat TWIRL first!']);
      if (!S.flags.pickle) return say('DILL THE ELF', ['You beat TWIRL?! Fine. But nobody beats my squad.', 'SNOWBALL SQUAD... GET READY!'], sb);
      return replayMenu('snowball', 'DILL THE ELF', 'Want another SNOWBALL BATTLE? The squad has been practicing.', sb);
    }
    if (e.role === 'flurry') {
      return say('FLURRY THE ELF', ['SNOWBALL FRENZY! We line up, you throw. We can not throw back. It is our favorite game!'], null, [
        { label: 'PLAY FRENZY', cb: function () { playGame('frenzy', null, 0, 0, 'SNOWBALL FRENZY!'); } },
        { label: 'NOT NOW', cb: function () {} }
      ]);
    }
  }

  // ---- the Giant Door and the Giant Elf -----------------------------------
  function bossFight() {
    playGame('boss', 'boss', 200, 20, 'GIANT ELF!', function (first, fin) {
      if (first) {
        chain([
          [null, ['The GIANT ELF laughs so hard that he shrinks... and shrinks... and shrinks...']],
          ['MR. RICHARDS', ['Ha ha ha! Whew! I am regular size again!', 'That was the best snowball showdown EVER. Thank you!', 'You have some serious AURA. Here, take a big pile of mine.']]
        ], fin);
      } else {
        say('MR. RICHARDS', ['Ha ha! You got me again. Good game!'], fin);
      }
    });
  }
  function bossIntro() {
    chain([
      ['???', ['HO HO HO! WHO OPENED MY GIANT DOOR?!']],
      ['GIANT ELF', ['IT IS I... THE GIANT ELF!', '...Okay, okay. It is me. MR. RICHARDS.', 'I ate ONE of SUS GUY\'s Super Ultimate Sweets and I grew GIANT. Now I am stuck like this!', 'The only cure is LAUGHING. Fill up my JOLLY METER with snowballs and I will shrink back down.', 'Do not hold back. SNOWBALL SHOWDOWN!']]
    ], bossFight);
  }
  function giantDoor() {
    if (S.flags.boss) {
      return say(null, ['The GIANT DOOR is wide open. It smells like hot cocoa in there.']);
    }
    if (!S.flags.pickle) {
      G.Audio.sfx('locked');
      return say(null, ['It is a GIANT DOOR. It will not budge.', 'There is a golden lock on it... with a keyhole shaped like a PICKLE.']);
    }
    if (S.flags.doorOpen) return bossIntro();
    say(null, ['You hold up the GOLDEN PICKLE. It fits the keyhole perfectly!'], function () {
      G.Audio.sfx('rumble');
      doorAnim = {
        t: 0, cb: function () {
          S.flags.doorOpen = true;
          save();
          bossIntro();
        }
      };
    });
  }
  function doorOpenAmount() {
    if (S.flags.doorOpen) return 1;
    if (doorAnim) return Math.min(1, doorAnim.t / 1.5);
    return 0;
  }

  function tryInteract() {
    var pt = playerTile();
    var d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[player.dir];
    var fx = pt.x + d[0], fy = pt.y + d[1];
    var list = G.World.ents[mapId] || [];
    var best = null, bd = 26;
    var cx = player.x + 8 + d[0] * 10, cy = player.y + 9 + d[1] * 10;
    list.forEach(function (e) {
      if (!visible(e) || e.kind === 'bulb' || e.kind === 'hidden') return;
      var dist = Math.abs(e.px + 8 - cx) + Math.abs(e.py + 8 - cy);
      if (e.x === fx && e.y === fy) dist = 0;
      if (dist < bd) { bd = dist; best = e; }
    });
    if (best) return talk(best);
    var t = map().get(fx, fy);
    if (t === 'sign') readSign();
    else if (mapId === 't-216' && DESKS[t]) santaSkeleton(fx, fy);
    else if (t === 'gdoor') giantDoor();
    else if (t === 'purple' || t === 'schooldoor') { bumpCool = 0; bump(t); }
  }

  // ---- click or tap: walk somewhere, or walk up to someone and talk -------
  function onCanvasTap(e) {
    var r = canvas.getBoundingClientRect();
    var gx = (e.clientX - r.left) / r.width * canvas.width;
    var gy = (e.clientY - r.top) / r.height * canvas.height;
    tapAt(gx, gy);
  }
  function tapAt(gx, gy) {
    // a conversation with choices: tap the one you want
    if (state === 'play' && dlg && dlg.box) {
      var b = dlg.box;
      if (gx >= b.x && gx <= b.x + b.w && gy >= b.y && gy <= b.y + b.h) {
        dlg.sel = Math.max(0, Math.min(dlg.choices.length - 1, Math.floor((gy - b.y - 5) / 15)));
        G.Input.pressAction();
        return;
      }
    }
    // picking a character: tap the one you want (tap it again to go)
    if (state === 'chars') {
      var W = SW + SIDE_W, gap = 46, x0 = W / 2 - (CHARS.length - 1) * gap / 2;
      var i = Math.round((gx - x0) / gap);
      if (gy > 80 && gy < 175 && i >= 0 && i < CHARS.length) {
        if (i === charSel) G.Input.pressAction();
        else { charSel = i; G.Audio.sfx('blip'); }
        return;
      }
    }
    // title screen: tap a menu line
    if (state === 'title') {
      var opts = titleOptions();
      var row = Math.floor((gy - 165) / 15);
      if (row >= 0 && row < opts.length) titleSel = row;
      G.Input.pressAction();
      return;
    }
    // the leaderboard's page buttons
    if ((state === 'board' || (state === 'ending' && endPhase === 'board')) && boardTapButtons(gx, gy)) return;
    // anywhere else that is not walking around, a tap is the GO button
    if (state !== 'play' || dlg || transition || doorAnim) { G.Input.pressAction(); return; }
    if (gx >= SW) return;   // the aura panel
    var cam = cameraPos();
    clickToWalk(gx + cam.x, gy + cam.y);
  }

  function clickToWalk(wx, wy) {
    var m = map();
    // a character under the click? (a generous box around the sprite)
    var who = null;
    (G.World.ents[mapId] || []).forEach(function (e) {
      if (!visible(e) || e.kind === 'bulb' || e.kind === 'hidden') return;
      if (wx >= e.px - 3 && wx <= e.px + 19 && wy >= e.py - 18 && wy <= e.py + 18) who = e;
    });
    if (who) { startAutoWalk({ kind: 'ent', ent: who }); return; }
    var tx = Math.floor(wx / TS), ty = Math.floor(wy / TS);
    if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h) return;
    var t = m.get(tx, ty);
    if (WALLS[t]) { wallJoke(tx, ty); return; }
    if (mapId === 't-216' && DESKS[t]) { santaSkeleton(tx, ty); return; }
    var trigger = (m.doors && m.doors[tx + ',' + ty]) || (m.stairs && m.stairs[tx + ',' + ty]);
    if (isWalk(t) && !trigger && !G.World.isTrigger(t)) {
      startAutoWalk({ kind: 'tile', x: tx, y: ty, onto: true });
    } else if (isWalk(t)) {
      startAutoWalk({ kind: 'tile', x: tx, y: ty, onto: true, goal: true });   // a door: walk in
    } else if (t === 'gdoor' || t === 'vrock') {
      // the volcano: head for the Giant Door
      var gd = m.gdoor;
      startAutoWalk({ kind: 'tile', x: gd.x + 1, y: gd.y + gd.h - 1, interact: true });
    } else {
      startAutoWalk({ kind: 'tile', x: tx, y: ty, interact: true });   // a sign, the front doors...
    }
  }

  // shortest route over open tiles; doors and stairs only as the goal itself
  function findWalkPath(m, tx, ty, adjacent, goalIsTrigger, skipEnt) {
    var solid = {};
    (G.World.ents[mapId] || []).forEach(function (e) {
      if (e.solid && visible(e) && e !== skipEnt) solid[e.x + ',' + e.y] = 1;
    });
    function open(x, y) {
      if (x < 0 || y < 0 || x >= m.w || y >= m.h) return false;
      var t = m.get(x, y);
      if (!isWalk(t) || G.World.isTrigger(t)) return false;
      if ((m.doors && m.doors[x + ',' + y]) || (m.stairs && m.stairs[x + ',' + y])) return false;
      return !solid[x + ',' + y];
    }
    var goals = {};
    if (adjacent) {
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        if (open(tx + d[0], ty + d[1])) goals[(tx + d[0]) + ',' + (ty + d[1])] = true;
      });
    } else {
      if (!goalIsTrigger && !open(tx, ty)) return null;
      goals[tx + ',' + ty] = true;
    }
    if (!Object.keys(goals).length) return null;
    var s = playerTile();
    if (goals[s.x + ',' + s.y]) return [];
    var q = [[s.x, s.y]], from = {};
    from[s.x + ',' + s.y] = null;
    while (q.length) {
      var cur = q.shift();
      var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (var i = 0; i < dirs.length; i++) {
        var nx = cur[0] + dirs[i][0], ny = cur[1] + dirs[i][1];
        var key = nx + ',' + ny;
        if (from[key] !== undefined) continue;
        var isGoal = goals[key];
        if (!isGoal && !open(nx, ny)) continue;
        from[key] = cur;
        if (isGoal) {
          var path = [[nx, ny]], b = cur;
          while (b && from[b[0] + ',' + b[1]] !== null) { path.unshift(b); b = from[b[0] + ',' + b[1]]; }
          return path;
        }
        q.push([nx, ny]);
      }
    }
    return null;
  }

  function startAutoWalk(target) {
    var m = map();
    var path = target.kind === 'ent'
      ? findWalkPath(m, target.ent.x, target.ent.y, true, false, target.ent)
      : findWalkPath(m, target.x, target.y, !target.onto, target.goal);
    if (!path) { autoWalk = null; return; }
    autoWalk = { path: path, i: 0, target: target };
    if (!path.length) arriveAutoWalk();
  }

  function arriveAutoWalk() {
    var t = autoWalk.target;
    autoWalk = null;
    var p = playerTile();
    function face(tx, ty) {
      var ddx = tx - p.x, ddy = ty - p.y;
      if ((ddx === 0) === (ddy === 0) || Math.abs(ddx) + Math.abs(ddy) > 2) return false;
      player.dir = ddx > 0 ? 'right' : ddx < 0 ? 'left' : ddy > 0 ? 'down' : 'up';
      return true;
    }
    if (t.kind === 'ent') {
      var e = t.ent;
      if (face(e.x, e.y)) talk(e);
      else if ((t.tries || 0) < 4) startAutoWalk({ kind: 'ent', ent: e, tries: (t.tries || 0) + 1 });   // a skater glided off: chase
    } else if (t.interact) {
      if (face(t.x, t.y)) tryInteract();
    }
  }

  function updateAutoWalk(dt) {
    var speed = (G.Input.held.run ? 150 : 92) * dt;
    var wp = autoWalk.path[autoWalk.i];
    var gx = wp[0] * TS, gy = wp[1] * TS - 3;   // feet centered on the tile
    var moved = false;
    var ddx = gx - player.x, ddy = gy - player.y;
    if (Math.abs(ddx) > 0.5) {
      var sx = Math.sign(ddx) * Math.min(speed, Math.abs(ddx));
      player.dir = ddx > 0 ? 'right' : 'left';
      if (boxBlocked(player.x + sx, player.y)) autoWalk = null;
      else { player.x += sx; moved = true; }
    } else if (Math.abs(ddy) > 0.5) {
      var sy = Math.sign(ddy) * Math.min(speed, Math.abs(ddy));
      player.dir = ddy > 0 ? 'down' : 'up';
      if (boxBlocked(player.x, player.y + sy)) autoWalk = null;
      else { player.y += sy; moved = true; }
    }
    player.moving = moved;
    if (moved) player.anim += dt * (G.Input.held.run ? 11 : 7);
    else if (!autoWalk) { player.anim = 0; return; }
    if (autoWalk && Math.abs(gx - player.x) <= 0.5 && Math.abs(gy - player.y) <= 0.5) {
      player.x = gx; player.y = gy;
      autoWalk.i++;
      if (autoWalk.i >= autoWalk.path.length) {
        player.moving = false;
        player.anim = 0;
        arriveAutoWalk();
        return;
      }
      // chasing a skater who moved? find a new route
      if (autoWalk.target.kind === 'ent') {
        var en = autoWalk.target.ent, last = autoWalk.path[autoWalk.path.length - 1];
        if (Math.abs(last[0] - en.x) + Math.abs(last[1] - en.y) !== 1) {
          var tg = autoWalk.target;
          tg.replans = (tg.replans || 0) + 1;
          if (tg.replans <= 30) { startAutoWalk(tg); return; }
        }
      }
    }
    checkTriggers();
  }
  G.onCanvasTap = onCanvasTap;

  // ---- clicking a wall -----------------------------------------------------
  var WALLS = { wall: 1, void: 1, brick: 1, exit: 1, cavewall: 1 };
  var WALL_LINES = [
    "That's a wall.",
    'Yup, still a wall.',
    'Still a wall.',
    'The wall has not changed its mind.',
    "Despite how hard you try, it's still a wall.",
    'The wall is flattered by all the attention.',
    'Fun fact: this wall has never moved. Not once.',
    'The wall would like some personal space.',
    'Breaking news: wall remains a wall.',
    'WALL-ITY CHECK: 100% wall.'
  ];
  var WALL_LATER = [
    "You can't farm aura from a wall. ...Or can you? (No.)",
    "Comet says: buddy, that's a wall.",
    'The wall is starting to think you like it.',
    "If walls could talk, this one would say 'please stop.'",
    'You have clicked this wall more than anyone in history.',
    'Plot twist: it was a wall the whole time.'
  ];
  function wallJoke(tx, ty) {
    var line;
    if (wallClicks < WALL_LINES.length) line = WALL_LINES[wallClicks];
    else if (wallClicks === WALL_LINES.length && !S.flags.wallAura) {
      line = 'Okay, okay. The wall gives you 1 AURA for trying.';
      S.flags.wallAura = true;
      addAura(1, 'WALL AURA?!');
    } else line = WALL_LATER[(wallClicks - WALL_LINES.length) % WALL_LATER.length];
    wallClicks++;
    wallSay = { text: line, x: tx * TS + 8, y: ty * TS, t: 0 };
    G.Audio.sfx('locked');
  }
  function drawWallSay(cam) {
    if (!wallSay) return;
    var lines = wrap(wallSay.text, 26);
    var w = 0;
    lines.forEach(function (l) { w = Math.max(w, l.length * 8); });
    w += 14;
    var h = lines.length * 11 + 9;
    var bx = Math.round(Math.max(4, Math.min(SW - w - 4, wallSay.x - cam.x - w / 2)));
    var by = Math.round(wallSay.y - cam.y - h - 4);
    if (by < 4) by = Math.round(wallSay.y - cam.y + 20);
    ctx.globalAlpha = Math.min(1, (2.6 - wallSay.t) * 3);
    panel(ctx, bx, by, w, h);
    lines.forEach(function (l, i) { text(ctx, l, bx + 7, by + 6 + i * 11, 8, '#ffffff', 'left'); });
    ctx.globalAlpha = 1;
  }

  // ---- the Santa Skeleton (Mr. Richards' room, click any desk) -----------
  var DESKS = { deskS: 1, deskTL: 1, deskTR: 1, deskTLV: 1, deskTRV: 1, kidney: 1, kidneyL: 1, kidneyM: 1, kidneyR: 1, table: 1 };
  function santaSkeleton(tx, ty) {
    if (santa || dlg) return;
    autoWalk = null;
    santa = { x: tx * TS, y: ty * TS, t: 0, sink: -1 };
    G.Audio.sfx('secret');
  }
  // runs every frame (from update): pop up, then talk, then sink away
  function updateEggs(dt) {
    if (wallSay) { wallSay.t += dt; if (wallSay.t > 2.6) wallSay = null; }
    if (!santa) return;
    santa.t += dt;
    if (santa.sink >= 0 && santa.t - santa.sink > 0.5) { santa = null; return; }
    if (santa.asked || santa.t < 0.7) return;
    santa.asked = true;
    var first = !S.flags.santa;
    {
      say('SANTA SKELETON', first ? [
        'HO HO HO! You found me!',
        "I'm the SANTA SKELETON. I live under Mr. Richards' desks. It's very cozy.",
        "I'm not spooky, I'm just a little bony. Here, have some aura!"
      ] : [
        ['HO HO HO! Still here!', 'Did you bring cookies? I have no stomach, but I still love cookies.', 'HO HO HO! I am feeling... HUMERUS today!'][wallClicks % 3]
      ], function () {
        if (first) { S.flags.santa = true; addAura(20, 'EASTER EGG!'); }
        if (santa) santa.sink = santa.t;
      });
    }
  }
  function drawSanta(cam) {
    if (!santa) return;
    var rise = Math.min(1, santa.t / 0.5);
    if (santa.sink >= 0) {
      rise = Math.max(0, 1 - (santa.t - santa.sink) / 0.5);
      if (rise <= 0) return;
    }
    var x = Math.round(santa.x - cam.x), base = Math.round(santa.y - cam.y + 6);
    var y = base - Math.round(rise * 26);
    var wave = Math.floor(santa.t * 4) % 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - 12, base - 60, 40, 60);   // he pops up from behind the desk
    ctx.clip();
    // santa hat
    ctx.fillStyle = '#e8322c'; ctx.fillRect(x + 3, y - 4, 10, 4); ctx.fillRect(x + 6, y - 7, 7, 3); ctx.fillRect(x + 11, y - 9, 3, 3);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 2, y, 12, 2); ctx.fillRect(x + 13, y - 11, 3, 3);
    // skull
    ctx.fillStyle = '#f4f1e6'; ctx.fillRect(x + 3, y + 2, 10, 8); ctx.fillRect(x + 4, y + 10, 8, 2);
    ctx.fillStyle = '#1c1c26'; ctx.fillRect(x + 5, y + 4, 2, 3); ctx.fillRect(x + 9, y + 4, 2, 3); ctx.fillRect(x + 7, y + 7, 2, 1);
    // big white beard, with a smile peeking through
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 3, y + 9, 10, 4); ctx.fillRect(x + 4, y + 13, 8, 2); ctx.fillRect(x + 6, y + 15, 4, 1);
    ctx.fillStyle = '#1c1c26'; ctx.fillRect(x + 6, y + 10, 4, 1);
    // red coat with a bony ribcage showing
    ctx.fillStyle = '#c43a3a'; ctx.fillRect(x + 2, y + 15, 12, 10);
    ctx.fillStyle = '#f4f1e6'; ctx.fillRect(x + 6, y + 16, 4, 1); ctx.fillRect(x + 5, y + 18, 6, 1); ctx.fillRect(x + 6, y + 20, 4, 1);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 2, y + 23, 12, 2);
    // one bony arm waving hello
    ctx.fillStyle = '#f4f1e6';
    ctx.fillRect(x, y + 16, 2, 6);
    if (wave) { ctx.fillRect(x + 14, y + 10, 2, 7); ctx.fillRect(x + 15, y + 8, 2, 2); }
    else { ctx.fillRect(x + 14, y + 12, 2, 5); ctx.fillRect(x + 16, y + 10, 2, 3); }
    ctx.restore();
    if (rise >= 1 && santa.sink < 0 && Math.floor(santa.t * 3) % 2) text(ctx, 'HO HO HO!', x + 8, y - 24, 7, '#ffe36a');
  }

  // ---- drawing ------------------------------------------------------------
  function cameraPos() {
    var m = map();
    var mw = m.w * TS, mh = m.h * TS;
    var cx = Math.round(player.x + 8 - SW / 2);
    var cy = Math.round(player.y + 8 - SH / 2);
    cx = Math.max(0, Math.min(mw - SW, cx));
    cy = Math.max(0, Math.min(mh - SH, cy));
    if (mw < SW) cx = Math.round((mw - SW) / 2);
    if (mh < SH) cy = Math.round((mh - SH) / 2);
    return { x: cx, y: cy };
  }

  // ---- little name plates over every hallway door -------------------------
  var SHORT = {
    'm-walker': 'MRS. WALKER', 'm-todd': 'MRS. TODD', 'm-nurse': 'NURSE', 'm-front': 'OFFICE',
    'm-eagles': 'BOOKKEEPER', 'm-caf': 'CAFETERIA', 'b-dance': 'DANCE', 'b-music': 'MUSIC',
    't-lib': 'LIBRARY', 'custom-1': 'FAMILY CENTER', 'custom-2': 'MRS. HUBBARD'
  };
  function signsFor(m) {
    if (m._plates) return m._plates;
    var groups = [];
    Object.keys(m.stairs).forEach(function (k) {
      var st = m.stairs[k];
      if (!st.goRoom || !G.ROOMS[st.goRoom]) return;
      var xy = k.split(','), x = +xy[0], y = +xy[1];
      var g = null;
      groups.forEach(function (o) {
        if (o.room === st.goRoom && o.tiles.some(function (t) { return Math.abs(t[0] - x) + Math.abs(t[1] - y) <= 1; })) g = o;
      });
      if (g) g.tiles.push([x, y]); else groups.push({ room: st.goRoom, tiles: [[x, y]] });
    });
    m._plates = groups.map(function (g) {
      var label = SHORT[g.room] || G.ROOMS[g.room].name.replace('ROOM ', '').split(' - ')[0];
      var w = label.length * 4 + 5, h = 9;
      var c = A.cv(w, h);
      var x = c.getContext('2d');
      x.fillStyle = '#1f2a5e'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#f4f9ff'; x.fillRect(1, 1, w - 2, h - 2);
      G.Tiles.drawTinyText(x, label, 3, 2, '#1f2a5e', 1);
      var sx = 0, sy = 0, top = Infinity, bot = -Infinity;
      g.tiles.forEach(function (t) { sx += t[0]; sy += t[1]; top = Math.min(top, t[1]); bot = Math.max(bot, t[1]); });
      var cx = (sx / g.tiles.length) * TS + 8;
      // a door in the hall's bottom wall gets its plate underneath; all others on top
      var hallAbove = isWalk(m.get(g.tiles[0][0], top - 1)) && !G.World.isTrigger(m.get(g.tiles[0][0], top - 1));
      var py = hallAbove ? bot * TS + TS + 1 : top * TS - h + 1;
      return { c: c, x: Math.round(cx - w / 2), y: py };
    });
    return m._plates;
  }

  var ALIAS = { vrock: 'snow', gdoor: 'snow' };
  function tileCanvas(type) {
    if (ALIAS[type]) type = ALIAS[type];
    if (type === 'schooldoor') return G.Tiles.get('purple');
    var own = A.tile(type);
    if (own) return own;
    if (type.indexOf('banner:') === 0) return G.Tiles.get(type + ':1');
    return G.Tiles.get(type);
  }

  function auraLevel() { return S ? S.aura / MAX_AURA : 0; }
  function auraColor(k, a) {
    var c = k >= 1 ? [255, 215, 80] : k > 0.66 ? [255, 120, 210] : k > 0.33 ? [190, 120, 255] : [110, 200, 255];
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  }
  // the glow around the player gets bigger as the meter fills
  function drawAuraGlow(x, y) {
    var k = auraLevel();
    if (k <= 0.01) return;
    var n = 4 + Math.floor(k * 6);
    for (var i = 0; i < n; i++) {
      var ph = clock * 5 + i * 1.7;
      var h = (8 + k * 20) * (0.7 + 0.3 * Math.sin(ph));
      var ox = Math.sin(i * 2.4 + clock * 2) * (4 + k * 6);
      ctx.fillStyle = auraColor(k, 0.16 + 0.1 * Math.sin(ph * 1.3));
      ctx.beginPath();
      ctx.ellipse(x + ox, y + 6 - h / 2, 3 + k * 4, h / 2 + 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (k >= 1 && Math.random() < 0.3) burst(x + (Math.random() - 0.5) * 16, y - 6, 1, true);
  }

  // ---- the yellow arrow: points the way to the next task -----------------
  // (same arrow as Ashland the Game. You can go anywhere; it is only a helper.)
  function guideTargetPos() {
    var task = openTasks()[0];
    if (!task || !task.target) return null;
    var m = map(), maps = G.Maps.all, W = G.World;
    var tm, tpos;
    if (task.target === 'gdoor') {
      var gd = maps.volcano.gdoor;
      tm = 'volcano';
      tpos = { x: (gd.x + gd.w / 2) * TS, y: (gd.y + gd.h) * TS - 8 };
    } else {
      var e = W.find(task.target);
      if (!e) return null;
      tm = e.map;
      tpos = { x: e.px + 8, y: e.py + 8 };
    }
    if (tm === mapId) return tpos;
    function mid(k) { var xy = k.split(','); return { x: +xy[0] * TS + 8, y: +xy[1] * TS + 8 }; }
    function nearest(keys) {
      var best = null, bd = Infinity;
      keys.forEach(function (k) {
        var p = mid(k);
        var d = (p.x - player.x - 8) * (p.x - player.x - 8) + (p.y - player.y - 8) * (p.y - player.y - 8);
        if (d < bd) { bd = d; best = p; }
      });
      return best;
    }
    function stairsWhere(test) {
      return nearest(Object.keys(m.stairs || {}).filter(function (k) { return test(m.stairs[k]); }));
    }
    // on Mount Cocoa: the way anywhere else is back through the school doors
    if (mapId === 'volcano') return { x: 21 * TS, y: 1 * TS + 8 };
    // in a room: the way anywhere else is out the door
    if (!m.isHall) return stairsWhere(function (st) { return st.exit; }) || stairsWhere(function (st) { return st.goRoom; });
    // in a hallway: which hallway do we need?
    var ret = G.Maps.returns[tm + ':0'];
    var hall = (maps[tm].isHall || tm === 'volcano') ? tm : (ret ? ret.map : null);
    if (hall === mapId) return stairsWhere(function (st) { return st.goRoom === tm; });
    if (hall === 'volcano') {
      if (mapId === 'middle') return nearest(Object.keys(W.frontKeys));
      hall = 'middle';
    }
    return stairsWhere(function (st) {
      return st.options && st.options.some(function (o) { return o.map === hall; });
    });
  }
  function drawArrowAt(x, y, angle, scale) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(angle);
    if (scale && scale !== 1) {
      ctx.scale(scale, scale);
      // a dark rim so the big arrow stands out from the gold aura glow
      ctx.fillStyle = '#10142a';
      ctx.beginPath();
      ctx.moveTo(11, 0); ctx.lineTo(-4, -9); ctx.lineTo(-4, -3.8); ctx.lineTo(-10.5, -3.8);
      ctx.lineTo(-10.5, 3.8); ctx.lineTo(-4, 3.8); ctx.lineTo(-4, 9); ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#1e7a3c';
    ctx.beginPath();
    ctx.moveTo(9, 0); ctx.lineTo(-3, -7); ctx.lineTo(-3, -2.5); ctx.lineTo(-9, -2.5);
    ctx.lineTo(-9, 2.5); ctx.lineTo(-3, 2.5); ctx.lineTo(-3, 7); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f7d84d';
    ctx.beginPath();
    ctx.moveTo(7, 0); ctx.lineTo(-1.5, -5); ctx.lineTo(-1.5, -1.2); ctx.lineTo(-7.5, -1.2);
    ctx.lineTo(-7.5, 1.2); ctx.lineTo(-1.5, 1.2); ctx.lineTo(-1.5, 5); ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  function drawGuideArrow(cam) {
    if (dlg || transition || doorAnim || santa) return;
    var t = guideTargetPos();
    if (!t) return;
    // the last trip of the game (full meter, off to Mrs. Walker) gets a
    // BIG labeled arrow: the normal one gets lost in the gold aura glow
    var big = S.aura >= MAX_AURA && !S.flags.ended;
    var sc = big ? 1.9 : 1, reach = big ? 38 : 22;
    var px = player.x + 8, py = player.y + 8;
    var dx = t.x - px, dy = t.y - py;
    var ax, ay;
    if (Math.hypot(dx, dy) < (big ? 70 : 56)) {
      // close: hover over the target and point down at it
      ax = t.x - cam.x; ay = t.y - (big ? 40 : 30) - cam.y + Math.sin(clock * 5.5) * 2.5;
      drawArrowAt(ax, ay, Math.PI / 2, sc);
    } else {
      // far: float in front of the player, aimed at the target
      var a = Math.atan2(dy, dx);
      var pulse = Math.sin(clock * 5) * (big ? 3 : 2);
      ax = px + Math.cos(a) * (reach + pulse) - cam.x;
      ay = py + Math.sin(a) * (reach + pulse) - cam.y - 4;
      drawArrowAt(ax, ay, a, sc);
    }
    if (big) {
      var lx = Math.max(44, Math.min(SW - 44, ax));
      panel(ctx, Math.round(lx - 42), Math.round(ay - 34), 84, 15);
      text(ctx, 'MRS. WALKER', lx, Math.round(ay - 30), 7, '#ffe36a');
    }
  }

  function drawWorld() {
    var m = map();
    var cam = cameraPos();
    ctx.fillStyle = '#0b1020';
    ctx.fillRect(0, 0, SW, SH);
    var x0 = Math.floor(cam.x / TS), y0 = Math.floor(cam.y / TS);
    var x1 = Math.ceil((cam.x + SW) / TS), y1 = Math.ceil((cam.y + SH) / TS);
    var tx, ty, dx, dy, t;
    var lights = [];

    for (ty = y0; ty <= y1; ty++) {
      for (tx = x0; tx <= x1; tx++) {
        t = m.get(tx, ty);
        dx = tx * TS - cam.x; dy = ty * TS - cam.y;
        if (t === 'void') { ctx.drawImage(G.Tiles.get('voidwall'), dx, dy); continue; }
        var drawType = t;
        if (t === 'wall' && !isWalk(m.get(tx, ty + 1))) drawType = 'wallTop';
        else if (t === 'table') {
          var tUp = m.get(tx, ty - 1) === 'table', tDn = m.get(tx, ty + 1) === 'table';
          drawType = tUp && tDn ? 'tableMid' : tUp ? 'tableBot' : tDn ? 'tableTop' : 'table';
        } else if (t === 'gtable') {
          var gUp = m.get(tx, ty - 1) === 'gtable', gDn = m.get(tx, ty + 1) === 'gtable';
          drawType = gUp && gDn ? 'gtableMid' : gUp ? 'gtableBot' : gDn ? 'gtableTop' : 'gtable';
        } else if (t === 'kidney') {
          var kL = m.get(tx - 1, ty) === 'kidney', kR = m.get(tx + 1, ty) === 'kidney';
          drawType = kL && kR ? 'kidneyM' : kL ? 'kidneyR' : kR ? 'kidneyL' : 'kidney';
        } else if (t === 'welcome') {
          drawType = m.get(tx - 1, ty) === 'welcome' ? 'welcomeR' : 'welcomeL';
        }
        ctx.drawImage(tileCanvas(drawType), dx, dy);
        if (m.outdoor) continue;
        if (isWalk(t)) {
          var above = m.get(tx, ty - 1);
          if (!isWalk(above) && above !== 'void') {
            ctx.fillStyle = 'rgba(20,40,80,0.22)';
            ctx.fillRect(dx, dy, TS, 3);
            ctx.fillStyle = 'rgba(20,40,80,0.1)';
            ctx.fillRect(dx, dy + 3, TS, 3);
          }
        } else if (isWalk(m.get(tx, ty + 1))) {
          ctx.fillStyle = '#17171c';
          ctx.fillRect(dx, dy + TS - 3, TS, 3);
          // a wall that faces you in a hallway gets a string of lights
          if (m.isHall) lights.push([tx, ty, dx, dy]);
        }
      }
    }
    if (mapId === 'basement') {
      ctx.save();
      ctx.translate(-cam.x, -cam.y);
      G.drawCourtLines(ctx, TS);
      ctx.restore();
    }

    // string lights: every bulb you find switches more of them on
    var have = count('bulb'), total = G.World.BULB_TOTAL;
    lights.forEach(function (l) {
      ctx.fillStyle = '#20242a';
      ctx.fillRect(l[2], l[3] + 2, TS, 1);
      for (var i = 0; i < 2; i++) {
        var hsh = (l[0] * 2 + i) * 7 + l[1] * 13;
        var lit = (hsh % total) < have;
        var col = A.BULB_COLORS[hsh % A.BULB_COLORS.length];
        var bx = l[2] + 3 + i * 8, by = l[3] + 3;
        if (lit) {
          var tw = Math.sin(clock * 3 + hsh) > -0.6;
          ctx.fillStyle = tw ? col : A.shade(col, 0.6);
          ctx.fillRect(bx, by, 3, 4);
          if (tw) { ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(bx, by, 1, 1); }
        } else {
          ctx.fillStyle = '#4a4f5a';
          ctx.fillRect(bx, by, 3, 4);
        }
      }
    });

    if (m.isHall) {
      signsFor(m).forEach(function (p) { ctx.drawImage(p.c, p.x - cam.x, p.y - cam.y); });
    }

    // Mount Cocoa and its Giant Door
    if (m.volcano) {
      ctx.drawImage(volcanoArt, m.volcano.x * TS - cam.x, m.volcano.y * TS - cam.y);
      A.drawGiantDoor(ctx, m.gdoor.x * TS - cam.x, m.gdoor.y * TS - cam.y, doorOpenAmount(), clock);
    }

    // everybody, sorted so whoever is lower on screen is in front
    var ents = [];
    (G.World.ents[mapId] || []).forEach(function (e) { if (visible(e)) ents.push({ y: e.py, e: e }); });
    ents.push({ y: player.y, player: true });
    ents.sort(function (a, b) { return a.y - b.y; });

    function shadow(cx, cy) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(cx, cy, 6, 2.4, 0, 0, Math.PI * 2); ctx.fill();
    }

    ents.forEach(function (it) {
      if (it.player) {
        var px = Math.round(player.x - cam.x), py = Math.round(player.y - cam.y);
        drawAuraGlow(px + 8, py + 4);
        shadow(px + 8, py + 15.5);
        var fs = playerFrames[player.dir];
        ctx.drawImage(player.moving ? fs[1 + (Math.floor(player.anim) % 2)] : fs[0], px, py - 8);
        return;
      }
      var e = it.e;
      var x = Math.round(e.px - cam.x), y = Math.round(e.py - cam.y);
      if (x < -32 || y < -48 || x > SW + 16 || y > SH + 32) return;
      if (e.kind === 'bulb') {
        var bob = Math.round(Math.sin(clock * 3 + e.x) * 2);
        ctx.fillStyle = 'rgba(255,255,220,' + (0.22 + 0.12 * Math.sin(clock * 5 + e.y)) + ')';
        ctx.beginPath(); ctx.arc(x + 8, y + 6 + bob, 9, 0, Math.PI * 2); ctx.fill();
        A.drawBulb(ctx, x + 4, y + bob, e.color, true);
        return;
      }
      if (e.kind === 'hidden') {
        // hidden items are only a tiny sparkle that comes and goes
        var tw = Math.sin(clock * 2.2 + e.x * 3 + e.y);
        if (tw > 0.55) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x + 7, y + 5, 2, 6); ctx.fillRect(x + 5, y + 7, 6, 2);
          ctx.fillStyle = '#ffe36a';
          ctx.fillRect(x + 7, y + 7, 2, 2);
        }
        return;
      }
      var f = framesFor(e);
      shadow(x + 8, y + 15.5);
      if (e.kind === 'comet') {
        var hop = Math.abs(Math.sin(clock * 2.4)) > 0.9 ? 2 : 0;
        ctx.drawImage(f[Math.floor(clock * 2) % 2], x, y - 1 - hop);
        return;
      }
      if (e.kind === 'cat') {
        ctx.drawImage(f, x + 1, y + 3);
        if (Math.sin(clock * 2 + e.x) > 0.8) text(ctx, '?', x + 8, y - 8, 8, '#ffe36a');
        return;
      }
      var frame;
      if (e.kind === 'skater') {
        // gliding: one leg out, with a little lean
        frame = f[e.dir][(Math.floor(clock * 2 + e.look) % 2) ? 1 : 0];
        if (e.trick > 0) frame = f[['down', 'left', 'up', 'right'][Math.floor(e.trick * 12) % 4]][0];
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.fillRect(x + 8 - (e.axis === 'x' ? e.sign * 12 : 0), y + 15 - (e.axis === 'y' ? e.sign * 12 : 0), 3, 1);
      } else {
        frame = f[e.dir || 'down'][0];
        // elves can not hold still
        if (e.kind === 'elf' && Math.sin(clock * 3 + e.x * 2) > 0.92) y -= 2;
      }
      ctx.drawImage(frame, x, y - (frame.height - 16));
      if (e.role === 'pickle' && !S.flags.pickle) {
        ctx.drawImage(A.PICKLE, x + 1, y - frame.height + 8 + Math.round(Math.sin(clock * 4) * 1.5));
      }
    });

    // cocoa and marshmallows flying out of the volcano
    blobs.forEach(function (b) {
      var bx = Math.round(b.x - cam.x), by = Math.round(b.y - cam.y);
      if (b.mallow) { ctx.fillStyle = '#ffffff'; ctx.fillRect(bx, by, 4, 4); ctx.fillStyle = '#dcdcd6'; ctx.fillRect(bx, by + 3, 4, 1); }
      else { ctx.fillStyle = '#7a4a26'; ctx.fillRect(bx, by, 3, 3); }
    });

    // it is snowing: outside, and in the frozen hallways too
    if (m.outdoor || m.isHall) {
      ctx.fillStyle = m.outdoor ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.7)';
      var nfl = m.outdoor ? snow.length : 36;
      for (var i = 0; i < nfl; i++) ctx.fillRect(Math.round(snow[i].x), Math.round(snow[i].y), snow[i].s, snow[i].s);
    }

    drawSanta(cam);
    drawGuideArrow(cam);
    drawWallSay(cam);

    floats.forEach(function (f2) {
      ctx.globalAlpha = Math.min(1, (1.6 - f2.t) * 2);
      text(ctx, f2.text, Math.max(50, Math.min(SW - 50, f2.x - cam.x)), f2.y - cam.y - f2.t * 18, 8, f2.color);
      ctx.globalAlpha = 1;
    });
  }

  function drawSparks() {
    sparks.forEach(function (p) {
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
    });
  }

  function drawBanner() {
    if (!banner) return;
    var w = Math.min(SW - 8, banner.text.length * 8 + 20);
    var x = Math.round((SW - w) / 2);
    ctx.globalAlpha = Math.min(1, banner.t * 2);
    panel(ctx, x, 6, w, 18);
    text(ctx, banner.text, SW / 2, 11, w >= SW - 8 ? 7 : 8, '#ffffff');
    ctx.globalAlpha = 1;
  }

  // ---- the AURA panel -----------------------------------------------------
  function drawSidebar() {
    var x = SW, w = SIDE_W;
    ctx.fillStyle = '#10142a';
    ctx.fillRect(x, 0, w, SH);
    ctx.fillStyle = '#7fd4ff';
    ctx.fillRect(x, 0, 2, SH);
    if (!S) return;
    var k = Math.max(0, Math.min(1, shownAura / MAX_AURA));
    var full = S.aura >= MAX_AURA;

    text(ctx, 'AURA', x + 24, 8, 8, full && Math.floor(clock * 4) % 2 ? '#ffffff' : '#ffe36a');
    // the meter
    var mx = x + 10, my = 22, mw = 28, mh = 150;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(mx - 2, my - 2, mw + 4, mh + 4);
    ctx.fillStyle = '#060814'; ctx.fillRect(mx, my, mw, mh);
    var fh = Math.round(mh * k);
    for (var i = 0; i < fh; i++) {
      var kk = i / mh;
      var r = Math.round(90 + kk * 165), g = Math.round(200 - Math.abs(kk - 0.5) * 160), b = Math.round(255 - kk * 170);
      if (full) { r = 255; g = 205 + Math.round(40 * Math.sin(clock * 6 + i * 0.2)); b = 70; }
      ctx.fillStyle = 'rgb(' + r + ',' + g + ',' + b + ')';
      ctx.fillRect(mx, my + mh - 1 - i, mw, 1);
    }
    // shimmer and bubbles inside the meter
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(mx + 3, my + mh - fh, 3, fh);
    for (var bI = 0; bI < 5; bI++) {
      var by = (clock * 30 + bI * 37) % Math.max(1, fh);
      if (fh > 6) { ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(mx + 8 + (bI * 5) % 16, my + mh - by, 2, 2); }
    }
    // tick marks
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (var q = 1; q < 4; q++) ctx.fillRect(mx, my + mh - Math.round(mh * q / 4), 6, 1);
    text(ctx, full ? 'MAX!' : Math.floor(k * 100) + '%', x + 24, my + mh + 6, 8, full ? '#ffe36a' : '#ffffff');

    // what you have collected
    var ix = x + 48, iy = 24;
    A.drawBulb(ctx, ix + 1, iy, '#ffd84a', true);
    text(ctx, count('bulb') + '/' + G.World.BULB_TOTAL, ix + 14, iy + 2, 8, '#ffffff', 'left');
    iy += 20;
    ctx.drawImage(A.cat(1), 0, 0, 14, 12, ix - 2, iy, 14, 12);
    text(ctx, count('cat') + '/' + G.World.CAT_TOTAL, ix + 14, iy + 2, 8, '#ffffff', 'left');
    iy += 20;
    ctx.drawImage(A.MITTEN, ix, iy);
    text(ctx, 'x' + S.power, ix + 14, iy + 2, 8, '#ffffff', 'left');
    iy += 20;
    ctx.drawImage(A.MUG, ix, iy + 1);
    text(ctx, 'x' + S.warmth, ix + 14, iy + 2, 8, '#ffffff', 'left');
    iy += 20;
    if (S.flags.pickle) {
      ctx.drawImage(A.PICKLE, ix - 2, iy + 2);
      text(ctx, 'GOT', ix + 16, iy + 2, 8, '#7be36a', 'left');
    } else {
      ctx.globalAlpha = 0.3;
      ctx.drawImage(A.PICKLE, ix - 2, iy + 2);
      ctx.globalAlpha = 1;
      text(ctx, '???', ix + 16, iy + 2, 8, '#6a7090', 'left');
    }

    // the clock
    text(ctx, 'TIME', ix, 130, 8, '#7fd4ff', 'left');
    text(ctx, fmtTime(S.time), ix, 142, 8, S.flags.ended ? '#ffe36a' : '#ffffff', 'left');

    // the next thing to do
    ctx.fillStyle = '#7fd4ff';
    ctx.fillRect(x + 6, 194, w - 10, 1);
    var goal = wrap(openTasks()[0].short, 12);
    goal.slice(0, 4).forEach(function (l, li) {
      text(ctx, l, x + 8, 199 + li * 10, 8, full ? '#ffe36a' : '#ffffff', 'left');
    });
  }

  // ---- title, character picker, ending ------------------------------------
  function drawSnowAll() {
    ctx.fillStyle = '#ffffff';
    snow.forEach(function (f) { ctx.fillRect(Math.round(f.x * (SW + SIDE_W) / SW), Math.round(f.y), f.s, f.s); });
  }
  function drawNight() {
    var W = SW + SIDE_W;
    for (var y = 0; y < SH; y += 4) {
      var k = y / SH;
      ctx.fillStyle = 'rgb(' + Math.round(14 + k * 40) + ',' + Math.round(18 + k * 50) + ',' + Math.round(52 + k * 90) + ')';
      ctx.fillRect(0, y, W, 4);
    }
    // snowy hills and the school
    ctx.fillStyle = '#dbe9f5';
    ctx.beginPath(); ctx.ellipse(90, 262, 200, 60, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f4f9fd';
    ctx.beginPath(); ctx.ellipse(340, 268, 220, 62, 0, 0, Math.PI * 2); ctx.fill();
  }
  function bigTitle(s, y, px, glow) {
    var W = SW + SIDE_W;
    ctx.font = font(px);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = glow;
    for (var o = 0; o < 8; o++) ctx.fillText(s, W / 2 + Math.cos(o * 0.785) * 3, y + Math.sin(o * 0.785) * 3);
    ctx.fillStyle = '#10142a';
    ctx.fillText(s, W / 2 + 2, y + 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(s, W / 2, y);
    ctx.textAlign = 'left';
  }

  function updateTitle() {
    var opts = titleOptions();
    if (titleSel >= opts.length) titleSel = 0;
    if (G.Input.consumeDir('up')) { titleSel = (titleSel + opts.length - 1) % opts.length; G.Audio.sfx('blip'); }
    if (G.Input.consumeDir('down')) { titleSel = (titleSel + 1) % opts.length; G.Audio.sfx('blip'); }
    if (G.Input.consumeAction()) {
      G.Audio.unlock();
      G.Audio.sfx('good');
      var pick = opts[titleSel];
      if (pick === 'KEEP PLAYING') startGame(loadSave());
      else if (pick === 'LEADERBOARD') { state = 'board'; board.mine = null; boardTop = 0; loadBoard(); G.Input.clearEdges(); }
      else { state = 'chars'; charSel = 0; G.Input.clearEdges(); }
    }
  }
  function titleOptions() {
    return loadSave() ? ['KEEP PLAYING', 'NEW GAME', 'LEADERBOARD'] : ['START GAME', 'LEADERBOARD'];
  }

  // the list of fastest times; `y0` is where the heading goes
  // the top 500, 20 at a time: ranks boardTop+1 .. boardTop+20
  var BOARD_PAGE = 20;
  var boardJumped = false;
  var boardTop = 0;
  function boardPages() { return Math.max(1, Math.ceil(board.list.length / BOARD_PAGE)); }
  function boardMyRank() {
    var list = board.list, mine = board.mine;
    if (!mine) return -1;
    for (var r = 0; r < list.length; r++) {
      if (list[r].initials === mine.initials && list[r].secs === mine.secs) return r;
    }
    return -1;
  }
  function boardScroll(step) {
    var maxTop = (boardPages() - 1) * BOARD_PAGE;
    var nt = Math.max(0, Math.min(maxTop, boardTop + step * BOARD_PAGE));
    if (nt !== boardTop) { boardTop = nt; G.Audio.sfx('blip'); }
  }
  // arrow keys flip pages on any leaderboard screen
  function boardKeys() {
    if (G.Input.consumeDir('up') || G.Input.consumeDir('left')) boardScroll(-1);
    if (G.Input.consumeDir('down') || G.Input.consumeDir('right')) boardScroll(1);
  }
  // the little up / down buttons on the right edge (for tapping)
  var BOARD_BTN = { x: SW + SIDE_W - 30, up: 80, down: 160, r: 14 };
  function boardTapButtons(gx, gy) {
    if (Math.abs(gx - BOARD_BTN.x) > 22) return false;
    if (Math.abs(gy - BOARD_BTN.up) <= 22) { boardScroll(-1); return true; }
    if (Math.abs(gy - BOARD_BTN.down) <= 22) { boardScroll(1); return true; }
    return false;
  }
  function drawBoardList(y0) {
    var W = SW + SIDE_W;
    text(ctx, 'FASTEST AURA FARMERS', W / 2, y0, 12, '#ffe36a');
    var list = board.list, myRank = boardMyRank();
    if (board.status === 'loading') { text(ctx, 'LOADING...', W / 2, y0 + 60, 8, '#ffffff'); return; }
    if (!list.length) { text(ctx, 'NO TIMES YET. BE THE FIRST!', W / 2, y0 + 60, 8, '#ffffff'); return; }
    if (boardTop >= list.length) boardTop = 0;
    // left column: the first 10 of this page, right column: the next 10
    for (var k = 0; k < BOARD_PAGE; k++) {
      var i = boardTop + k;
      if (i >= list.length) break;
      var col = k < 10 ? 0 : 1, row = k % 10;
      var me = i === myRank;
      var bx = W / 2 - 170 + col * 170, by = y0 + 22 + row * 12;
      if (me) { ctx.fillStyle = 'rgba(255,227,106,0.25)'; ctx.fillRect(bx - 4, by - 3, 158, 12); }
      var c = me ? '#ffe36a' : i < 3 ? '#ffffff' : '#cfe0f5';
      text(ctx, (i + 1) + '.', bx + 32, by, 8, c, 'right');
      text(ctx, list[i].initials, bx + 42, by, 8, c, 'left');
      text(ctx, fmtTime(list[i].secs), bx + 148, by, 8, c, 'right');
    }
    var last = Math.min(list.length, boardTop + BOARD_PAGE);
    text(ctx, (boardTop + 1) + '-' + last + ' OF ' + list.length, W / 2, y0 + 138, 7, '#aab4d8');
    if (list.length > BOARD_PAGE) {
      // page buttons: dim when there is nowhere further to go
      var canUp = boardTop > 0, canDown = last < list.length;
      [['up', BOARD_BTN.up, canUp], ['down', BOARD_BTN.down, canDown]].forEach(function (b) {
        ctx.fillStyle = b[2] ? 'rgba(16,20,48,0.9)' : 'rgba(16,20,48,0.4)';
        ctx.fillRect(BOARD_BTN.x - BOARD_BTN.r, b[1] - BOARD_BTN.r, BOARD_BTN.r * 2, BOARD_BTN.r * 2);
        A.drawArrow(ctx, b[0], BOARD_BTN.x, b[1], 8, b[2] ? '#ffe36a' : '#4a5070');
      });
      text(ctx, 'UP / DOWN: MORE', W / 2, y0 + 160, 7, '#7fd4ff');
    }
    if (board.status === 'offline') text(ctx, '(NO INTERNET: TIMES FROM THIS COMPUTER)', W / 2, y0 + 149, 7, '#aab4d8');
  }
  function drawBoard() {
    var W = SW + SIDE_W;
    drawNight();
    drawBoardList(24);
    if (Math.floor(clock * 2.5) % 2) text(ctx, 'PRESS ENTER TO GO BACK', W / 2, 214, 8, '#7fd4ff');
    drawSnowAll();
  }

  // ---- the ending: your time, your initials, the leaderboard -------------
  function updateEnding(dt) {
    endT += dt;
    initMsgT -= dt;
    if (Math.random() < 0.5) burst(Math.random() * SW, Math.random() * 120, 3, true);
    if (endPhase === 'show') {
      if (endT > 2.5 && G.Input.consumeAction()) {
        G.Input.clearEdges();
        if (S.flags.scored) { endPhase = 'board'; boardJumped = false; loadBoard(); }
        else { endPhase = 'enter'; G.Input.setTextMode(true); }
        endT = 0;
      }
    } else if (endPhase === 'enter') {
      var A0 = 65;
      G.Input.consumeTyped().forEach(function (ch) {
        if (ch === '<') { initCur = Math.max(0, initCur - 1); }
        else { initials[initCur] = ch; initCur = Math.min(2, initCur + 1); G.Audio.sfx('blip'); }
      });
      var step = G.Input.consumeDir('up') ? 1 : G.Input.consumeDir('down') ? -1 : 0;
      if (step) {
        initials[initCur] = String.fromCharCode(A0 + (initials[initCur].charCodeAt(0) - A0 + step + 26) % 26);
        G.Audio.sfx('blip');
      }
      if (G.Input.consumeDir('left')) initCur = Math.max(0, initCur - 1);
      if (G.Input.consumeDir('right')) initCur = Math.min(2, initCur + 1);
      if (endT > 0.4 && G.Input.consumeAction()) {
        var ini = initials.join('');
        if (BLOCKED.indexOf(ini) >= 0) {
          initMsg = 'PICK DIFFERENT INITIALS!';
          initMsgT = 2.5;
          G.Audio.sfx('oops');
        } else {
          G.Input.setTextMode(false);
          S.flags.scored = true;
          S.initials = ini;
          save();
          submitScore(ini, Math.floor(S.time));
          G.Audio.sfx('fanfare');
          endPhase = 'board';
          boardJumped = false;
          endT = 0;
        }
      }
    } else {
      if (!boardJumped && board.status !== 'loading') {
        // the board just arrived: open it on the page with your time
        boardJumped = true;
        var mr = boardMyRank();
        boardTop = mr > 0 ? Math.floor(mr / BOARD_PAGE) * BOARD_PAGE : 0;
      }
      boardKeys();
      if (!(endT > 1 && G.Input.consumeAction())) return;
      state = 'play';
      G.Audio.music('school');
      say('COMET', ['You did it! MAXIMUM AURA in ' + fmtTime(S.time) + '!', 'You can keep exploring as long as you want. There might still be cats, light bulbs and hidden stuff out there!']);
    }
  }
  function drawTitle() {
    var W = SW + SIDE_W;
    drawNight();
    var pulse = 0.5 + 0.5 * Math.sin(clock * 3);
    bigTitle('ASHLAND', 34, 24, 'rgba(127,212,255,' + (0.35 + pulse * 0.3) + ')');
    bigTitle('AURA FARMING', 70, 24, 'rgba(215,123,255,' + (0.35 + pulse * 0.3) + ')');
    var cm = A.comet()[Math.floor(clock * 2) % 2];
    ctx.drawImage(cm, 0, 0, 16, 16, W / 2 - 24, 108, 48, 48);
    var opts = titleOptions();
    opts.forEach(function (o, i) {
      var on = i === titleSel;
      text(ctx, (on ? '> ' : '  ') + o + (on ? ' <' : '  '), W / 2, 168 + i * 15, 8, on ? '#ffe36a' : '#aab4d8');
    });
    text(ctx, 'ARROWS: MOVE   ENTER: GO   SHIFT: RUN', W / 2, 224, 7, '#cfe0f5');
    drawSnowAll();
  }

  function updateChars() {
    if (G.Input.consumeDir('left')) { charSel = (charSel + CHARS.length - 1) % CHARS.length; G.Audio.sfx('blip'); }
    if (G.Input.consumeDir('right')) { charSel = (charSel + 1) % CHARS.length; G.Audio.sfx('blip'); }
    if (G.Input.consumeAction()) {
      G.Audio.sfx('good');
      var s = newSave();
      s.chr = charSel;
      startGame(s);
      save();
    }
  }
  function drawChars() {
    var W = SW + SIDE_W;
    drawNight();
    text(ctx, 'PICK YOUR AURA FARMER', W / 2, 30, 12, '#ffe36a');
    var gap = 46, x0 = W / 2 - (CHARS.length - 1) * gap / 2;
    charFrames.forEach(function (f, i) {
      var on = i === charSel;
      var cx = x0 + i * gap;
      var fr = on ? f.down[1 + Math.floor(clock * 6) % 2] : f.down[0];
      var sc = on ? 3 : 2;
      if (on) {
        ctx.fillStyle = 'rgba(190,120,255,' + (0.3 + 0.15 * Math.sin(clock * 6)) + ')';
        ctx.beginPath(); ctx.ellipse(cx, 126, 22, 44, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.drawImage(fr, 0, 0, 16, fr.height, Math.round(cx - 8 * sc), 160 - fr.height * sc, 16 * sc, fr.height * sc);
    });
    text(ctx, '< LEFT / RIGHT >', W / 2, 180, 8, '#ffffff');
    if (Math.floor(clock * 2.5) % 2) text(ctx, 'PRESS ENTER TO PICK', W / 2, 200, 8, '#7fd4ff');
    drawSnowAll();
  }

  function drawEnding() {
    var W = SW + SIDE_W;
    drawNight();
    if (endPhase === 'board') {
      text(ctx, 'YOUR TIME: ' + fmtTime(S.time), W / 2, 6, 10, '#ffffff');
      drawBoardList(26);
      if (endT > 1 && Math.floor(clock * 2.5) % 2) text(ctx, 'PRESS ENTER TO KEEP EXPLORING', W / 2, 220, 8, '#7fd4ff');
      ctx.save(); ctx.scale(W / SW, 1); drawSparks(); ctx.restore();
      drawSnowAll();
      return;
    }
    if (endPhase === 'enter') {
      bigTitle('YOUR TIME', 18, 16, 'rgba(127,212,255,0.5)');
      bigTitle(fmtTime(S.time), 44, 32, 'rgba(255,215,80,0.6)');
      text(ctx, 'ENTER YOUR 3 INITIALS', W / 2, 86, 8, '#ffffff');
      for (var b = 0; b < 3; b++) {
        var bx = W / 2 - 58 + b * 40, on = b === initCur;
        ctx.fillStyle = on ? '#ffe36a' : '#ffffff';
        ctx.fillRect(bx, 112, 36, 40);
        ctx.fillStyle = '#10142a';
        ctx.fillRect(bx + 2, 114, 32, 36);
        text(ctx, initials[b], bx + 19, 120, 24, on ? '#ffe36a' : '#ffffff');
        if (on) {
          A.drawArrow(ctx, 'up', bx + 18, 106, 4, '#ffe36a');
          A.drawArrow(ctx, 'down', bx + 18, 158, 4, '#ffe36a');
        }
      }
      if (initMsgT > 0) text(ctx, initMsg, W / 2, 170, 8, '#ff9a9a');
      else text(ctx, 'TYPE LETTERS, OR USE UP / DOWN / LEFT / RIGHT', W / 2, 170, 7, '#cfe0f5');
      if (Math.floor(clock * 2.5) % 2) text(ctx, 'PRESS ENTER WHEN YOU ARE DONE', W / 2, 190, 8, '#7fd4ff');
      ctx.save(); ctx.scale(W / SW, 1); drawSparks(); ctx.restore();
      drawSnowAll();
      return;
    }
    var pulse = 0.5 + 0.5 * Math.sin(clock * 5);
    bigTitle('MAXIMUM', 20, 24, 'rgba(255,215,80,' + (0.4 + pulse * 0.4) + ')');
    bigTitle('AURA!', 54, 32, 'rgba(255,120,210,' + (0.4 + pulse * 0.4) + ')');
    // the aura farmer, glowing like the sun
    var cx = W / 2, cy = 150;
    for (var i = 0; i < 12; i++) {
      var a = clock * 1.5 + i * Math.PI / 6;
      ctx.fillStyle = 'rgba(255,215,80,' + (0.3 + 0.12 * Math.sin(clock * 4 + i)) + ')';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 10);
      ctx.lineTo(cx + Math.cos(a) * 90, cy - 10 + Math.sin(a) * 90);
      ctx.lineTo(cx + Math.cos(a + 0.18) * 90, cy - 10 + Math.sin(a + 0.18) * 90);
      ctx.closePath(); ctx.fill();
    }
    var f = playerFrames.down[1 + Math.floor(clock * 6) % 2];
    var hop = Math.abs(Math.sin(clock * 5)) * 8;
    ctx.drawImage(f, 0, 0, 16, f.height, cx - 24, cy + 24 - f.height * 3 - hop, 48, f.height * 3);
    text(ctx, 'OFFICIAL AURA FARMER OF ASHLAND ELEMENTARY', W / 2, 186, 8, '#ffffff');
    text(ctx, 'YOUR TIME: ' + fmtTime(S.time), W / 2, 202, 8, '#ffe36a');
    if (endT > 2.5 && Math.floor(clock * 2.5) % 2) text(ctx, 'PRESS ENTER!', W / 2, 222, 8, '#7fd4ff');
    ctx.save();
    ctx.scale(W / SW, 1);
    drawSparks();
    ctx.restore();
    drawSnowAll();
  }

  function draw() {
    if (state === 'title') return drawTitle();
    if (state === 'board') return drawBoard();
    if (state === 'chars') return drawChars();
    if (state === 'ending') return drawEnding();
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, SW, SH);
    ctx.clip();
    if (state === 'game' && game) {
      game.draw(ctx);
    } else {
      drawWorld();
      drawSparks();
      drawBanner();
      if (dlg) drawDialogue();
      if (transition) {
        var a = transition.phase === 'out' ? transition.t : 1 - transition.t;
        ctx.fillStyle = 'rgba(235,245,255,' + Math.max(0, Math.min(1, a)) + ')';
        ctx.fillRect(0, 0, SW, SH);
      }
    }
    ctx.restore();
    drawSidebar();
  }

  // ---- hooks for testing from the console ---------------------------------
  G.Game = {
    step: step,
    start: function (s) { startGame(s || newSave()); },
    info: function () {
      return { state: state, endPhase: endPhase, guide: state === 'play' ? guideTargetPos() : null, map: mapId, x: player.x, y: player.y, aura: S && S.aura, dlg: dlg && dlg.pages[dlg.i].join(' '), game: game && game.phase, S: S };
    },
    teleport: function (id, tx, ty) { mapId = id; player.x = tx * TS; player.y = ty * TS; lastTrigger = null; transition = null; },
    talkTo: function (id) { var e = G.World.find(id); if (e) talk(e); return !!e; },
    give: function (n) { addAura(n, 'TEST'); },
    tap: tapAt,
    cam: function () { return cameraPos(); },
    game: function () { return game; },
    save: function () { return S; }
  };

  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
