// Kaido Drift - game loop, modes, menus, garage, lobbies, HUD
(function(){
var T = THREE, $ = function(id){ return document.getElementById(id); };

// ---------------- persistence ----------------
function load(k, d){ try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch(e){ return d; } }
function save(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} }
var S = Object.assign({ name:'Driver'+(100+Math.floor(Math.random()*900)), assist:0.5, vol:0.7, engVol:0.6, gfx:'ultra', units:'kmh' }, load('kd_set', {}));
var GAR = load('kd_gar2', null) || { cur:'kitsune', cfgs:{} };
if (!KD.CARS.some(function(c){ return c.id===GAR.cur; })) GAR.cur = 'kitsune';
var STATS = load('kd_stats', null) || { best:{}, lap:{} };
function cfgOf(id){ GAR.cfgs[id] = Object.assign(KD.defaultCfg(id), GAR.cfgs[id]||{}); GAR.cfgs[id].car = id; return GAR.cfgs[id]; }
function curCfg(){ return cfgOf(GAR.cur); }
function saveGar(){ save('kd_gar2', GAR); }
function fmt(n){ return Math.round(n).toLocaleString('en-US'); }
function fmtT(ms){ if (!ms || ms<0) return '--:--.---'; var m = Math.floor(ms/60000), s = (ms%60000)/1000; return m+':'+(s<10?'0':'')+s.toFixed(3); }
function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
var N = KD.net, A = KD.audio;

// ---------------- renderer ----------------
var canvas = $('gl');
var renderer = new T.WebGLRenderer({ canvas:canvas, antialias:true, powerPreference:'high-performance' });
renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
KD.makeTextures();
var camera = new T.PerspectiveCamera(62, 1, 0.1, 3000);
var cur = 'menu', game = null;
function resize(){
  var w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, S.gfx==='low'?1:S.gfx==='ultra'?1.5:2));
  renderer.setSize(w, h, false); camera.aspect = w/h; camera.updateProjectionMatrix();
  gcam.aspect = w/h; gcamOffset(); if (game && game.smoke) game.smoke.mat.uniforms.scale.value = h/2;
  setupPost();
}

// ---------------- post-processing (Ultra): bloom on lights, flames and neon ----------------
var post = null;
function setupPost(){
  var want = S.gfx==='ultra' && T.EffectComposer && T.UnrealBloomPass && !postOff;
  if (!want){ if (post){ post.composer.renderTarget1.dispose(); post.composer.renderTarget2.dispose(); post = null; } KD.linearOut = false; return; }
  var w = window.innerWidth, h = window.innerHeight, pr = renderer.getPixelRatio();
  if (!post){
    var rt = null;
    if (renderer.capabilities.isWebGL2 && T.WebGLMultisampleRenderTarget){ rt = new T.WebGLMultisampleRenderTarget(w*pr, h*pr, { format:T.RGBAFormat }); rt.samples = 4; }
    var composer = new T.EffectComposer(renderer, rt || undefined);
    var rp = new T.RenderPass(gScene, gcam);
    var bloom = new T.UnrealBloomPass(new T.Vector2(w, h), 0.42, 0.4, 0.9);
    var gamma = new T.ShaderPass(T.GammaCorrectionShader);
    composer.addPass(rp); composer.addPass(bloom); composer.addPass(gamma);
    if (!rt){ var fx = new T.ShaderPass(T.FXAAShader); composer.addPass(fx); post = { fxaa:fx }; } else post = {};
    post.composer = composer; post.rp = rp; post.bloom = bloom;
  }
  post.composer.setPixelRatio(pr); post.composer.setSize(w, h);
  if (post.fxaa) post.fxaa.uniforms.resolution.value.set(1/(w*pr), 1/(h*pr));
  KD.linearOut = true;
}
var postOff = false, perfT = 0, perfN = 0, perfSum = 0;
function draw(sc, cam, dt){
  if (post){
    post.rp.scene = sc; post.rp.camera = cam; post.composer.render(dt);
    // if the machine can't keep up, drop the glow pass instead of stuttering
    if (dt > 0){ perfSum += dt; perfN++; perfT += dt; if (perfT > 4){ if (perfSum/perfN > 1/38){ postOff = true; setupPost(); toast('Glow turned off to keep things smooth (Settings > Graphics)'); } perfT = 0; perfN = 0; perfSum = 0; } }
  } else renderer.render(sc, cam);
}

// ---------------- garage / menu scene ----------------
var gScene = new T.Scene(), gcam = new T.PerspectiveCamera(36, 1, 0.1, 200);
gScene.background = new T.Color(0x07080c); gScene.fog = new T.Fog(0x07080c, 18, 40);
gScene.environment = KD.makeEnv(renderer, '#3a3d4c', '#15161e', '#060608');
(function(){
  var floor = new T.Mesh(new T.CircleGeometry(30, 48), new T.MeshStandardMaterial({color:0x101118, roughness:0.32, metalness:0.6}));
  floor.rotation.x = -Math.PI/2; floor.receiveShadow = true; gScene.add(floor);
  var tt = new T.Mesh(new T.CylinderGeometry(3.8, 3.9, 0.08, 64), new T.MeshStandardMaterial({color:0x1b1c24, roughness:0.4, metalness:0.7})); tt.position.y = 0.04; tt.receiveShadow = true; gScene.add(tt);
  var ring = new T.Mesh(new T.TorusGeometry(3.9, 0.035, 8, 96), new T.MeshBasicMaterial({color:0xff2d55})); ring.rotation.x = Math.PI/2; ring.position.y = 0.08; gScene.add(ring);
  var neon = new T.MeshBasicMaterial({color:0xfff1e8});
  for (var i=-1;i<=1;i++){ var bar = new T.Mesh(new T.BoxGeometry(0.12, 0.06, 7), neon); bar.position.set(i*2.2, 5.2, 0); gScene.add(bar); }
  var sign = KD.canvasTex(1024,256,function(g){ g.clearRect(0,0,1024,256); g.font='120px "Dela Gothic One", Arial'; g.textAlign='center'; g.shadowColor='#ff2d55'; g.shadowBlur=30; g.fillStyle='#ff6b86'; g.fillText('峠 KAIDO', 512, 170); });
  var sm = new T.Mesh(new T.PlaneGeometry(12, 3), new T.MeshBasicMaterial({map:sign, transparent:true})); sm.position.set(0, 4.2, -11); gScene.add(sm);
  var wall = new T.Mesh(new T.PlaneGeometry(60, 14), new T.MeshStandardMaterial({color:0x0c0d12, roughness:0.9})); wall.position.set(0, 7, -12); gScene.add(wall);
  gScene.add(new T.HemisphereLight(0x9aa0c0, 0x101014, 0.7));
  var key = new T.SpotLight(0xffffff, 2.4, 40, 0.6, 0.6); key.position.set(5, 9, 6); key.castShadow = true; key.shadow.mapSize.set(1024,1024); gScene.add(key);
  var fill = new T.DirectionalLight(0xffffff, 0.5); fill.position.set(-6, 4, 4); gScene.add(fill);
  var rim = new T.PointLight(0xff2d55, 1.6, 25); rim.position.set(-6, 2.5, -5); gScene.add(rim);
  var rim2 = new T.PointLight(0x38e1ff, 1.0, 25); rim2.position.set(6, 2, -6); gScene.add(rim2);
})();
var gModel = null, gOrbit = { a:0.7, e:0.2, d:8.5, ty:0.7, tz:0, drag:false, auto:true, lx:0, ly:0, goal:null };
function gcamOffset(){
  var w = window.innerWidth, h = window.innerHeight;
  if (w > 760){ var gp = document.querySelector('.gpanel'), pw = gp && gp.offsetWidth ? gp.offsetWidth : Math.min(440,w*0.4); var shift = cur==='garage' ? -pw/2 : cur==='menu' ? -Math.min(400,w*0.4)/2 : 0, wide = cur==='garage' && gTab==='Car'; gcam.setViewOffset(w, h, shift, wide ? h*0.13 : 0, w, h); }
  else { gcam.setViewOffset(w, h, 0, cur==='garage'||cur==='menu' ? h*0.24 : 0, w, h); }
  gcam.updateProjectionMatrix();
}
function disposeObj(o){
  o.traverse(function(c){
    if (c.geometry && !c.isSprite) c.geometry.dispose();
    if (c.material){ (Array.isArray(c.material)?c.material:[c.material]).forEach(function(m){ if (!m.userData.shared){ if (m.map && m.map._own) m.map.dispose(); m.dispose(); } }); }
  });
}
function rebuildPreview(){
  if (gModel){ gScene.remove(gModel.root); disposeObj(gModel.root); }
  gModel = KD.buildCar(curCfg()); gModel.root.position.y = 0.08;
  gModel.root.traverse(function(c){ if (c.isMesh) c.castShadow = true; });
  gModel.setLights(gTab==='Lights' && cur==='garage');
  gScene.add(gModel.root);
  var d = gModel.def; $('menuCar').textContent = d.name; $('menuCarTag').textContent = d.tag+' · '+d.diff;
}
canvas.addEventListener('pointerdown', function(e){ if (game) return; gOrbit.drag = true; gOrbit.auto = false; gOrbit.goal = null; gOrbit.lx = e.clientX; gOrbit.ly = e.clientY; });
window.addEventListener('pointerup', function(){ gOrbit.drag = false; });
window.addEventListener('pointermove', function(e){ if (!gOrbit.drag) return; gOrbit.a -= (e.clientX-gOrbit.lx)*0.008; gOrbit.e = clamp(gOrbit.e + (e.clientY-gOrbit.ly)*0.004, 0.02, 0.9); gOrbit.lx = e.clientX; gOrbit.ly = e.clientY; });
canvas.addEventListener('wheel', function(e){ if (cur==='garage'){ gOrbit.d = clamp(gOrbit.d + e.deltaY*0.005, 2.6, 13); gOrbit.goal = null; } }, {passive:true});

// ---------------- game scene ----------------
var scene = new T.Scene();
var hemi = new T.HemisphereLight(0xffffff, 0x333333, 0.6); scene.add(hemi);
var sun = new T.DirectionalLight(0xffffff, 1.5); sun.castShadow = true; sun.shadow.mapSize.set(2048,2048);
var sc = sun.shadow.camera; sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.near = 1; sc.far = 220; sun.shadow.bias = -0.0005;
scene.add(sun); scene.add(sun.target);
var headL = new T.SpotLight(0xfff4dc, 0, 110, 0.48, 0.55, 1.2); scene.add(headL); scene.add(headL.target);
var nosLight = new T.PointLight(0x3fa9ff, 0, 9, 2); scene.add(nosLight);
var sky = new T.Mesh(new T.SphereGeometry(1500, 32, 16), new T.MeshBasicMaterial({vertexColors:true, side:T.BackSide, fog:false, depthWrite:false}));
scene.add(sky);
function setSky(top, mid, bot){
  var g = sky.geometry, p = g.attributes.position, cols = [], c = new T.Color(), ct = new T.Color(top), cm = new T.Color(mid), cb = new T.Color(bot);
  for (var i=0;i<p.count;i++){ var y = p.getY(i)/1500; if (y>0) c.copy(cm).lerp(ct, Math.pow(y,0.5)); else c.copy(cm).lerp(cb, Math.min(1,-y*4)); cols.push(c.r,c.g,c.b); }
  g.setAttribute('color', new T.Float32BufferAttribute(cols,3));
}
var envTex = null;
function applyTheme(th){
  setSky(th.sky[0], th.sky[1], th.sky[2]);
  scene.fog = new T.Fog(th.fog, th.fogD[0], th.fogD[1]);
  hemi.color.set(th.hemi[0]); hemi.groundColor.set(th.hemi[1]); hemi.intensity = th.hemi[2];
  sun.color.set(th.sun); sun.intensity = th.sunI;
  if (envTex) envTex.dispose();
  envTex = KD.makeEnv(renderer, th.sky[0], th.sky[1], th.sky[2]); scene.environment = envTex;
  renderer.shadowMap.enabled = S.gfx!=='low';
}

