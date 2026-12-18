/* Ashland Aura Farming - all the new pixel art: Comet, elves, cats, sweets,
 * the icy hallway tiles and everything on Mount Cocoa.
 */
var G = window.G = window.G || {};

(function () {
  function cv(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function paintRows(rows, pal) {
    var c = cv(rows[0].length, rows.length);
    var x = c.getContext('2d');
    for (var y = 0; y < rows.length; y++) {
      for (var i = 0; i < rows[y].length; i++) {
        var ch = rows[y][i];
        if (ch === '.' || !pal[ch]) continue;
        x.fillStyle = pal[ch];
        x.fillRect(i, y, 1, 1);
      }
    }
    return c;
  }
  function shade(hex, f) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.min(255, Math.round(((n >> 16) & 255) * f));
    var g = Math.min(255, Math.round(((n >> 8) & 255) * f));
    var b = Math.min(255, Math.round((n & 255) * f));
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }
  function flip(c) {
    var o = cv(c.width, c.height);
    var x = o.getContext('2d');
    x.translate(c.width, 0);
    x.scale(-1, 1);
    x.drawImage(c, 0, 0);
    return o;
  }

  // ---- people: take a school sprite and add something on top --------------
  // extra = pixels of headroom added above the sprite; fn(ctx, dir, top)
  // paints the hat/helmet. Feet stay on the bottom row, so the game can
  // plant every character with  y - (frame.height - 16).
  function decorate(frames, extra, fn) {
    var out = {};
    ['down', 'up', 'left', 'right'].forEach(function (dir) {
      out[dir] = frames[dir].map(function (f) {
        var c = cv(16, f.height + extra);
        var x = c.getContext('2d');
        x.drawImage(f, 0, extra);
        fn(x, dir, extra, f.height);
        return c;
      });
    });
    return out;
  }

  function elfHat(x, dir, top, color) {
    var dark = shade(color, 0.7);
    // the cone, flopping to one side
    x.fillStyle = color;
    x.fillRect(4, top + 0, 8, 3);
    x.fillRect(5, top - 2, 7, 2);
    x.fillRect(7, top - 4, 6, 2);
    x.fillStyle = dark;
    x.fillRect(4, top + 2, 8, 1);
    x.fillRect(11, top - 2, 1, 2);
    // white fur trim and the pom-pom
    x.fillStyle = '#ffffff';
    x.fillRect(3, top + 3, 10, 2);
    x.fillRect(12, top - 4, 3, 3);
    x.fillStyle = '#d7e3ee';
    x.fillRect(3, top + 4, 10, 1);
    // pointy ears (front and back views)
    if (dir === 'down' || dir === 'up') {
      x.fillStyle = '#1c1c26';
      x.fillRect(0, top + 7, 2, 1);
      x.fillRect(14, top + 7, 2, 1);
      x.fillRect(0, top + 8, 1, 2);
      x.fillRect(15, top + 8, 1, 2);
    }
  }

  function elf(seed, hatColor, shirt) {
    var cfg = G.Sprites.cfgFrom({ style: [0, 2, 8, 3][seed % 4], skin: (seed * 3) % 10, hairColor: (seed * 7) % 7 });
    cfg.shirt = shirt || '#2e8f57';
    cfg.pants = '#1e6a3c';
    cfg.shoes = '#7a3a1a';
    return decorate(G.Sprites.make(cfg), 5, function (x, dir, top) { elfHat(x, dir, top, hatColor || '#c43a3a'); });
  }

  function giantElf() {
    var cfg = {};
    Object.keys(G.RICHARDS.sprite).forEach(function (k) { cfg[k] = G.RICHARDS.sprite[k]; });
    cfg.shirt = '#2e8f57';
    cfg.pants = '#c43a3a';
    return decorate(G.Sprites.makeAdult(cfg), 5, function (x, dir, top) { elfHat(x, dir, top, '#c43a3a'); });
  }
  function richards() {
    return decorate(G.Sprites.makeAdult(G.RICHARDS.sprite), 5, function (x, dir, top) { elfHat(x, dir, top, '#c43a3a'); });
  }

  // SUS Guy: the Super Ultimate Sweets Guy wears a cupcake on his head
  function susGuy() {
    var cfg = G.Sprites.cfgFrom({ style: 0, skin: 4, hairColor: 5 });
    cfg.shirt = '#e06a92'; cfg.pants = '#f4f4f0'; cfg.shoes = '#c43a3a';
    return decorate(G.Sprites.make(cfg), 6, function (x, dir, top) {
      x.fillStyle = '#e8c9a0';            // cupcake paper
      x.fillRect(4, top + 1, 8, 3);
      x.fillStyle = '#c9a678';
      x.fillRect(5, top + 1, 1, 3); x.fillRect(8, top + 1, 1, 3); x.fillRect(10, top + 1, 1, 3);
      x.fillStyle = '#ff9ccb';            // frosting
      x.fillRect(3, top - 1, 10, 2);
      x.fillRect(4, top - 3, 8, 2);
      x.fillRect(6, top - 5, 4, 2);
      x.fillStyle = '#ffd0e6';
      x.fillRect(5, top - 3, 2, 1); x.fillRect(4, top - 1, 2, 1);
      x.fillStyle = '#e8322c';            // cherry on top
      x.fillRect(7, top - 6, 2, 2);
      ['#4ad0ff', '#fff04a', '#7be36a'].forEach(function (c, i) {
        x.fillStyle = c;                  // sprinkles
        x.fillRect(5 + i * 3, top - 2 + (i % 2), 1, 1);
      });
    });
  }

  // Jerry III: sweatband and a tank top with roman numerals
  function jerry() {
    var cfg = G.Sprites.cfgFrom({ style: 8, skin: 2, hairColor: 1 });
    cfg.shirt = '#e8722c'; cfg.pants = '#20242a'; cfg.shoes = '#f4f4f0';
    return decorate(G.Sprites.make(cfg), 0, function (x, dir) {
      x.fillStyle = '#e8322c';
      x.fillRect(3, 4, 10, 2);
      x.fillStyle = '#ffffff';
      if (dir === 'down') { x.fillRect(6, 4, 1, 2); x.fillRect(8, 4, 1, 2); x.fillRect(10, 4, 1, 2); }
    });
  }

  // skaters: a helmet up top and blades under the shoes
  function skater(i) {
    var HELMETS = ['#e8322c', '#3a63c4', '#f2c14e', '#9a6ee0', '#2a8f8f'];
    var cfg = G.Sprites.cfgFrom({ style: [1, 0, 6, 3, 7][i % 5], skin: (i * 3 + 1) % 10, hairColor: (i * 2 + 1) % 7, outfit: [4, 9, 3, 6, 7][i % 5] });
    var col = HELMETS[i % HELMETS.length];
    var frames = decorate(G.Sprites.make(cfg), 0, function (x, dir, top, h) {
      x.fillStyle = col;
      x.fillRect(4, 0, 8, 1);
      x.fillRect(3, 1, 10, 3);
      x.fillStyle = shade(col, 1.4);
      x.fillRect(4, 1, 3, 1);
      x.fillStyle = shade(col, 0.65);
      x.fillRect(3, 4, 10, 1);
      // skate blades
      x.fillStyle = '#e9f4fb';
      if (dir === 'left' || dir === 'right') x.fillRect(4, h - 1, 9, 1);
      else { x.fillRect(3, h - 1, 4, 1); x.fillRect(9, h - 1, 4, 1); }
    });
    return frames;
  }

  // ---- Comet, the silver hedgehog -----------------------------------------
  // His own look: a round little hedgehog who sits on all fours, with
  // star-tipped silver quills, a cream face and a purple scarf.
  var COMET_PAL = {
    S: '#ffffff', D: '#8390ad', d: '#66718c', L: '#cbd4e6', F: '#f6e7d2', f: '#e3ceb2',
    E: '#1c1c26', W: '#ffffff', N: '#4a2f3a', P: '#8a4fd8', p: '#6a35b3', K: '#59627a', Y: '#ffe36a'
  };
  var COMET_A = [
    '...S...S...S....',
    '..SDS.SDS.SDS.S.',
    '.SDDDSDDDSDDDSDS',
    '.DDLLDDLLDDLLDDD',
    'SDLLLLLLLLLLLLDD',
    'DDLFFFFFFFFFFLDS',
    'DLFFFFFFFFFFFFLD',
    'DLFFWEFFFFWEFFLD',
    'SDFFEEFNNFEEFFDD',
    'DDFFFFFNNFFFFFDS',
    '.DfFFFFFFFFFFfD.',
    '.DPPPPPPPPPPPPD.',
    '..pPPPPPPPPPPpPP',
    '..DLLLLLLLLLLDpP',
    '..DDLLLLLLLLDD.p',
    '...KK......KK...'
  ];
  function comet() {
    var a = paintRows(COMET_A, COMET_PAL);
    // second frame: quills twinkle gold
    var b = cv(16, 16);
    var x = b.getContext('2d');
    x.drawImage(a, 0, 0);
    x.fillStyle = COMET_PAL.Y;
    [[3, 0], [7, 0], [11, 0], [14, 1], [0, 4], [15, 5], [0, 8], [15, 9]].forEach(function (p) {
      x.fillRect(p[0], p[1], 1, 1);
    });
    return [a, b];
  }

  // ---- cats ---------------------------------------------------------------
  var CAT_ROWS = [
    '.O.........O..',
    'OCO.......OCO.',
    'OCCOOOOOOOCCO.',
    'OCCCCCCCCCCCO.',
    'OCGECCCCCGECO.',
    'OCCCCCPPCCCCO.',
    '.OCCWCWWCWCO..',
    '.OCCCCCCCCCO.O',
    '.OCWWWWWWWCOCO',
    '.OCWWWWWWWCOCO',
    '.OCCWCCCWCCOO.',
    '..OOOOOOOOO...'
  ];
  var CAT_COLORS = [
    { C: '#f4f4f0', W: '#ffffff' },   // Snowball
    { C: '#e8943a', W: '#f6d7a8' },   // Peppermint (orange)
    { C: '#6b4a32', W: '#a07a58' },   // Cocoa
    { C: '#8f97a6', W: '#d6dbe4' },   // Frosty
    { C: '#2a2a34', W: '#f4f4f0' },   // Mittens (tuxedo)
    { C: '#d9b98a', W: '#f6ead2' }    // Jingle
  ];
  function cat(i) {
    var c = CAT_COLORS[i % CAT_COLORS.length];
    return paintRows(CAT_ROWS, { O: '#1c1c26', C: c.C, W: c.W, G: '#7be36a', E: '#1c1c26', P: '#ff8fb0' });
  }

  // ---- little icons -------------------------------------------------------
  var PICKLE = paintRows([
    '....ooooo.....',
    '..ooGGGGGoo...',
    '.oGGgGGGgGGoo.',
    'oGGGGGgGGGGGGo',
    'oGgGGGGGGgGGGo',
    '.oGGGgGGGGGGo.',
    '..ooGGGGGGoo..',
    '....oooooo....'
  ], { o: '#1e4a1a', G: '#5cb83a', g: '#a8e36a' });

  var MITTEN = paintRows([
    '...oooo...',
    '..oRRRRo..',
    '.oRRrRRRo.',
    '.oRRRRRRoo',
    '.oRRRRRRRo',
    '.oRRRRRRRo',
    '.oRRRRRRo.',
    '..oRRRRo..',
    '..oWWWWo..',
    '..oWWWWo..',
    '...oooo...'
  ], { o: '#1c1c26', R: '#e8322c', r: '#ff8a80', W: '#ffffff' });

  var MUG = paintRows([
    '..w..w....',
    '...w..w...',
    '..w..w....',
    'oooooooo..',
    'oWBBBBWooo',
    'oWBBBBWo.o',
    'oWWWWWWo.o',
    'oWWWWWWooo',
    'oWWWWWWo..',
    '.oooooo...'
  ], { o: '#1c1c26', W: '#f4f4f0', B: '#6b3f22', w: '#e9f4fb' });

  var SNOWMAN = paintRows([
    '.....oooooo.....',
    '.....oKKKKo.....',
    '....oooooooo....',
    '.....oWWWWo.....',
    '....oWEWWEWo....',
    '....oWWOOOWo....',
    '....oWWWWWWo....',
    '...oRRRRRRRRo...',
    '..oWWWWWWWWRRo..',
    '.oWWWWEWWWWWRo..',
    '.oWWWWWWWWWWWo..',
    '.oWWWWEWWWWWWo..',
    '.oWWWWWWWWWWWo..',
    '..oWWWWWWWWWo...',
    '...ooooooooo....',
    '................'
  ], { o: '#5a6f88', W: '#ffffff', K: '#20242a', E: '#20242a', O: '#f08a2c', R: '#c43a3a' });

  var BULB_COLORS = ['#ff5a4a', '#ffd84a', '#5ad46a', '#4ab4ff', '#d77bff', '#ff9a3a'];
  function drawBulb(x, px, py, color, lit) {
    x.fillStyle = '#6a7078';
    x.fillRect(px + 2, py, 4, 3);
    x.fillStyle = '#9aa2ad';
    x.fillRect(px + 2, py + 1, 4, 1);
    x.fillStyle = lit ? color : '#4a4f5a';
    x.fillRect(px + 1, py + 3, 6, 5);
    x.fillRect(px + 2, py + 8, 4, 2);
    x.fillRect(px + 3, py + 10, 2, 1);
    if (lit) {
      x.fillStyle = 'rgba(255,255,255,0.75)';
      x.fillRect(px + 2, py + 4, 2, 2);
    }
  }

  var SWEET_KINDS = ['candy', 'lolli', 'donut', 'cupcake', 'cookie'];
  function drawSweet(x, kind, px, py) {
    px = Math.round(px); py = Math.round(py);
    if (kind === 'candy') {
      x.fillStyle = '#ff5a7a'; x.fillRect(px - 4, py - 3, 8, 6);
      x.fillStyle = '#ffffff'; x.fillRect(px - 2, py - 3, 2, 6); x.fillRect(px + 2, py - 3, 1, 6);
      x.fillStyle = '#ff9cb0';
      x.fillRect(px - 7, py - 2, 3, 4); x.fillRect(px + 4, py - 2, 3, 4);
    } else if (kind === 'lolli') {
      x.fillStyle = '#f4f4f0'; x.fillRect(px - 1, py + 2, 2, 7);
      x.fillStyle = '#4ad0ff'; x.fillRect(px - 4, py - 5, 8, 8);
      x.fillStyle = '#ffffff'; x.fillRect(px - 2, py - 3, 4, 1); x.fillRect(px + 1, py - 3, 1, 4); x.fillRect(px - 2, py, 4, 1);
    } else if (kind === 'donut') {
      x.fillStyle = '#c98a4a'; x.fillRect(px - 5, py - 4, 10, 8);
      x.fillStyle = '#ff8fd0'; x.fillRect(px - 5, py - 4, 10, 4);
      x.fillStyle = '#1b2438'; x.fillRect(px - 1, py - 1, 2, 2);
      x.fillStyle = '#fff04a'; x.fillRect(px - 3, py - 3, 1, 1); x.fillRect(px + 2, py - 2, 1, 1);
    } else if (kind === 'cupcake') {
      x.fillStyle = '#e8c9a0'; x.fillRect(px - 4, py, 8, 5);
      x.fillStyle = '#b98a5a'; x.fillRect(px - 2, py, 1, 5); x.fillRect(px + 1, py, 1, 5);
      x.fillStyle = '#b48cff'; x.fillRect(px - 5, py - 3, 10, 3); x.fillRect(px - 3, py - 5, 6, 2);
      x.fillStyle = '#e8322c'; x.fillRect(px - 1, py - 7, 2, 2);
    } else {
      x.fillStyle = '#d9a25a'; x.fillRect(px - 4, py - 4, 8, 8); x.fillRect(px - 5, py - 2, 10, 4);
      x.fillStyle = '#5a3418'; x.fillRect(px - 2, py - 2, 2, 2); x.fillRect(px + 1, py + 1, 2, 2); x.fillRect(px + 2, py - 3, 1, 1);
    }
  }

  function drawSnowball(x, px, py, r) {
    x.fillStyle = '#b9d2e6';
    x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#ffffff';
    x.beginPath(); x.arc(px - r * 0.2, py - r * 0.2, r * 0.75, 0, Math.PI * 2); x.fill();
  }

  // a chunky arrow for the cartwheel battle
  function drawArrow(x, dir, cx, cy, s, color) {
    x.save();
    x.translate(cx, cy);
    x.rotate({ up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 }[dir]);
    x.fillStyle = color;
    x.beginPath();
    x.moveTo(0, -s); x.lineTo(s, 0); x.lineTo(s * 0.4, 0); x.lineTo(s * 0.4, s);
    x.lineTo(-s * 0.4, s); x.lineTo(-s * 0.4, 0); x.lineTo(-s, 0);
    x.closePath();
    x.fill();
    x.restore();
  }

  // ---- tiles --------------------------------------------------------------
  function rng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function speckle(x, r, colors, n) {
    for (var i = 0; i < n; i++) {
      x.fillStyle = colors[Math.floor(r() * colors.length)];
      x.fillRect(Math.floor(r() * 16), Math.floor(r() * 16), 1, 1);
    }
  }

  var PAINT = {
    // the school hallways have frozen over: ice down the middle...
    iceFloor: function (x, r) {
      x.fillStyle = '#d6ebf7'; x.fillRect(0, 0, 16, 16);
      x.fillStyle = '#e9f6fd';
      x.fillRect(2, 3, 5, 1); x.fillRect(9, 10, 5, 1); x.fillRect(11, 4, 3, 1);
      x.fillStyle = '#bcd9ec';
      x.fillRect(4, 12, 4, 1); x.fillRect(1, 7, 2, 1);
      x.fillStyle = 'rgba(120,160,200,0.18)';
      x.fillRect(0, 15, 16, 1); x.fillRect(15, 0, 1, 16);
    },
    // ...snow banked up along the walls...
    snowEdge: function (x, r) {
      x.fillStyle = '#f6fbff'; x.fillRect(0, 0, 16, 16);
      speckle(x, r, ['#dde9f3', '#e8f1f8', '#ffffff'], 26);
    },
    // ...and the blue squares are extra-slick dark ice
    iceBlue: function (x, r) {
      x.fillStyle = '#8fc0e6'; x.fillRect(0, 0, 16, 16);
      x.fillStyle = '#b9dcf4';
      x.fillRect(2, 2, 6, 1); x.fillRect(2, 3, 1, 4); x.fillRect(9, 11, 4, 1);
      x.fillStyle = '#6fa6d2';
      x.fillRect(0, 15, 16, 1); x.fillRect(15, 0, 1, 16);
    },
    // Mount Cocoa
    snow: function (x, r) {
      x.fillStyle = '#f2f8fd'; x.fillRect(0, 0, 16, 16);
      speckle(x, r, ['#dce8f2', '#ffffff', '#e6f0f8'], 22);
    },
    path: function (x, r) {
      x.fillStyle = '#dbe6ef'; x.fillRect(0, 0, 16, 16);
      speckle(x, r, ['#c6d4e0', '#e8f0f6', '#b9c9d8'], 30);
    },
    pond: function (x, r) {
      x.fillStyle = '#a8d4f0'; x.fillRect(0, 0, 16, 16);
      x.fillStyle = '#d2ecfb';
      x.fillRect(2, 4, 6, 1); x.fillRect(8, 11, 5, 1); x.fillRect(11, 3, 2, 1);
    },
    pine: function (x, r) {
      PAINT.snow(x, r);
      x.fillStyle = '#5a3a1e'; x.fillRect(7, 12, 2, 3);
      x.fillStyle = '#1e6a3c';
      x.fillRect(7, 1, 2, 2); x.fillRect(5, 3, 6, 3); x.fillRect(3, 6, 10, 3); x.fillRect(2, 9, 12, 3);
      x.fillStyle = '#14522f';
      x.fillRect(5, 5, 6, 1); x.fillRect(3, 8, 10, 1); x.fillRect(2, 11, 12, 1);
      x.fillStyle = '#ffffff';
      x.fillRect(7, 1, 2, 1); x.fillRect(5, 3, 3, 1); x.fillRect(3, 6, 4, 1); x.fillRect(2, 9, 5, 1); x.fillRect(10, 9, 2, 1);
    },
    rock: function (x, r) {
      x.fillStyle = '#4a3f44'; x.fillRect(0, 0, 16, 16);
      speckle(x, r, ['#5c5057', '#3a3136', '#665a60'], 30);
    },
    cocoa: function (x, r) {
      x.fillStyle = '#6b3f22'; x.fillRect(0, 0, 16, 16);
      x.fillStyle = '#8a5530';
      x.fillRect(1, 3, 6, 2); x.fillRect(9, 9, 5, 2); x.fillRect(4, 12, 4, 1);
      x.fillStyle = '#ffffff';
      x.fillRect(10, 3, 3, 3); x.fillRect(3, 8, 3, 3);
      x.fillStyle = '#e6e6e0';
      x.fillRect(10, 5, 3, 1); x.fillRect(3, 10, 3, 1);
    },
    snowman: function (x, r) {
      PAINT.snow(x, r);
      x.drawImage(SNOWMAN, 0, 0);
    },
    sign: function (x, r) {
      PAINT.snow(x, r);
      x.fillStyle = '#5a3a1e'; x.fillRect(7, 8, 2, 7);
      x.fillStyle = '#8a5a2e'; x.fillRect(2, 2, 12, 7);
      x.fillStyle = '#c99a5a'; x.fillRect(3, 3, 10, 5);
      x.fillStyle = '#5a3a1e'; x.fillRect(4, 4, 8, 1); x.fillRect(4, 6, 6, 1);
      x.fillStyle = '#ffffff'; x.fillRect(2, 1, 12, 1);
    },
    brick: function (x, r) {
      x.fillStyle = '#9a4a3a'; x.fillRect(0, 0, 16, 16);
      x.fillStyle = '#7a3628';
      for (var y = 0; y < 16; y += 4) {
        x.fillRect(0, y + 3, 16, 1);
        for (var bx = (y / 4) % 2 ? 4 : 0; bx < 16; bx += 8) x.fillRect(bx, y, 1, 3);
      }
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, 16, 2);
    },
    cave: function (x, r) {
      x.fillStyle = '#2c2430'; x.fillRect(0, 0, 16, 16);
      speckle(x, r, ['#3a3040', '#221b26'], 22);
    }
  };
  var WALK = { iceFloor: 1, snowEdge: 1, iceBlue: 1, snow: 1, path: 1, pond: 1, cave: 1 };
  var tileCache = {};
  function tile(type) {
    if (!PAINT[type]) return null;
    if (!tileCache[type]) {
      var c = cv(16, 16);
      var seed = 7;
      for (var i = 0; i < type.length; i++) seed = seed * 31 + type.charCodeAt(i);
      PAINT[type](c.getContext('2d'), rng(seed));
      tileCache[type] = c;
    }
    return tileCache[type];
  }

  // ---- Mount Cocoa and the Giant Door -------------------------------------
  // one big painting that sits on top of the solid 'rock' tiles
  function volcano(wTiles, hTiles) {
    var W = wTiles * 16, H = hTiles * 16;
    var c = cv(W, H);
    var x = c.getContext('2d');
    var r = rng(4242);
    var topW = 56, cx = W / 2;
    // the cone, drawn row by row so the edge is rocky, not smooth
    for (var y = 20; y < H; y++) {
      var k = (y - 20) / (H - 20);
      var half = topW / 2 + (W / 2 - topW / 2) * Math.pow(k, 0.85) + Math.round(r() * 2);
      x.fillStyle = k < 0.25 ? '#5c4f56' : k < 0.6 ? '#4f4349' : '#453a40';
      x.fillRect(Math.round(cx - half), y, Math.round(half * 2), 1);
      // light side / dark side
      x.fillStyle = 'rgba(255,255,255,0.07)';
      x.fillRect(Math.round(cx - half), y, Math.round(half * 0.5), 1);
      x.fillStyle = 'rgba(0,0,0,0.16)';
      x.fillRect(Math.round(cx + half * 0.5), y, Math.round(half * 0.5), 1);
    }
    // snow cap with drippy edges
    for (var sx = -topW / 2 - 14; sx < topW / 2 + 14; sx += 3) {
      var drip = 18 + Math.floor(r() * 22);
      var top = 20 + Math.max(0, (Math.abs(sx) - topW / 2) * 1.1);
      x.fillStyle = '#ffffff';
      x.fillRect(Math.round(cx + sx), Math.round(top), 3, drip);
      x.fillStyle = '#d7e6f2';
      x.fillRect(Math.round(cx + sx), Math.round(top + drip - 2), 3, 2);
    }
    // the crater, full of hot cocoa
    x.fillStyle = '#3a2416';
    x.fillRect(cx - topW / 2 + 2, 16, topW - 4, 8);
    x.fillStyle = '#7a4a26';
    x.fillRect(cx - topW / 2 + 5, 17, topW - 10, 5);
    x.fillStyle = '#a8703c';
    x.fillRect(cx - topW / 2 + 9, 18, topW - 24, 2);
    // two cocoa rivers running down the sides
    [[-30, 1], [26, -1]].forEach(function (rv) {
      var rx = cx + rv[0];
      for (var ry = 24; ry < H - 30; ry += 2) {
        rx += (r() - 0.5 + rv[1] * -0.28) * 3;
        x.fillStyle = '#7a4a26';
        x.fillRect(Math.round(rx), ry, 5, 2);
        x.fillStyle = '#a8703c';
        x.fillRect(Math.round(rx) + 1, ry, 2, 2);
      }
    });
    // rocks and cracks
    for (var i = 0; i < 70; i++) {
      var py = 50 + r() * (H - 60);
      var kk = (py - 20) / (H - 20);
      var hh = topW / 2 + (W / 2 - topW / 2) * Math.pow(kk, 0.85) - 8;
      x.fillStyle = r() < 0.5 ? '#3a3136' : '#6a5d64';
      x.fillRect(Math.round(cx + (r() * 2 - 1) * hh), Math.round(py), 2 + Math.floor(r() * 3), 1);
    }
    return c;
  }

  // the Giant Door: 48 x 64, drawn closed or sliding open (open = 0..1)
  function drawGiantDoor(x, px, py, open, t) {
    // stone frame
    x.fillStyle = '#2a2228';
    x.fillRect(px - 4, py - 6, 56, 70);
    x.fillStyle = '#7d7078';
    x.fillRect(px - 4, py - 6, 56, 4);
    x.fillRect(px - 4, py - 6, 4, 70);
    x.fillRect(px + 48, py - 6, 4, 70);
    x.fillStyle = '#ffffff';
    x.fillRect(px - 4, py - 8, 56, 3);
    // the dark inside of the mountain, with a warm glow
    x.fillStyle = '#120c10';
    x.fillRect(px, py - 2, 48, 66);
    var glow = 0.25 + 0.1 * Math.sin(t * 3);
    x.fillStyle = 'rgba(255,150,60,' + glow + ')';
    x.fillRect(px + 8, py + 30, 32, 34);
    // the two door halves slide apart
    var gap = Math.round(open * 24);
    for (var side = 0; side < 2; side++) {
      var dx = side === 0 ? px - gap : px + 24 + gap;
      var w = 24 - gap;
      if (w <= 0) continue;
      var sx = side === 0 ? dx + gap : dx;
      x.fillStyle = '#a8322c';
      x.fillRect(sx, py - 2, w, 66);
      x.fillStyle = '#c94a3a';
      x.fillRect(sx + 2, py + 2, Math.max(0, w - 4), 26);
      x.fillRect(sx + 2, py + 32, Math.max(0, w - 4), 28);
      x.fillStyle = '#f2c14e';
      for (var ry = py + 4; ry < py + 62; ry += 14) {
        x.fillRect(side === 0 ? sx + 1 : sx + w - 3, ry, 2, 2);
      }
    }
    if (open < 0.05) {
      // a golden lock with a pickle-shaped keyhole
      x.fillStyle = '#f2c14e';
      x.fillRect(px + 17, py + 26, 14, 12);
      x.fillStyle = '#b8860b';
      x.fillRect(px + 17, py + 36, 14, 2);
      x.fillStyle = '#1e4a1a';
      x.fillRect(px + 20, py + 30, 8, 3);
      x.fillRect(px + 21, py + 29, 6, 5);
      // and a wreath on each side
      [px + 6, px + 34].forEach(function (wx) {
        x.fillStyle = '#1e6a3c'; x.fillRect(wx, py + 8, 8, 8);
        x.fillStyle = '#a8322c'; x.fillRect(wx + 2, py + 10, 4, 4);
        x.fillStyle = '#e8322c'; x.fillRect(wx + 3, py + 8, 2, 2);
      });
    }
  }

  // a barbell made of a candy cane and two giant gumdrops
  function drawBarbell(x, cx, cy, heavy) {
    for (var i = -18; i < 18; i += 4) {
      x.fillStyle = (Math.floor((i + 18) / 4) % 2) ? '#e8322c' : '#ffffff';
      x.fillRect(cx + i, cy - 1, 4, 3);
    }
    var r = 6 + heavy;
    [['#7be36a', -1], ['#b48cff', 1]].forEach(function (g) {
      var gx = cx + g[1] * (20 + r);
      x.fillStyle = g[0];
      x.fillRect(gx - r, cy - r, r * 2, r * 2);
      x.fillStyle = 'rgba(255,255,255,0.45)';
      x.fillRect(gx - r + 2, cy - r + 2, 3, 3);
      x.fillStyle = 'rgba(0,0,0,0.2)';
      x.fillRect(gx - r, cy + r - 2, r * 2, 2);
    });
  }

  G.Art = {
    cv: cv, flip: flip, shade: shade, rng: rng,
    elf: elf, giantElf: giantElf, richards: richards, susGuy: susGuy, jerry: jerry, skater: skater,
    comet: comet, cat: cat, CAT_COUNT: CAT_COLORS.length,
    PICKLE: PICKLE, MITTEN: MITTEN, MUG: MUG, SNOWMAN: SNOWMAN,
    BULB_COLORS: BULB_COLORS, drawBulb: drawBulb,
    SWEET_KINDS: SWEET_KINDS, drawSweet: drawSweet, drawSnowball: drawSnowball, drawArrow: drawArrow,
    tile: tile, isWalk: function (t) { return !!WALK[t]; },
    volcano: volcano, drawGiantDoor: drawGiantDoor, drawBarbell: drawBarbell
  };
})();
