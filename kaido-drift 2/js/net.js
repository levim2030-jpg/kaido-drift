// Kaido Drift - online lobbies over WebRTC (PeerJS). Host-relayed star, up to 14 players.
(function(){
var N = KD.net = { MAX:14, peer:null, isHost:false, me:null, code:null, lobby:null, remotes:{}, conns:{}, ctl:null, st:null, handlers:{}, status:'' };
var PREFIX = 'kaido-drift-v2-', HEX = /^#[0-9a-fA-F]{6}$/, ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

N.on = function(ev, fn){ (N.handlers[ev] = N.handlers[ev] || []).push(fn); };
function emit(ev, a){ (N.handlers[ev]||[]).forEach(function(f){ try { f(a); } catch(e){ console.error(e); } }); }
function num(x, d){ return (typeof x==='number' && isFinite(x)) ? x : d; }
function str(x, n){ return typeof x==='string' ? x.replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁠-⁯]/g,'').slice(0,n) : ''; }
N.cleanName = function(x){ return str(x, 16).trim() || 'Driver'; };
N.cleanCfg = function(c){
  var d = KD.defaultCfg('kitsune');
  if (!c || typeof c !== 'object') return d;
  if (KD.CARS.some(function(x){ return x.id===c.car; })) d = KD.defaultCfg(c.car);
  ['paint','paint2','paint3','rimColor','lights','smoke','caliper','nos'].forEach(function(k){ if (HEX.test(c[k])) d[k] = c[k]; });
  if (c.glow==='off' || HEX.test(c.glow)) d.glow = c.glow;
  if (KD.FINISHES.some(function(f){return f.id===c.finish;})) d.finish = c.finish;
  function int(k, lo, hi){ var v = num(c[k], null); if (v!==null) d[k] = Math.max(lo, Math.min(hi, Math.round(v))); }
  function flt(k, lo, hi){ var v = num(c[k], null); if (v!==null) d[k] = Math.max(lo, Math.min(hi, v)); }
  int('rim',0,KD.RIMS.length-1); int('rimFin',0,KD.RIMFIN.length-1); int('spoiler',0,KD.SPOILERS.length-1); int('front',0,KD.FRONTS.length-1);
  int('kit',0,KD.KITS.length-1); int('skirts',0,1); int('diffuser',0,1); int('hood',0,KD.HOODS.length-1); int('roof',0,KD.ROOFS.length-1);
  int('exhaust',0,KD.EXHAUSTS.length-1); int('livery',0,KD.LIVERIES.length-1); int('number',1,99); int('tint',0,3); int('interior',0,KD.INTERIOR.length-1);
  int('seats',0,1); int('cage',0,1); int('whiteLetters',0,1); int('horn',0,KD.HORNS.length-1); int('exSound',0,KD.EXSOUND.length-1); int('engineSnd',0,KD.ENGSND.length-1);
  int('engine',0,3); int('turbo',0,3); int('weight',0,3); int('susp',0,2); int('steerAdd',0,3); int('grip',0,2); int('diffType',0,2); int('gearing',0,2); int('bottle',0,2);
  flt('wheelSize',0.9,1.15); flt('tireWidth',0,1); flt('poke',0,1); flt('stance',0,1); flt('camber',0,1); flt('bounce',0.3,2);
  d.banner = str(c.banner, 18);
  return d;
};
N.newCode = function(){ var s = ''; for (var i=0;i<5;i++) s += ALPH[Math.floor(Math.random()*ALPH.length)]; return s; };
N.normCode = function(c){ return String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8); };
N.available = function(){ return typeof window.Peer === 'function'; };

function cleanState(s){ if (!Array.isArray(s) || s.length < 13) return null; for (var i=0;i<13;i++) if (!(typeof s[i]==='number' && isFinite(s[i]))) return null; return s.slice(0,13); }