// ---------------- input ----------------
var keys = {}, touch = {}, camMode = 0;
window.addEventListener('keydown', function(e){
  if (e.target && e.target.tagName==='INPUT') return;
  var k = e.key.toLowerCase(); keys[k] = true;
  if (['arrowup','arrowdown','arrowleft','arrowright',' '].indexOf(k)>=0) e.preventDefault();
  if (!game) return;
  if (k==='escape' || k==='p'){ if (cur==='pause') resume(); else if (cur==='game') pause(); }
  if (cur!=='game') return;
  if (k==='c') nextCam();
  if (k==='r') resetCar();
  if (k==='h') A.horn(game.me.cfg.horn);
  if (k==='l'){ game.lightsOn = !game.lightsOn; }
  if (k==='m'){ A.setVol(A.vol>0 ? 0 : S.vol); toast(A.vol>0?'Sound on':'Muted'); }
});
window.addEventListener('keyup', function(e){ keys[e.key.toLowerCase()] = false; });
window.addEventListener('blur', function(){ keys = {}; });
var isTouch = (('ontouchstart' in window) || navigator.maxTouchPoints > 0) && window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
if (isTouch) document.body.classList.add('touch');
document.querySelectorAll('#touch button').forEach(function(b){
  var k = b.dataset.k;
  function on(e){ e.preventDefault(); touch[k] = true; b.classList.add('on'); }
  function off(e){ e.preventDefault(); touch[k] = false; b.classList.remove('on'); }
  b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
});
var padPrev = {};
function readInput(){
  var st = 0, th = 0, br = 0, hb = 0, nos = 0;
  if (keys['a'] || keys['arrowleft'] || touch.left) st += 1;
  if (keys['d'] || keys['arrowright'] || touch.right) st -= 1;
  if (keys['w'] || keys['arrowup'] || touch.gas) th = 1;
  if (keys['s'] || keys['arrowdown'] || touch.brake) br = 1;
  if (keys[' '] || touch.hand) hb = 1;
  if (keys['shift'] || keys['n'] || touch.nos) nos = 1;
  var pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (var i=0;i<pads.length;i++){ var p = pads[i]; if (!p) continue;
    var ax = p.axes[0]||0; if (Math.abs(ax) > 0.12) st = -ax;
    if (p.buttons[7] && p.buttons[7].value > 0.05) th = p.buttons[7].value;
    if (p.buttons[6] && p.buttons[6].value > 0.05) br = p.buttons[6].value;
    if (p.buttons[0] && p.buttons[0].pressed) hb = 1;
    if ((p.buttons[1] && p.buttons[1].pressed) || (p.buttons[5] && p.buttons[5].pressed)) nos = 1;
    var cb = p.buttons[3] && p.buttons[3].pressed; if (cb && !padPrev.c) nextCam(); padPrev.c = cb;
  }
  var fire = keys['f'] || touch.fire ? 1 : 0, alt = keys['g'] || touch.alt ? 1 : 0, hop = keys['j'] || touch.hop ? 1 : 0;
  for (var j=0;j<pads.length;j++){ var pj = pads[j]; if (!pj) continue; if (pj.buttons[2] && pj.buttons[2].pressed) fire = 1; if (pj.buttons[4] && pj.buttons[4].pressed) alt = 1; if (pj.buttons[9] && pj.buttons[9].pressed) hop = 1; }
  return { steer:st, throttle:th, brake:br, hand:hb, nos:nos, fire:fire, alt:alt, hop:hop };
}
// hydraulics. Lowrider: tap J to hop, tap again as the nose comes down (or hold J) to pump it
// higher until the car stands up on its rear bumper. Luxury air suspension ('soft'): a small, calm
// bounce that never grows, however often J is pressed.
function hydroKick(ent, local){
  var hy = ent.hy||0, hv = ent.hv||0, soft = ent.model.def.hydro === 'soft', now = performance.now();
  var bk = Math.sqrt(clamp(ent.cfg && ent.cfg.bounce != null ? +ent.cfg.bounce : 1, 0.3, 2));   // garage slider: height scales with it
  if (soft){
    if (hy > 0.03 || hv > 0.2) return;
    ent.hv = 1.9*bk; ent.pump = 0;                             // ~0.11 m at the default height, never grows
  } else {
    if (hy > 0.2 || (hy > 0.02 && hv > 0)) return;            // only from the ground or while coming down
    var catching = hv < -1 || now - (ent.landT||0) < 380;
    ent.pump = catching ? Math.min(8, (ent.pump||0) + 1) : 0;
    ent.hv = (3.6 + ent.pump*0.8)*bk;                               // nose ~0.4 m on the first hop, ~3 m (almost vertical) when fully pumped
  }
  ent.kickT = now;
  if (local){ A.burst(2600, 0.16, soft ? 0.05 : 0.10, 'highpass'); A.burst(140, 0.12, soft ? 0.1 : 0.22); if (ent.model.def.song) KD.Clip.play(); }
}
function hydroInput(ent, inp, local){
  if (!ent || !ent.model.def.hydro) return;
  if (inp.hop && (!ent.hopHeld || (ent.hy||0) < 0.2)) hydroKick(ent, local);
  ent.hopHeld = !!inp.hop;
}

// ---------------- screens + UI sounds ----------------
var settingsFrom = 'menu', garageFrom = 'menu';
function show(name){
  document.querySelectorAll('.screen').forEach(function(s){ s.classList.remove('on'); });
  var el = $('scr-'+name); if (el) el.classList.add('on');
  cur = name;
  $('hud').classList.toggle('on', !!game && (name==='game' || name==='pause' || name==='results'));
  $('touch').classList.toggle('on', isTouch && name==='game');
  $('touch').classList.toggle('combat', !!(game && KD.Combat.active)); var dme = game && game.me && game.me.model.def, special = !!(dme && (dme.hydro || dme.rocket));
  $('touch').classList.toggle('hydro', special); $('hydHint').classList.toggle('on', special && !isTouch);
  if (dme) $('hydHint').innerHTML = dme.rocket ? '<b>J</b> Jump <b>Shift</b> Boost <b>W/S</b> Pitch <b>Space</b>+<b>A/D</b> Roll' : '<b>J</b> Bounce';
  if (!game && name==='menu') gOrbit.auto = true;
  if (gModel) gModel.setLights(name==='garage' && gTab==='Lights');
  if (name!=='game') $('nosfx').classList.remove('on');
  gcamOffset();
}
document.addEventListener('pointerdown', function(e){
  A.init();
  var t = e.target;
  if (t.closest('.sw button')) A.ui('color', Math.random());
  else if (t.closest('[data-tab]')) A.ui('tab');
  else if (t.closest('[data-car]')) { var cid = t.closest('[data-car]').dataset.car; A.ui('select'); setTimeout(function(){ A.ui('rev', cfgOf(cid)); }, 120); }
  else if (t.closest('[data-go="menu"],#lbLeave')) A.ui('back');
  else if (t.closest('.btn,.chip,.tcard,.maps button,.carbtn')) A.ui('click');
}, true);
document.addEventListener('pointerover', function(e){ if (isTouch) return; var b = e.target.closest && e.target.closest('.btn,.chip,.tcard,.carbtn,.sw button,.maps button'); if (b && b !== document._lastHover){ document._lastHover = b; A.ui('hover'); } });
document.addEventListener('input', function(e){ if (e.target.type==='range'){ var r = e.target; A.ui('tick', (r.value - r.min)/((r.max - r.min)||1)); } });
document.addEventListener('click', function(e){
  var b = e.target.closest('[data-go]'); if (!b) return;
  var g = b.dataset.go;
  if (g==='train' || g==='race' || g==='combat') openSetup(g);
  else if (g==='garage'){ garageFrom = 'menu'; openGarage(); }
  else if (g==='settings'){ settingsFrom = cur; openSettings(); }
  else if (g==='online') openOnline();
  else if (g==='back'){ saveSettings(); show(settingsFrom==='pause'?'pause':'menu'); }
  else if (g==='menu') show('menu');
});

// track previews
function trackPreview(cv, def){
  var g = cv.getContext('2d'), w = cv.width = (cv.clientWidth||200)*2, h = cv.height = (cv.clientHeight||120)*2;
  g.fillStyle = '#0e1018'; g.fillRect(0,0,w,h);
  if (def.lot){ g.strokeStyle='#ff6a13'; g.lineWidth=3; var s0 = Math.min(w,h)*0.8; g.strokeRect(w/2-s0/2, h/2-s0/2, s0, s0);
    [[70,60,22],[-60,70,16],[-60,20,16]].forEach(function(c){ g.beginPath(); g.arc(w/2+c[0]/340*s0, h/2-c[1]/340*s0, c[2]/340*s0, 0, 7); g.stroke(); }); return; }
  var curve = new T.CatmullRomCurve3(def.pts.map(function(p){ return new T.Vector3(p[0],0,p[1]); }), true, 'centripetal'), pts = curve.getPoints(200);
  var mnx=1e9,mxx=-1e9,mnz=1e9,mxz=-1e9; pts.forEach(function(p){ mnx=Math.min(mnx,p.x); mxx=Math.max(mxx,p.x); mnz=Math.min(mnz,p.z); mxz=Math.max(mxz,p.z); });
  var s = Math.min((w-30)/(mxx-mnx), (h-30)/(mxz-mnz));
  g.lineJoin='round'; g.lineCap='round';
  [['#2a2d3a',h*0.05],['#f4f2ee',h*0.018]].forEach(function(st){ g.strokeStyle=st[0]; g.lineWidth=st[1]; g.beginPath();
    pts.forEach(function(p,i){ var x = w/2 + (p.x-(mnx+mxx)/2)*s, y = h/2 - (p.z-(mnz+mxz)/2)*s; if (i) g.lineTo(x,y); else g.moveTo(x,y); }); g.closePath(); g.stroke(); });
  var p0 = pts[0]; g.fillStyle='#ff2d55'; g.beginPath(); g.arc(w/2+(p0.x-(mnx+mxx)/2)*s, h/2-(p0.z-(mnz+mxz)/2)*s, h*0.03, 0, 7); g.fill();
}
var setup = { mode:'train', track:'kurogane', laps:3, bots:4, diff:1 };
var OPTS = { laps:[1,2,3,5], bots:[1,2,3,4,5], diff:['Easy','Medium','Hard'] };
function openSetup(mode){
  setup.mode = mode;
  $('setupTitle').textContent = mode==='race' ? 'Race vs Bots' : mode==='combat' ? 'Combat' : 'Free Drift';
  $('setupSub').textContent = mode==='race' ? 'First across the line wins. Nitrous refills while you drift.' : mode==='combat' ? 'Weaponized cars only. F fires guns, G fires missiles or drops mines. First to 5 wrecks wins.' : 'Pick a track. Learn to hold angle and link corners. No timer, no pressure.';
  $('raceOpts').style.display = mode==='race' || mode==='combat' ? '' : 'none';
  document.querySelector('[data-opt="laps"]').parentElement.style.display = mode==='combat' ? 'none' : '';
  var defs = KD.TRACKS.filter(function(t){ return mode!=='train' ? !t.lot : true; });
  if (mode!=='train' && setup.track==='lot') setup.track = 'kurogane';
  $('trackGrid').innerHTML = defs.map(function(t){
    var best = STATS.best[t.id] ? 'Best drift '+fmt(STATS.best[t.id]) : t.desc;
    var lap = STATS.lap[t.id] ? ' · Best lap '+fmtT(STATS.lap[t.id]) : '';
    return '<button class="tcard'+(t.id===setup.track?' on':'')+'" data-t="'+t.id+'"><canvas></canvas><b>'+esc(t.name)+'</b><span>'+esc(t.kind+' · '+t.time)+'</span><span>'+esc(best+lap)+'</span></button>';
  }).join('');
  show('setup');
  document.querySelectorAll('#trackGrid .tcard').forEach(function(b){
    trackPreview(b.querySelector('canvas'), KD.TRACKS.find(function(t){ return t.id===b.dataset.t; }));
    b.onclick = function(){ setup.track = b.dataset.t; document.querySelectorAll('#trackGrid .tcard').forEach(function(x){ x.classList.toggle('on', x===b); }); };
  });
  ['laps','bots','diff'].forEach(function(k){
    var row = document.querySelector('[data-opt="'+k+'"]');
    row.innerHTML = OPTS[k].map(function(v,i){ var val = k==='diff'?i:v; return '<button class="chip'+(setup[k]===val?' on':'')+'" data-v="'+val+'">'+v+'</button>'; }).join('');
    row.querySelectorAll('button').forEach(function(b){ b.onclick = function(){ setup[k] = +b.dataset.v; row.querySelectorAll('button').forEach(function(x){ x.classList.toggle('on', x===b); }); }; });
  });
}
$('startBtn').onclick = function(){
  var weap = KD.isWeap(GAR.cur);
  if (setup.mode==='combat'){ setup.carId = weap ? GAR.cur : (GAR.wcar || 'bulwark'); if (!weap) toast('Combat uses weaponized cars: driving the '+KD.carDef(setup.carId).name); }
  else { setup.carId = null; if (weap){ toast('Weaponized cars are for Combat mode only. Pick another car in the Garage.', '#ff2d55'); return; }
    if (KD.carDef(GAR.cur).secret && setup.mode !== 'train'){ toast('The Skyrocket only flies in Free drift. Pick another car in the Garage.', '#38e1ff'); return; } }
  startGame(setup.mode, setup.track, setup);
};

// settings
function openSettings(){
  $('setName').value = S.name; $('setAssist').value = S.assist; $('setVol').value = S.vol; $('setEngVol').value = S.engVol; $('assistVal').textContent = Math.round(S.assist*100)+'%';
  [['gfx',[['ultra','Ultra (glow)'],['high','High'],['low','Performance']]],['units',[['kmh','km/h'],['mph','mph']]]].forEach(function(o){
    var row = document.querySelector('[data-set="'+o[0]+'"]');
    row.innerHTML = o[1].map(function(v){ return '<button class="chip'+(S[o[0]]===v[0]?' on':'')+'" data-v="'+v[0]+'">'+v[1]+'</button>'; }).join('');
    row.querySelectorAll('button').forEach(function(b){ b.onclick = function(){ S[o[0]] = b.dataset.v; row.querySelectorAll('button').forEach(function(x){ x.classList.toggle('on', x===b); }); saveSettings(); }; });
  });
  show('settings');
}
$('setAssist').oninput = function(){ S.assist = +this.value; $('assistVal').textContent = Math.round(S.assist*100)+'%'; };
$('setVol').oninput = function(){ S.vol = +this.value; A.setVol(S.vol); };
$('setEngVol').oninput = function(){ S.engVol = +this.value; A.setEngVol(S.engVol); A.init(); A.ui('rev', curCfg()); };
A.setEngVol(S.engVol==null ? 0.6 : S.engVol);
function saveSettings(){ S.name = N.cleanName($('setName').value || S.name); save('kd_set', S); postOff = false; resize(); renderer.shadowMap.enabled = S.gfx!=='low'; if (N.lobby) N.setMe({ name:S.name }); }

// ---------------- garage UI ----------------
var gTab = 'Car';
var TABS = ['Car','Paint','Livery','Wheels','Aero','Body','Lights','Interior','Tuning','Sound'];
var CAMS = { Car:[0.7,0.2,8.5,0.7], Paint:[0.9,0.25,8,0.7], Livery:[1.57,0.1,8.6,0.7], Wheels:[1.05,0.03,4.6,0.4], Aero:[2.55,0.3,8,0.8], Body:[0.45,0.12,7.6,0.6],
  Lights:[0.2,0.06,7.2,0.6], Interior:[1.25,0.55,4.4,1.0], Tuning:[-0.8,0.18,8,0.7], Sound:[-2.3,0.1,7.4,0.5] };
function openGarage(){ show('garage'); setTab(gTab); }
function setTab(t){ gTab = t; var c = CAMS[t]; gOrbit.goal = { a:t==='Car' ? gOrbit.a : c[0], e:t==='Car' ? 0.16 : c[1], d:t==='Car' ? 10.5 : c[2], ty:c[3], tz:0 }; gOrbit.auto = t==='Car'; focusKey = null;
  $('scr-garage').classList.toggle('wide', t==='Car'); if (gModel) gModel.setLights(t==='Lights'); renderGarage(); gcamOffset(); }
