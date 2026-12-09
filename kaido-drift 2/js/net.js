// Kaido Drift - online lobbies over WebRTC (PeerJS). Host-relayed star, up to 14 players.
// When a direct WebRTC link can't be made (VPNs, strict routers, blocked UDP), players fall back to a
// backup relay: small JSON messages through our own Cloudflare relay (secure WebSocket on port 443, close to
// India), with free public MQTT brokers as a last resort.
(function(){
var N = KD.net = { MAX:14, peer:null, isHost:false, me:null, code:null, lobby:null, remotes:{}, conns:{}, ctl:null, st:null, handlers:{}, status:'', via:null, ping:null };
var PREFIX = 'kaido-drift-v2-', HEX = /^#[0-9a-fA-F]{6}$/, ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// ---------- backup relay: a tiny MQTT 3.1.1 client over secure WebSockets ----------
var BROKERS = window.KD_BROKERS || ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
var TOPIC = 'kaidodrift/v2/', enc = new TextEncoder(), dec = new TextDecoder();
function u8cat(arrs){ var n = 0; arrs.forEach(function(a){ n += a.length; }); var o = new Uint8Array(n), p = 0; arrs.forEach(function(a){ o.set(a, p); p += a.length; }); return o; }
function mstr(s){ var b = enc.encode(s), o = new Uint8Array(2 + b.length); o[0] = b.length >> 8; o[1] = b.length & 255; o.set(b, 2); return o; }
function mpkt(type, body){ var len = body.length, lb = []; do { var d = len % 128; len = Math.floor(len/128); if (len > 0) d |= 128; lb.push(d); } while (len > 0); return u8cat([new Uint8Array([type]), new Uint8Array(lb), body]); }
function mqttConnect(url, onMsg){
  return new Promise(function(res, rej){
    var ws; try { ws = new WebSocket(url, 'mqtt'); } catch(e){ return rej(e); }
    ws.binaryType = 'arraybuffer';
    var buf = new Uint8Array(0), ok = false, pid = 1, pingT = 0, m = { url:url, open:false, onclose:null };
    function send(b){ if (ws.readyState === 1) try { ws.send(b); } catch(e){} }
    m.pub = function(topic, text){ send(mpkt(0x30, u8cat([mstr(topic), enc.encode(text)]))); };
    m.sub = function(topic){ var id = pid++; send(mpkt(0x82, u8cat([new Uint8Array([id >> 8, id & 255]), mstr(topic), new Uint8Array([0])]))); };
    m.close = function(){ m.onclose = null; clearInterval(pingT); try { send(new Uint8Array([0xE0, 0])); ws.close(); } catch(e){} };
    var t = setTimeout(function(){ if (!ok){ try { ws.close(); } catch(e){} rej(new Error('timeout')); } }, 7000);
    ws.onopen = function(){ send(mpkt(0x10, u8cat([mstr('MQTT'), new Uint8Array([4, 0x02, 0, 30]), mstr('kd' + Math.random().toString(36).slice(2, 14))]))); };
    ws.onmessage = function(ev){
      var d = new Uint8Array(ev.data), nb = new Uint8Array(buf.length + d.length); nb.set(buf); nb.set(d, buf.length); buf = nb;
      while (buf.length >= 2){
        var mul = 1, len = 0, i = 1, b;
        do { if (i >= buf.length) return; b = buf[i++]; len += (b & 127)*mul; mul *= 128; } while (b & 128);
        if (buf.length < i + len) return;
        var type = buf[0] >> 4, qos = (buf[0] >> 1) & 3, body = buf.subarray(i, i + len);
        if (type === 2 && !ok){
          ok = true; clearTimeout(t);
          if (body[1] !== 0){ try { ws.close(); } catch(e){} return rej(new Error('refused')); }
          m.open = true; pingT = setInterval(function(){ send(new Uint8Array([0xC0, 0])); }, 20000); res(m);
        } else if (type === 3){
          var tl = (body[0] << 8) | body[1], topic = dec.decode(body.subarray(2, 2 + tl)), off = 2 + tl + (qos ? 2 : 0);
          try { onMsg(m, topic, dec.decode(body.subarray(off))); } catch(e){ console.error(e); }
        }
        buf = buf.slice(i + len);
      }
    };
    ws.onerror = function(){ if (!ok){ clearTimeout(t); rej(new Error('ws')); } };
    ws.onclose = function(){ var was = m.open; m.open = false; clearInterval(pingT); if (!ok){ clearTimeout(t); rej(new Error('closed')); } else if (was && m.onclose) m.onclose(); };
  });
}
// our own relay (Cloudflare Worker): one room per lobby code, so it needs to know the code, the role and,
// for players, their relay id. It behaves like an MQTT broker object to the rest of this file.
var CF_RELAY = window.KD_CF_RELAY || 'wss://kaido-relay.kaido-drift.workers.dev';
function cfConnect(base, onMsg, role){
  return new Promise(function(res, rej){
    if (!base || !R.code) return rej(new Error('off'));
    var url = base + '/room/' + R.code + '?role=' + role + (role === 'client' ? '&id=' + R.rid : ''), ws, ok = false, pingT = 0;
    try { ws = new WebSocket(url); } catch(e){ return rej(e); }
    var m = { url:base, cf:true, role:role, open:false, onclose:null };
    function send(t){ if (ws.readyState === 1) try { ws.send(t); } catch(e){} }
    m.pub = function(topic, text){
      if (role === 'host'){ var i = topic.lastIndexOf('/c/'); if (i >= 0) send(topic.slice(i + 3) + '|' + text); }
      else send(text);
    };
    m.sub = function(){};
    m.close = function(){ m.onclose = null; m.open = false; clearInterval(pingT); try { ws.close(1000); } catch(e){} };
    var t = setTimeout(function(){ if (!ok){ try { ws.close(); } catch(e){} rej(new Error('timeout')); } }, 6000);
    ws.onopen = function(){ ok = true; clearTimeout(t); m.open = true; if (role === 'host') pingT = setInterval(function(){ send('k'); }, 25000); res(m); };
    ws.onmessage = function(ev){ if (typeof ev.data === 'string') try { onMsg(m, '', ev.data); } catch(e){ console.error(e); } };
    ws.onerror = function(){ if (!ok){ clearTimeout(t); rej(new Error('ws')); } };
    ws.onclose = function(){ var was = m.open; m.open = false; clearInterval(pingT); if (!ok){ clearTimeout(t); rej(new Error('closed')); } else if (was && m.onclose) m.onclose(); };
  });
}
function connectOne(u, onMsg, role){ return u === CF_RELAY ? cfConnect(u, onMsg, role) : mqttConnect(u, onMsg); }
// Hosts listen on every relay that answers. Players use our own relay when it answers (low ping) and only
// fall back to the public brokers when it doesn't.
function relayConnectAll(onMsg, role){
  var got = [], urls = (CF_RELAY ? [CF_RELAY] : []).concat(BROKERS);
  return Promise.all(urls.map(function(u){ return connectOne(u, onMsg, role).then(function(m){ got.push(m); }, function(){}); })).then(function(){
    var cf = got.filter(function(m){ return m.cf; });
    if (role === 'client' && cf.length){ got.forEach(function(m){ if (!m.cf) m.close(); }); return cf; }
    return got;
  });
}
var R = { brokers:[], code:null, rid:null, client:null, lastHost:0, watch:0 };
function relayConn(id, label){   // looks like a PeerJS DataConnection to the rest of the code
  var c = { open:true, relay:true, last:0, label:label };
  c.send = function(msg){
    if (!c.open) return;
    var now = performance.now(); if (label === 'st' && now - c.last < 55) return; c.last = now;   // ~18 updates a second on the relay
    var line = JSON.stringify({ f:N.isHost ? 'host' : R.rid, l:label, d:msg });
    if (N.isHost){ var e = N.conns[id], m = e && e.m; if (m && m.open) m.pub(TOPIC + R.code + '/c/' + id, line); }
    else if (R.client && R.client.open) R.client.pub(TOPIC + R.code + '/h', line);
  };
  c.close = function(){ c.open = false; };
  c.on = function(){};
  return c;
}
function relayClose(){ clearInterval(R.watch); R.brokers.forEach(function(m){ m.close(); }); R.brokers = []; R.client = null; R.code = null; R.rid = null; }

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
    var tries = 0, settled = false;
    function setup(code, peer){
      N.peer = peer; N.isHost = true; N.code = code; N.me = 'host'; N.remotes = {}; N.conns = {}; N.via = peer ? 'direct' : 'relay'; N.ping = null;
      N.lobby = { code:code, track:'kurogane', mode:'free', laps:3, phase:'lobby', raceId:null, players:[{ id:'host', name:N.cleanName(name), cfg:N.cleanCfg(cfg), ready:false, host:true, sc:0 }] };
      emit('lobby', N.lobby); startRelay();
    }
    // the host always listens on the backup relay too, so friends who can't connect directly still get in
    function relayHost(code){
      R.code = code;
      return relayConnectAll(hostRelayMsg, 'host').then(function(ms){
        R.brokers = ms;
        ms.forEach(function(m){ m.sub(TOPIC + code + '/h'); m.onclose = function(){ hostRelayReconnect(m.url); }; });
        clearInterval(R.watch); R.watch = setInterval(hostRelayWatch, 2000);
        emit('net', netInfo());
        return ms.length;
      });
    }
    function relayOnly(){   // the matchmaking server can't be reached: host on the relay alone
      if (settled) return; settled = true;
      var code = N.newCode();
      relayHost(code).then(function(n){
        if (!n){ rej(new Error('Could not reach any game server. Check your internet and try again.')); return; }
        setup(code, null); res(code);
      });
    }
    if (!N.available()) return relayOnly();
    var giveUp = setTimeout(function(){ if (!settled){ try { if (cur) cur.destroy(); } catch(e){} relayOnly(); } }, 8000), cur = null;
    function attempt(){
      var code = N.newCode(), peer = new Peer(PREFIX + code, { debug:0 }); cur = peer;
      peer.on('open', function(){
        if (settled){ peer.destroy(); return; } settled = true; clearTimeout(giveUp);
        setup(code, peer);
        peer.on('connection', onConn);
        peer.on('disconnected', function(){ try { peer.reconnect(); } catch(e){} });
        res(code);
        relayHost(code);
      });
      peer.on('error', function(e){
        if (e.type === 'unavailable-id' && tries++ < 4){ peer.destroy(); attempt(); }
        else if (!N.peer){ clearTimeout(giveUp); try { peer.destroy(); } catch(x){} relayOnly(); }
        else { N.status = errText(e); emit('status', N.status); }
      });
    }
    attempt();
  });
};
function hostRelayReconnect(url){
  if (!N.isHost || !R.code) return;
  setTimeout(function(){
    if (!N.isHost || !R.code) return;
    connectOne(url, hostRelayMsg, 'host').then(function(m){
      R.brokers = R.brokers.filter(function(b){ return b.url !== url; }).concat([m]);
      m.sub(TOPIC + R.code + '/h'); m.onclose = function(){ hostRelayReconnect(url); };
    }, function(){ hostRelayReconnect(url); });
  }, 3000);
}
function hostRelayMsg(m, topic, text){
  if (!N.isHost || !N.lobby) return;
  var o; try { o = JSON.parse(text); } catch(e){ return; }
  if (!o || typeof o.f !== 'string' || !/^r[a-z0-9]{6,16}$/.test(o.f) || !o.d || typeof o.d !== 'object') return;
  var id = o.f, e = N.conns[id];
  if (!e){ e = N.conns[id] = { ctl:relayConn(id, 'ctl'), st:relayConn(id, 'st'), relay:true }; }
  if (!e.relay) return;
  e.m = m; e.seen = performance.now();
  if (o.d.t === 'bye'){ dropPlayer(id); return; }
  hostData(id, o.l === 'st' ? 'st' : 'ctl', o.d);
}
function hostRelayWatch(){   // relay players have no 'close' event: drop them when they go quiet
  var now = performance.now();
  Object.keys(N.conns).forEach(function(id){ var e = N.conns[id]; if (e.relay && now - (e.seen||0) > 12000) dropPlayer(id); });
  emit('net', netInfo());
}
function netInfo(){
  if (N.isHost){ var n = 0; Object.keys(N.conns).forEach(function(id){ if (N.conns[id].relay) n++; }); return { host:true, relayPlayers:n, relayOk:R.brokers.some(function(m){ return m.open; }), cfOk:R.brokers.some(function(m){ return m.cf && m.open; }), direct:!!N.peer }; }
  return { host:false, via:N.via, ping:N.ping, cf:!!(R.client && R.client.cf) };
}
N.netInfo = netInfo;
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
  } else if (d.t==='png'){
    var pc = N.conns[id] && N.conns[id].ctl; if (pc && pc.open) try { pc.send({ t:'pong', ts:num(d.ts,0) }); } catch(e){}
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
  if (r.arr){ var gap = now - r.arr; r.gapE = r.gapE == null ? gap : r.gapE + (gap - r.gapE)*0.1; r.jitE = r.jitE == null ? 0 : r.jitE + (Math.abs(gap - r.gapE) - r.jitE)*0.1;
    r.delay = Math.max(100, Math.min(300, r.gapE*1.5 + r.jitE*3 + 40)); }
  r.arr = now;
  if (r.off === null || o < r.off) r.off = o; else r.off += (o - r.off)*0.02;
  r.buf.push({ t:ts + r.off, x:s[0], y:s[1], z:s[2], h:s[3], vx:s[4], vz:s[5], st:s[6], b:s[7], f:s[8]|0, rpm:s[9], sc:s[10], prog:s[11], fin:s[12] });
  if (r.buf.length > 30) r.buf.shift();
  r.seen = now; r.sc = s[10]; r.prog = s[11]; r.fin = s[12];
}