// ---------- host ----------
N.host = function(name, cfg){
  return new Promise(function(res, rej){
    if (!N.available()) return rej(new Error('Online play could not load. Check your internet connection.'));
    var tries = 0;
    function attempt(){
      var code = N.newCode(), peer = new Peer(PREFIX + code, { debug:0 });
      peer.on('open', function(){
        N.peer = peer; N.isHost = true; N.code = code; N.me = 'host'; N.remotes = {}; N.conns = {};
        N.lobby = { code:code, track:'kurogane', mode:'free', laps:3, phase:'lobby', raceId:null, players:[{ id:'host', name:N.cleanName(name), cfg:N.cleanCfg(cfg), ready:false, host:true, sc:0 }] };
        peer.on('connection', onConn);
        peer.on('disconnected', function(){ try { peer.reconnect(); } catch(e){} });
        emit('lobby', N.lobby); res(code);
        startRelay();
      });
      peer.on('error', function(e){
        if (e.type === 'unavailable-id' && tries++ < 4){ peer.destroy(); attempt(); }
        else if (!N.peer){ rej(new Error(errText(e))); }
        else { N.status = errText(e); emit('status', N.status); }
      });
    }
    attempt();
  });
};
function errText(e){
  var t = e && e.type;
  if (t==='peer-unavailable') return 'No lobby with that code. Check the code and try again.';
  if (t==='network' || t==='server-error' || t==='socket-error' || t==='socket-closed') return 'Could not reach the matchmaking server. Check your internet and try again.';
  if (t==='browser-incompatible') return 'This browser does not support online play. Try Chrome, Edge, Firefox or Safari.';
  return 'Connection problem ('+(t||'unknown')+'). Try again.';
}
function onConn(conn){
  var id = conn.peer;
  N.conns[id] = N.conns[id] || {};
  N.conns[id][conn.label==='st' ? 'st' : 'ctl'] = conn;
  conn.on('data', function(d){ hostData(id, conn.label, d); });
  conn.on('close', function(){ dropPlayer(id); });
  conn.on('error', function(){ dropPlayer(id); });
}
function lobbyFor(){ return JSON.parse(JSON.stringify(N.lobby)); }
function broadcast(msg, except){ Object.keys(N.conns).forEach(function(id){ var c = N.conns[id].ctl; if (c && c.open && id !== except) try { c.send(msg); } catch(e){} }); }
function pushLobby(){ broadcast({ t:'lobby', lobby:lobbyFor() }); emit('lobby', N.lobby); }
function findP(id){ return N.lobby.players.find(function(p){ return p.id===id; }); }
function hostData(id, label, d){
  if (!d || typeof d !== 'object') return;
  if (label === 'st'){
    if (d.t==='s'){ var s = cleanState(d.s); if (!s || !findP(id)) return; ingest(id, num(d.ts,0), s); }
    return;
  }
  if (d.t==='hello'){
    var conn = N.conns[id] && N.conns[id].ctl;
    if (N.lobby.players.length >= N.MAX && !findP(id)){ try { conn.send({ t:'full' }); } catch(e){} setTimeout(function(){ try{ conn.close(); }catch(e){} }, 300); return; }
    if (!findP(id)) N.lobby.players.push({ id:id, name:N.cleanName(d.name), cfg:N.cleanCfg(d.cfg), ready:false, host:false, sc:0 });
    try { conn.send({ t:'welcome', you:id, lobby:lobbyFor() }); } catch(e){}
    pushLobby();
    if (N.lobby.phase==='game' && N.startMsg){ try { conn.send(Object.assign({}, N.startMsg, { late:true })); } catch(e){} }
  } else if (d.t==='upd'){
    var p = findP(id); if (!p) return; applyUpd(p, d); pushLobby();
  } else if (d.t==='ev'){
    var ev = cleanEv(d); if (!ev || !findP(id)) return; ev.from = id;
    broadcast(ev, id); emit('ev', ev);
  }
}
// combat events: only small, known fields go through
function cleanEv(d){
  var k = d.k; if (['mis','mine','hit','wreck'].indexOf(k) < 0) return null;
  var o = { t:'ev', k:k };
  ['x','y','z','h','d','kx','kz'].forEach(function(f){ var v = num(d[f], null); if (v !== null) o[f] = Math.max(-1e5, Math.min(1e5, v)); });
  if (typeof d.to === 'string') o.to = d.to.slice(0, 64); if (typeof d.by === 'string') o.by = d.by.slice(0, 64);
  return o;
}
N.event = function(ev){
  if (!N.lobby) return; var o = cleanEv(ev); if (!o) return;
  if (N.isHost){ o.from = 'host'; broadcast(o); }
  else if (N.ctl && N.ctl.open){ try { N.ctl.send(o); } catch(e){} }
};
function applyUpd(p, d){
  if (typeof d.name === 'string') p.name = N.cleanName(d.name);
  if (d.cfg) p.cfg = N.cleanCfg(d.cfg);
  if (typeof d.ready === 'boolean') p.ready = d.ready;
  if (typeof d.sc === 'number' && isFinite(d.sc)) p.sc = Math.max(0, Math.round(d.sc));
}
function dropPlayer(id){
  if (!N.conns[id]) return;
  delete N.conns[id];
  N.lobby.players = N.lobby.players.filter(function(p){ return p.id !== id; });
  if (N.remotes[id]) N.remotes[id].gone = true;
  pushLobby();
}
var latest = {}, relayT = null;
function startRelay(){
  clearInterval(relayT);
  relayT = setInterval(function(){
    var ids = Object.keys(latest); if (!ids.length) return;
    Object.keys(N.conns).forEach(function(to){
      var c = N.conns[to].st; if (!c || !c.open) return;
      var a = []; ids.forEach(function(id){ if (id !== to && latest[id].fresh) a.push([id, latest[id].ts].concat(latest[id].s)); });
      if (a.length) try { c.send({ t:'S', a:a }); } catch(e){}
    });
    ids.forEach(function(id){ latest[id].fresh = false; });
  }, 33);
}
function ingest(id, ts, s){
  latest[id] = { ts:ts, s:s, fresh:true };
  if (id === N.me) return;
  var r = N.remotes[id]; if (!r){ r = N.remotes[id] = { id:id, buf:[], off:null, lastTs:-1 }; }
  if (ts === r.lastTs) return; r.lastTs = ts;
  var now = performance.now(), o = now - ts;
  if (r.off === null || o < r.off) r.off = o; else r.off += (o - r.off)*0.02;
  r.buf.push({ t:ts + r.off, x:s[0], y:s[1], z:s[2], h:s[3], vx:s[4], vz:s[5], st:s[6], b:s[7], f:s[8]|0, rpm:s[9], sc:s[10], prog:s[11], fin:s[12] });
  if (r.buf.length > 30) r.buf.shift();
  r.seen = now; r.sc = s[10]; r.prog = s[11]; r.fin = s[12];
}