// camera close-ups on the part being tuned: [angle, elevation, distance, target height, target z (+ = front axle)]
var FOCUS = { tint:[1.2,0.14,4.6,1.05,-0.2], banner:[0.12,0.32,4.6,1.15,0.6], paint:[0.75,0.2,7.6,0.6,0], paint2:[0.75,0.2,7.6,0.6,0], paint3:[0.75,0.2,7.6,0.6,0], finish:[0.6,0.3,6.4,0.6,0],
  livery:[1.57,0.08,7.6,0.6,0], number:[1.4,0.08,5.6,0.6,0],
  rim:[1.15,0.04,3.1,0.36,1], rimColor:[1.15,0.04,3.1,0.36,1], rimFin:[1.15,0.04,3.1,0.36,1], wheelSize:[1.25,0.05,3.6,0.38,1], tireWidth:[0.55,0.05,3.6,0.36,1], poke:[0.2,0.04,4.4,0.4,1], whiteLetters:[1.2,0.03,2.9,0.36,1], caliper:[1.05,0.04,2.9,0.36,1],
  stance:[0.02,0.03,5.6,0.45,0], camber:[0.02,0.03,5.2,0.42,0], bounce:[1.2,0.12,8.4,0.6,0],
  spoiler:[2.6,0.28,6,0.8,-0.6], diffuser:[3.0,0.06,5.2,0.35,-0.8], exhaust:[2.85,0.06,4.4,0.35,-1], exSound:[2.85,0.06,4.4,0.35,-1], engineSnd:[0.5,0.45,5.6,0.7,1.1], smoke:[2.5,0.14,7,0.4,-0.5], nos:[2.9,0.08,5,0.4,-1],
  front:[0.4,0.1,5.4,0.4,1.2], skirts:[1.57,0.03,6.6,0.35,0], kit:[0.75,0.14,7.2,0.55,0], hood:[0.35,0.55,5.6,0.7,1.1], roof:[0.9,0.85,6,1.0,-0.2],
  lights:[0.3,0.08,5.6,0.55,1], glow:[1.2,0.03,7,0.2,0], interior:[1.25,0.55,4.4,1.0,0], seats:[1.25,0.6,4.0,1.0,0], cage:[1.3,0.5,4.6,1.1,-0.2], horn:[0.3,0.1,6,0.55,0.8] };
var focusKey = null;
function focusPart(key){
  var f = FOCUS[key]; if (!f || cur!=='garage' || key===focusKey) return; focusKey = key;
  var mL = gModel ? gModel.def.L/2 : 1.3;
  gOrbit.goal = { a:f[0], e:f[1], d:f[2], ty:f[3], tz:clamp(f[4],-1.4,1.4)*mL }; gOrbit.auto = false;
}
function swatches(key, list){ var c = curCfg(); return '<div class="sw" data-key="'+key+'">'+list.map(function(col){ return '<button aria-label="'+col+'" style="background:'+col+'" class="'+(c[key]===col?'on':'')+'" data-v="'+col+'"></button>'; }).join('')+'</div>'; }
function chips(key, list){ var c = curCfg(); return '<div class="row" data-key="'+key+'" data-num="1">'+list.map(function(n,i){ return '<button class="chip'+(c[key]===i?' on':'')+'" data-v="'+i+'">'+esc(n)+'</button>'; }).join('')+'</div>'; }
function slider(key, min, max, step){ var c = curCfg(); return '<input type="range" data-key="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+c[key]+'">'; }
function colorPick(key){ return '<input type="color" data-key="'+key+'" value="'+curCfg()[key]+'" style="width:100%;height:40px;border:0;background:none;margin-top:6px">'; }
function L(t){ return '<div class="label">'+t+'</div>'; }
function statRow(lbl, frac, val){ return '<div class="stat">'+lbl+'<i style="--w:'+Math.round(clamp(frac,0.04,1)*100)+'%"></i><em>'+val+'</em></div>'; }
function carStats(cfg){
  var p = new KD.Car(cfg), hp = p.P*(1+p.turboGain)/745.7;
  return statRow('Power', hp/650, Math.round(hp)+' hp') + statRow('Weight', p.m/1800, p.m+' kg') + statRow('Grip', (p.mu-0.85)/0.4, p.mu.toFixed(2))
    + statRow('Steering', p.lock*57.3/70, Math.round(p.lock*57.3)+'°') + statRow('Nitrous', p.nosCap/5, p.nosCap.toFixed(1)+' s');
}
var DIFFCOL = { Easy:'#39d353', Medium:'#ffc83d', Hard:'#ff2d55' };
var ENGNAME = { i3:'Inline-3', i4:'Inline-4', i6:'Inline-6', v2:'V-twin', v4:'V4', v6:'V6', v8:'V8', v10:'V10', v12:'V12', v16:'V16', rotary:'Rotary', ev:'Electric' };
function renderSpec(){
  var d = KD.carDef(GAR.cur), c = curCfg();
  $('gspec').innerHTML = '<div class="sptop"><div><div class="sptag">'+esc(d.tag)+'</div><h3>'+esc(d.name)+'</h3></div><em style="color:'+DIFFCOL[d.diff]+';border-color:'+DIFFCOL[d.diff]+'">'+d.diff.toUpperCase()+'</em></div>'
    +'<p>'+esc(d.desc)+'</p><div class="spchips"><span>'+(ENGNAME[d.engine]||'Engine')+'</span><span>Rear-wheel drive</span><span>'+Math.round(d.mass)+' kg stock</span></div>'+carStats(c);
  $('gspec').classList.add('on');
}
// car thumbnails for the showroom grid, rendered once per build with the main renderer
var thumbs = {}, thumbQ = [], thumbBusy = false, thumbScene = null, thumbCam = null, thumbRT = null;
function thumbKey(id){ return JSON.stringify(cfgOf(id)); }
function queueThumbs(){
  KD.CARS.forEach(function(d){ var k = thumbKey(d.id); if ((!thumbs[d.id] || thumbs[d.id].key !== k) && thumbQ.indexOf(d.id) < 0) thumbQ.push(d.id); });
  if (!thumbBusy) setTimeout(nextThumb, 30);
}
function nextThumb(){
  if (!thumbQ.length || game){ thumbBusy = false; return; }
  thumbBusy = true; var id = thumbQ.shift();
  try { thumbs[id] = { key:thumbKey(id), url:renderThumb(cfgOf(id)) }; } catch(err){ console.warn('thumb', err); }
  var img = document.querySelector('.carbtn[data-car="'+id+'"] .cthumb');
  if (img && thumbs[id]) img.innerHTML = '<img alt="" src="'+thumbs[id].url+'">';
  if (window.requestIdleCallback) requestIdleCallback(nextThumb, { timeout:400 }); else setTimeout(nextThumb, 30);
}
function renderThumb(cfg){
  var TW = 384, TH = 216;
  if (!thumbScene){
    thumbScene = new T.Scene(); thumbScene.environment = gScene.environment;
    thumbScene.add(new T.HemisphereLight(0xdfe6ff, 0x202028, 0.9));
    var dl = new T.DirectionalLight(0xffffff, 1.5); dl.position.set(4, 7, 5); thumbScene.add(dl);
    var rl = new T.DirectionalLight(0xff3a6a, 0.7); rl.position.set(-5, 2, -4); thumbScene.add(rl);
    var sh = KD.canvasTex(128,128,function(g){ var gr = g.createRadialGradient(64,64,4,64,64,62); gr.addColorStop(0,'rgba(0,0,0,.75)'); gr.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0,0,128,128); });
    var shm = new T.Mesh(new T.PlaneGeometry(1,1), new T.MeshBasicMaterial({ map:sh, transparent:true, depthWrite:false })); shm.rotation.x = -Math.PI/2; shm.scale.set(2.6, 5.4, 1); shm.position.y = 0.005; thumbScene.add(shm);
    thumbCam = new T.PerspectiveCamera(24, TW/TH, 0.1, 60); thumbCam.position.set(5.0, 1.75, 5.9); thumbCam.lookAt(0, 0.48, 0.1);
    thumbRT = new T.WebGLRenderTarget(TW*2, TH*2); thumbRT.texture.encoding = T.sRGBEncoding;
  }
  var m = KD.buildCar(cfg, { texSize:512 }); thumbScene.add(m.root);
  var prevClear = renderer.getClearAlpha(), prevCol = renderer.getClearColor(new T.Color()), prevSh = renderer.shadowMap.enabled;
  renderer.shadowMap.enabled = false; renderer.setClearColor(0x000000, 0);
  renderer.setRenderTarget(thumbRT); renderer.clear(); renderer.render(thumbScene, thumbCam); 
  var W2 = TW*2, H2 = TH*2, px = new Uint8Array(W2*H2*4); renderer.readRenderTargetPixels(thumbRT, 0, 0, W2, H2, px);
  renderer.setRenderTarget(null); renderer.setClearColor(prevCol, prevClear); renderer.shadowMap.enabled = prevSh;
  thumbScene.remove(m.root); disposeObj(m.root);
  var cv = document.createElement('canvas'); cv.width = W2; cv.height = H2; var g = cv.getContext('2d'), im = g.createImageData(W2, H2);
  for (var y=0;y<H2;y++) im.data.set(px.subarray((H2-1-y)*W2*4, (H2-y)*W2*4), y*W2*4);
  g.putImageData(im, 0, 0);
  var out = document.createElement('canvas'); out.width = TW; out.height = TH; out.getContext('2d').drawImage(cv, 0, 0, TW, TH);
  return out.toDataURL('image/png');
}
function renderGarage(){
  $('gtabs').innerHTML = TABS.map(function(t){ return '<button class="chip'+(t===gTab?' on':'')+'" data-tab="'+t+'">'+t+'</button>'; }).join('');
  var c = curCfg(), h = '';
  if (gTab==='Car'){
    var lastCat = null;
    h = '<div class="cars">'+KD.CARS.filter(function(d){ return !d.secret || KD.secretOn(); }).map(function(d){ var th = thumbs[d.id], head = '';
      if (d.cat !== lastCat){ lastCat = d.cat; head = '<div class="cathead">'+esc(d.cat === 'Weaponized' ? 'Weaponized · Combat only' : d.cat === 'Secret' ? 'Secret · Free drift only' : d.cat)+'</div>'; }
      return head + (function(){
      return '<button class="carbtn'+(d.id===GAR.cur?' on':'')+'" data-car="'+d.id+'"><div class="cthumb">'+(th ? '<img alt="" src="'+th.url+'">' : '<i></i>')+'</div>'
        +'<div class="cmeta"><b>'+esc(d.name)+'</b><em style="color:'+DIFFCOL[d.diff]+'">'+d.diff.toUpperCase()+'</em></div><span>'+esc(d.tag)+' · '+Math.round(d.power/745.7)+' hp</span></button>'; })(); }).join('')+'</div>';
    h += '<div class="specmob">'+L('Current build')+carStats(c)+'</div>';
    renderSpec(); queueThumbs();
  } else if (gTab==='Paint'){
    h = L('Primary colour')+swatches('paint', KD.PAINTS)+colorPick('paint')
      +L('Finish')+'<div class="row" data-key="finish">'+KD.FINISHES.filter(function(f){ return !f.secret || KD.hasSecret(f.secret); }).map(function(f){ return '<button class="chip'+(c.finish===f.id?' on':'')+'" data-v="'+f.id+'">'+f.name+'</button>'; }).join('')+'</div>'
      +L('Secondary colour (stripes, two-tone, wings)')+swatches('paint2', KD.PAINTS)+colorPick('paint2')
      +L('Pearl and pinstripe colour')+swatches('paint3', KD.PAINTS)
      +L('Window tint')+chips('tint', KD.TINT);
  } else if (gTab==='Livery'){
    h = L('Livery')+chips('livery', KD.LIVERIES)
      +L('Race number: '+c.number)+slider('number',1,99,1)
      +L('Windshield banner')+'<input type="text" data-key="banner" maxlength="18" placeholder="Type your crew name" value="'+esc(c.banner||'')+'">'
      +'<div class="note" style="font-size:13px;color:var(--dim);margin-top:8px">Liveries use your secondary and pinstripe colours from the Paint tab. Candy Mecha and Neon Grid bring their own colours.</div>';
  } else if (gTab==='Wheels'){
    h = L('Rim style')+chips('rim', KD.RIMS)+L('Rim colour')+swatches('rimColor', KD.RIMCOLORS)+colorPick('rimColor')
      +L('Rim finish')+'<div class="row" data-key="rimFin" data-num="1">'+KD.RIMFIN.map(function(f,i){ return '<button class="chip'+(c.rimFin===i?' on':'')+'" data-v="'+i+'">'+f.name+'</button>'; }).join('')+'</div>'
      +L('Rim size')+slider('wheelSize',0.9,1.15,0.01)+L('Tire width')+slider('tireWidth',0,1,0.02)+L('Wheel offset (poke)')+slider('poke',0,1,0.02)
      +L('Ride height (right = slammed)')+slider('stance',0,1,0.02)+L('Camber')+slider('camber',0,1,0.02)
      +L('Tire lettering')+chips('whiteLetters',['Plain','White letters'])+L('Brake calipers')+swatches('caliper', KD.CALIPERS)+colorPick('caliper');
  } else if (gTab==='Aero'){
    h = L('Rear spoiler')+chips('spoiler', KD.SPOILERS)+L('Front')+chips('front', KD.FRONTS)+L('Side skirts')+chips('skirts', KD.SKIRTS)+L('Rear diffuser')+chips('diffuser', KD.DIFFUSERS);
  } else if (gTab==='Body'){
    h = L('Body kit')+chips('kit', KD.KITS)+L('Hood')+chips('hood', KD.HOODS)+L('Roof')+chips('roof', KD.ROOFS)+L('Exhaust tips')+chips('exhaust', KD.EXHAUSTS);
  } else if (gTab==='Lights'){
    h = L('Headlights')+swatches('lights', KD.LIGHTS)+L('Underglow')+'<div class="row" data-key="glow"><button class="chip'+(c.glow==='off'?' on':'')+'" data-v="off">Off</button></div><div style="height:8px"></div>'+swatches('glow', KD.GLOW.slice(1))
      +L('Tire smoke')+swatches('smoke', KD.SMOKE)+L('Nitrous flame')+swatches('nos', KD.NOS);
  } else if (gTab==='Interior'){
    h = L('Interior colour')+chips('interior', KD.INTERIOR.map(function(x){ return x[0]; }))+L('Seats')+chips('seats',['Stock','Bucket seats'])+L('Roll cage')+chips('cage',['None','Roll cage']);
  } else if (gTab==='Tuning'){
    h = (KD.carDef(GAR.cur).hydro ? L('Hydraulics: bounce height (right = higher)')+slider('bounce',0.3,2,0.05) : '')+L('Engine')+chips('engine',['Stock','Street','Sport','Race'])+L('Turbo')+chips('turbo',['None','Small','Big','Huge'])+L('Weight reduction')+chips('weight',['None','-50 kg','-100 kg','-150 kg'])
      +L('Suspension')+chips('susp',['Soft','Street','Race'])+L('Steering angle kit')+chips('steerAdd',['Stock','+4°','+8°','+12°'])+L('Tires')+chips('grip',['Drift (slidey)','Sport','Grip (sticky)'])
      +L('Differential')+chips('diffType',['Open','LSD','Welded'])+L('Gearing')+chips('gearing',['Short','Stock','Long'])+L('Nitrous bottle')+chips('bottle',['Small','Medium','Large'])
      +L('Result')+carStats(c)+'<div class="note" style="font-size:13px;color:var(--dim);margin-top:8px">Turbo adds power with lag. Welded diffs drift easily but push at low speed. Race suspension is sharper with less body roll. Short gears accelerate harder, long gears go faster.</div>';
  } else {
    var stockEng = ENGNAME[KD.carDef(GAR.cur).engine] || 'stock';
    h = L('Engine sound')+'<div class="row" data-key="engineSnd" data-num="1">'+KD.ENGSND.map(function(en,i){ return '<button class="chip'+((c.engineSnd|0)===i?' on':'')+'" data-v="'+i+'">'+(i===0 ? 'Stock ('+esc(stockEng)+')' : esc(en[0]))+'</button>'; }).join('')+'</div>'
      +'<div class="note" style="font-size:13px;color:var(--dim);margin-top:6px">Changes the sound only, like an engine sound swap. Tap a sound to hear it.</div>'
      +L('Exhaust sound')+chips('exSound', KD.EXSOUND)+L('Horn')+chips('horn', KD.HORNS)+'<div style="display:flex;gap:8px;margin-top:14px"><button class="btn" id="gRev" style="flex:1;justify-content:center">Rev engine</button><button class="btn" id="gHorn" style="flex:1;justify-content:center">Honk</button></div>';
  }
  $('gbody').innerHTML = h;
  if (gTab!=='Car') $('gspec').classList.remove('on');
  if ($('gRev')) $('gRev').onclick = function(){ A.init(); A.ui('rev', curCfg()); };
  if ($('gHorn')) $('gHorn').onclick = function(){ A.init(); A.horn(curCfg().horn); };
}
$('gtabs').addEventListener('click', function(e){ var b = e.target.closest('[data-tab]'); if (!b) return; setTab(b.dataset.tab); });
$('gbody').addEventListener('click', function(e){
  var car = e.target.closest('[data-car]');
  if (car){ GAR.cur = car.dataset.car; if (KD.isWeap(GAR.cur)) GAR.wcar = GAR.cur; saveGar(); rebuildPreview(); document.querySelectorAll('.carbtn').forEach(function(x){ x.classList.toggle('on', x===car); }); renderSpec(); var sm = document.querySelector('.specmob'); if (sm) sm.innerHTML = L('Current build')+carStats(curCfg()); gOrbit.auto = true; return; }
  var b = e.target.closest('[data-v]'); if (!b || b.tagName==='INPUT') return;
  var wrap = b.parentElement, key = wrap.dataset.key; if (!key) return;
  focusPart(key);
  curCfg()[key] = wrap.dataset.num ? +b.dataset.v : b.dataset.v;
  saveGar(); rebuildPreview(); renderGarage();
  if (key==='horn') A.horn(curCfg().horn);
  if (key==='engineSnd' || key==='exSound'){ A.init(); A.ui('rev', curCfg()); }
});
$('gbody').addEventListener('input', function(e){
  var el = e.target, key = el.dataset.key; if (!key) return;
  focusPart(key);
  curCfg()[key] = el.type==='range' ? +el.value : (key==='banner' ? N.cleanName(el.value).slice(0,18) : el.value);
  if (key==='banner' && !el.value.trim()) curCfg().banner = '';
  saveGar(); clearTimeout(rebuildPreview.t); rebuildPreview.t = setTimeout(rebuildPreview, key==='banner'?300:80);
  if (key==='number'){ var lb = el.previousElementSibling; if (lb) lb.textContent = 'Race number: '+el.value; }
});
var hoverT = null;
$('gbody').addEventListener('pointerover', function(e){ if (isTouch) return; var w = e.target.closest('[data-key]'); clearTimeout(hoverT); if (w) hoverT = setTimeout(function(){ focusPart(w.dataset.key); }, 380); });
$('gbody').addEventListener('pointerleave', function(){ clearTimeout(hoverT); });
$('gbody').addEventListener('focusin', function(e){ var w = e.target.closest('[data-key]'); if (w) focusPart(w.dataset.key); });
$('gReset').onclick = function(){ GAR.cfgs[GAR.cur] = KD.defaultCfg(GAR.cur); saveGar(); rebuildPreview(); renderGarage(); };
document.querySelector('#scr-garage [data-go="menu"]').addEventListener('click', function(e){
  if (garageFrom==='lobby'){ e.stopPropagation(); N.setMe({ cfg:curCfg(), ready:false }); show('lobby'); renderLobby(); }
  else if (garageFrom==='pause'){ e.stopPropagation(); garageFrom = 'menu'; leavePauseGarage(); }
}, true);
// garage opened from the pause menu in free drift: drive away in whatever car and parts you picked
var gPrevCar = null;
function leavePauseGarage(){
  if (!game){ show('menu'); return; }
  var d = KD.carDef(GAR.cur), msg = '';
  if (d.weap) msg = 'Weaponized cars are for Combat mode only';
  else if (d.secret && game.mode !== 'train') msg = 'The Skyrocket only flies in single-player Free drift';
  if (msg && gPrevCar){ GAR.cur = gPrevCar; saveGar(); rebuildPreview(); }
  if (canSwap()) swapCar(GAR.cur); else resume();
  if (msg) toast(msg+': kept your '+KD.carDef(GAR.cur).name, '#ff2d55');
}