// ---------- client ----------
// Try a direct WebRTC link first; if it isn't up within a few seconds (VPN, strict network), or the
// lobby only exists on the relay, also try the backup relay. Whichever answers first is kept.
N.join = function(code, name, cfg){
  code = N.normCode(code);
  return new Promise(function(res, rej){
    var done = false, peer = null, relayTried = false, relayMs = [], noDirectLobby = false;
    var overall = setTimeout(function(){ fail('Could not connect to that lobby. Make sure the code is right and the host is still in it.'); }, 24000);
    function cleanupDirect(){ try { if (peer) peer.destroy(); } catch(e){} peer = null; }
    function cleanupRelay(keep){
      if (!keep && R.rid){ var bye = JSON.stringify({ f:R.rid, l:'ctl', d:{ t:'bye' } }); relayMs.forEach(function(m){ m.pub(TOPIC + code + '/h', bye); }); }   // so the host drops our relay copy right away
      relayMs.forEach(function(m){ if (m !== keep) setTimeout(function(){ m.close(); }, 100); }); relayMs = keep ? [keep] : [];
    }
    function fail(msg){ if (done) return; done = true; clearTimeout(overall); clearTimeout(relayT); cleanupDirect(); cleanupRelay(null); rej(new Error(msg)); }
    function welcome(d, via, ctl, st, keepM){
      if (done) return false; done = true; clearTimeout(overall); clearTimeout(relayT);
      if (via === 'direct') cleanupRelay(null); else { cleanupDirect(); cleanupRelay(keepM); }
      N.peer = via === 'direct' ? peer : null; N.ctl = ctl; N.st = st; N.isHost = false; N.me = String(d.you); N.code = code; N.remotes = {}; N.lobby = d.lobby;
      N.via = via; N.ping = null;
      if (via === 'relay'){ R.client = keepM; R.code = code; R.brokers = [keepM]; R.lastHost = performance.now(); keepM.onclose = function(){ if (R.client === keepM){ emit('closed', 'Lost the connection to the lobby.'); N.leave(true); } }; }
      startPings();
      emit('lobby', N.lobby); emit('net', netInfo()); res(code);
      return true;
    }
    // --- direct ---
    function tryDirect(){
      peer = new Peer({ debug:0 });
      var p = peer;
      p.on('error', function(e){
        if (done){ if (N.peer === p){ N.status = errText(e); emit('status', N.status); } return; }
        if (e.type === 'peer-unavailable') noDirectLobby = true;
        if (e.type === 'browser-incompatible' || e.type === 'peer-unavailable' || e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error' || e.type === 'socket-closed') tryRelay();
      });
      p.on('open', function(){
        var ctl = p.connect(PREFIX + code, { label:'ctl', reliable:true, serialization:'json' });
        var st = p.connect(PREFIX + code, { label:'st', reliable:false, serialization:'json' });
        ctl.on('open', function(){ ctl.send({ t:'hello', name:name, cfg:cfg }); });
        ctl.on('data', function(d){
          if (!d || typeof d !== 'object') return;
          if (d.t==='full'){ fail('That lobby is full (14 players).'); return; }
          if (d.t==='welcome'){ if (!done) welcome(d, 'direct', ctl, st); return; }
          if (N.ctl === ctl) clientCtl(d);
        });
        ctl.on('close', function(){ if (N.peer === p){ emit('closed', 'The host left the lobby.'); N.leave(true); } });
        st.on('data', function(d){ if (N.st === st) clientSt(d); });
      });
    }
    // --- backup relay ---
    function tryRelay(){
      if (relayTried || done) return; relayTried = true;
      emit('joining', 'Trying the backup connection...');
      var rid = 'r' + Math.random().toString(36).slice(2, 12);
      R.rid = rid; R.code = code;
      var ctl = relayConn('host', 'ctl'), st = relayConn('host', 'st');
      relayConnectAll(function(m, topic, text){
        var o; try { o = JSON.parse(text); } catch(e){ return; }
        if (!o || !o.d || typeof o.d !== 'object') return;
        if (!done){
          if (o.d.t === 'full'){ fail('That lobby is full (14 players).'); return; }
          if (o.d.t === 'welcome'){ R.client = m; welcome(o.d, 'relay', ctl, st, m); ctl.send({ t:'png', ts:Math.round(performance.now()) }); }
          return;
        }
        if (R.client !== m) return;
        R.lastHost = performance.now();
        if (o.l === 'st') clientSt(o.d); else clientCtl(o.d);
      }, 'client').then(function(ms){
        if (done){ ms.forEach(function(m){ if (m !== R.client) m.close(); }); return; }
        relayMs = ms;
        if (!ms.length){ if (!peer) fail('Could not reach any game server. Check your internet and try again.'); return; }
        var hello = JSON.stringify({ f:rid, l:'ctl', d:{ t:'hello', name:name, cfg:cfg } });
        ms.forEach(function(m){ m.sub(TOPIC + code + '/c/' + rid); });
        setTimeout(function(){ ms.forEach(function(m){ m.pub(TOPIC + code + '/h', hello); }); }, 150);
        setTimeout(function(){ if (!done) ms.forEach(function(m){ m.pub(TOPIC + code + '/h', hello); }); }, 3000);   // once more, in case the first got lost
        setTimeout(function(){ if (!done && (noDirectLobby || !peer)) fail('No lobby with that code. Check the code and try again.'); }, 9000);
      });
    }
    var relayT = setTimeout(tryRelay, N.available() ? 4000 : 0);
    if (N.available()) tryDirect();
  });
};
function clientCtl(d){
  if (d.t==='lobby'){ N.lobby = d.lobby; emit('lobby', N.lobby); }
  else if (d.t==='start'){ N.startMsg = d; emit('start', d); }
  else if (d.t==='end'){ emit('end', d); }
  else if (d.t==='pong'){ N.ping = Math.max(1, Math.round(performance.now() - num(d.ts, 0))); emit('net', netInfo()); }
  else if (d.t==='bye'){ emit('closed', 'The host left the lobby.'); N.leave(true); }
  else if (d.t==='ev'){ var ev = cleanEv(d); if (ev){ ev.from = typeof d.from==='string' ? d.from.slice(0,64) : ''; emit('ev', ev); } }
}
function clientSt(d){
  if (!d || d.t!=='S' || !Array.isArray(d.a)) return;
  d.a.forEach(function(row){ if (!Array.isArray(row)) return; var id = String(row[0]), s = cleanState(row.slice(2)); if (s && id !== N.me) ingest(id, num(row[1],0), s); });
}
var pingT = 0;
function startPings(){
  clearInterval(pingT);
  pingT = setInterval(function(){
    if (!N.lobby || N.isHost){ clearInterval(pingT); return; }
    if (N.ctl && N.ctl.open) try { N.ctl.send({ t:'png', ts:Math.round(performance.now()) }); } catch(e){}
    if (N.via === 'relay' && performance.now() - R.lastHost > 14000){ emit('closed', 'Lost the connection to the lobby.'); N.leave(true); }
  }, 2000);
}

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
  clearInterval(relayT); clearInterval(pingT); latest = {};
  try {
    if (N.isHost) Object.keys(N.conns).forEach(function(id){ var e = N.conns[id]; if (e.relay && e.ctl) e.ctl.send({ t:'bye' }); });
    else if (N.via === 'relay' && N.ctl) N.ctl.send({ t:'bye' });
  } catch(e){}
  setTimeout(relayClose, 120);
  try { if (N.peer) N.peer.destroy(); } catch(e){}
  N.peer = null; N.ctl = null; N.st = null; N.conns = {}; N.remotes = {}; N.lobby = null; N.code = null; N.isHost = false; N.me = null; N.startMsg = null; N.via = null; N.ping = null;
};
N.player = function(id){ return N.lobby && N.lobby.players.find(function(p){ return p.id===id; }); };

function lerpAng(a, b, t){ var d = b - a; while (d > Math.PI) d -= 2*Math.PI; while (d < -Math.PI) d += 2*Math.PI; return a + d*t; }
N.sample = function(r, now){
  var buf = r.buf; if (!buf.length) return null;
  var rt = now - (r.delay || 100), i;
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