// ---------- client ----------
N.join = function(code, name, cfg){
  code = N.normCode(code);
  return new Promise(function(res, rej){
    if (!N.available()) return rej(new Error('Online play could not load. Check your internet connection.'));
    var peer = new Peer({ debug:0 }), done = false;
    var to = setTimeout(function(){ if (!done){ done = true; try{ peer.destroy(); }catch(e){} rej(new Error('Could not connect to that lobby. Make sure the host is still in it.')); } }, 15000);
    peer.on('error', function(e){ if (!done){ done = true; clearTimeout(to); try{ peer.destroy(); }catch(x){} rej(new Error(errText(e))); } else { N.status = errText(e); emit('status', N.status); } });
    peer.on('open', function(){
      var ctl = peer.connect(PREFIX + code, { label:'ctl', reliable:true, serialization:'json' });
      var st = peer.connect(PREFIX + code, { label:'st', reliable:false, serialization:'json' });
      ctl.on('open', function(){ ctl.send({ t:'hello', name:name, cfg:cfg }); });
      ctl.on('data', function(d){
        if (!d || typeof d !== 'object') return;
        if (d.t==='full'){ if (!done){ done = true; clearTimeout(to); rej(new Error('That lobby is full (14 players).')); } return; }
        if (d.t==='welcome'){
          if (!done){ done = true; clearTimeout(to); N.peer = peer; N.ctl = ctl; N.st = st; N.isHost = false; N.me = String(d.you); N.code = code; N.remotes = {}; N.lobby = d.lobby; emit('lobby', N.lobby); res(code); }
          return;
        }
        if (d.t==='lobby'){ N.lobby = d.lobby; emit('lobby', N.lobby); }
        else if (d.t==='start'){ N.startMsg = d; emit('start', d); }
        else if (d.t==='end'){ emit('end', d); }
        else if (d.t==='ev'){ var ev = cleanEv(d); if (ev){ ev.from = typeof d.from==='string' ? d.from.slice(0,64) : ''; emit('ev', ev); } }
      });
      ctl.on('close', function(){ if (N.peer===peer){ emit('closed', 'The host left the lobby.'); N.leave(true); } });
      st.on('data', function(d){
        if (!d || d.t!=='S' || !Array.isArray(d.a)) return;
        d.a.forEach(function(row){ if (!Array.isArray(row)) return; var id = String(row[0]), s = cleanState(row.slice(2)); if (s && id !== N.me) ingest(id, num(row[1],0), s); });
      });
    });
  });
};

