// Kaido Drift - Combat mode: weaponized cars, guns, missiles, mines, health, wrecks and respawns.
// Hits are decided by the shooter's game and sent to the victim, the same way GTA Online resolves them on the attacker's side.
(function(){
var T = THREE, C = KD.Combat = {};
var GUN_RATE = 0.09, GUN_RANGE = 110, GUN_CONE = 0.11, GUN_DMG = 3.2;
var MIS_SPEED = 72, MIS_LIFE = 3.2, MIS_DMG = 34, MIS_CD = 2.4;
var MINE_DMG = 30, MINE_CD = 3.5, MINE_LIFE = 40;
var KILLS_TO_WIN = 5, RESPAWN = 3;

C.active = false;
C.start = function(game, ctx){
  C.g = game; C.ctx = ctx; C.active = true;
  var def = KD.carDef(game.me.cfg.car), W = def.weap || { hp:120, guns:true, missiles:true };
  C.me = { hp:W.hp, max:W.hp, weap:W, gunT:0, secT:0, dead:0, firing:false, kills:0, deaths:0 };
  C.kills = {}; C.names = {}; C.proj = []; C.mines = []; C.fx = []; C.over = false;
  C.group = new T.Group(); ctx.scene.add(C.group);
  C.tracerMat = new T.LineBasicMaterial({ color:0xffd27a, transparent:true, opacity:0.9 });
  C.misGeo = new T.CylinderGeometry(0.07, 0.07, 0.7, 8); C.misGeo.rotateX(Math.PI/2);
  C.misMat = new T.MeshStandardMaterial({ color:0xdddddd, emissive:0xff5a1a, emissiveIntensity:0.6 });
  C.mineGeo = new T.CylinderGeometry(0.35, 0.4, 0.14, 14); C.mineMat = new T.MeshStandardMaterial({ color:0x222222, emissive:0xff1a1a, emissiveIntensity:0.8 });
  game.bots.forEach(function(b){ var d = KD.carDef(b.cfg.car).weap || { hp:120 }; b.hp = d.hp; b.max = d.hp; b.weap = d; b.secT = 2 + Math.random()*3; b.gunT = 0; b.wreckT = 0; });
  buildHud();
};
C.stop = function(){
  if (!C.active) return; C.active = false;
  if (C.group && C.ctx) { C.ctx.scene.remove(C.group); C.group.traverse(function(o){ if (o.geometry) o.geometry.dispose(); }); }
  var h = document.getElementById('combatHud'); if (h) h.remove();
};

function buildHud(){
  var h = document.getElementById('combatHud'); if (h) h.remove();
  h = document.createElement('div'); h.id = 'combatHud';
  h.innerHTML = '<div class="cbar"><i id="cbHp"></i></div><div class="cinfo" id="cbInfo"></div><div class="cdead" id="cbDead"></div>';
  document.getElementById('hud').appendChild(h);
  if (!document.getElementById('combatCss')){
    var st = document.createElement('style'); st.id = 'combatCss';
    st.textContent = '#combatHud{position:absolute;left:50%;top:clamp(14px,3vh,26px);transform:translateX(-50%);width:min(360px,60vw);text-align:center;pointer-events:none}'
      + '#combatHud .cbar{height:12px;border-radius:8px;background:rgba(255,255,255,.12);overflow:hidden;border:1px solid rgba(255,255,255,.2)}'
      + '#combatHud .cbar i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#ff2d55,#ffb347);transition:width .15s}'
      + '#combatHud .cinfo{margin-top:6px;font-size:13px;color:var(--dim)}#combatHud .cinfo b{color:var(--paper)}'
      + '#combatHud .cdead{margin-top:30vh;font-family:"Dela Gothic One";font-size:clamp(28px,5vw,48px);color:#ff2d55;text-shadow:0 4px 30px rgba(0,0,0,.7)}';
    document.head.appendChild(st);
  }
}
function hud(){
  var me = C.me; document.getElementById('cbHp').style.width = Math.max(0, me.hp/me.max*100) + '%';
  var w = me.weap, sec = w.missiles ? 'G missile' : w.mines ? 'G mine' : '';
  var secR = me.secT > 0 ? ' (' + me.secT.toFixed(1) + 's)' : ' ready';
  var lead = Object.keys(C.kills).sort(function(a,b){ return C.kills[b] - C.kills[a]; })[0];
  document.getElementById('cbInfo').innerHTML = '<b>' + me.kills + '</b> wrecks · F guns' + (sec ? ' · ' + sec + secR : '') + ' · first to ' + KILLS_TO_WIN + (lead && C.kills[lead] ? ' · leader ' + esc(C.names[lead] || lead) + ' ' + C.kills[lead] : '');
  document.getElementById('cbDead').textContent = me.dead > 0 ? 'WRECKED · ' + Math.ceil(me.dead) : '';
}
function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }

// every target the local player can hit: bots and remote players
function targets(){
  var g = C.g, out = [];
  g.bots.forEach(function(b){ if (!(b.wreckT > 0)) out.push({ kind:'bot', ref:b, x:b.x, z:b.z, y:b.y }); });
  Object.keys(g.rem).forEach(function(id){ var e = g.rem[id]; if (e.state && !(e.state.f & 512)) out.push({ kind:'rem', id:id, ref:e, x:e.state.x, z:e.state.z, y:e.state.y }); });
  return out;
}
function myId(){ return (KD.net && KD.net.me) || 'me'; }

C.update = function(dt, inp){
  if (!C.active) return inp;
  var g = C.g, c = g.car, me = C.me;
  me.gunT -= dt; me.secT = Math.max(0, me.secT - dt);
  if (me.dead > 0){
    me.dead -= dt; inp = { steer:0, throttle:0, brake:1, hand:0, nos:0 };
    if (me.dead <= 0){ me.hp = me.max; C.ctx.respawn(); g.me.model.root.visible = true; }
  } else if (!C.over){
    me.firing = !!inp.fire && me.weap.guns;
    if (me.firing && me.gunT <= 0){ me.gunT = GUN_RATE; fireGun(c.x, c.y, c.z, c.h, true, myId()); }
    if (inp.alt && me.secT <= 0){
      if (me.weap.missiles){ me.secT = MIS_CD; launch(c.x, c.y, c.z, c.h, myId(), true); C.ctx.send({ k:'mis', x:r1(c.x), y:r1(c.y), z:r1(c.z), h:r3(c.h) }); }
      else if (me.weap.mines){ me.secT = MINE_CD; var bx = c.x - Math.sin(c.h)*3, bz = c.z - Math.cos(c.h)*3; drop(bx, c.y, bz, myId(), true); C.ctx.send({ k:'mine', x:r1(bx), y:r1(c.y), z:r1(bz) }); }
    }
  }
  // bots fight back
  g.bots.forEach(function(b){
    if (b.wreckT > 0){ b.wreckT -= dt; if (b.wreckT <= 0){ b.hp = b.max; b.ent.model.root.visible = true; } return; }
    b.gunT -= dt; b.secT -= dt;
    if (me.dead > 0) return;
    var dx = c.x - b.x, dz = c.z - b.z, d = Math.hypot(dx, dz); if (d > 80) return;
    var ang = Math.atan2(dx, dz) - b.h; while (ang > Math.PI) ang -= 2*Math.PI; while (ang < -Math.PI) ang += 2*Math.PI;
    if (Math.abs(ang) < 0.25 && d < 45 && b.gunT <= 0 && b.weap.guns){ b.gunT = GUN_RATE*2.2; fireGun(b.x, b.y, b.z, b.h, false, 'bot'); if (Math.random() < 0.55) damageMe(GUN_DMG, dx/d*0.4, dz/d*0.4, b.name, null); }
    if (Math.abs(ang) < 0.5 && b.secT <= 0){ b.secT = 4 + Math.random()*4; if (b.weap.missiles) launch(b.x, b.y, b.z, b.h, 'bot:' + b.name, false); else if (b.weap.mines){ drop(b.x - Math.sin(b.h)*3, b.y, b.z - Math.cos(b.h)*3, 'bot:' + b.name, false); } }
  });
  stepProjectiles(dt); stepMines(dt); stepFx(dt);
  hud();
  return inp;
};
function r1(x){ return Math.round(x*10)/10; } function r3(x){ return Math.round(x*1000)/1000; }

function tracer(x, y, z, h, len){
  var a = new T.Vector3(x + Math.sin(h)*2.4, y + 0.9, z + Math.cos(h)*2.4), b = new T.Vector3(x + Math.sin(h)*len, y + 0.9, z + Math.cos(h)*len);
  var geo = new T.BufferGeometry().setFromPoints([a, b]), ln = new T.Line(geo, C.tracerMat); C.group.add(ln); C.fx.push({ o:ln, t:0.05 });
}
function fireGun(x, y, z, h, mine, who){
  var hitLen = GUN_RANGE;
  if (mine){
    var best = null, bd = 1e9;
    targets().forEach(function(t){ var dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz); if (d > GUN_RANGE || d < 1) return;
      var ang = Math.atan2(dx, dz) - h; while (ang > Math.PI) ang -= 2*Math.PI; while (ang < -Math.PI) ang += 2*Math.PI;
      if (Math.abs(ang) < GUN_CONE + 1.6/d && d < bd){ bd = d; best = t; } });
    if (best){ hitLen = bd; hitTarget(best, GUN_DMG, Math.sin(h)*0.35, Math.cos(h)*0.35); }
    KD.audio.burst(2600, 0.05, 0.08, 'bandpass');
  }
  tracer(x, y, z, h, hitLen);
}
function hitTarget(t, dmg, kx, kz){
  if (t.kind === 'bot'){
    var b = t.ref; b.hp -= dmg; b.speed *= Math.max(0.6, 1 - dmg*0.004);
    if (b.hp <= 0 && !(b.wreckT > 0)){ b.wreckT = RESPAWN; explode(b.x, b.y, b.z); b.ent.model.root.visible = false; credit(myId(), C.ctx.myName()); }
  } else {
    C.ctx.send({ k:'hit', to:t.id, d:Math.round(dmg*10)/10, kx:r1(kx), kz:r1(kz) });
  }
}
function credit(id, name){ C.kills[id] = (C.kills[id]||0) + 1; if (name) C.names[id] = name; if (id === myId()) C.me.kills = C.kills[id]; checkWin(); }
function checkWin(){
  if (C.over) return;
  Object.keys(C.kills).forEach(function(id){ if (C.kills[id] >= KILLS_TO_WIN && !C.over){ C.over = true; C.winner = id; C.ctx.toast((id === myId() ? 'YOU WIN' : esc(C.names[id] || 'Someone') + ' wins') + ' · ' + KILLS_TO_WIN + ' wrecks', '#ffc83d'); setTimeout(function(){ C.ctx.finish(); }, 2500); } });
}
function damageMe(dmg, kx, kz, byName, byId){
  var me = C.me, c = C.g.car; if (me.dead > 0 || C.over) return;
  me.hp -= dmg; var sh = Math.sin(c.h), ch = Math.cos(c.h);
  c.wvx += kx*6; c.wvz += kz*6; c.syncLocal(); c.r += (Math.random() - 0.5)*dmg*0.05;
  if (me.hp <= 0){
    me.dead = RESPAWN; me.deaths++; explode(c.x, c.y, c.z); C.g.me.model.root.visible = false;
    C.ctx.toast('Wrecked by ' + (byName || 'someone'), '#ff2d55');
    if (byId) { credit(byId, byName); C.ctx.send({ k:'wreck', by:byId }); }
    else if (byName) { var bid = 'bot:' + byName; credit(bid, byName); }
  }
}

