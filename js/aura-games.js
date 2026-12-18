/* Ashland Aura Farming - the battles.
 *
 * RULE NUMBER ONE: nobody can ever lose. Every battle keeps going until the
 * player wins. Running out of warmth just means Comet shows up with cocoa.
 *
 * Each game is an object with update(dt) and draw(ctx), drawn in the
 * 320x240 play area. When it is over it calls done({ oops: n }) where
 * "oops" counts the wipeouts (enough of those unlocks SNOWBALL FRENZY).
 */
var G = window.G = window.G || {};

(function () {
  var SW = 320, SH = 240;
  var A = G.Art;

  function font(px) { return px + 'px "Press Start 2P", monospace'; }
  function text(ctx, s, x, y, px, color, align) {
    ctx.font = font(px);
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#10142a';
    ctx.fillText(s, x + 1, y + 1);
    ctx.fillStyle = color || '#ffffff';
    ctx.fillText(s, x, y);
    ctx.textAlign = 'left';
  }
  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(16,20,48,0.92)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, w, 2); ctx.fillRect(x, y + h - 2, w, 2);
    ctx.fillRect(x, y, 2, h); ctx.fillRect(x + w - 2, y, 2, h);
    ctx.fillStyle = '#7fd4ff';
    ctx.fillRect(x + 2, y + 2, w - 4, 1);
  }

  // the "how to play" card before a battle and the "you did it" card after
  function card(ctx, title, lines, t, color) {
    var h = 58 + lines.length * 14;
    var y = Math.round((SH - h) / 2);
    panel(ctx, 20, y, SW - 40, h);
    text(ctx, title, SW / 2, y + 12, 10, color || '#ffe36a');
    lines.forEach(function (l, i) { text(ctx, l, SW / 2, y + 34 + i * 14, 8, '#ffffff'); });
    if (Math.floor(t * 2.5) % 2 === 0) text(ctx, 'PRESS ENTER!', SW / 2, y + h - 18, 8, '#7fd4ff');
  }

  function base(g, title, how) {
    g.phase = 'intro';
    g.t = 0;
    g.oops = 0;
    g.title = title;
    g.how = how;
    g.winLines = g.winLines || ['NICE WORK!'];
    g.update = function (dt) {
      g.t += dt;
      if (g.phase === 'intro') {
        if (g.t > 0.4 && G.Input.consumeAction()) { g.phase = 'play'; g.t = 0; G.Audio.sfx('good'); G.Input.clearEdges(); }
        return;
      }
      if (g.phase === 'done') {
        if (g.t > 0.8 && G.Input.consumeAction()) { g.phase = 'gone'; g.done({ oops: g.oops, score: g.score || 0 }); }
        return;
      }
      if (g.phase === 'play') g.play(dt);
    };
    g.draw = function (ctx) {
      g.paint(ctx);
      if (g.phase === 'intro') card(ctx, g.title, g.how, g.t);
      if (g.phase === 'done') card(ctx, g.winTitle || 'YOU DID IT!', g.winLines, g.t, '#7be36a');
    };
    g.win = function () {
      if (g.phase !== 'play') return;
      g.phase = 'done';
      g.t = 0;
      G.Audio.sfx('fanfare');
      G.Input.clearEdges();
    };
    return g;
  }

  // =========================================================================
  // THE ARENA: snowball battle, snowball frenzy, raining sweets, Giant Elf
  // =========================================================================
  function arena(mode, opts, done) {
    var g = { done: done, mode: mode };
    var frames = opts.frames;
    var power = opts.power || 1;
    var maxWarm = opts.warmth || 3;
    var px = SW / 2, anim = 0, cool = 0, safe = 0;
    var warm = maxWarm;
    var sonic = 0, SONIC_MAX = 5;
    var balls = [];      // snowballs: {x, y, vx, vy, r, mine, sonic}
    var sweets = [];     // {x, y, vy, kind}
    var puffs = [];      // {x, y, t, text, color}
    var flash = 0, shake = 0;
    var cocoa = null;    // the "Comet brings cocoa" pause
    var elfFrames = [A.elf(1, '#c43a3a'), A.elf(2, '#2e8f57'), A.elf(3, '#3a63c4'), A.elf(4, '#d9a520')];
    var comet = A.comet();
    var slots, spawnT = 1, timeLeft = 0, sweetT = 0.5;
    var boss = null, bossFrames = null, sus = null;

    g.score = 0;
    if (mode === 'snowball') {
      g.goal = 14;
      slots = [{ x: 62, y: 96 }, { x: 160, y: 80 }, { x: 258, y: 96 }];
      base(g, 'SNOWBALL BATTLE!', ['LEFT / RIGHT: SLIDE AROUND', 'ENTER: THROW A SNOWBALL', 'TAG THE ELVES ' + g.goal + ' TIMES!', '5 TAGS = SUPER SONIC SNOWBALL']);
      g.winTitle = 'THE ELVES GIVE UP!';
      g.winLines = ['THE SNOWBALL SQUAD IS', 'LAUGHING TOO HARD TO THROW!'];
    } else if (mode === 'frenzy') {
      timeLeft = 25;
      slots = [{ x: 50, y: 96 }, { x: 122, y: 76 }, { x: 198, y: 76 }, { x: 270, y: 96 }, { x: 160, y: 118 }];
      base(g, 'SNOWBALL FRENZY!', ['THE ELVES CAN NOT THROW BACK!', 'ENTER: THROW A SNOWBALL', 'BEFORE TIME RUNS OUT!']);
      g.winTitle = 'FRENZY OVER!';
    } else if (mode === 'sweets') {
      g.goal = 20;
      sus = A.susGuy();
      base(g, 'RAINING SWEETS!', ['SUS GUY MAKES IT RAIN!', 'LEFT / RIGHT: SLIDE AROUND', 'CATCH ' + g.goal + ' SWEETS!']);
      g.winTitle = 'SWEET!';
      g.winLines = ['YOUR POCKETS ARE FULL', 'OF SUPER ULTIMATE SWEETS!'];
    } else {
      g.goal = 44;
      bossFrames = A.giantElf();
      boss = { x: SW / 2, t: 0, wob: 0, throwT: 2, phase: 1, say: '', sayT: 0 };
      base(g, 'THE GIANT ELF!', ['ENTER: THROW A SNOWBALL', 'FILL HIS JOLLY METER!', 'CATCH SWEETS TO CHARGE UP', 'SUPER SONIC SNOWBALLS!']);
      g.winTitle = 'HO HO HO HA HA HA!';
      g.winLines = ['THE GIANT ELF IS LAUGHING', 'SO HARD HE IS SHRINKING!'];
    }
    if (slots) slots.forEach(function (s) { s.up = 0; s.elf = 0; s.threw = true; s.hit = 0; });

    function puff(x, y, s, color) { puffs.push({ x: x, y: y, t: 0, text: s, color: color || '#ffffff' }); }

    function throwBall() {
      var isSonic = sonic >= SONIC_MAX;
      if (isSonic) {
        sonic = 0;
        balls.push({ x: px, y: 190, vx: 0, vy: -420, r: 9, mine: true, sonic: true });
        G.Audio.sfx('sonic');
        flash = 0.25;
        puff(px, 168, 'SUPER SONIC!', '#7fd4ff');
      } else {
        balls.push({ x: px, y: 192, vx: 0, vy: -250, r: 4, mine: true });
        G.Audio.sfx('throw');
      }
      cool = 0.32;
    }

    function tag(points, x, y, wasSonic) {
      g.score += points;
      if (!wasSonic) sonic = Math.min(SONIC_MAX, sonic + 1);
      G.Audio.sfx('hit');
      G.Audio.sfx('giggle');
      puff(x, y, '+' + points, '#ffe36a');
      if (g.goal && g.score >= g.goal) { g.score = g.goal; g.win(); }
    }

    function chill() {
      if (safe > 0 || cocoa) return;
      warm--;
      safe = 1.2;
      shake = 0.25;
      G.Audio.sfx('brr');
      puff(px, 176, 'BRR!', '#7fd4ff');
      if (warm <= 0) {
        // you can not lose: Comet zooms in with hot cocoa and you keep going
        g.oops++;
        cocoa = { t: 0 };
        balls = balls.filter(function (b) { return b.mine; });
      }
    }

    g.play = function (dt) {
      var held = G.Input.held;
      if (cocoa) {
        cocoa.t += dt;
        if (cocoa.t > 1.2 && warm <= 0) { warm = maxWarm; G.Audio.sfx('aura'); }
        if (cocoa.t > 2.6) { cocoa = null; safe = 1.5; }
        G.Input.clearEdges();
        return;
      }
      var sp = 130 * dt;
      if (held.left) { px -= sp; anim += dt * 9; }
      else if (held.right) { px += sp; anim += dt * 9; }
      else anim = 0;
      px = Math.max(14, Math.min(SW - 14, px));
      cool -= dt; safe -= dt; flash -= dt; shake -= dt;

      var act = G.Input.consumeAction();
      if (mode !== 'sweets' && (act || held.action) && cool <= 0) throwBall();

      // ---- elves popping up behind the snow forts --------------------------
      if (slots) {
        spawnT -= dt;
        if (spawnT <= 0) {
          var free = slots.filter(function (s) { return s.up <= 0 && s.hit <= 0; });
          if (free.length) {
            var s = free[Math.floor(Math.random() * free.length)];
            s.up = s.dur = mode === 'frenzy' ? 1.3 : 2.1;
            s.elf = Math.floor(Math.random() * elfFrames.length);
            s.threw = mode === 'frenzy' || Math.random() < 0.3;
            s.throwAt = s.up - 0.7;
          }
          spawnT = mode === 'frenzy' ? 0.35 + Math.random() * 0.35 : 0.7 + Math.random() * 0.7;
        }
        slots.forEach(function (s) {
          if (s.hit > 0) s.hit -= dt;
          if (s.up > 0) {
            s.up -= dt;
            if (!s.threw && s.up < s.throwAt) {
              s.threw = true;
              var dx = px - s.x, dy = 196 - s.y;
              var d = Math.sqrt(dx * dx + dy * dy);
              balls.push({ x: s.x, y: s.y, vx: dx / d * 95, vy: dy / d * 95, r: 4 });
            }
          }
        });
      }
      if (mode === 'frenzy') {
        timeLeft -= dt;
        if (timeLeft <= 0) {
          timeLeft = 0;
          g.winLines = ['YOU TAGGED ' + g.score + ' ELVES!'];
          g.win();
        }
      }

      // ---- the Giant Elf ----------------------------------------------------
      if (boss) {
        boss.t += dt;
        boss.wob -= dt;
        boss.sayT -= dt;
        var ph = g.score >= g.goal * 2 / 3 ? 3 : g.score >= g.goal / 3 ? 2 : 1;
        if (ph !== boss.phase) {
          boss.phase = ph;
          boss.say = ph === 2 ? 'HO HO HOLD ON! I AM JUST WARMING UP!' : 'SUS GUY! MAKE IT RAIN SWEETS!';
          boss.sayT = 3;
          G.Audio.sfx('rumble');
          shake = 0.5;
        }
        boss.x = SW / 2 + Math.sin(boss.t * (0.7 + ph * 0.25)) * 105;
        boss.throwT -= dt;
        if (boss.throwT <= 0) {
          boss.throwT = ph === 1 ? 1.9 : 1.5;
          var spread = ph >= 2 ? [-0.32, 0.32] : [0];
          spread.forEach(function (a) {
            var bdx = px - boss.x, bdy = 196 - 110;
            var ang = Math.atan2(bdy, bdx) + a;
            balls.push({ x: boss.x, y: 110, vx: Math.cos(ang) * 88, vy: Math.sin(ang) * 88, r: 7 });
          });
        }
      }

      // ---- sweets falling from the sky -------------------------------------
      if (mode === 'sweets' || (boss && boss.phase === 3)) {
        sweetT -= dt;
        if (sweetT <= 0) {
          sweetT = mode === 'sweets' ? 0.42 : 0.9;
          sweets.push({
            x: 16 + Math.random() * (SW - 32), y: mode === 'sweets' ? 70 : -8,
            vy: 62 + Math.random() * 45, kind: A.SWEET_KINDS[Math.floor(Math.random() * A.SWEET_KINDS.length)]
          });
        }
      }
      sweets = sweets.filter(function (s) {
        s.y += s.vy * dt;
        if (s.y > 184 && s.y < 218 && Math.abs(s.x - px) < 15) {
          G.Audio.sfx('catchIt');
          if (mode === 'sweets') {
            g.score++;
            puff(s.x, 180, 'YUM!', '#ff9ccb');
            if (g.score >= g.goal) g.win();
          } else {
            sonic = Math.min(SONIC_MAX, sonic + 2);
            puff(s.x, 180, 'SONIC UP!', '#7fd4ff');
          }
          return false;
        }
        return s.y < SH + 10;
      });

      // ---- snowballs --------------------------------------------------------
      balls = balls.filter(function (b) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.mine) {
          var pts = b.sonic ? power * 3 : power;
          if (slots) {
            for (var i = 0; i < slots.length; i++) {
              var s = slots[i];
              if (s.up > 0 && Math.abs(b.x - s.x) < (b.sonic ? 20 : 12) && b.y < s.y + 6 && b.y > s.y - 26) {
                s.up = 0; s.hit = 0.6;
                tag(mode === 'frenzy' ? 1 : pts, s.x, s.y - 24, b.sonic);
                if (!b.sonic) return false;
              }
            }
          }
          if (boss && Math.abs(b.x - boss.x) < 26 && b.y < 118 && b.y > 20 && !b.used) {
            b.used = true;
            boss.wob = 0.35;
            tag(pts, boss.x, 30, b.sonic);
            return false;
          }
          return b.y > -12;
        }
        // an elf's snowball
        if (b.y > 186 && b.y < 214 && Math.abs(b.x - px) < 8 + b.r) { chill(); return false; }
        return b.y < SH + 10 && b.x > -10 && b.x < SW + 10;
      });

      puffs = puffs.filter(function (p) { p.t += dt; return p.t < 0.9; });
    };

    function drawFort(ctx, x, y) {
      ctx.fillStyle = '#b9d2e6';
      ctx.fillRect(x - 26, y - 2, 52, 22);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 26, y - 4, 52, 18);
      ctx.fillRect(x - 26, y - 9, 12, 6); ctx.fillRect(x - 6, y - 9, 12, 6); ctx.fillRect(x + 14, y - 9, 12, 6);
      ctx.fillStyle = '#dce9f3';
      ctx.fillRect(x - 22, y + 2, 10, 2); ctx.fillRect(x + 6, y + 8, 12, 2);
    }

    g.paint = function (ctx) {
      ctx.save();
      if (shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * 4), Math.round((Math.random() - 0.5) * 4));
      var i;
      // ---- background -------------------------------------------------------
      if (boss) {
        ctx.fillStyle = '#1c151c'; ctx.fillRect(0, 0, SW, SH);
        for (i = 0; i < 40; i++) {
          ctx.fillStyle = i % 2 ? '#2a2029' : '#241a22';
          ctx.fillRect((i * 67) % SW, (i * 41) % 150, 14, 5);
        }
        ctx.fillStyle = '#3a2c34'; ctx.fillRect(0, 150, SW, 90);
        ctx.fillStyle = '#4a3a42'; ctx.fillRect(0, 150, SW, 3);
        // pools of glowing cocoa
        var gl = 0.5 + 0.2 * Math.sin(g.t * 2);
        ctx.fillStyle = 'rgba(200,110,50,' + gl + ')';
        ctx.fillRect(0, 226, SW, 14);
        ctx.fillStyle = '#7a4a26'; ctx.fillRect(0, 230, SW, 10);
        // icicles
        ctx.fillStyle = '#cfe6f5';
        for (i = 0; i < 16; i++) ctx.fillRect(i * 21 + 4, 0, 5, 6 + (i * 7) % 11);
      } else if (mode === 'sweets') {
        for (var ty = 0; ty < SH; ty += 16) {
          for (var tx = 0; tx < SW; tx += 16) {
            ctx.fillStyle = ((tx + ty) / 16) % 2 ? '#f4efe6' : '#e6ddd0';
            ctx.fillRect(tx, ty, 16, 16);
          }
        }
        ctx.fillStyle = '#7fb7dd'; ctx.fillRect(0, 0, SW, 96);
        ctx.fillStyle = '#5a93bb'; ctx.fillRect(0, 92, SW, 4);
        // SUS Guy up on the lunch counter, arms full of sweets
        ctx.fillStyle = '#8a5a2e'; ctx.fillRect(100, 84, 120, 12);
        ctx.fillStyle = '#c99a5a'; ctx.fillRect(100, 84, 120, 3);
        var sf = sus.down[Math.floor(g.t * 6) % 2 ? 1 : 2];
        ctx.drawImage(sf, 0, 0, 16, sf.height, 144, 84 - sf.height * 2, 32, sf.height * 2);
      } else {
        ctx.fillStyle = '#bfe1f6'; ctx.fillRect(0, 0, SW, 60);
        ctx.fillStyle = '#eef7fd'; ctx.fillRect(0, 54, SW, SH - 54);
        // far-away pines
        for (i = 0; i < 12; i++) {
          var tx2 = i * 29 - 6;
          ctx.fillStyle = '#2e7a4c';
          ctx.fillRect(tx2 + 8, 30, 6, 8); ctx.fillRect(tx2 + 5, 38, 12, 8); ctx.fillRect(tx2 + 2, 46, 18, 9);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(tx2 + 8, 30, 6, 2); ctx.fillRect(tx2 + 5, 38, 6, 2);
        }
        ctx.fillStyle = '#dbeaf5';
        for (i = 0; i < 14; i++) ctx.fillRect((i * 53) % SW, 130 + (i * 29) % 100, 18, 2);
      }

      // ---- elves and their forts --------------------------------------------
      if (slots) {
        slots.forEach(function (s) {
          if (s.up > 0 || s.hit > 0) {
            var f = elfFrames[s.elf].down[0];
            // pop up fast, duck back down fast (or drop when tagged)
            var rise = s.hit > 0 ? (s.hit / 0.6) * 22 : Math.min(1, Math.min(s.up, s.dur - s.up) * 6) * 22;
            ctx.drawImage(f, 0, 0, 16, f.height, s.x - 16, s.y - Math.round(rise) - 20, 32, f.height * 2);
          }
          drawFort(ctx, s.x, s.y);
        });
      }
      if (boss) {
        var bf = bossFrames.down[boss.wob > 0 ? 0 : 1 + Math.floor(boss.t * 5) % 2];
        var sc = 3;
        var bx = Math.round(boss.x - 8 * sc), by = 124 - bf.height * sc;
        if (boss.wob > 0) bx += Math.round(Math.sin(boss.wob * 60) * 3);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath(); ctx.ellipse(boss.x, 126, 26, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.drawImage(bf, 0, 0, 16, bf.height, bx, by, 16 * sc, bf.height * sc);
        if (boss.sayT > 0) {
          panel(ctx, 10, 132, SW - 20, 22);
          text(ctx, boss.say, SW / 2, 139, 7, '#ffe36a');
        }
      }

      // ---- sweets, snowballs, the player ------------------------------------
      sweets.forEach(function (s) { A.drawSweet(ctx, s.kind, s.x, s.y); });
      balls.forEach(function (b) {
        if (b.sonic) {
          for (var r = 0; r < 3; r++) {
            ctx.strokeStyle = 'rgba(127,212,255,' + (0.7 - r * 0.2) + ')';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(b.x, b.y + 10 + r * 12, 10 + r * 5, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
          }
        }
        A.drawSnowball(ctx, b.x, b.y, b.r);
      });
      if (!(safe > 0 && Math.floor(g.t * 14) % 2)) {
        var pf = frames.up[anim ? 1 + (Math.floor(anim) % 2) : 0];
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath(); ctx.ellipse(px, 218, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.drawImage(pf, 0, 0, 16, pf.height, Math.round(px) - 16, 218 - pf.height * 2, 32, pf.height * 2);
        if (mode === 'sweets') {
          // a basket held overhead
          ctx.fillStyle = '#8a5a2e'; ctx.fillRect(Math.round(px) - 14, 174, 28, 8);
          ctx.fillStyle = '#c99a5a'; ctx.fillRect(Math.round(px) - 14, 174, 28, 2);
        } else if (sonic >= SONIC_MAX) {
          ctx.strokeStyle = 'rgba(127,212,255,' + (0.5 + 0.4 * Math.sin(g.t * 12)) + ')';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(px, 196, 20 + Math.sin(g.t * 8) * 2, 0, Math.PI * 2); ctx.stroke();
        }
      }
      puffs.forEach(function (p) { text(ctx, p.text, p.x, p.y - p.t * 24, 8, p.color); });
      if (flash > 0) { ctx.fillStyle = 'rgba(190,235,255,' + Math.min(0.6, flash * 2.4) + ')'; ctx.fillRect(0, 0, SW, SH); }
      ctx.restore();

      // ---- the top bar ------------------------------------------------------
      ctx.fillStyle = 'rgba(16,20,48,0.82)';
      ctx.fillRect(0, 0, SW, 18);
      if (mode !== 'sweets' && mode !== 'frenzy') {
        for (i = 0; i < maxWarm; i++) {
          ctx.globalAlpha = i < warm ? 1 : 0.25;
          ctx.drawImage(A.MUG, 4 + i * 12, 4);
        }
        ctx.globalAlpha = 1;
      }
      if (mode === 'snowball') text(ctx, 'TAGS ' + g.score + '/' + g.goal, SW - 6, 5, 8, '#ffffff', 'right');
      if (mode === 'sweets') text(ctx, 'SWEETS ' + g.score + '/' + g.goal, SW / 2, 5, 8, '#ff9ccb');
      if (mode === 'frenzy') {
        text(ctx, 'TAGS ' + g.score, 6, 5, 8, '#ffe36a', 'left');
        text(ctx, 'TIME ' + Math.ceil(timeLeft), SW - 6, 5, 8, '#ffffff', 'right');
      }
      if (boss) {
        text(ctx, 'JOLLY', SW - 150, 5, 8, '#ffe36a', 'left');
        ctx.fillStyle = '#10142a'; ctx.fillRect(SW - 106, 4, 100, 10);
        ctx.fillStyle = '#ff5a7a'; ctx.fillRect(SW - 105, 5, Math.round(98 * g.score / g.goal), 8);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(SW - 106 + 33, 4, 1, 10); ctx.fillRect(SW - 106 + 66, 4, 1, 10);
      }
      if (mode !== 'sweets') {
        // the Super Sonic meter
        ctx.fillStyle = 'rgba(16,20,48,0.82)';
        ctx.fillRect(0, SH - 14, 118, 14);
        text(ctx, 'SONIC', 4, SH - 11, 8, '#7fd4ff', 'left');
        for (i = 0; i < SONIC_MAX; i++) {
          ctx.fillStyle = i < sonic ? (sonic >= SONIC_MAX && Math.floor(g.t * 8) % 2 ? '#ffffff' : '#7fd4ff') : '#2a3560';
          ctx.fillRect(50 + i * 13, SH - 11, 10, 8);
        }
      }
      if (cocoa) {
        panel(ctx, 30, 84, SW - 60, 62);
        text(ctx, 'BRRR! TOO CHILLY!', SW / 2, 94, 10, '#7fd4ff');
        text(ctx, 'COMET ZOOMS IN WITH', SW / 2, 114, 8, '#ffffff');
        text(ctx, 'HOT COCOA. KEEP GOING!', SW / 2, 126, 8, '#ffffff');
        var cx = -30 + cocoa.t / 2.6 * (SW + 60);
        ctx.drawImage(comet[Math.floor(cocoa.t * 8) % 2], 0, 0, 16, 16, Math.round(cx), 150, 32, 32);
        ctx.drawImage(A.MUG, 0, 0, 10, 10, Math.round(cx) + 34, 158, 20, 20);
      }
    };
    return g;
  }

  // =========================================================================
  // CARTWHEEL BATTLE: press the arrows in order to spin
  // =========================================================================
  function cartwheel(opts, done) {
    var g = { done: done };
    var frames = opts.frames;
    var elf = A.elf(2, '#e06a92');
    var DIRS = ['up', 'right', 'down', 'left'];
    var round = 0, seq = [], idx = 0, misses = 0;
    var stage = 'you', st = 0;      // you | nice | elf
    var spin = 0, spinTo = 0, wobble = 0, elfSpin = 0, dizzy = false;

    function newRound() {
      seq = [];
      for (var i = 0; i < 4 + round; i++) seq.push(DIRS[Math.floor(Math.random() * 4)]);
      idx = 0; spin = 0; spinTo = 0;
      stage = 'you'; st = 0;
      G.Input.clearEdges();
    }
    g.peek = function () { return stage === 'you' && wobble <= 0 ? seq[idx] : null; };   // test hook
    base(g, 'CARTWHEEL BATTLE!', ['PRESS THE ARROWS IN ORDER', 'TO DO A CARTWHEEL!', 'BEAT TWIRL 3 TIMES.']);
    g.winTitle = 'TWIRL IS TOO DIZZY!';
    g.winLines = ['YOU ARE THE', 'CARTWHEEL CHAMPION!'];
    newRound();

    g.play = function (dt) {
      st += dt;
      wobble -= dt;
      spin += (spinTo - spin) * Math.min(1, dt * 12);
      if (stage === 'you') {
        var d = G.Input.consumeAnyDir();
        G.Input.consumeAction();
        if (d && wobble <= 0) {
          if (d === seq[idx]) {
            idx++;
            spinTo = idx / seq.length * Math.PI * 2;
            G.Audio.sfx('step');
            if (idx >= seq.length) { stage = 'nice'; st = 0; G.Audio.sfx('good'); }
          } else {
            misses++;
            if (misses % 3 === 0) g.oops++;
            idx = 0; spinTo = 0;
            wobble = 0.5;
            G.Audio.sfx('oops');
          }
        }
      } else if (stage === 'nice') {
        if (st > 0.9) { stage = 'elf'; st = 0; dizzy = round >= 2; }
      } else {
        elfSpin = Math.min(1, st / 1.1) * Math.PI * 2;
        if (st > (dizzy ? 2.2 : 1.5)) {
          round++;
          elfSpin = 0;
          if (round >= 3) g.win(); else newRound();
        }
      }
    };

    function drawSpinner(ctx, f, x, y, ang, scale) {
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath(); ctx.ellipse(x, y + 2, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save();
      var h = f.height * scale;
      ctx.translate(x, y - h / 2);
      ctx.rotate(ang);
      ctx.drawImage(f, 0, 0, 16, f.height, -8 * scale, -h / 2, 16 * scale, h);
      ctx.restore();
    }

    g.paint = function (ctx) {
      // the gym floor
      ctx.fillStyle = '#c9965a'; ctx.fillRect(0, 0, SW, SH);
      for (var y = 0; y < SH; y += 12) { ctx.fillStyle = (y / 12) % 2 ? '#c08c50' : '#d2a066'; ctx.fillRect(0, y, SW, 11); }
      ctx.fillStyle = '#8a2a2a'; ctx.fillRect(0, 0, SW, 36);
      ctx.fillStyle = '#6a1a1a'; for (var cx = 0; cx < SW; cx += 16) ctx.fillRect(cx, 0, 2, 36);
      // a blue tumbling mat
      ctx.fillStyle = '#3a63c4'; ctx.fillRect(20, 168, SW - 40, 34);
      ctx.fillStyle = '#5a83e4'; ctx.fillRect(20, 168, SW - 40, 4);

      text(ctx, 'ROUND ' + Math.min(3, round + 1) + ' OF 3', SW / 2, 44, 8, '#ffffff');
      // the arrows
      var n = seq.length, gap = 30, x0 = SW / 2 - (n - 1) * gap / 2;
      for (var i = 0; i < n; i++) {
        var sx = x0 + i * gap + (wobble > 0 ? Math.sin(wobble * 50 + i) * 2 : 0);
        ctx.fillStyle = 'rgba(16,20,48,0.85)';
        ctx.fillRect(sx - 13, 62, 26, 26);
        var col = i < idx ? '#7be36a' : i === idx && stage === 'you' ? '#ffe36a' : '#8a93b8';
        if (wobble > 0) col = '#ff6a6a';
        A.drawArrow(ctx, seq[i], sx, 75, 9, col);
        if (i === idx && stage === 'you' && wobble <= 0) {
          ctx.fillStyle = '#ffe36a';
          ctx.fillRect(sx - 13, 90, 26, 2);
        }
      }
      if (wobble > 0) text(ctx, 'WOBBLE! START OVER!', SW / 2, 100, 8, '#ff9a9a');
      else if (stage === 'you') text(ctx, 'YOUR TURN!', SW / 2, 100, 8, '#ffe36a');
      else if (stage === 'nice') text(ctx, 'PERFECT CARTWHEEL!', SW / 2, 100, 8, '#7be36a');
      else text(ctx, dizzy && st > 1.1 ? 'TWIRL IS SO DIZZY...' : "TWIRL'S TURN...", SW / 2, 100, 8, '#ff9ccb');

      var ef = elf.down[0];
      var ex = 90 + (stage === 'elf' ? Math.min(1, st / 1.1) * 30 : 0);
      drawSpinner(ctx, ef, ex, 190, elfSpin + (dizzy && stage === 'elf' && st > 1.1 ? Math.sin(st * 9) * 0.5 : 0), 2);
      if (dizzy && stage === 'elf' && st > 1.1) {
        for (var s2 = 0; s2 < 3; s2++) {
          var a = st * 6 + s2 * 2.1;
          text(ctx, '*', ex + Math.cos(a) * 16, 132 + Math.sin(a) * 4, 8, '#ffe36a');
        }
      }
      var pf = frames.down[0];
      drawSpinner(ctx, pf, 230 - spin / (Math.PI * 2) * 30, 190, -spin, 2);
      text(ctx, 'TWIRL', 90, 206, 8, '#ff9ccb');
      text(ctx, 'YOU', 220, 206, 8, '#7fd4ff');
    };
    return g;
  }

  // =========================================================================
  // WEIGHT LIFTING BATTLE: press GO when the marker is in the green
  // =========================================================================
  function lifting(opts, done) {
    var g = { done: done };
    var frames = opts.frames;
    var jerry = A.jerry();
    var reps = 0, GOAL = 5, misses = 0;
    var jReps = 0, jT = 0;
    var mt = 0, zone = 0.5, lift = 0, lock = 0, msg = '', msgT = 0;

    function newZone() { zone = 0.22 + Math.random() * 0.56; }
    function zoneW() { return 0.34 - reps * 0.035; }
    g.peek = function () { return lock <= 0 && Math.abs(0.5 + 0.5 * Math.sin(mt) - zone) <= zoneW() / 2 - 0.02; };   // test hook
    base(g, 'WEIGHT LIFTING BATTLE!', ['PRESS ENTER WHEN THE SNOWFLAKE', 'IS IN THE GREEN ZONE!', 'LIFT 5 TIMES TO BEAT JERRY III.']);
    g.winTitle = 'STRONGEST IN THE SCHOOL!';
    g.winLines = ['YOU OUT-LIFTED', 'JERRY THE THIRD!'];
    newZone();

    g.play = function (dt) {
      mt += dt * (1.7 + reps * 0.28);
      lock -= dt; msgT -= dt;
      if (lift > 0) lift = Math.max(0, lift - dt * 1.3);
      // Jerry gets four reps and then the bar gets "so... heavy..."
      jT += dt;
      if (jReps < 4 && jT > 2.3) { jT = 0; jReps++; }
      var pos = 0.5 + 0.5 * Math.sin(mt);
      if (G.Input.consumeAction() && lock <= 0) {
        if (Math.abs(pos - zone) <= zoneW() / 2) {
          reps++;
          lift = 1;
          lock = 0.7;
          msg = ['ONE!', 'TWO!', 'THREE!', 'FOUR!', 'FIVE!'][reps - 1] || 'LIFT!';
          msgT = 0.8;
          G.Audio.sfx('good');
          newZone();
          if (reps >= GOAL) g.win();
        } else {
          misses++;
          if (misses % 3 === 0) g.oops++;
          lock = 0.35;
          msg = 'ALMOST!'; msgT = 0.6;
          G.Audio.sfx('oops');
        }
      }
    };

    g.paint = function (ctx) {
      // a classroom wall and floor
      ctx.fillStyle = '#e9dfc9'; ctx.fillRect(0, 0, SW, 150);
      ctx.fillStyle = '#2e6e4c'; ctx.fillRect(60, 24, 200, 60);
      ctx.fillStyle = '#8a5a2e'; ctx.fillRect(58, 22, 204, 3); ctx.fillRect(58, 84, 204, 4);
      text(ctx, 'JERRY III  VS  YOU', SW / 2, 34, 8, '#f4f4f0');
      text(ctx, jReps + '          ' + reps, SW / 2, 54, 16, '#ffe36a');
      ctx.fillStyle = '#b98a5a'; ctx.fillRect(0, 150, SW, 90);
      ctx.fillStyle = '#a57848'; for (var y = 150; y < SH; y += 14) ctx.fillRect(0, y, SW, 1);

      // Jerry
      var jStruggle = jReps >= 4;
      var jUp = jStruggle ? 12 + Math.sin(g.t * 20) * 2 : Math.max(0, Math.sin(Math.min(1, jT / 0.9) * Math.PI)) * 46;
      var jf = jerry.down[0];
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath(); ctx.ellipse(100, 178, 16, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.drawImage(jf, 0, 0, 16, jf.height, 84 + (jStruggle ? Math.round(Math.sin(g.t * 30)) : 0), 178 - jf.height * 2, 32, jf.height * 2);
      A.drawBarbell(ctx, 100, 166 - jUp, 3);
      if (jStruggle) text(ctx, 'SO... HEAVY...', 100, 96, 8, '#e8322c');
      // you
      var pUp = Math.min(46, Math.sin(lift * Math.PI) * 46 + (reps >= GOAL ? 46 : 0));
      var pf = frames.down[0];
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath(); ctx.ellipse(220, 178, 16, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.drawImage(pf, 0, 0, 16, pf.height, 204, 178 - pf.height * 2, 32, pf.height * 2);
      A.drawBarbell(ctx, 220, 166 - pUp, reps);
      if (msgT > 0) text(ctx, msg, 220, 96, 10, msg === 'ALMOST!' ? '#ff9a9a' : '#7be36a');

      // the timing meter
      var mx = 40, mw = 240, my = 204;
      ctx.fillStyle = '#10142a'; ctx.fillRect(mx - 3, my - 3, mw + 6, 20);
      ctx.fillStyle = '#3a4270'; ctx.fillRect(mx, my, mw, 14);
      var zw = zoneW() * mw;
      ctx.fillStyle = '#3fbf5a'; ctx.fillRect(Math.round(mx + zone * mw - zw / 2), my, Math.round(zw), 14);
      ctx.fillStyle = '#8cf09a'; ctx.fillRect(Math.round(mx + zone * mw - zw / 2), my, Math.round(zw), 3);
      var pos = 0.5 + 0.5 * Math.sin(mt);
      var sx = Math.round(mx + pos * mw);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - 1, my - 5, 3, 24);
      ctx.fillRect(sx - 5, my + 6, 11, 3);
      ctx.fillRect(sx - 3, my + 2, 7, 11);
      text(ctx, 'PRESS ENTER IN THE GREEN!', SW / 2, 226, 8, '#ffffff');
    };
    return g;
  }

  G.Games = {
    start: function (name, opts, done) {
      if (name === 'cartwheel') return cartwheel(opts, done);
      if (name === 'lifting') return lifting(opts, done);
      return arena(name, opts, done);   // snowball | frenzy | sweets | boss
    },
    text: text, panel: panel, font: font
  };
})();