// ---------- shared API ----------
N.setMe = function(patch){
  if (!N.lobby) return;
  if (N.isHost){ var p = findP('host'); if (p){ applyUpd(p, patch); pushLobby(); } }
  else if (N.ctl && N.ctl.open){ try { N.ctl.send(Object.assign({ t:'upd' }, patch)); } catch(e){} }
};
N.hostSet = function(patch){
  if (!N.isHost) return;
  if (patch.track && KD.TRACKS.some(function(t){ return t.id===patch.track; })) N.lobby.track = patch.track;
  if (patch.mode==='free' || patch.mode==='race' || patch.mode==='combat') N.lobby.mode = patch.mode;
  if (patch.laps) N.lobby.laps = Math.max(1, Math.min(5, patch.laps|0));
  if (patch.phase) N.lobby.phase = patch.phase;
  if (patch.unready) N.lobby.players.forEach(function(p){ p.ready = false; });
  pushLobby();
};
N.startGame = function(){
  if (!N.isHost) return null;
  var order = N.lobby.players.map(function(p){ return p.id; });
  var msg = { t:'start', track:N.lobby.track, mode:N.lobby.mode, laps:N.lobby.laps, raceId:Math.random().toString(36).slice(2,9), order:order };
  N.lobby.phase = 'game'; N.lobby.raceId = msg.raceId; N.startMsg = msg;
  pushLobby(); broadcast(msg); emit('start', msg);
  return msg;
};
N.endGame = function(){ if (!N.isHost) return; N.lobby.phase = 'lobby'; N.lobby.players.forEach(function(p){ p.ready = false; }); N.startMsg = null; broadcast({ t:'end' }); pushLobby(); emit('end', {}); };
N.sendState = function(s){
  var ts = Math.round(performance.now());
  if (N.isHost){ latest['host'] = { ts:ts, s:s, fresh:true }; }
  else if (N.st && N.st.open){ try { N.st.send({ t:'s', ts:ts, s:s }); } catch(e){} }
};
N.leave = function(silent){
  clearInterval(relayT); latest = {};
  try { if (N.peer) N.peer.destroy(); } catch(e){}
  N.peer = null; N.ctl = null; N.st = null; N.conns = {}; N.remotes = {}; N.lobby = null; N.code = null; N.isHost = false; N.me = null; N.startMsg = null;
};
N.player = function(id){ return N.lobby && N.lobby.players.find(function(p){ return p.id===id; }); };

function lerpAng(a, b, t){ var d = b - a; while (d > Math.PI) d -= 2*Math.PI; while (d < -Math.PI) d += 2*Math.PI; return a + d*t; }
N.sample = function(r, now){
  var buf = r.buf; if (!buf.length) return null;
  var rt = now - 100, i;
  if (rt <= buf[0].t) return buf[0];
  for (i = buf.length-1; i > 0; i--){
    var a = buf[i-1], b = buf[i];
    if (rt >= a.t && rt <= b.t){
      var k = (rt - a.t)/Math.max(1, b.t - a.t);
      return { x:a.x+(b.x-a.x)*k, y:a.y+(b.y-a.y)*k, z:a.z+(b.z-a.z)*k, h:lerpAng(a.h,b.h,k), vx:a.vx+(b.vx-a.vx)*k, vz:a.vz+(b.vz-a.vz)*k, st:a.st+(b.st-a.st)*k, b:b.b, f:b.f, rpm:b.rpm };
    }
  }
  var L = buf[buf.length-1], dt = Math.min(0.25, (rt - L.t)/1000);
  return { x:L.x+L.vx*dt, y:L.y, z:L.z+L.vz*dt, h:L.h, vx:L.vx, vz:L.vz, st:L.st, b:L.b, f:L.f, rpm:L.rpm };
};
})();