function launch(x, y, z, h, owner, mine){
  var m = new T.Mesh(C.misGeo, C.misMat); m.position.set(x + Math.sin(h)*2.6, y + 0.8, z + Math.cos(h)*2.6); m.rotation.y = h; C.group.add(m);
  var fl = new T.Sprite(new T.SpriteMaterial({ map:KD.tex.glow, color:0xff8a3a, blending:T.AdditiveBlending, transparent:true, depthWrite:false })); fl.scale.set(1.2, 1.2, 1); fl.position.z = -0.5; m.add(fl);
  C.proj.push({ m:m, h:h, t:MIS_LIFE, owner:owner, mine:mine });
  KD.audio.burst(500, 0.45, 0.3, 'lowpass');
}
function stepProjectiles(dt){
  var g = C.g, c = g.car;
  for (var i = C.proj.length - 1; i >= 0; i--){
    var p = C.proj[i]; p.t -= dt;
    // home toward the nearest target in front
    var tl = p.mine ? targets() : (C.me.dead > 0 ? [] : [{ kind:'me', x:c.x, z:c.z, y:c.y }]).concat(p.owner.indexOf('bot') === 0 ? [] : targets().filter(function(t){ return t.kind === 'rem' && t.id !== p.owner; }));
    var best = null, bd = 60;
    tl.forEach(function(t){ var dx = t.x - p.m.position.x, dz = t.z - p.m.position.z, d = Math.hypot(dx, dz); var ang = Math.atan2(dx, dz) - p.h; while (ang > Math.PI) ang -= 2*Math.PI; while (ang < -Math.PI) ang += 2*Math.PI; if (Math.abs(ang) < 0.6 && d < bd){ bd = d; best = t; } });
    if (best){ var ta = Math.atan2(best.x - p.m.position.x, best.z - p.m.position.z) - p.h; while (ta > Math.PI) ta -= 2*Math.PI; while (ta < -Math.PI) ta += 2*Math.PI; p.h += Math.max(-1.6*dt, Math.min(1.6*dt, ta)); }
    p.m.rotation.y = p.h; p.m.position.x += Math.sin(p.h)*MIS_SPEED*dt; p.m.position.z += Math.cos(p.h)*MIS_SPEED*dt;
    var boom = p.t <= 0, px = p.m.position.x, pz = p.m.position.z;
    tl.forEach(function(t){ if (Math.hypot(t.x - px, t.z - pz) < 3.0) boom = true; });
    if (boom){
      explode(px, p.m.position.y - 0.6, pz);
      tl.forEach(function(t){ var d = Math.hypot(t.x - px, t.z - pz); if (d > 6) return; var k = (1 - d/6), kx = (t.x - px)/(d||1), kz = (t.z - pz)/(d||1);
        if (t.kind === 'me'){ if (p.owner !== myId()) damageMe(MIS_DMG*k + 6, kx*1.4, kz*1.4, ownerName(p.owner), p.owner.indexOf('bot') === 0 ? null : p.owner); }
        else if (p.mine) hitTarget(t, MIS_DMG*k + 6, kx*1.4, kz*1.4); });
      C.group.remove(p.m); C.proj.splice(i, 1);
    }
  }
}
function ownerName(o){ if (o.indexOf('bot:') === 0) return o.slice(4); return C.names[o] || (C.ctx.nameOf(o)) || 'someone'; }
function drop(x, y, z, owner, mine){
  var m = new T.Mesh(C.mineGeo, C.mineMat); m.position.set(x, y + 0.07, z); C.group.add(m);
  C.mines.push({ m:m, arm:0.8, t:MINE_LIFE, owner:owner, mine:mine });
}
function stepMines(dt){
  var c = C.g.car;
  for (var i = C.mines.length - 1; i >= 0; i--){
    var mn = C.mines[i]; mn.t -= dt; mn.arm -= dt; mn.m.material.emissiveIntensity = mn.arm > 0 ? 0.2 : 0.5 + 0.5*Math.sin(performance.now()/120);
    var x = mn.m.position.x, z = mn.m.position.z, boom = mn.t <= 0, hitMe = false, hitT = null;
    if (mn.arm <= 0){
      if (mn.owner !== myId() && C.me.dead <= 0 && Math.hypot(c.x - x, c.z - z) < 2.6){ boom = true; hitMe = true; }
      if (mn.mine) targets().forEach(function(t){ if (Math.hypot(t.x - x, t.z - z) < 2.6){ boom = true; hitT = t; } });
    }
    if (boom){
      explode(x, mn.m.position.y, z);
      if (hitMe) damageMe(MINE_DMG, (Math.random() - 0.5)*0.6, (Math.random() - 0.5)*0.6, ownerName(mn.owner), mn.owner.indexOf('bot') === 0 ? null : mn.owner);
      if (hitT) hitTarget(hitT, MINE_DMG, 0, 0);
      C.group.remove(mn.m); C.mines.splice(i, 1);
    }
  }
}
function explode(x, y, z){
  var sp = new T.Sprite(new T.SpriteMaterial({ map:KD.tex.glow, color:0xff7a2a, blending:T.AdditiveBlending, transparent:true, depthWrite:false }));
  sp.position.set(x, y + 1, z); sp.scale.set(2, 2, 2); C.group.add(sp); C.fx.push({ o:sp, t:0.6, grow:true });
  var g = C.g; if (g.smoke){ for (var i = 0; i < 18; i++) g.smoke.emit(x + (Math.random()-0.5)*2, y + 0.5, z + (Math.random()-0.5)*2, (Math.random()-0.5)*4, 1 + Math.random()*2, (Math.random()-0.5)*4, new T.Color(0x333333), 1.2, 1.4 + Math.random(), 0.5, 2.2); }
  var d = Math.hypot(g.car.x - x, g.car.z - z); KD.audio.burst(120, 0.7, Math.max(0.1, 0.8 - d/80), 'lowpass'); KD.audio.burst(900, 0.25, Math.max(0.05, 0.4 - d/80), 'bandpass');
}
function stepFx(dt){
  for (var i = C.fx.length - 1; i >= 0; i--){ var f = C.fx[i]; f.t -= dt;
    if (f.grow){ var s = 2 + (0.6 - f.t)*16; f.o.scale.set(s, s, s); f.o.material.opacity = Math.max(0, f.t/0.6); }
    if (f.t <= 0){ C.group.remove(f.o); if (f.o.geometry && f.o.isLine) f.o.geometry.dispose(); C.fx.splice(i, 1); } }
}