// ---------------- HUD helpers ----------------
var toastT = 0;
KD.toast = function(m, c){ toast(m, c); };
// outside a game the HUD (and its toast) is hidden, so menus get a floating note instead
var noteEl = null, noteT = 0;
function menuNote(msg, color){
  if (!noteEl){ noteEl = document.createElement('div'); noteEl.style.cssText = 'position:fixed;left:50%;top:22px;transform:translateX(-50%);z-index:60;padding:10px 18px;border-radius:10px;background:rgba(7,8,12,.88);border:1px solid rgba(255,255,255,.14);font:600 15px "Chakra Petch",Arial,sans-serif;letter-spacing:.02em;text-align:center;max-width:86vw;transition:opacity .3s;pointer-events:none'; document.body.appendChild(noteEl); }
  noteEl.textContent = msg; noteEl.style.color = color || '#fff'; noteEl.style.opacity = '1';
  clearTimeout(noteT); noteT = setTimeout(function(){ noteEl.style.opacity = '0'; }, 3200);
}
function toast(msg, color){ if (!$('hud').classList.contains('on')){ menuNote(msg, color); return; } var t = $('toast'); t.textContent = msg; t.style.color = color||''; t.classList.remove('hide'); toastT = 1.6; }
var hudCache = {};
function setText(id, v){ if (hudCache[id] !== v){ hudCache[id] = v; $(id).textContent = v; } }
function setHTML(id, v){ if (hudCache[id] !== v){ hudCache[id] = v; $(id).innerHTML = v; } }
var mini = $('mini'), mctx = mini.getContext('2d'), miniBg = null, miniTf = null;
function prepMinimap(trk){
  var c = document.createElement('canvas'); c.width = c.height = 340; var g = c.getContext('2d'), b = trk.bounds;
  var s = 300/Math.max(b.maxX-b.minX, b.maxZ-b.minZ), cx = (b.minX+b.maxX)/2, cz = (b.minZ+b.maxZ)/2;
  miniTf = function(x, z){ return [170 + (x-cx)*s, 170 - (z-cz)*s]; };
  g.lineJoin = g.lineCap = 'round';
  if (trk.lot){ g.strokeStyle='rgba(244,242,238,.6)'; g.lineWidth=3; var a = miniTf(b.minX,b.maxZ), d = miniTf(b.maxX,b.minZ); g.strokeRect(a[0],a[1],d[0]-a[0],d[1]-a[1]);
    g.fillStyle='#ff6a13'; trk.cones.forEach(function(cn){ var p = miniTf(cn.x0,cn.z0); g.fillRect(p[0]-2,p[1]-2,4,4); }); }
  else { [['rgba(255,255,255,.15)',14],['rgba(244,242,238,.85)',5]].forEach(function(st){ g.strokeStyle=st[0]; g.lineWidth=st[1]; g.beginPath();
      trk.map.forEach(function(p,i){ var q = miniTf(p[0],p[1]); if (i) g.lineTo(q[0],q[1]); else g.moveTo(q[0],q[1]); }); g.closePath(); g.stroke(); });
    var s0 = miniTf(trk.X[0], trk.Z[0]); g.fillStyle='#ff2d55'; g.fillRect(s0[0]-5,s0[1]-5,10,10); }
  miniBg = c;
}
function drawMinimap(dots){
  mctx.clearRect(0,0,340,340); if (miniBg) mctx.drawImage(miniBg,0,0);
  dots.forEach(function(d){ var p = miniTf(d.x, d.z); mctx.fillStyle = d.c; mctx.beginPath(); mctx.arc(p[0], p[1], d.me?9:7, 0, 7); mctx.fill(); if (d.me){ mctx.strokeStyle='#fff'; mctx.lineWidth=3; mctx.stroke(); } });
}
function nameSprite(name, color){
  var tex = KD.canvasTex(256,64,function(g){ g.font='600 30px "Chakra Petch", Arial'; g.textAlign='center'; g.fillStyle='rgba(7,8,12,.6)'; var w = Math.min(250, g.measureText(name).width+28); g.fillRect(128-w/2, 8, w, 46); g.fillStyle=color||'#fff'; g.fillText(name, 128, 42); });
  tex._own = true;
  var sp = new T.Sprite(new T.SpriteMaterial({map:tex, transparent:true, depthWrite:false})); sp.scale.set(3.2, 0.8, 1); sp.position.y = 2.6; return sp;
}

// ---------------- game session ----------------
var BOTNAMES = ['Ryo','Kenji','Aya','Haru','Mika','Sora','Daichi','Rin','Yuki','Kaito'];
var TIPS = ['Tap <b>Space</b> while turning to kick the rear out, then get back on the gas',
  'Steer the <b>other way</b> to catch the slide. Easy cars help you hold it',
  'Throttle controls angle: <b>more gas, more angle</b>. Lift to straighten',
  'Drifting refills <b>nitrous</b>. Hit <b>Shift</b> on corner exit to get your speed back',
  'Link corners without straightening to build the <b>multiplier</b>',
  'Hit a wall and you lose the combo. <b>C</b> camera, <b>R</b> reset, <b>H</b> horn',
  'Press <b>Esc</b> and pick <b>Change car</b> to swap cars without leaving free roam',
  'Lowrider? Tap <b>J</b> to hit the hydraulics. Hold it while stopped to keep bouncing'];

