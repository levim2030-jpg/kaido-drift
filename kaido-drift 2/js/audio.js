// Kaido Drift - synthesized engine, tires, effects (WebAudio)
(function(){
var A = KD.audio = { ctx:null, on:false, vol:0.7 };
var noiseBuf;
function noise(ctx){
  if (noiseBuf) return noiseBuf;
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate*2, ctx.sampleRate);
  var d = noiseBuf.getChannelData(0); for (var i=0;i<d.length;i++) d[i] = Math.random()*2-1;
  return noiseBuf;
}
function shaper(ctx, k){ var n=1024, c=new Float32Array(n); for (var i=0;i<n;i++){ var x=i*2/n-1; c[i]=(1+k)*x/(1+k*Math.abs(x)); } var s=ctx.createWaveShaper(); s.curve=c; return s; }
A.init = function(){
  if (A.ctx) { if (A.ctx.state==='suspended') A.ctx.resume(); return; }
  try { A.ctx = new (window.AudioContext||window.webkitAudioContext)(); } catch(e){ return; }
  var c = A.ctx; A.master = c.createGain(); A.master.gain.value = A.vol; A.master.connect(c.destination);
  A.comp = c.createDynamicsCompressor(); A.comp.threshold.value = -14; A.comp.ratio.value = 3; A.duckG = c.createGain(); A.comp.connect(A.duckG); A.duckG.connect(A.master);
  A.engine = A.makeEngine('i4'); A.other = A.makeEngine('i4');
  // tyre squeal: two narrow resonances fed by noise, low-passed so it squeals instead of hissing
  var src = c.createBufferSource(); src.buffer = noise(c); src.loop = true;
  var b1 = c.createBiquadFilter(); b1.type='bandpass'; b1.frequency.value=820; b1.Q.value=5;
  var b2 = c.createBiquadFilter(); b2.type='bandpass'; b2.frequency.value=1250; b2.Q.value=6;
  var tl = c.createBiquadFilter(); tl.type='lowpass'; tl.frequency.value=1800;
  A.tireGain = c.createGain(); A.tireGain.gain.value = 0;
  src.connect(b1); src.connect(b2); b1.connect(tl); b2.connect(tl); tl.connect(A.tireGain); A.tireGain.connect(A.comp); src.start(); A.tireB1 = b1; A.tireB2 = b2;
  // road / wind rumble: low and soft
  var ws = c.createBufferSource(); ws.buffer = noise(c); ws.loop = true; var lp = c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=260;
  A.windGain = c.createGain(); A.windGain.gain.value=0; ws.connect(lp); lp.connect(A.windGain); A.windGain.connect(A.comp); ws.start();
  A.on = true;
  // switch to the cylinder-firing engine voice as soon as the worklet loads (older browsers keep the simple voice)
  A.ready = (c.audioWorklet ? c.audioWorklet.addModule(A.workletUrl || 'js/engworklet.js') : Promise.reject(new Error('no worklet'))).then(function(){
    var e1 = A.makeWorkletEngine(A.engine.type || 'i4'), e2 = A.makeWorkletEngine(A.other.type || 'i4');
    [A.engine, A.other].forEach(function(o){ try { o.out.gain.cancelScheduledValues(0); o.out.gain.value = 0; o.out.disconnect(); o.twg.disconnect(); [o.on,o.off,o.ns,o.pulse,o.tw].forEach(function(x){ try{ x.stop(); }catch(err){} }); } catch(err){} });
    A.engine = e1; A.other = e2; A.wk = true;
    A.loadRecordings();
  }).catch(function(){ A.wk = false; });
};
// free engine recordings (Bungee Engine Audio by Leon, MIT): rev-up, rev-down, idle, plus pops and a gear shift
A.loadRecordings = function(){
  var c = A.ctx, base = A.soundBase || 'snd/';
  var RAW = 'https://raw.githubusercontent.com/LeonManiora/bungee-engine-audio/1e6476aef3c1b5d1c2490483899b6c8845709ab9/addons/bungee/sounds/';
  function dec(url){ return fetch(url).then(function(r){ if (!r.ok) throw new Error(url); return r.arrayBuffer(); }).then(function(ab){ return new Promise(function(res, rej){ c.decodeAudioData(ab, res, rej); }); }); }
  function done(acc, dcc, idle, fx){
    A.rec = { acc:acc.getChannelData(0), dcc:dcc.getChannelData(0), idle:idle.getChannelData(0) }; A.fxBuf = fx;
    [A.engine, A.other].forEach(function(e){ if (e && e.wk) e.node.port.postMessage({ acc:A.rec.acc, dcc:A.rec.dcc, idle:A.rec.idle }); });
  }
  // packed copies next to the game first, otherwise straight from the project's GitHub repository
  Promise.all([dec(base+'acc.mp3'), dec(base+'dcc.mp3'), dec(base+'idle.mp3'), dec(base+'fx.mp3')]).then(function(b){ done(b[0], b[1], b[2], b[3]); }).catch(function(){
    var pops = []; for (var i=1;i<=9;i++) pops.push(dec(RAW+'Effects/Backfire/backfire_-0'+i+'.wav'));
    Promise.all([dec(RAW+'Vehicles/BaseCar/acc.wav'), dec(RAW+'Vehicles/BaseCar/dcc.wav'), dec(RAW+'Vehicles/BaseCar/idle.wav'), dec(RAW+'Effects/ShiftUp/shiftup_00.wav')].concat(pops)).then(function(b){
      // pack pops into 0.15 s slots and the shift sound into slot 9, same layout as fx.mp3
      var sr = b[0].sampleRate, slot = Math.round(0.15*sr), fx = c.createBuffer(1, slot*9 + Math.round(0.6*sr), sr), d = fx.getChannelData(0);
      for (var k=0;k<9;k++){ var src = b[4+k].getChannelData(0); d.set(src.subarray(0, Math.min(slot, src.length)), k*slot); }
      var sh = b[3].getChannelData(0); d.set(sh.subarray(0, Math.min(Math.round(0.6*sr), sh.length)), 9*slot);
      done(b[0], b[1], b[2], fx);
    }).catch(function(err){ console.warn('engine recordings not loaded', err); });
  });
};
// one-shot from the effects file: slots 0-8 are exhaust pops, slot 9 is a gear shift
A.fx = function(slot, vol, rate){
  if (!A.on || !A.fxBuf) return; var c = A.ctx, t = c.currentTime, s = c.createBufferSource(), g = c.createGain();
  s.buffer = A.fxBuf; s.playbackRate.value = rate || 1; g.gain.value = vol*A.engVol; s.connect(g); g.connect(A.comp);
  var len = slot >= 9 ? 0.5 : 0.15; s.start(t, slot*0.15, len);
};
A.engVol = 0.6;
A.duck = function(v){ if (A.duckG) A.duckG.gain.setTargetAtTime(v, A.ctx.currentTime, 0.25); };
A.setEngVol = function(v){ A.engVol = v; };
// GTA-style lift-off: a burst of pops and crackles over the next half second
A.crackle = function(strength){
  if (!A.on || !A.fxBuf) return; var n = 3 + Math.round(strength*5);
  for (var i = 0; i < n; i++){ (function(i){ setTimeout(function(){ A.fx(Math.floor(Math.random()*9), (0.35 + Math.random()*0.5)*strength, 0.85 + Math.random()*0.35); }, 40 + i*(55 + Math.random()*70)); })(i); }
};
A.makeWorkletEngine = function(type){
  var c = A.ctx, node = new AudioWorkletNode(c, 'kd-engine', { numberOfInputs:0, numberOfOutputs:1, outputChannelCount:[1], processorOptions:{ type:type } });
  var out = c.createGain(); out.gain.value = 0; node.connect(out); out.connect(A.comp);
  var tw = c.createOscillator(); tw.type='sine'; var twg = c.createGain(); twg.gain.value=0; tw.connect(twg); twg.connect(A.comp); tw.start();
  var eng = { wk:true, node:node, out:out, tw:tw, twg:twg, type:null, rpmP:node.parameters.get('rpm'), loadP:node.parameters.get('load'), toneP:node.parameters.get('tone'), kindP:node.parameters.get('kind') };
  A.setEngineType(eng, type); if (A.rec) node.port.postMessage({ acc:A.rec.acc, dcc:A.rec.dcc, idle:A.rec.idle }); return eng;
};
// Engine voice: one periodic wave per engine layout, built from engine orders (harmonics of half the crank
// speed). Firing orders are strong, the rest are weak, which gives each layout its character.
var ENG = {
  i4:{ cyl:4, w:function(n){ return n%4===0 ? 1 : n%2===0 ? 0.22 : 0.05; }, roll:0.75, res:160, bright:1.0 },
  i3:{ cyl:3, w:function(n){ return n%3===0 ? 1 : 0.28; }, roll:0.8, res:140, bright:0.8 },
  i6:{ cyl:6, w:function(n){ return n%6===0 ? 1 : n%3===0 ? 0.28 : 0.04; }, roll:0.62, res:190, bright:1.15 },
  v6:{ cyl:6, w:function(n){ return n%6===0 ? 0.9 : n%3===0 ? 0.6 : n%2===0 ? 0.14 : 0.07; }, roll:0.7, res:140, bright:0.95 },
  rotary:{ cyl:4, w:function(n){ return n%4===0 ? 1 : n%2===0 ? 0.55 : 0.22; }, roll:0.45, res:260, bright:1.4 }
};
A.engineFor = function(carId){ var d = KD.carDef(carId); return d.engine || 'i4'; };
// engine sound for a build: the swap from the garage, or the car's own engine
A.engineOf = function(cfg){ if (!cfg) return 'i4'; var sw = KD.ENGSND && KD.ENGSND[cfg.engineSnd|0]; return (sw && sw[1]) || A.engineFor(cfg.car); };
var KINDS = ['i4','i3','i6','v2','v4','v6','v8','v10','v12','v16','rotary','ev']; // same order as in engworklet.js
var SIMPLE = { v2:'i3', v4:'i4', v8:'v6', v10:'i6', v12:'i6', v16:'i6', ev:'i4' }; // closest simple voice when the worklet is missing
function makeWave(c, type, rich){
  var e = ENG[type] || ENG.i4, N = 64, re = new Float32Array(N+1), im = new Float32Array(N+1), seed = 7;
  for (var n=1;n<=N;n++){
    seed = (seed*9301 + 49297) % 233280; var ph = seed/233280*Math.PI*2;
    var a = e.w(n) / Math.pow(n/e.cyl, rich ? e.roll : e.roll + 0.55);
    if (n < e.cyl) a *= 0.55; // a little sub-firing rumble
    re[n] = a*Math.cos(ph); im[n] = a*Math.sin(ph);
  }
  return c.createPeriodicWave(re, im);
}
A.makeEngine = function(type){
  var c = A.ctx, out = c.createGain(); out.gain.value = 0;
  var on = c.createOscillator(), off = c.createOscillator();
  var gOn = c.createGain(), gOff = c.createGain(); gOn.gain.value = 0; gOff.gain.value = 1;
  var sat = shaper(c, 1.6), lp = c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=900; lp.Q.value=0.9;
  var res = c.createBiquadFilter(); res.type='peaking'; res.frequency.value=160; res.Q.value=1.3; res.gain.value=6;
  var hs = c.createBiquadFilter(); hs.type='highshelf'; hs.frequency.value=3500; hs.gain.value=-10;
  on.connect(gOn); off.connect(gOff); gOn.connect(sat); gOff.connect(sat); sat.connect(res); res.connect(lp); lp.connect(hs); hs.connect(out); out.connect(A.comp);
  // combustion texture: band-limited noise pulsing at the firing rate
  var ns = c.createBufferSource(); ns.buffer = noise(c); ns.loop = true; var nb = c.createBiquadFilter(); nb.type='bandpass'; nb.frequency.value=700; nb.Q.value=0.8;
  var nAm = c.createGain(); nAm.gain.value = 0; var pulse = c.createOscillator(); pulse.type = 'sine'; var pDepth = c.createGain(); pDepth.gain.value = 0;
  pulse.connect(pDepth); pDepth.connect(nAm.gain); ns.connect(nb); nb.connect(nAm); nAm.connect(lp);
  var tw = c.createOscillator(); tw.type='sine'; var twg = c.createGain(); twg.gain.value=0; tw.connect(twg); twg.connect(A.comp);
  on.start(); off.start(); ns.start(); pulse.start(); tw.start();
  var eng = { out:out, on:on, off:off, gOn:gOn, gOff:gOff, lp:lp, res:res, nAm:nAm, pulse:pulse, pDepth:pDepth, tw:tw, twg:twg, type:null };
  A.setEngineType(eng, type);
  return eng;
};
A.setEngineType = function(eng, type){
  if (eng.type === type) return; eng.type = type; var c = A.ctx;
  if (eng.wk){ var ki = KINDS.indexOf(type); eng.kindP.setValueAtTime(ki < 0 ? 0 : ki, c.currentTime); return; }
  type = ENG[type] ? type : (SIMPLE[type] || 'i4');
  eng.on.setPeriodicWave(makeWave(c, type, true)); eng.off.setPeriodicWave(makeWave(c, type, false));
  eng.res.frequency.value = (ENG[type]||ENG.i4).res;
};
function driveEngine(e, type, rpm, thr, ex, vol, t){
  if (e.wk){
    var ld = Math.min(1, thr);
    e.rpmP.setTargetAtTime(rpm, t, 0.02); e.loadP.setTargetAtTime(ld, t, 0.04); e.toneP.setTargetAtTime(ex, t, 0.2);
    e.out.gain.setTargetAtTime(vol*A.engVol*(type==='ev' ? 1.1 : 0.5 + 0.18*ld), t, 0.05);
    return;
  }
  var E = ENG[type] || ENG[SIMPLE[type]] || ENG.i4, fb = rpm/120; // half-crank rate: engine orders are harmonics of this
  e.on.frequency.setTargetAtTime(fb, t, 0.025); e.off.frequency.setTargetAtTime(fb, t, 0.025);
  e.pulse.frequency.setTargetAtTime(fb*E.cyl, t, 0.025);
  var load = Math.min(1, thr);
  e.gOn.gain.setTargetAtTime(0.25 + 0.75*load, t, 0.06); e.gOff.gain.setTargetAtTime(0.9 - 0.6*load, t, 0.06);
  var cut = (380 + ex*200) + rpm*(0.25 + 0.06*ex)*E.bright + load*(1200 + ex*800);
  e.lp.frequency.setTargetAtTime(Math.min(9000, cut), t, 0.05);
  e.res.gain.setTargetAtTime(4 + ex*2.5, t, 0.2);
  e.nAm.gain.setTargetAtTime(0.008 + load*(0.02 + ex*0.015), t, 0.05); e.pDepth.gain.setTargetAtTime(0.01 + load*(0.02+ex*0.015), t, 0.05);
  e.out.gain.setTargetAtTime(vol*(0.55 + 0.25*load + Math.min(0.25, rpm/32000)), t, 0.05);
}
A.update = function(car, cfg, dt, slip, speed, others){
  if (!A.on) return;
  var c = A.ctx, t = c.currentTime, e = A.engine, type = A.engineOf(cfg);
  A.setEngineType(e, type);
  var thr = car.prevThrottle, ex = cfg.exSound==null?1:cfg.exSound;
  driveEngine(e, type, car.rpm, Math.max(thr, car.nosOn ? 1 : 0), ex, 0.32, t);
  e.tw.frequency.setTargetAtTime(2200 + car.rpm*0.45, t, 0.05);
  e.twg.gain.setTargetAtTime(type==='ev' ? 0 : (cfg.turbo||0)*thr*Math.max(0,car.rpm-3200)/5000*0.006, t, 0.08);
  var sq = Math.min(1, slip);
  A.tireGain.gain.setTargetAtTime(Math.min(0.12, Math.pow(sq, 1.6)*0.15), t, 0.08);
  A.tireB1.frequency.setTargetAtTime(720 + Math.min(260, speed*4) + Math.sin(t*7)*25, t, 0.08);
  A.tireB2.frequency.setTargetAtTime(1150 + Math.min(300, speed*5) + Math.sin(t*5.3)*35, t, 0.08);
  A.windGain.gain.setTargetAtTime(Math.min(0.12, speed*speed*0.00004), t, 0.2);
  var o = A.other;
  if (others && others.d < 80){ A.setEngineType(o, others.type || 'i4'); driveEngine(o, others.type || 'i4', others.rpm, 0.6, 1, 0.2*(1-others.d/80), t); }
  else o.out.gain.setTargetAtTime(0, t, 0.2);
};
A.silence = function(){ if (!A.on) return; var t=A.ctx.currentTime; A.engine.out.gain.setTargetAtTime(0,t,0.05); A.other.out.gain.setTargetAtTime(0,t,0.05); A.engine.twg.gain.setTargetAtTime(0,t,0.05); A.tireGain.gain.setTargetAtTime(0,t,0.05); A.windGain.gain.setTargetAtTime(0,t,0.05); };
A.burst = function(freq, dur, vol, type){
  if (!A.on) return; var c = A.ctx, t = c.currentTime;
  var s = c.createBufferSource(); s.buffer = noise(c); var f = c.createBiquadFilter(); f.type = type||'lowpass'; f.frequency.value = freq;
  var g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t+dur);
  s.connect(f); f.connect(g); g.connect(A.comp); s.start(t); s.stop(t+dur+0.05);
};
A.beep = function(freq, dur){
  if (!A.on) return; var c = A.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
  o.type='square'; o.frequency.value=freq; g.gain.setValueAtTime(0.12,t); g.gain.exponentialRampToValueAtTime(0.001,t+dur);
  o.connect(g); g.connect(A.master); o.start(t); o.stop(t+dur+0.05);
};
// ---- UI sounds ----
var lastUi = 0;
A.ui = function(kind, val){
  if (!A.ctx) return; if (A.ctx.state==='suspended') A.ctx.resume();
  var c = A.ctx, t = c.currentTime, now = performance.now();
  if ((kind==='tick' || kind==='hover') && now - lastUi < 35) return; lastUi = now;
  function tone(type, f0, f1, dur, vol, delay){ var o = c.createOscillator(), g = c.createGain(); o.type = type; var st = t+(delay||0);
    o.frequency.setValueAtTime(f0, st); if (f1) o.frequency.exponentialRampToValueAtTime(f1, st+dur);
    g.gain.setValueAtTime(0.0001, st); g.gain.exponentialRampToValueAtTime(vol, st+0.008); g.gain.exponentialRampToValueAtTime(0.0001, st+dur);
    o.connect(g); g.connect(A.master); o.start(st); o.stop(st+dur+0.02); }
  if (kind==='hover') tone('sine', 1800, 0, 0.03, 0.015);
  else if (kind==='click') { tone('triangle', 520, 380, 0.07, 0.09); tone('sine', 1560, 0, 0.04, 0.03); }
  else if (kind==='select') { tone('sine', 660, 0, 0.08, 0.07); tone('sine', 990, 0, 0.12, 0.06, 0.05); }
  else if (kind==='color') tone('sine', 400 + (val||0)*900, 0, 0.09, 0.07);
  else if (kind==='tick') tone('square', 900 + (val||0)*900, 0, 0.018, 0.025);
  else if (kind==='tab') { var s = c.createBufferSource(); s.buffer = noise(c); var f = c.createBiquadFilter(); f.type='bandpass'; f.Q.value=1.2; f.frequency.setValueAtTime(600,t); f.frequency.exponentialRampToValueAtTime(3200,t+0.12);
    var g = c.createGain(); g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.06,t+0.03); g.gain.exponentialRampToValueAtTime(0.0001,t+0.14); s.connect(f); f.connect(g); g.connect(A.master); s.start(t); s.stop(t+0.16); }
  else if (kind==='ready') { [523,659,784].forEach(function(f,i){ tone('triangle', f, 0, 0.16, 0.07, i*0.07); }); }
  else if (kind==='back') tone('triangle', 420, 260, 0.1, 0.07);
  else if (kind==='rev') { A.revBlip(val); }
};
A.revBlip = function(carId){
  if (!A.on) return; var e = A.engine, t = A.ctx.currentTime, type = typeof carId==='object' ? A.engineOf(carId) : A.engineFor(carId || 'kitsune'); A.setEngineType(e, type);
  var steps = 40; A._blip = true;
  for (var i=0;i<=steps;i++){ (function(i){ setTimeout(function(){ var k = i/steps, rpm = k < 0.3 ? 900 + k/0.3*6200 : 7100 - (k-0.3)/0.7*6200; driveEngine(e, type, rpm, k < 0.3 ? 1 : 0, (typeof carId==='object' && carId.exSound!=null) ? carId.exSound : 1, 0.34, A.ctx.currentTime); if (i===steps){ e.out.gain.setTargetAtTime(0, A.ctx.currentTime, 0.15); A._blip = false; } }, i*28); })(i); }
};
A.nos = function(on){
  if (!A.on) return; var c = A.ctx, t = c.currentTime;
  if (!A.nosG){ var s = c.createBufferSource(); s.buffer = noise(c); s.loop = true; var f = c.createBiquadFilter(); f.type='highpass'; f.frequency.value=2500; A.nosG = c.createGain(); A.nosG.gain.value = 0; s.connect(f); f.connect(A.nosG); A.nosG.connect(A.comp); s.start(); }
  A.nosG.gain.setTargetAtTime(on ? 0.09 : 0, t, on ? 0.03 : 0.12);
  if (on && !A._nosWas){ A.burst(300, 0.5, 0.35, 'bandpass'); }
  A._nosWas = on;
};
A.horn = function(type){
  if (!A.on) return; var c = A.ctx, t = c.currentTime;
  var sets = [[[420,'square'],[528,'square']],[[180,'sawtooth'],[220,'sawtooth']],[[330,'square'],[415,'square']],[[600,'sine'],[900,'triangle']],[[300,'sawtooth']]][type||0];
  sets.forEach(function(sp){ var o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); f.type='lowpass'; f.frequency.value = 2400; o.type = sp[1]; o.frequency.setValueAtTime(sp[0], t);
    if (type===4) o.frequency.exponentialRampToValueAtTime(700, t+0.5); if (type===3) { o.frequency.setValueAtTime(sp[0], t); o.frequency.setValueAtTime(sp[0]*1.33, t+0.15); o.frequency.setValueAtTime(sp[0], t+0.3); }
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t+0.02); g.gain.setValueAtTime(0.09, t+0.45); g.gain.exponentialRampToValueAtTime(0.0001, t+0.55);
    o.connect(f); f.connect(g); g.connect(A.master); o.start(t); o.stop(t+0.6); });
};
A.setVol = function(v){ A.vol = v; if (A.master) A.master.gain.value = v; };
})();