// network events from other players
C.onEvent = function(ev){
  if (!C.active || !ev) return;
  var from = String(ev.from || ''), g = C.g;
  if (ev.k === 'mis') launch(+ev.x||0, +ev.y||0, +ev.z||0, +ev.h||0, from, false);
  else if (ev.k === 'mine') drop(+ev.x||0, +ev.y||0, +ev.z||0, from, false);
  else if (ev.k === 'hit' && ev.to === myId()){ var dmg = Math.max(0, Math.min(60, +ev.d||0)); damageMe(dmg, Math.max(-2, Math.min(2, +ev.kx||0)), Math.max(-2, Math.min(2, +ev.kz||0)), C.ctx.nameOf(from), from); }
  else if (ev.k === 'wreck'){ var by = String(ev.by||''); credit(by, C.ctx.nameOf(by)); var e = g.rem[from]; if (e && e.state) explode(e.state.x, e.state.y, e.state.z); }
};
// remote cars: tracers when they shoot, hidden while wrecked
C.remoteVisual = function(e, s){
  if (!C.active) return;
  e.model.root.visible = !(s.f & 512);
  if ((s.f & 256) && !(s.f & 512)){ e.gunT = (e.gunT||0) - 1/60; if (e.gunT <= 0){ e.gunT = GUN_RATE; tracer(s.x, s.y, s.z, s.h, 60); } }
};
C.flags = function(){ return !C.active ? 0 : (C.me.firing && C.me.dead <= 0 ? 256 : 0) | (C.me.dead > 0 ? 512 : 0); };
C.standings = function(){
  var rows = Object.keys(C.kills).map(function(id){ return { id:id, name:C.names[id] || id, k:C.kills[id] }; });
  rows.sort(function(a,b){ return b.k - a.k; }); return rows;
};
})();