function makeCarEntity(cfg, isPlayer){
  var model = KD.buildCar(cfg, { texSize: isPlayer ? 2048 : 1024 });
  if (S.gfx!=='low') model.root.traverse(function(c){ if (c.isMesh && c.parent!==model.root) c.castShadow = true; });
  scene.add(model.root);
  if (isPlayer && model.def.song) KD.Clip.prepare();
  if (isPlayer && model.def.rocket) setTimeout(function(){ if (game && game.me && game.me.model === model) toast(game.mode==='train' ? (isTouch ? 'HOP to jump, NOS to boost and fly' : 'J to jump, Shift to boost: time to fly') : 'The Skyrocket only flies in Free drift', '#38e1ff'); }, 900);
  if (isPlayer && model.def.hydro) setTimeout(function(){ if (game && game.me && game.me.model === model) toast(model.def.hydro === 'soft' ? (isTouch ? 'Tap HOP to bounce' : 'Press J to bounce') : (isTouch ? 'Tap HOP, keep tapping to stand it up' : 'Press J to hop · keep tapping or hold J to stand it up'), '#ffc83d'); }, 900);
  return { model:model, cfg:cfg, smokeCol:new T.Color(cfg.smoke), lastSk:[null,null], player:isPlayer, wf:0 };
}
function removeEntity(e){ if (!e) return; scene.remove(e.model.root); disposeObj(e.model.root); }
function clearGame(){ KD.Clip.stop(); KD.grav = 1;
  if (!game) return;
  KD.Combat.stop();
  scene.remove(game.trk.group); disposeObj(game.trk.group);
  removeEntity(game.me); game.bots.forEach(function(b){ removeEntity(b.ent); });
  Object.keys(game.rem).forEach(function(k){ removeEntity(game.rem[k]); });
  scene.remove(game.smoke.points); game.smoke.geo.dispose(); scene.remove(game.skids.mesh); game.skids.geo.dispose();
  A.silence(); A.nos(false); nosLight.intensity = 0;
  game = null;
}
function startGame(mode, trackId, opts, mp){
  A.init(); A.ui('tab');
  clearGame();
  $('loading').style.display = 'flex'; $('loadmsg').textContent = 'Building '+(KD.TRACKS.find(function(t){return t.id===trackId;})||{}).name;
  setTimeout(function(){
    try { buildGame(mode, trackId, opts||{}, mp); }
    catch(err){ console.error(err); game = null; show(mode==='mp'?'lobby':'menu'); }
    $('loading').style.display = 'none';
  }, 30);
}
function buildGame(mode, trackId, opts, mp){
  var def = KD.TRACKS.find(function(t){ return t.id===trackId; }) || KD.TRACKS[0];
  var trk = KD.buildTrack(def);
  scene.add(trk.group); applyTheme(trk.theme);
  var meP = mode==='mp' && N.player ? N.player(N.me) : null;
  var cfg = JSON.parse(JSON.stringify(opts.carId ? cfgOf(opts.carId) : (meP && meP.cfg ? meP.cfg : curCfg())));
  var car = new KD.Car(cfg);
  game = { mode:mode, trk:trk, car:car, me:makeCarEntity(cfg, true), bots:[], rem:{}, t:0, acc:0, paused:false,
    smoke:new KD.Smoke(scene, 1600), skids:new KD.Skids(scene, 2800),
    drift:{ pts:0, mult:1, t:0, gap:0, total:0, active:false },
    race:null, tipI:0, tipT:0, sendT:0, crashCool:0, lightsOn: trk.theme.night || def.theme==='touge' || def.theme==='lot', opts:opts };
  game.smoke.mat.uniforms.scale.value = window.innerHeight/2;
  headL.color.set(cfg.lights);
  prepMinimap(trk);
  var slot = 0;
  if (mode==='race' || mode==='combat'){
    var n = opts.bots||3, skill = [0.8, 0.9, 0.99][opts.diff==null?1:opts.diff];
    var prof = KD.speedProfile(trk, 10.5, 64, 7.5, 12);
    for (var i=0;i<n;i++){
      var pool = KD.CARS.filter(function(cd){ return mode==='combat' ? !!cd.weap : (!cd.weap && !cd.secret); });
      var bc = KD.defaultCfg(pool[(mode==='combat' ? i : i*3+1)%pool.length].id); bc.paint = KD.PAINTS[(i*5+3)%KD.PAINTS.length]; bc.rim = i%KD.RIMS.length; bc.spoiler = 1+i%5; bc.livery = [1,5,6,10,15][i%5]; bc.number = 10+i*7;
      bc.smoke = KD.SMOKE[(i+1)%KD.SMOKE.length]; bc.kit = i%3; bc.stance = 0.7;
      var bot = new KD.Bot(trk, i, prof, skill*(1 - i*0.012), bc, BOTNAMES[i]);
      bot.ent = makeCarEntity(bc, false); bot.ent.model.root.add(nameSprite(bot.name, '#f4f2ee'));
      game.bots.push(bot);
    }
    slot = n;
    if (mode==='race') game.race = { phase:'count', t:-3.2, laps:opts.laps||3, cross:0, half:true, lapStart:0, best:0, lapTimes:[], prevI:-1, fin:0, beeps:0 };
  }
  if (mode==='mp' && opts.mode==='race' && !trk.lot){
    slot = Math.max(0, opts.slot||0);
    game.race = { phase:'count', t:-3.2, laps:opts.laps||3, cross:0, half:true, lapStart:0, best:0, lapTimes:[], prevI:-1, fin:0, beeps:0, id:opts.raceId };
  } else if (mode==='mp') slot = (opts.slot||0);
  var g = trk.gridSlot(slot);
  if (mode==='train' && !trk.lot) g = trk.gridSlot(0);
  if (mode==='combat' || (mode==='mp' && opts.mode==='combat')){
    KD.Combat.start(game, { scene:scene, camera:camera, send:function(ev){ if (game.mode==='mp') N.event(ev); }, toast:toast,
      respawn:function(){ var c2 = game.car; if (game.trk.lot){ c2.place((Math.random()-0.5)*240, (Math.random()-0.5)*240, 0, Math.random()*6.28, 0); } else { var gi = game.trk.gridSlot(Math.floor(Math.random()*8)), q = Math.floor(Math.random()*game.trk.N); c2.place(game.trk.X[q], game.trk.Z[q], game.trk.H[q], game.trk.HD[q], q); } c2.wvx = c2.wvz = 0; },
      myName:function(){ return S.name; }, nameOf:function(id){ var p = N.player && N.player(id); return p ? p.name : ''; },
      finish:function(){ if (game) showResults(); } });
  }
  car.place(g.x, g.z, g.h, g.heading, g.i);
  if (mode!=='race' && !game.race) car.nos = 0.6;
  $('tip').style.display = mode==='train' ? '' : 'none';
  setHTML('tip', TIPS[0]);
  hudCache = {};
  $('count').textContent = '';
  updateCarVisual(game.me, { x:car.x, y:car.y, z:car.z, h:car.h }, 0);
  camSnap = true;
  show('game');
}
function resetCar(){
  if (!game) return; var c = game.car, trk = game.trk;
  if (trk.lot){ c.place(clamp(c.x,-150,150), clamp(c.z,-150,150), 0, c.h, 0); }
  else { var q = trk.query(c.x, c.z, c.hint); c.place(trk.X[q.i], trk.Z[q.i], trk.H[q.i], trk.HD[q.i], q.i); }
  endDrift(true); game.me.lastSk = [null,null]; toast('Reset');
}
function pause(){ if (!game) return; KD.Clip.stop(); game.paused = game.mode!=='mp'; renderPause(); show('pause'); A.silence(); A.nos(false); }
function resume(){ if (!game) return; game.paused = false; show('game'); }
$('pauseBtn').onclick = pause;
function quitToMenu(){
  if (game && game.mode==='mp'){ N.leave(); clearHash(); }
  clearGame(); rebuildPreview(); show('menu');
}
function renderPause(){
  var room = '', btns = [['resume','Resume','primary']];
  if (game.mode==='mp'){
    room = '<div class="label">Lobby</div><div class="roomcode" style="font-size:36px">'+esc(N.code||'')+'</div>'
      +'<div class="label">Drivers</div><div class="plist">'+mpRows().map(function(r){ return '<div class="'+(r.me?'me':'')+'"><b>'+esc(r.name)+(r.host?' · host':'')+'</b><em>'+esc(r.car)+'</em><em>'+fmt(r.sc)+'</em></div>'; }).join('')+'</div>';
    if (N.isHost) btns.push(['lobby','Back to lobby (everyone)','']);
    btns.push(['settings','Settings',''], ['quit','Leave lobby','']);
  } else btns.push(['restart','Restart',''], ['settings','Settings',''], ['quit','Main menu','']);
  if (canSwap()) btns.splice(1, 0, ['garage','Garage','']);
  if (game.mode==='train' && KD.hasSecret('moon')) btns.splice(2, 0, ['moon', 'Moon gravity: '+(KD.grav < 1 ? 'On' : 'Off'), '']);
  $('pauseRoom').innerHTML = room;
  $('pauseBtns').innerHTML = btns.map(function(x){ return '<button class="btn '+x[2]+'" data-p="'+x[0]+'" style="justify-content:center">'+x[1]+'</button>'; }).join('');
}
$('pauseBtns').addEventListener('click', function(e){
  var b = e.target.closest('[data-p]'); if (!b) return; var a = b.dataset.p;
  if (a==='resume') resume();
  else if (a==='restart') startGame(game.mode, game.trk.def.id, setup);
  else if (a==='settings'){ settingsFrom = 'pause'; openSettings(); }
  else if (a==='lobby') N.endGame();
  else if (a==='quit') quitToMenu();
  else if (a==='moon' && game.mode==='train'){ KD.grav = KD.grav < 1 ? 1 : 0.3; renderPause(); toast(KD.grav < 1 ? 'Moon gravity on: everything floats' : 'Normal gravity', '#c9d6ff'); }
  else if (a==='garage' && canSwap()){ garageFrom = 'pause'; gPrevCar = game.me.cfg.car; openGarage(); }

});
function canSwap(){ return game && !KD.Combat.active && !game.race && (game.mode==='train' || game.mode==='mp'); }
// switch cars without leaving free roam: same spot, same speed
function swapCar(id){ KD.Clip.stop();
  if (!canSwap()) return;
  GAR.cur = id; saveGar(); rebuildPreview();
  var old = game.car, cfg = JSON.parse(JSON.stringify(curCfg())), nc = new KD.Car(cfg);
  nc.place(old.x, old.z, old.y, old.h, old.hint); nc.wvx = old.wvx; nc.wvz = old.wvz; nc.syncLocal(); nc.nos = old.nos;
  removeEntity(game.me); game.me = makeCarEntity(cfg, true); game.car = nc; headL.color.set(cfg.lights);
  if (game.mode==='mp') N.setMe({ cfg:cfg });
  A.ui('rev', cfg); toast(KD.carDef(id).name); resume();
}

// ---------------- drift scoring ----------------
function endDrift(crash){
  var d = game.drift; if (!d.active) return;
  if (crash){ if (d.pts > 200) toast('CRASHED · combo lost', '#ff6b86'); }
  else { d.total += d.pts; var lbl = d.pts > 20000 ? 'INSANE DRIFT' : d.pts > 8000 ? 'HUGE DRIFT' : d.pts > 2500 ? 'GREAT DRIFT' : 'NICE DRIFT'; if (d.pts > 300) toast(lbl+' +'+fmt(d.pts), '#ffc83d');
    var id = game.trk.def.id; if (game.mode!=='race' && d.total > (STATS.best[id]||0)){ STATS.best[id] = Math.round(d.total); save('kd_stats', STATS); } }
  d.active = false; d.pts = 0; d.mult = 1; d.t = 0; d.gap = 0;
}
function updateDrift(dt){
  var c = game.car, d = game.drift, ang = Math.abs(c.beta)*57.3, spd = Math.hypot(c.u, c.v);
  if (c.impact > 3){ endDrift(true); game.crashCool = 0.6; }
  game.crashCool -= dt;
  if (c.u > 5 && ang > 11 && ang < 120 && game.crashCool <= 0){
    d.active = true; d.gap = 0; d.t += dt; var nm = Math.min(8, 1 + Math.floor(d.t/2.2)); if (nm > d.mult){ A.beep(520 + nm*90, 0.09); $('driftMul').classList.remove('pop'); void $('driftMul').offsetWidth; $('driftMul').classList.add('pop'); } d.mult = nm;
    d.pts += ang*spd*dt*0.45*d.mult;
    if (!c.nosOn) c.addNos(dt*(0.05 + Math.min(ang,45)/45*0.11));
  } else if (d.active){ d.gap += dt; if (d.gap > 1.3 || spd < 3) endDrift(false); }
  if (!c.nosOn) c.addNos(dt*0.025);
}

// ---------------- visuals per frame ----------------
function updateCarVisual(ent, s, dt, flags){
  var m = ent.model, root = m.root, def = m.def;
  var sh = Math.sin(s.h), ch = Math.cos(s.h);
  var b = def.L*def.wf, a = def.L - b, off = s.isBot ? 0 : (a-b)/2;
  root.position.set(s.x + sh*off, s.y, s.z + ch*off);
  root.rotation.order = 'YXZ'; root.rotation.y = s.h; root.rotation.x = -(s.pitch||0); root.rotation.z = s.bank||0;
  var rs = s.roll||1;
  m.body.rotation.z = clamp((s.ay||0)*0.011*rs, -0.08, 0.08); m.body.rotation.x = -clamp((s.ax||0)*0.006*rs, -0.05, 0.05);
  if (def.hydro && dt > 0){
    var soft = def.hydro === 'soft';
    ent.hv = (ent.hv||0) - (soft ? 11 : 16)*(KD.grav || 1)*dt; ent.hy = (ent.hy||0) + ent.hv*dt;
    if (ent.hy < 0){
      if (ent.hv < -3 && ent === (game && game.me)) A.burst(220, 0.22, Math.min(0.6, -ent.hv*0.06));
      if (ent.hv < -1.2) ent.landT = performance.now();
      ent.hy = 0; ent.hv = soft ? (ent.hv < -0.6 ? -ent.hv*0.35 : 0) : (ent.hv < -1.2 ? -ent.hv*0.3 : 0);
    }
    var hy = ent.hy;
    if (soft){
      // air suspension: only the body floats up and settles, nose lifts a touch
      m.body.position.y = m.bodyY + hy;
      m.body.rotation.x -= hy*0.12;
    } else {
      // hopper: the front axle is thrown up (hy = front lift), the car pivots on the rear wheels,
      // and once the rear bumper touches the road it stands on the bumper, up to about 85 degrees
      var th = Math.min(1.48, Math.asin(Math.min(1, hy/def.L))), an = -th, ca = Math.cos(an), sa = Math.sin(an);
      var rr = m.r || def.r, zr = -def.L/2;
      var dy = rr - (rr*ca - zr*sa), dz = zr - (rr*sa + zr*ca);
      var zb = zr - Math.max(0.3, def.len - def.L - def.fo), yb = 0.2, yB = yb*ca - zb*sa + dy;
      if (yB < 0.03) dy += 0.03 - yB;
      root.rotation.x -= th;
      root.position.y += dy; root.position.x += sh*dz; root.position.z += ch*dz;
      m.body.position.y = m.bodyY + Math.min(hy, 0.12);
      m.body.rotation.z += Math.sin(hy*5)*Math.min(hy, 1)*0.05;
    }
  }
  // wheel spin: cap visual step per frame so fast spokes never strobe into looking locked
  var cap = 0.42;
  ent.vf = (ent.vf||0) + clamp(((s.wf||0) - (ent.pf==null?(s.wf||0):ent.pf)), -cap, cap); ent.pf = s.wf||0;
  ent.vr = (ent.vr||0) + clamp(((s.wr!=null?s.wr:s.wf||0) - (ent.pr==null?(s.wr!=null?s.wr:s.wf||0):ent.pr)), -cap, cap); ent.pr = s.wr!=null?s.wr:(s.wf||0);
  m.wheels.forEach(function(w){ if (w.front) w.pivot.rotation.y = s.delta||0; w.spin.rotation.x = w.front ? ent.vf : ent.vr; });
  var bf = (s.backfire||0) > 0 && Math.random() > 0.55 && A.engineOf(ent.cfg)!=='ev';
  m.flames.forEach(function(f){ f.visible = bf; if (bf){ var fs = 0.35+Math.random()*0.45; f.scale.set(fs*0.7, fs, fs); } });
  m.nos.forEach(function(f){ f.visible = !!s.nos; if (s.nos){ var k = 0.75+Math.random()*0.35; f.scale.set(0.45*k, 0.9*k, 1); } });
  m.setBrake(!!s.brake);
  m.setLights(!!s.lights);
  m.tick(dt);
  var slide = flags ? flags.slide : 0;
  if (slide > 0.05 && dt > 0){
    var halfT = def.W/2 - 0.14, rx = root.position.x - sh*def.L/2, rz = root.position.z - ch*def.L/2, y = s.y + 0.05;
    for (var k=0;k<2;k++){
      var sd = k?1:-1, wx = rx + ch*halfT*sd, wz = rz - sh*halfT*sd;
      if (Math.random() < 0.45 + slide*0.5) game.smoke.emit(wx + (Math.random()-0.5)*0.25, y+0.12, wz + (Math.random()-0.5)*0.25, (s.vx||0)*0.15+(Math.random()-0.5)*1.0, 0.15+Math.random()*0.4, (s.vz||0)*0.15+(Math.random()-0.5)*1.0, ent.smokeCol, 0.55, 0.9+Math.random()*0.7, 0.4*Math.min(1,slide), 1.6);
      var p = {x:wx, y:s.y+0.035, z:wz};
      if (ent.lastSk[k]) game.skids.add(ent.lastSk[k], p, 0.12, 0.25 + 0.4*Math.min(1, slide));
      ent.lastSk[k] = p;
    }
  } else { ent.lastSk[0] = ent.lastSk[1] = null; }
}

