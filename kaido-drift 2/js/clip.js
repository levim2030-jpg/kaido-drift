// Kaido Drift - soundtrack clip for the Monarch S62.
// Plays the opening seconds of the official music video through YouTube's own embedded player
// (shown as a small card while it plays, as YouTube's embed rules require), then pauses and hides it.
(function(){
var C = KD.Clip = { playing:false };
var VIDEO = 'QUoGgHp96ZA', SECS = 8, START = 0;
var apiP = null, player = null, readyP = null, card = null, stopT = 0, startT = 0, failed = false;

function loadApi(){
  if (apiP) return apiP;
  apiP = new Promise(function(res, rej){
    if (window.YT && window.YT.Player) return res();
    var prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function(){ if (prev) try { prev(); } catch(e){} res(); };
    var s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = function(){ rej(new Error('blocked')); }; document.head.appendChild(s);
    setTimeout(function(){ rej(new Error('timeout')); }, 9000);
  });
  apiP.catch(function(){ apiP = null; });
  return apiP;
}
function makeCard(){
  if (card) return card;
  card = document.createElement('div'); card.id = 'clipCard';
  card.innerHTML = '<div class="cl-h"><span class="cl-dot"></span>Now playing</div><div class="cl-v"><div id="clipPlayer"></div></div>';
  document.body.appendChild(card);
  var st = document.createElement('style');
  st.textContent = '#clipCard{position:fixed;left:18px;bottom:150px;z-index:40;width:356px;padding:8px;border-radius:12px;background:rgba(7,8,12,.78);border:1px solid rgba(255,255,255,.12);box-shadow:0 8px 30px rgba(0,0,0,.45);opacity:0;transform:translateY(12px) scale(.98);pointer-events:none;transition:opacity .25s,transform .25s}'
    +'#clipCard.on{opacity:1;transform:none;pointer-events:auto}'
    +'#clipCard .cl-h{font:600 12px "Chakra Petch",Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#d8dbe2;margin:0 2px 6px;display:flex;align-items:center;gap:7px}'
    +'#clipCard .cl-dot{width:8px;height:8px;border-radius:50%;background:#ff3b5c;box-shadow:0 0 8px #ff3b5c;animation:clp 1s infinite}'
    +'@keyframes clp{50%{opacity:.35}}#clipCard .cl-v{width:340px;height:200px;border-radius:8px;overflow:hidden;background:#000}#clipCard iframe{width:340px;height:200px;border:0;display:block}'
    +'@media (max-width:700px){#clipCard{left:50%;bottom:auto;top:64px;margin-left:-178px}}';
  document.head.appendChild(st);
  return card;
}
function ensurePlayer(){
  if (readyP) return readyP;
  makeCard();
  readyP = loadApi().then(function(){
    return new Promise(function(res){
      player = new YT.Player('clipPlayer', { width:340, height:200, videoId:VIDEO,
        playerVars:{ autoplay:0, controls:0, disablekb:1, fs:0, modestbranding:1, playsinline:1, rel:0, start:START },
        events:{ onReady:function(){ res(player); }, onStateChange:onState } });
    });
  });
  readyP.catch(function(){ readyP = null; failed = true; });
  return readyP;
}
function onState(e){
  if (!C.playing) return;
  if (e.data === 1 && !startT){ startT = performance.now(); clearTimeout(stopT); stopT = setTimeout(C.stop, SECS*1000); }
}
// warm the player up when a song car is picked so the first bounce starts quickly
C.prepare = function(){ if (!failed) ensurePlayer(); };
C.play = function(){
  if (C.playing) return;
  C.playing = true; startT = 0; makeCard().classList.add('on');
  if (KD.audio && KD.audio.duck) KD.audio.duck(0.4);
  clearTimeout(stopT); stopT = setTimeout(function(){ if (!startT) C.stop(); }, 6000);   // give up if it never starts
  ensurePlayer().then(function(p){
    if (!C.playing) return;
    try { p.unMute(); p.setVolume(100); p.seekTo(START, true); p.playVideo(); } catch(e){ C.stop(); }
  }, function(){
    C.stop(); if (KD.toast) KD.toast('Soundtrack needs an internet connection');
  });
};
C.stop = function(){
  clearTimeout(stopT);
  if (!C.playing) return;
  C.playing = false; startT = 0;
  if (card) card.classList.remove('on');
  if (KD.audio && KD.audio.duck) KD.audio.duck(1);
  try { if (player && player.pauseVideo) player.pauseVideo(); } catch(e){}
};
})();
