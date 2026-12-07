// Kaido Drift - "Maybach Music" easter egg for the Monarch S62.
// The tag lives in js/maybach.js as base64 audio (loaded only when the Monarch is picked) and is
// played through Web Audio, looping seamlessly while you bounce. When you stop bouncing, the tag
// plays to its end and stops there instead of being cut off.
(function(){
var C = KD.Clip = { playing:false };
var IDLE_MS = 1400, VOL = 0.9;
var bufP = null, buf = null, src = null, gain = null, t0 = 0, stopAt = 0, tick = 0, endT = 0, lastKick = 0;

function ctx(){ return KD.audio && KD.audio.ctx; }
function loadScript(){
  return new Promise(function(res, rej){
    if (KD.MAYBACH_B64) return res();
    var s = document.createElement('script'); s.src = 'js/maybach.js';
    s.onload = function(){ KD.MAYBACH_B64 ? res() : rej(new Error('empty')); };
    s.onerror = function(){ rej(new Error('missing')); };
    document.head.appendChild(s);
  });
}
function loadBuffer(){
  if (bufP) return bufP;
  bufP = loadScript().then(function(){
    var c = ctx(); if (!c) throw new Error('no audio');
    var bin = atob(KD.MAYBACH_B64), u8 = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return new Promise(function(res, rej){ c.decodeAudioData(u8.buffer, res, rej); });
  }).then(function(b){ buf = b; return b; });
  bufP.catch(function(){ bufP = null; });
  return bufP;
}
function startAt(when){
  var c = ctx(), s = c.createBufferSource();
  s.buffer = buf; s.loop = true; s.connect(gain); s.start(when);
  src = s; t0 = when; stopAt = 0;
}
function finish(){
  clearInterval(tick); tick = 0; clearTimeout(endT);
  C.playing = false; src = null; stopAt = 0;
  if (KD.audio && KD.audio.duck) KD.audio.duck(1);
}
// once you stop bouncing, end the loop exactly at the end of the current pass
function watch(){
  if (!C.playing || stopAt) return;
  if (performance.now() - lastKick < IDLE_MS) return;
  var c = ctx(), dur = buf.duration, el = (c.currentTime - t0) % dur;
  stopAt = c.currentTime + (dur - el);
  try { src.stop(stopAt); } catch(e){}
  clearTimeout(endT); endT = setTimeout(finish, (stopAt - c.currentTime)*1000 + 60);
}
// warm up when the Monarch is picked so the first bounce plays instantly
C.prepare = function(){ if (ctx()) loadBuffer().catch(function(){}); else loadScript().catch(function(){}); };
// called on every bounce: starts the loop, or keeps it going
C.play = function(){
  lastKick = performance.now();
  var c = ctx(); if (!c) return;
  if (C.playing){
    if (stopAt){   // bounced again before the last pass ended: carry on from that exact point
      clearTimeout(endT); var at = Math.max(stopAt, c.currentTime + 0.01); startAt(at);
    }
    return;
  }
  loadBuffer().then(function(){
    if (C.playing) return;
    if (!gain){ gain = c.createGain(); gain.gain.value = VOL; gain.connect(KD.audio.master); }
    C.playing = true; startAt(c.currentTime + 0.02);
    if (KD.audio.duck) KD.audio.duck(0.45);
    clearInterval(tick); tick = setInterval(watch, 50);
  }, function(){});
};
C.stop = function(){
  if (!C.playing) return;
  try { if (src) src.stop(); } catch(e){}
  finish();
};
})();