// ---------------- camera ----------------
var CAMNAMES = ['Chase','Far chase','Hood','Bumper','Cinematic','Orbit'];
function nextCam(){ camMode = (camMode+1)%CAMNAMES.length; camSnap = true; cine.t = 99; $('hud').classList.toggle('cine', camMode===4); if (game) toast('Camera: '+CAMNAMES[camMode]); }
$('camBtn').addEventListener('click', function(e){ e.stopPropagation(); nextCam(); A.ui('click'); });
// cinematic director: trackside TV shots, low tracking, helicopter and low rear angles
var cine = { t:99, dur:0, type:0, x:0, y:0, z:0, ox:0, oy:0, oz:0, side:1, last:-1 };
function cineCam(dt, c, px, py, pz, fx, fz, spd){
  cine.t += dt;
  var dx = cine.x - px, dz = cine.z - pz, dist = Math.hypot(dx, dz);
  var passed = cine.type===0 && cine.t > 1.5 && (dist > 55 || (dx*c.wvx + dz*c.wvz) < -30*Math.max(spd, 1));
  if (cine.t > cine.dur || passed){
    var types = [0,0,1,2,3,0,1]; var ty; do { ty = types[Math.floor(Math.random()*types.length)]; } while (ty===cine.last && Math.random() < 0.8);
    cine.type = ty; cine.last = ty; cine.t = 0; cine.side = Math.random() < 0.5 ? -1 : 1; camSnap = true;
    var lx = -fz*cine.side, lz = fx*cine.side, ahead = clamp(spd*2.2, 14, 42);
    if (ty===0){ cine.dur = 7; cine.x = px + fx*ahead + lx*(5 + Math.random()*4); cine.z = pz + fz*ahead + lz*(5 + Math.random()*4); cine.y = py + 1.2 + Math.random()*2.2; }
    else if (ty===1){ cine.dur = 4.5; cine.ox = lx*4.2 + fx*1.5; cine.oz = lz*4.2 + fz*1.5; cine.oy = 0.55; }
    else if (ty===2){ cine.dur = 5; cine.ox = -fx*16 + lx*6; cine.oz = -fz*16 + lz*6; cine.oy = 14; }
    else { cine.dur = 4; cine.ox = -fx*4; cine.oz = -fz*4; cine.oy = 0.45; }
  }
  var fov;
  if (cine.type===0){
    camera.position.set(cine.x, cine.y, cine.z);
    camLook.set(px, py + 0.7, pz);
    fov = clamp(2*Math.atan(4.2/Math.max(dist, 1))*57.3, 16, 60);
  } else {
    var k = camSnap ? 1 : 1 - Math.exp(-dt*(cine.type===2 ? 1.2 : 4));
    if (cine.type===3){ cine.ox += (-fx*4 - cine.ox)*k; cine.oz += (-fz*4 - cine.oz)*k; }
    var tx = px + cine.ox, ty = py + cine.oy, tz = pz + cine.oz;
    if (camSnap) camPos.set(tx, ty, tz); else { camPos.x += (tx - camPos.x)*k; camPos.y += (ty - camPos.y)*k; camPos.z += (tz - camPos.z)*k; }
    camera.position.copy(camPos); camLook.set(px + fx*(cine.type===3 ? 6 : 0.5), py + (cine.type===2 ? 0.2 : 0.65), pz + fz*(cine.type===3 ? 6 : 0.5));
    fov = cine.type===1 ? 50 : cine.type===2 ? 38 : 74;
  }
  camSnap = false;
  camera.lookAt(camLook); fov += nosFov*0.5;
  if (Math.abs(camera.fov - fov) > 0.05){ camera.fov = cine.type===0 ? fov : camera.fov + (fov - camera.fov)*Math.min(1, dt*3); camera.updateProjectionMatrix(); }
}
var camSnap = true, camPos = new T.Vector3(), camLook = new T.Vector3(), nosFov = 0;
function updateCamera(dt){
  var c = game.car, sh = Math.sin(c.h), ch = Math.cos(c.h), spd = Math.hypot(c.wvx, c.wvz);
  var fx = sh, fz = ch;
  if (spd > 4 && c.u > 0){ var bl = clamp((spd-4)/12, 0, 1)*0.55, vx = c.wvx/spd, vz = c.wvz/spd; fx = fx*(1-bl) + vx*bl; fz = fz*(1-bl) + vz*bl; var l = Math.hypot(fx,fz); fx/=l; fz/=l; }
  var px = c.x, py = c.y, pz = c.z;
  nosFov += ((c.nosOn ? 7 : 0) - nosFov)*Math.min(1, dt*4);
  if (camMode===2 || camMode===3){
    var cd = KD.carDef(game.me.cfg.car), fwd = camMode===2 ? 0.1 : cd.L/2 + cd.fo + 0.12, hh = camMode===2 ? 1.18 : 0.5;
    camera.position.set(px + sh*fwd, py+hh, pz + ch*fwd); camera.lookAt(px + sh*20, py+hh-0.15, pz + ch*20); camera.fov = (camMode===2 ? 72 : 78) + nosFov; camera.updateProjectionMatrix(); camSnap = true; return;
  }
  if (camMode===4){ cineCam(dt, c, px, py, pz, fx, fz, spd); return; }
  var dist = camMode===1 ? 10.5 : 6.4, hgt = camMode===1 ? 3.9 : 2.3;
  var tx = px - fx*dist, ty = py + hgt, tz = pz - fz*dist;
  if (camMode===5){ var a = game.t*0.25; tx = px + Math.cos(a)*9; tz = pz + Math.sin(a)*9; ty = py + 2.2; }
  var k = camSnap ? 1 : 1 - Math.exp(-dt*(camMode===5?2:7));
  camPos.x += (tx - camPos.x)*k; camPos.y += (ty - camPos.y)*k; camPos.z += (tz - camPos.z)*k;
  var lx = px + fx*3, ly = py + 1.0, lz = pz + fz*3, kl = camSnap ? 1 : Math.min(1, dt*12);
  camLook.x += (lx - camLook.x)*kl; camLook.y += (ly-camLook.y)*kl; camLook.z += (lz-camLook.z)*kl;
  camSnap = false;
  camera.position.copy(camPos); if (camera.position.y < py + 0.8) camera.position.y = py + 0.8;
  camera.lookAt(camLook);
  var fov = 60 + clamp(spd*0.28, 0, 20) + nosFov; if (Math.abs(camera.fov - fov) > 0.1){ camera.fov += (fov - camera.fov)*Math.min(1, dt*4); camera.updateProjectionMatrix(); }
}

// ---------------- race logic ----------------
function playerProgress(){ return game.race ? game.race.cross*game.trk.N + (game.car.hint<0?0:game.car.hint) : 0; }
function updateRaceLap(){
  var r = game.race, N0 = game.trk.N, i = game.car.hint; if (i < 0) return;
  if (r.prevI >= 0){
    if (r.prevI > N0*0.8 && i < N0*0.2){
      if (r.cross===0 || r.half){
        r.cross++; r.half = false;
        if (r.cross >= 2){ var lt = r.t*1000 - r.lapStart; r.lapTimes.push(lt); if (!r.best || lt < r.best) r.best = lt; r.lapStart = r.t*1000;
          var id = game.trk.def.id; if (!STATS.lap[id] || lt < STATS.lap[id]){ STATS.lap[id] = lt; save('kd_stats', STATS); }
          if (r.cross <= r.laps) toast((r.cross===r.laps?'FINAL LAP':'LAP '+r.cross+'/'+r.laps)+' · '+fmtT(lt)); }
        else r.lapStart = r.t*1000;
        if (r.cross === r.laps+1){ r.fin = r.t*1000; r.phase = 'done'; toast('FINISHED · '+fmtT(r.fin), '#ffc83d'); setTimeout(function(){ if (game && game.race===r) showResults(); }, 2200); }
      }
    } else if (r.prevI < N0*0.2 && i > N0*0.8 && r.cross > 0){ r.cross--; r.half = true; }
    if (i > N0*0.4 && i < N0*0.6) r.half = true;
  }
  r.prevI = i;
}
function carName(id){ return KD.carDef(id).name; }
function raceStandings(){
  var N0 = game.trk.N, list = [];
  list.push({ name:S.name, me:true, prog: game.race.fin ? 1e9 - game.race.fin : playerProgress(), fin:game.race.fin, c:game.me.cfg.paint, car:game.me.model.def.name });
  if (game.mode==='race'){
    game.bots.forEach(function(b){ list.push({ name:b.name, prog: b.finishT ? 1e9 - b.finishT : b.prog/game.trk.ds + N0, fin:b.finishT, c:b.cfg.paint, car:carName(b.cfg.car) }); });
  } else {
    Object.keys(N.remotes).forEach(function(k){ var r = N.remotes[k], p = N.player(k); if (r.gone || !p) return;
      list.push({ name:p.name, prog: r.fin ? 1e9 - r.fin : (r.prog||0), fin:r.fin, c:p.cfg.paint, car:carName(p.cfg.car) }); });
  }
  list.sort(function(a,b){ return b.prog - a.prog; });
  return list;
}
function showResults(){
  if (KD.Combat.active){
    var rows = KD.Combat.standings(), meId = (N.me || 'me');
    $('resTitle').textContent = KD.Combat.winner === meId ? 'You win!' : 'Combat over';
    $('resSub').textContent = game.trk.def.name+' · first to 5 wrecks';
    $('resList').innerHTML = rows.map(function(e,i){ return '<div class="'+(e.id===meId?'me':'')+'"><b>'+(i+1)+'</b><span>'+esc(e.id===meId ? S.name+' (you)' : e.name)+'</span><em></em><span>'+e.k+' wrecks</span></div>'; }).join('') || '<div><span>No wrecks</span></div>';
    var cb = game.mode==='combat' ? [['againc','Play again','primary'],['menu','Main menu','']] : N.isHost ? [['lobby','Back to lobby (everyone)','primary']] : [['leave','Leave lobby','']];
    $('resBtns').innerHTML = cb.map(function(x){ return '<button class="btn '+x[2]+'" data-r="'+x[0]+'" style="justify-content:center">'+x[1]+'</button>'; }).join('');
    show('results'); return;
  }
  var r = game.race, list = raceStandings(), N0 = game.trk.N;
  if (game.mode==='race'){
    var total = (r.laps+1)*N0;
    list.forEach(function(e){ if (!e.fin && !e.me){ var b = game.bots.find(function(x){return x.name===e.name;}); if (b){ var rem = (total - (b.prog/game.trk.ds + N0))*game.trk.ds; e.est = r.t*1000 + Math.max(0,rem)/Math.max(10,b.speed)*1000; } } });
    list.sort(function(a,b){ return (a.fin||a.est||1e12) - (b.fin||b.est||1e12); });
  }
  var pos = list.findIndex(function(e){ return e.me; }) + 1;
  $('resTitle').textContent = pos===1 ? 'You win!' : 'P'+pos+' finish';
  $('resSub').textContent = game.trk.def.name+' · '+r.laps+' lap'+(r.laps>1?'s':'')+(r.best?' · your best lap '+fmtT(r.best):'');
  $('resList').innerHTML = list.map(function(e,i){ return '<div class="'+(e.me?'me':'')+'"><b>'+(i+1)+'</b><span>'+esc(e.name)+' <em>'+esc(e.car)+'</em></span><em></em><span>'+(e.fin?fmtT(e.fin):e.est?fmtT(e.est)+'*':'racing')+'</span></div>'; }).join('');
  var btns = game.mode==='race' ? [['again','Race again','primary'],['menu','Main menu','']] : N.isHost ? [['lobby','Back to lobby (everyone)','primary'],['free','Keep driving','']] : [['free','Keep driving','primary'],['leave','Leave lobby','']];
  $('resBtns').innerHTML = btns.map(function(x){ return '<button class="btn '+x[2]+'" data-r="'+x[0]+'" style="justify-content:center">'+x[1]+'</button>'; }).join('');
  show('results');
}
$('resBtns').addEventListener('click', function(e){
  var b = e.target.closest('[data-r]'); if (!b) return; var a = b.dataset.r;
  if (a==='again') startGame('race', game.trk.def.id, setup);
  else if (a==='againc') startGame('combat', game.trk.def.id, setup);
  else if (a==='menu' || a==='leave') quitToMenu();
  else if (a==='lobby') N.endGame();
  else if (a==='free'){ game.race = null; show('game'); }
});

