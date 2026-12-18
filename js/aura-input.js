/* Ashland Aura Farming - keyboard + touch input */
var G = window.G = window.G || {};

(function () {
  var held = { up: false, down: false, left: false, right: false, run: false, action: false };
  var actionPressed = false;   // edge-triggered
  var dirPressed = { up: false, down: false, left: false, right: false };
  var textMode = false;        // typing initials: letter keys are letters, not WASD
  var typed = [];

  var KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right'
  };
  var ACTION = { Space: 1, Enter: 1, NumpadEnter: 1, KeyZ: 1, KeyE: 1, KeyF: 1 };

  function press(dir) {
    if (!held[dir]) dirPressed[dir] = true;
    held[dir] = true;
  }
  function release(dir) { held[dir] = false; }

  window.addEventListener('keydown', function (e) {
    if (G.Audio) G.Audio.unlock();
    if (e.repeat) {
      if (KEYMAP[e.code] || ACTION[e.code]) e.preventDefault();
      return;
    }
    if (textMode) {
      var lm = /^Key([A-Z])$/.exec(e.code);
      if (lm) { typed.push(lm[1]); e.preventDefault(); return; }
      if (e.code === 'Backspace') { typed.push('<'); e.preventDefault(); return; }
    }
    var d = KEYMAP[e.code];
    if (d) { press(d); e.preventDefault(); }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyX') held.run = true;
    if (e.code === 'KeyM' && G.Audio && !textMode) G.Audio.toggleMute();
    if (ACTION[e.code]) {
      actionPressed = true;
      held.action = true;
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', function (e) {
    var d = KEYMAP[e.code];
    if (d) release(d);
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyX') held.run = false;
    if (ACTION[e.code]) held.action = false;
  });
  // a window that loses focus never hears the keyup: let go of everything
  window.addEventListener('blur', function () {
    held.up = held.down = held.left = held.right = held.run = held.action = false;
  });

  function bindTouch() {
    var mute = document.getElementById('mute-btn');
    if (mute) {
      mute.addEventListener('click', function () {
        G.Audio.unlock();
        G.Audio.toggleMute();
        mute.blur();
      });
    }
    // a click or tap on the game: the main game decides what it means
    // (walk there, talk to someone, or just press GO)
    var cv = document.getElementById('game');
    cv.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      G.Audio.unlock();
      if (G.onCanvasTap) G.onCanvasTap(e);
      else actionPressed = true;
    }, { passive: false });

    var isTouch = ('ontouchstart' in window) ||
      (navigator.maxTouchPoints > 0 && window.matchMedia('(pointer: coarse)').matches);
    if (!isTouch) return;
    document.body.classList.add('touch');

    // keep phones and tablets from zooming the game
    var lastTapEnd = 0;
    document.addEventListener('touchend', function (e) {
      var now = Date.now();
      if (now - lastTapEnd <= 350 && e.cancelable) e.preventDefault();
      lastTapEnd = now;
    }, { passive: false });
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (ev) {
      document.addEventListener(ev, function (e) {
        if (e.cancelable) e.preventDefault();
      }, { passive: false });
    });
    document.addEventListener('touchmove', function (e) {
      if (e.touches.length > 1 && e.cancelable) e.preventDefault();
    }, { passive: false });

    // The pad reads the finger's POSITION, so a thumb can slide between
    // directions without lifting off.
    var pad = document.getElementById('dpad');
    var btns = {
      up: document.getElementById('d-up'), down: document.getElementById('d-down'),
      left: document.getElementById('d-left'), right: document.getElementById('d-right')
    };
    var padTouch = null;

    function padDir(clientX, clientY) {
      var r = pad.getBoundingClientRect();
      var dx = clientX - (r.left + r.width / 2);
      var dy = clientY - (r.top + r.height / 2);
      if (dx * dx + dy * dy < (r.width * 0.16) * (r.width * 0.16)) return null;
      return Math.abs(dx) > Math.abs(dy)
        ? (dx > 0 ? 'right' : 'left')
        : (dy > 0 ? 'down' : 'up');
    }
    function padSet(dir) {
      ['up', 'down', 'left', 'right'].forEach(function (d) {
        if (d === dir) { press(d); } else { release(d); }
        if (btns[d]) btns[d].classList.toggle('pressed', d === dir);
      });
    }
    function padClear() {
      padTouch = null;
      ['up', 'down', 'left', 'right'].forEach(function (d) {
        release(d);
        if (btns[d]) btns[d].classList.remove('pressed');
      });
    }
    pad.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      G.Audio.unlock();
      padTouch = e.pointerId;
      if (pad.setPointerCapture) { try { pad.setPointerCapture(e.pointerId); } catch (err) {} }
      padSet(padDir(e.clientX, e.clientY));
    }, { passive: false });
    pad.addEventListener('pointermove', function (e) {
      if (padTouch === null || e.pointerId !== padTouch) return;
      e.preventDefault();
      padSet(padDir(e.clientX, e.clientY));
    }, { passive: false });
    ['pointerup', 'pointercancel'].forEach(function (ev) {
      pad.addEventListener(ev, function (e) {
        if (padTouch !== null && e.pointerId !== padTouch) return;
        e.preventDefault();
        padClear();
      }, { passive: false });
    });
    window.addEventListener('pointerup', function () { if (padTouch !== null) padClear(); });

    var a = document.getElementById('a-btn');
    a.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      G.Audio.unlock();
      actionPressed = true;
      held.action = true;
    }, { passive: false });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
      a.addEventListener(ev, function () { held.action = false; });
    });
  }

  G.Input = {
    held: held,
    init: bindTouch,
    consumeAction: function () {
      var v = actionPressed;
      actionPressed = false;
      return v;
    },
    pressAction: function () { actionPressed = true; },
    consumeDir: function (dir) {
      var v = dirPressed[dir];
      dirPressed[dir] = false;
      return v;
    },
    // the first direction pressed since last asked, or null
    consumeAnyDir: function () {
      var out = null;
      ['up', 'down', 'left', 'right'].forEach(function (d) {
        if (dirPressed[d] && !out) out = d;
        dirPressed[d] = false;
      });
      return out;
    },
    setTextMode: function (on) { textMode = !!on; typed = []; },
    consumeTyped: function () { var t = typed; typed = []; return t; },
    clearEdges: function () {
      actionPressed = false;
      dirPressed.up = dirPressed.down = dirPressed.left = dirPressed.right = false;
    }
  };
})();
