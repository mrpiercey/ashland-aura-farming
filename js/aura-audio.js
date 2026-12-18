/* Ashland Aura Farming - every sound is made right here with the browser's
 * synthesizer. No sound files, so nothing to download and nothing to block.
 */
var G = window.G = window.G || {};

(function () {
  var ac = null, master = null, musicGain = null;
  var muted = false;
  try { muted = localStorage.getItem('aura-muted') === '1'; } catch (e) {}

  function unlock() {
    if (!ac) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        ac = new AC();
        master = ac.createGain();
        master.gain.value = muted ? 0 : 0.5;
        master.connect(ac.destination);
        musicGain = ac.createGain();
        musicGain.gain.value = 0.32;
        musicGain.connect(master);
      } catch (e) { ac = null; return; }
    }
    if (ac.state === 'suspended') { try { ac.resume(); } catch (e2) {} }
  }

  function tone(freq, start, dur, type, vol, dest, slideTo) {
    if (!ac) return;
    var o = ac.createOscillator();
    var g = ac.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, start);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g);
    g.connect(dest || master);
    o.start(start);
    o.stop(start + dur + 0.02);
  }

  function noise(start, dur, vol) {
    if (!ac) return;
    var len = Math.floor(ac.sampleRate * dur);
    var buf = ac.createBuffer(1, len, ac.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var s = ac.createBufferSource();
    var g = ac.createGain();
    g.gain.value = vol || 0.15;
    s.buffer = buf;
    s.connect(g);
    g.connect(master);
    s.start(start);
  }

  var N = { C4: 261.6, D4: 293.7, E4: 329.6, F4: 349.2, G4: 392, A4: 440, B4: 493.9,
            C5: 523.3, D5: 587.3, E5: 659.3, F5: 698.5, G5: 784, A5: 880, B5: 987.8, C6: 1046.5,
            A3: 220, G3: 196, F3: 174.6, E3: 164.8, D3: 146.8, C3: 130.8, B3: 246.9 };

  var SFX = {
    blip: function (t) { tone(880, t, 0.04, 'square', 0.08); },
    step: function (t) { tone(660, t, 0.05, 'square', 0.1); },
    door: function (t) { tone(220, t, 0.08, 'triangle', 0.25); tone(330, t + 0.07, 0.1, 'triangle', 0.2); },
    stairs: function (t) { for (var i = 0; i < 4; i++) tone(200 + i * 40, t + i * 0.09, 0.06, 'triangle', 0.2); },
    locked: function (t) { tone(140, t, 0.12, 'square', 0.15); tone(110, t + 0.12, 0.16, 'square', 0.15); },
    aura: function (t) { [N.C5, N.E5, N.G5, N.C6].forEach(function (f, i) { tone(f, t + i * 0.06, 0.14, 'triangle', 0.25); }); },
    bulb: function (t) { tone(N.E5, t, 0.08, 'square', 0.14); tone(N.B5, t + 0.07, 0.2, 'square', 0.14); },
    meow: function (t) { tone(700, t, 0.14, 'sawtooth', 0.12, null, 1100); tone(1100, t + 0.14, 0.2, 'sawtooth', 0.1, null, 600); },
    secret: function (t) { [N.G4, N.B4, N.D5, N.G5, N.B5].forEach(function (f, i) { tone(f, t + i * 0.07, 0.16, 'square', 0.13); }); },
    'throw': function (t) { tone(500, t, 0.12, 'triangle', 0.18, null, 900); },
    hit: function (t) { noise(t, 0.12, 0.2); tone(300, t, 0.1, 'square', 0.1, null, 150); },
    giggle: function (t) { [900, 1100, 900, 1200].forEach(function (f, i) { tone(f, t + i * 0.06, 0.05, 'square', 0.08); }); },
    brr: function (t) { tone(300, t, 0.25, 'sawtooth', 0.12, null, 120); },
    sonic: function (t) { tone(200, t, 0.5, 'sawtooth', 0.2, null, 1800); noise(t, 0.4, 0.12); },
    catchIt: function (t) { tone(N.A5, t, 0.06, 'square', 0.12); tone(N.C6, t + 0.05, 0.08, 'square', 0.12); },
    oops: function (t) { tone(330, t, 0.1, 'square', 0.12); tone(247, t + 0.1, 0.18, 'square', 0.12); },
    good: function (t) { tone(N.G5, t, 0.07, 'square', 0.13); tone(N.C6, t + 0.07, 0.14, 'square', 0.13); },
    rumble: function (t) { noise(t, 0.9, 0.25); tone(60, t, 0.9, 'sawtooth', 0.25, null, 40); },
    fanfare: function (t) {
      var seq = [[N.C5, 0], [N.C5, 0.12], [N.C5, 0.24], [N.E5, 0.36], [N.G5, 0.54], [N.E5, 0.7], [N.G5, 0.82], [N.C6, 1.0]];
      seq.forEach(function (s) { tone(s[0], t + s[1], s[0] === N.C6 ? 0.6 : 0.14, 'square', 0.16); });
      [[N.C4, 0], [N.G3, 0.36], [N.C4, 0.82], [N.E4, 1.0]].forEach(function (s) { tone(s[0], t + s[1], 0.3, 'triangle', 0.25); });
    }
  };

  function sfx(name) {
    if (!ac || muted) return;
    var f = SFX[name];
    if (f) { try { f(ac.currentTime + 0.005); } catch (e) {} }
  }

  // ---- music: tiny looping chiptunes, all original ------------------------
  // each song: tempo (seconds per step) + a lead line and a bass line,
  // written as note names with '-' for "keep quiet"
  var SONGS = {
    school: {
      step: 0.2,
      lead: 'E5 - G5 - E5 - C5 - D5 - F5 - D5 - B4 - C5 - E5 - G5 - C6 - B5 - G5 - E5 - - - ' +
            'A4 - C5 - E5 - C5 - B4 - D5 - G5 - D5 - C5 - E5 - D5 - B4 - C5 - - - - - - -',
      bass: 'C3 - - - G3 - - - D3 - - - G3 - - - C3 - - - E3 - - - G3 - - - C3 - - - ' +
            'A3 - - - E3 - - - G3 - - - D3 - - - C3 - - - G3 - - - C3 - - - G3 - - -'
    },
    battle: {
      step: 0.14,
      lead: 'A4 A4 C5 A4 E5 - D5 C5 A4 A4 C5 A4 G5 - E5 - F5 F5 A5 F5 E5 - C5 D5 E5 - D5 - C5 B4 A4 -',
      bass: 'A3 - A3 - A3 - A3 - A3 - A3 - E3 - E3 - F3 - F3 - C3 - C3 - E3 - E3 - A3 - E3 -'
    },
    volcano: {
      step: 0.26,
      lead: 'D4 - - F4 - - A4 - G4 - - F4 - - E4 - D4 - - F4 - - A4 - C5 - - A4 - - - -',
      bass: 'D3 - - - D3 - - - C3 - - - C3 - - - D3 - - - D3 - - - F3 - - - E3 - - -'
    },
    party: {
      step: 0.15,
      lead: 'C5 E5 G5 C6 G5 E5 C5 - D5 F5 A5 D5 A5 F5 D5 - E5 G5 B5 E5 B5 G5 E5 - G5 B5 D5 G5 C6 - C6 -',
      bass: 'C3 - G3 - C3 - G3 - D3 - A3 - D3 - A3 - E3 - B3 - E3 - B3 - G3 - D3 - C3 - C3 -'
    }
  };
  Object.keys(SONGS).forEach(function (k) {
    SONGS[k].lead = SONGS[k].lead.split(/\s+/);
    SONGS[k].bass = SONGS[k].bass.split(/\s+/);
  });

  var songName = null, songStep = 0, nextTime = 0, timer = null;

  function tick() {
    if (!ac || !songName) return;
    var s = SONGS[songName];
    while (nextTime < ac.currentTime + 0.25) {
      var ln = s.lead[songStep % s.lead.length];
      var bn = s.bass[songStep % s.bass.length];
      if (ln && ln !== '-' && N[ln]) tone(N[ln], nextTime, s.step * 1.6, 'square', 0.12, musicGain);
      if (bn && bn !== '-' && N[bn]) tone(N[bn], nextTime, s.step * 2.6, 'triangle', 0.3, musicGain);
      nextTime += s.step;
      songStep++;
    }
  }

  function music(name) {
    if (name === songName) return;
    songName = SONGS[name] ? name : null;
    songStep = 0;
    if (ac) nextTime = ac.currentTime + 0.1;
    if (!timer) timer = setInterval(function () {
      if (ac && nextTime < ac.currentTime) nextTime = ac.currentTime + 0.05;
      tick();
    }, 80);
  }

  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem('aura-muted', muted ? '1' : '0'); } catch (e) {}
    if (master) master.gain.value = muted ? 0 : 0.5;
    var b = document.getElementById('mute-btn');
    if (b) b.classList.toggle('muted', muted);
  }

  G.Audio = {
    unlock: unlock, sfx: sfx, music: music, toggleMute: toggleMute,
    isMuted: function () { return muted; }
  };

  window.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('mute-btn');
    if (b) b.classList.toggle('muted', muted);
  });
})();