// ---------------- online: lobby ----------------
function inviteLink(){ return location.origin + location.pathname + '#' + (N.code||''); }
function clearHash(){ try { history.replaceState(null, '', location.pathname + location.search); } catch(e){} }
function copyText(txt, btn, label){
  function ok(){ A.ui('select'); if (btn){ btn.textContent = 'Copied'; setTimeout(function(){ btn.textContent = label; }, 1400); } }
  try { navigator.clipboard.writeText(txt).then(ok, function(){ fallbackCopy(txt); ok(); }); } catch(e){ fallbackCopy(txt); ok(); }
}
function fallbackCopy(txt){ var t = document.createElement('textarea'); t.value = txt; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch(e){} t.remove(); }
function openOnline(){
  $('onName').value = S.name; $('onErr').textContent = '';
  if (!N.available()) $('onErr').textContent = 'Online play could not load. Check your internet connection and reload.';
  show('online');
}
function lobbyEnter(){ show('lobby'); renderLobby(); try { history.replaceState(null, '', location.pathname + location.search + '#' + N.code); } catch(e){} }
$('onCreate').onclick = function(){
  S.name = N.cleanName($('onName').value || S.name); save('kd_set', S);
  $('onErr').textContent = 'Creating lobby...';
  N.host(S.name, curCfg()).then(function(){ $('onErr').textContent = ''; A.ui('ready'); lobbyEnter(); }, function(err){ $('onErr').textContent = err.message; });
};
$('onJoin').onclick = function(){
  var code = N.normCode($('onCode').value); if (code.length < 4){ $('onErr').textContent = 'Lobby codes are 5 letters, like K7QXD.'; return; }
  S.name = N.cleanName($('onName').value || S.name); save('kd_set', S);
  $('onErr').textContent = 'Connecting to '+code+'...';
  N.join(code, S.name, curCfg()).then(function(){ $('onErr').textContent = ''; A.ui('ready'); lobbyEnter(); }, function(err){ $('onErr').textContent = err.message; });
};
$('onCode').addEventListener('keydown', function(e){ if (e.key==='Enter') $('onJoin').click(); });
var mapsBuilt = false;
function renderLobby(){
  if (!N.lobby) return;
  netLine();
  var L0 = N.lobby, me = N.player(N.me), host = N.isHost;
  $('lbCode').textContent = L0.code;
  $('lbCount').textContent = L0.players.length+' / '+N.MAX;
  $('lbPlayers').innerHTML = L0.players.map(function(p){
    var badge = p.host ? '<span class="rdy on" style="background:var(--red)">HOST</span>' : '<span class="rdy'+(p.ready?' on':'')+'">'+(p.ready?'READY':'NOT READY')+'</span>';
    return '<div class="'+(p.id===N.me?'me':'')+'"><b>'+esc(p.name)+(p.id===N.me?' (you)':'')+'</b><em>'+esc(carName(p.cfg.car))+(KD.isWeap(p.cfg.car)?' · armed':'')+'</em>'+badge+'</div>';
  }).join('');
  $('lbHostNote').textContent = host ? '' : '(host picks)';
  if (!mapsBuilt || $('lbMaps').dataset.host !== String(host)){
    $('lbMaps').innerHTML = KD.TRACKS.map(function(t){ return '<button data-t="'+t.id+'"'+(host?'':' disabled')+'><canvas></canvas><b>'+esc(t.name)+'</b><br><span style="color:var(--dim)">'+esc(t.kind+' · '+t.time)+'</span></button>'; }).join('');
    $('lbMaps').dataset.host = String(host); mapsBuilt = true;
    document.querySelectorAll('#lbMaps button').forEach(function(b){ trackPreview(b.querySelector('canvas'), KD.TRACKS.find(function(t){ return t.id===b.dataset.t; })); b.onclick = function(){ if (N.isHost) N.hostSet({ track:b.dataset.t }); }; });
  }
  document.querySelectorAll('#lbMaps button').forEach(function(b){ b.classList.toggle('on', b.dataset.t===L0.track); });
  var lot = L0.track==='lot';
  $('lbMode').innerHTML = [['free','Free drift'],['race','Race'],['combat','Combat']].map(function(m){ return '<button class="chip'+(L0.mode===m[0]?' on':'')+'" data-m="'+m[0]+'"'+(host && !(lot && m[0]==='race')?'':' disabled')+'>'+m[1]+'</button>'; }).join('');
  $('lbLaps').innerHTML = L0.mode==='race' ? [1,2,3,5].map(function(l){ return '<button class="chip'+(L0.laps===l?' on':'')+'" data-l="'+l+'"'+(host?'':' disabled')+'>'+l+' lap'+(l>1?'s':'')+'</button>'; }).join('') : '';
  var others = L0.players.filter(function(p){ return !p.host; }), notReady = others.filter(function(p){ return !p.ready; });
  // weaponized cars only fight weaponized cars
  var combat = L0.mode==='combat', badCar = L0.players.filter(function(p){ return KD.isWeap(p.cfg.car) !== combat || !!KD.carDef(p.cfg.car).secret; }), meBad = me && (KD.isWeap(me.cfg.car) !== combat || !!KD.carDef(me.cfg.car).secret);
  $('lbReady').style.display = host ? 'none' : '';
  $('lbReady').textContent = me && me.ready ? 'Not ready' : 'Ready';
  $('lbReady').classList.toggle('primary', !(me && me.ready));
  $('lbStart').style.display = host ? '' : 'none';
  $('lbStart').disabled = host && (notReady.length > 0 || badCar.length > 0);
  $('lbReady').disabled = !!meBad && !(me && me.ready);
  $('lbStart').style.opacity = $('lbStart').disabled ? 0.45 : 1;
  if (meBad && KD.carDef(me.cfg.car).secret) { $('lbErr').textContent = 'The Skyrocket is for single-player Free drift only. Open Garage and pick another car.'; return; }
  if (meBad) { $('lbErr').textContent = combat ? 'Combat needs a weaponized car: open Garage and pick one (Weaponized category).' : 'Weaponized cars are only for Combat. Open Garage and pick a normal car.'; return; }
  if (host && badCar.length){ $('lbErr').textContent = badCar.map(function(p){ return p.name; }).slice(0,3).join(', ')+(combat ? ' needs a weaponized car for Combat.' : ' has a weaponized car (Combat only).'); return; }
  $('lbErr').textContent = host ? (notReady.length ? 'Waiting for '+notReady.map(function(p){ return p.name; }).slice(0,3).join(', ')+(notReady.length>3?' and others':'')+' to ready up.' : (others.length ? 'Everyone is ready.' : 'Send the code to your friends, or start solo.')) : (L0.phase==='game' ? 'Session in progress, joining...' : 'Waiting for the host to start.');
}
$('lbMode').addEventListener('click', function(e){ var b = e.target.closest('[data-m]'); if (b && N.isHost) N.hostSet({ mode:b.dataset.m }); });
$('lbLaps').addEventListener('click', function(e){ var b = e.target.closest('[data-l]'); if (b && N.isHost) N.hostSet({ laps:+b.dataset.l }); });
$('lbCopy').onclick = function(){ copyText(N.code||'', $('lbCopy'), 'Copy code'); };
$('lbLink').onclick = function(){ copyText(inviteLink(), $('lbLink'), 'Copy invite link'); };
$('lbReady').onclick = function(){ var me = N.player(N.me); var r = !(me && me.ready); N.setMe({ ready:r }); if (r) A.ui('ready'); };
$('lbGarage').onclick = function(){ garageFrom = 'lobby'; openGarage(); };
$('lbStart').onclick = function(){ if (!$('lbStart').disabled) N.startGame(); };
$('lbLeave').onclick = function(){ N.leave(); clearHash(); mapsBuilt = false; show('menu'); };
N.on('lobby', function(){ if (cur==='lobby') renderLobby(); if (cur==='pause' && game && game.mode==='mp') renderPause(); });
N.on('start', function(msg){
  var slot = Math.max(0, (msg.order||[]).indexOf(N.me));
  if (slot < 0 || msg.late) slot = Math.floor(Math.random()*6);
  startGame('mp', msg.track, { mode:msg.mode, laps:msg.laps, raceId:msg.raceId, slot:slot }, true);
});
N.on('end', function(){ clearGame(); mapsBuilt = false; show('lobby'); renderLobby(); });
N.on('closed', function(reason){ clearGame(); clearHash(); openOnline(); $('onErr').textContent = reason; });
N.on('ev', function(ev){ KD.Combat.onEvent(ev); });
N.on('status', function(s){ if (cur==='lobby') $('lbErr').textContent = s; });
N.on('joining', function(s){ if (cur==='online') $('onErr').textContent = s; });
// connection line in the lobby: direct or backup relay, and the ping to the host
function netLine(){
  var el = $('lbNet'); if (!el || !N.lobby) return;
  var i = N.netInfo();
  if (i.host) el.textContent = (i.direct ? 'Hosting' : 'Hosting on the backup connection') + (i.relayPlayers ? ' · '+i.relayPlayers+' on backup' : '') + (i.relayOk || i.direct ? '' : ' · backup unavailable');
  else el.textContent = (i.via==='relay' ? (i.cf ? 'Relay connection' : 'Backup connection (slow)') : 'Direct connection') + (i.ping != null ? ' · ping '+i.ping+' ms' : '');
  el.className = 'lbnet' + (!i.host && i.ping != null ? (i.ping < 90 ? ' good' : i.ping < 200 ? ' ok' : ' slow') : '');
}
N.on('net', netLine);
function mpRows(){
  var rows = [];
  if (!N.lobby) return rows;
  N.lobby.players.forEach(function(p){
    var sc = p.id===N.me ? game.drift.total : (N.remotes[p.id] ? N.remotes[p.id].sc||0 : 0);
    rows.push({ name:p.name, car:carName(p.cfg.car), sc:sc, me:p.id===N.me, host:p.host });
  });
  rows.sort(function(a,b){ return b.sc - a.sc; }); return rows;
}
function mpTick(dt){
  var now = performance.now(), c = game.car;
  game.sendT -= dt;
  if (game.sendT <= 0){
    game.sendT = 0.033;
    var fl = (game.me.sliding?1:0) | (c.backfire>0?4:0) | (c.nosOn?16:0) | (game.braking?32:0) | (game.lightsOn?64:0) | ((game.me.hopHeld || performance.now() - (game.me.kickT||0) < 220) ? 128 : 0) | KD.Combat.flags();
    var r2 = function(x){ return Math.round(x*100)/100; };
    N.sendState([r2(c.x), r2(c.y), r2(c.z), Math.round(c.h*1000)/1000, r2(c.wvx), r2(c.wvz), Math.round(c.delta*100)/100, Math.round(c.beta*57.3), fl, Math.round(c.rpm),
      Math.round(game.drift.total), Math.round(playerProgress()), Math.round(game.race ? game.race.fin||0 : 0)]);
  }
  var seen = {};
  Object.keys(N.remotes).forEach(function(id){
    var r = N.remotes[id], p = N.player(id);
    if (r.gone || !p || (r.seen && now - r.seen > 8000)) return;
    var s = N.sample(r, now); if (!s) return;
    seen[id] = true;
    var key = JSON.stringify(p.cfg)+'|'+p.name, e = game.rem[id];
    if (!e || e.key !== key){ removeEntity(e); e = game.rem[id] = makeCarEntity(N.cleanCfg(p.cfg), false); e.key = key; e.model.root.add(nameSprite(p.name, '#38e1ff')); }
    var sp = Math.hypot(s.vx, s.vz); e.wf += sp/0.31*dt;
    hydroInput(e, { hop: !!(s.f & 128) }, false);
    updateCarVisual(e, { x:s.x, y:s.y, z:s.z, h:s.h, delta:s.st, wf:e.wf, vx:s.vx, vz:s.vz, backfire:(s.f&4)?1:0, nos:(s.f&16), brake:(s.f&32), lights:(s.f&64), isBot:true }, dt, { slide:(s.f&1) ? Math.min(1, Math.abs(s.b)/40 + 0.3) : 0 });
    e.state = s; KD.Combat.remoteVisual(e, s);
    var hit = c.bump(s.x, s.z, s.vx, s.vz, 2.3); if (hit > 4) A.burst(300, 0.25, 0.5);
  });
  Object.keys(game.rem).forEach(function(k){ if (!seen[k]){ removeEntity(game.rem[k]); delete game.rem[k]; } });
  if (!game.listT || now - game.listT > 400){
    game.listT = now;
    var rows = game.race ? raceStandings().map(function(e,i){ return '<div class="'+(e.me?'me':'')+'"><span>'+(i+1)+'. '+esc(e.name)+'</span><em>'+(e.fin?fmtT(e.fin):'')+'</em></div>'; })
      : mpRows().map(function(r){ return '<div class="'+(r.me?'me':'')+'"><span>'+esc(r.name)+'</span><em>'+fmt(r.sc)+'</em></div>'; });
    setHTML('mpList', '<div style="background:none;padding:0 2px"><em>Lobby '+esc(N.code||'')+' · '+(N.lobby?N.lobby.players.length:1)+' drivers</em></div>'+rows.join(''));
    if (N.isHost && N.lobby){ var me = N.player('host'); if (me && me.sc !== Math.round(game.drift.total)) me.sc = Math.round(game.drift.total); }
  }
}

// ---------------- main loop ----------------
var STEP = 1/120, last = performance.now(), frames = 0;
function updateGame(dt){
  var g = game, c = g.car, trk = g.trk, r = g.race;
  g.t += dt;
  var inp = (cur==='game') ? readInput() : { steer:0, throttle:0, brake:0, hand:0, nos:0 };
  var frozen = r && r.phase==='count';
  if (frozen){
    r.t += dt; var revIn = inp.throttle; inp = { steer:0, throttle:0, brake:1, hand:0, nos:0 };
    var n = Math.ceil(-r.t); if (n !== r.beeps && n > 0 && n <= 3){ r.beeps = n; A.beep(440, 0.15); }
    setText('count', n > 0 && n <= 3 ? String(n) : '');
    if (r.t >= 0){ r.phase = 'go'; setText('count', 'GO'); A.beep(880, 0.35); setTimeout(function(){ if (game && game.race===r) setText('count',''); }, 700); }
  } else if (r){ r.t += dt; }
  if (r && r.phase==='done') inp = { steer:inp.steer*0.3, throttle:0, brake:0.3, hand:0, nos:0 };
  if (KD.Combat.active) inp = KD.Combat.update(dt, inp);
  hydroInput(g.me, inp, true);
  g.braking = inp.brake > 0 && c.u > 1;
  var rocket = KD.Rocket.is(c) && g.mode==='train';
  if (rocket && !frozen) KD.Rocket.frame(c, inp, A);
  if (rocket && c.fly && c.y > 200 && !KD.hasSecret('moon')) unlockSecret('moon', 'SECRET UNLOCKED: Moon gravity. Switch it on in the pause menu (Free drift)');
  g.acc += dt; var steps = 0, imp = 0;
  while (g.acc >= STEP && steps < 12){
    if (!frozen){ if (rocket) KD.Rocket.step(c, inp, STEP, trk, S.assist); else c.step(inp, STEP, trk, S.assist); imp = Math.max(imp, c.impact); }
    else { c.prevThrottle = revIn||0; c.rpm += (900 + (revIn||0)*6000 - c.rpm)*0.05; }
    g.acc -= STEP; steps++;
  }
  c.impact = imp;
  if (c.impact > 2.5) A.burst(180 + c.impact*20, 0.3, Math.min(0.8, c.impact*0.08));
  var isEv = A.engineOf(c.cfg)==='ev';
  if (c.liftPop){ if (!isEv) A.crackle(c.liftPop*(0.7 + 0.25*(c.cfg.exSound||0))); c.liftPop = 0; }
  if (c.shifted){ c.shifted = false; if (!isEv) A.fx(9, 0.45, 1); }
  if (c.backfire > 0.1 && !A.fxBuf && Math.random() < 0.3 && !isEv) A.burst(900, 0.08, 0.25 + (c.cfg.exSound||0)*0.1, 'bandpass');
  if (c.blowoff){ c.blowoff = false; if (A.engineOf(c.cfg)!=='ev') A.burst(3500, 0.35, 0.18, 'highpass'); }
  if (cur==='game') A.nos(c.nosOn);
  if (g.bots.length){
    var pm = (playerProgress() - trk.N)*trk.ds;
    g.bots.forEach(function(b){
      if (b.wreckT > 0) return;
      if (!frozen){ b.step(dt, pm, true);
        if (r){ var totalM = r.laps*trk.len; if (!b.finishT && b.prog >= totalM){ b.finishT = r.t*1000; b.done = true; } } }
      var hit = c.bump(b.x, b.z, b.wvx, b.wvz, 2.3); if (hit > 0.5){ b.speed *= 0.985; if (hit > 4) A.burst(300, 0.25, 0.5); }
      updateCarVisual(b.ent, { x:b.x, y:b.y, z:b.z, h:b.h, delta:-b.drift*0.9, wf:b.wf, vx:b.wvx, vz:b.wvz, lights:g.lightsOn, isBot:true }, dt, { slide: Math.abs(b.drift) > 0.22 ? Math.min(1, Math.abs(b.drift)) : 0 });
    });
  }
  if (r && !frozen && r.phase==='go') updateRaceLap();
  if (trk.lot) trk.updateCones(dt, [c]);
  var spd = Math.hypot(c.u, c.v), slip = c.spin ? 1 : (c.slipR > 0.16 && spd > 4) ? Math.min(1, (c.slipR-0.12)*2.2) : (inp.hand && spd > 3) ? 0.7 : 0;
  g.me.sliding = slip > 0.15;
  updateCarVisual(g.me, { x:c.x, y:c.y, z:c.z, h:c.h, pitch:c.pitch, bank:c.bank||0, ax:c.ax, ay:c.ay, roll:c.rollScale, delta:c.delta, wf:c.wf, wr:c.wr, vx:c.wvx, vz:c.wvz, backfire:c.backfire, nos:c.nosOn, brake:g.braking, lights:g.lightsOn }, dt, { slide:slip });
  if (g.mode !== 'race' || (r && r.phase==='go')) updateDrift(dt);
  if (g.mode==='mp' && N.lobby) mpTick(dt);
  if (!game || game !== g) return;
  g.smoke.update(dt); g.skids.flush();
  g.smoke.mat.uniforms.fogColor.value.copy(scene.fog.color); g.smoke.mat.uniforms.fogNear.value = scene.fog.near; g.smoke.mat.uniforms.fogFar.value = scene.fog.far; g.smoke.mat.uniforms.gam.value = KD.linearOut ? 1 : 0.4545;
  var sh = Math.sin(c.h), ch = Math.cos(c.h);
  sun.position.set(c.x + 40, c.y + 80, c.z + 25); sun.target.position.set(c.x, c.y, c.z);
  headL.intensity = g.lightsOn ? (trk.theme.night ? 3.2 : 1.6) : 0;
  headL.position.set(c.x + sh*1.8, c.y + 0.75, c.z + ch*1.8); headL.target.position.set(c.x + sh*30, c.y - 1.5, c.z + ch*30);
  // nitrous glow: soft light behind the car plus a faint screen-edge tint
  nosLight.color.set(c.cfg.nos); nosLight.intensity += ((c.nosOn ? 2.2 : 0) - nosLight.intensity)*Math.min(1, dt*8);
  nosLight.position.set(c.x - sh*2.6, c.y + 0.6, c.z - ch*2.6);
  $('nosfx').classList.toggle('on', c.nosOn && cur==='game');
  sky.position.copy(camera.position);
  updateCamera(dt);
  var near = null;
  if (g.bots.length || Object.keys(g.rem).length){ var best = 1e9; g.bots.forEach(function(b){ var d = Math.hypot(b.x-c.x, b.z-c.z); if (d < best){ best = d; near = { d:d, rpm:3000 + b.speed*60, type:A.engineOf(b.cfg) }; } });
    Object.keys(g.rem).forEach(function(k){ var e = g.rem[k]; if (!e.state) return; var d = Math.hypot(e.state.x-c.x, e.state.z-c.z); if (d < best){ best = d; near = { d:d, rpm:e.state.rpm, type:A.engineOf(e.cfg) }; } }); }
  if (cur==='game') A.update(c, c.cfg, dt, slip, spd, near);
  // HUD
  var kmh = spd*3.6, sv = S.units==='mph' ? kmh*0.6214 : kmh;
  setText('spd', String(Math.round(sv))); setText('spdU', S.units==='mph'?'mph':'km/h'); setText('gear', c.u < -0.5 ? 'R' : String(c.gear));
  $('rpmBar').style.width = Math.round(clamp((c.rpm-800)/7500,0,1)*100)+'%';
  $('nosFill').style.width = Math.round(c.nos*100)+'%';
  var d = g.drift;
  $('drift').classList.toggle('off', !d.active || d.pts < 30);
  if (d.active){ var ang = Math.abs(c.beta)*57.3; setText('driftPts', fmt(d.pts)); setText('driftMul', 'x'+d.mult); setText('driftAng', Math.round(ang)+'°'); $('angFill').style.width = Math.round(clamp(ang/75,0,1)*100)+'%'; $('angFill').style.background = ang > 55 ? '#ff2d55' : ang > 35 ? '#ffc83d' : '#38e1ff'; }
  setText('scoreN', fmt(d.total)); var bs = STATS.best[trk.def.id]; setText('scoreBest', bs && g.mode!=='race' ? 'Best '+fmt(bs) : '');
  $('scoreBox').style.display = g.mode==='race' ? 'none' : '';
  if (toastT > 0){ toastT -= dt; if (toastT <= 0) $('toast').classList.add('hide'); }
  if (r){
    var st = raceStandings(), pos = st.findIndex(function(e){ return e.me; }) + 1;
    setHTML('hudTL', '<div class="big">P'+pos+'<span style="font-size:.5em;color:var(--dim)">/'+st.length+'</span></div><div class="sm">Lap <b>'+Math.max(1,Math.min(r.cross, r.laps))+'/'+r.laps+'</b> · <b>'+fmtT(Math.max(0, r.fin || r.t*1000))+'</b></div><div class="sm">Best lap <b>'+fmtT(r.best)+'</b></div>');
  } else if (g.mode==='mp') setHTML('hudTL', '<div class="sm"><b>Free drift</b> · '+esc(trk.def.name)+'</div><div class="sm">Esc: lobby menu</div>');
  else setHTML('hudTL', '<div class="sm"><b>'+esc(trk.def.name)+'</b></div><div class="sm">'+(g.mode==='train'?'Free drift':'')+'</div>');
  $('mpList').style.display = g.mode==='mp' ? '' : 'none';
  if (g.mode==='train'){ g.tipT += dt; if (g.tipT > 9){ g.tipT = 0; g.tipI = (g.tipI+1)%TIPS.length; setHTML('tip', TIPS[g.tipI]); } }
  frames++;
  if (frames % 4 === 0){
    var dots = [{x:c.x, z:c.z, c:'#ff2d55', me:true}];
    g.bots.forEach(function(b){ dots.push({x:b.x, z:b.z, c:b.cfg.paint}); });
    Object.keys(g.rem).forEach(function(k){ var e = g.rem[k]; if (e.state) dots.push({x:e.state.x, z:e.state.z, c:'#38e1ff'}); });
    drawMinimap(dots);
  }
}
function frame(now){
  requestAnimationFrame(frame);
  var dt = Math.min(0.05, (now - last)/1000); last = now;
  if (game && cur !== 'garage'){
    if (!game.paused || game.mode==='mp') updateGame(dt);
    draw(scene, camera, dt);
  } else {
    if (game && game.mode==='mp') updateGame(dt);
    if (gOrbit.goal){ var gl = gOrbit.goal, k = Math.min(1, dt*4); var da = gl.a - gOrbit.a; while (da > Math.PI) da -= 2*Math.PI; while (da < -Math.PI) da += 2*Math.PI;
      if (gOrbit.auto && !gOrbit.drag) gl.a += dt*0.22;
      gOrbit.a += da*k; gOrbit.e += (gl.e - gOrbit.e)*k; gOrbit.d += (gl.d - gOrbit.d)*k; gOrbit.ty += (gl.ty - gOrbit.ty)*k; gOrbit.tz += ((gl.tz||0) - gOrbit.tz)*k; }
    else if (gOrbit.auto && !gOrbit.drag) gOrbit.a += dt*0.18;
    if (cur!=='garage' && !gOrbit.drag && gOrbit.goal==null){ gOrbit.d += (8.5 - gOrbit.d)*Math.min(1,dt*2); gOrbit.ty += (0.7 - gOrbit.ty)*Math.min(1,dt*2); gOrbit.tz += (0 - gOrbit.tz)*Math.min(1,dt*2); }
    if (cur!=='garage' && gOrbit.goal){ gOrbit.goal = null; gOrbit.auto = true; }
    gcam.position.set(Math.sin(gOrbit.a)*gOrbit.d*Math.cos(gOrbit.e), gOrbit.ty + Math.sin(gOrbit.e)*gOrbit.d, gOrbit.tz + Math.cos(gOrbit.a)*gOrbit.d*Math.cos(gOrbit.e));
    gcam.lookAt(0, gOrbit.ty, gOrbit.tz);
    if (gModel) gModel.tick(dt);
    draw(gScene, gcam, 0);
  }
}

// ---------------- secrets ----------------
function unlockSecret(k, msg){
  try { localStorage.setItem('kd_sec_'+k, '1'); } catch(e){}
  A.init(); [523, 659, 784, 1047].forEach(function(f, i){ setTimeout(function(){ A.beep(f, 0.18); }, i*110); });
  toast(msg, '#ffd25a');
}
// the classic cheat code on the main menu: up up down down left right left right B A
(function(){
  var CODE = ['arrowup','arrowup','arrowdown','arrowdown','arrowleft','arrowright','arrowleft','arrowright','b','a'], pos = 0;
  window.addEventListener('keydown', function(e){
    if (cur !== 'menu' || (e.target && e.target.tagName === 'INPUT')) { pos = 0; return; }
    var k = e.key.toLowerCase();
    pos = (k === CODE[pos]) ? pos + 1 : (k === CODE[0] ? 1 : 0);
    if (pos < CODE.length) return;
    pos = 0;
    if (KD.hasSecret('gold')){ toast('24K Gold is already in your garage (Paint, Finish)', '#ffd25a'); return; }
    unlockSecret('gold', 'SECRET UNLOCKED: 24K Gold paint. Garage, Paint tab, Finish');
  });
})();
// ---------------- secret: tap the menu logo 5 times quickly ----------------
(function(){
  var taps = [], logo = document.querySelector('#scr-menu .logo');
  if (!logo) return;
  logo.addEventListener('pointerdown', function(){
    var now = performance.now(); taps = taps.filter(function(t){ return now - t < 4000; }); taps.push(now);
    if (taps.length < 5) return;
    taps = [];
    if (KD.secretOn()){ toast('The Skyrocket is already in your garage (Secret)', '#38e1ff'); return; }
    try { localStorage.setItem('kd_secret', '1'); } catch(e){}
    A.init(); [523, 659, 784, 1047].forEach(function(f, i){ setTimeout(function(){ A.beep(f, 0.18); }, i*110); });
    GAR.cur = 'skyrocket'; saveGar(); rebuildPreview();
    toast('SECRET UNLOCKED: Skyrocket. It flies, but only in Free drift', '#38e1ff');
  });
})();

// ---------------- boot ----------------
window.addEventListener('resize', resize);
resize(); rebuildPreview();
document.fonts && document.fonts.ready.then(function(){ rebuildPreview(); });
$('loading').style.display = 'none';
show('menu');
var hc = N.normCode((location.hash||'').replace(/^#/,''));
if (hc.length >= 4){ openOnline(); $('onCode').value = hc; $('onErr').textContent = 'You were invited to lobby '+hc+'. Enter your name and press Join.'; }
requestAnimationFrame(frame);
KD._debug = { get game(){ return game; }, startGame:startGame, show:show };
})();
