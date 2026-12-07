// Kaido Drift - procedural car models (lofted bodies, real wheel arches), textures, environment
(function(){
var T = THREE;
KD.tex = {};
// Author colours in sRGB; convert to linear so they render true with sRGB output.
(function(){
  var P = T.Color.prototype, sh = P.setHex, ss = P.setStyle, hsl = P.setHSL;
  P.setHex = function(h){ sh.call(this, h); return this.convertSRGBToLinear(); };
  P.setStyle = function(st){ ss.call(this, st); if (typeof st==='string' && st.charAt(0)==='#') this.convertSRGBToLinear(); return this; };
  P.setHSL = function(h,s,l){ hsl.call(this,h,s,l); return this.convertSRGBToLinear(); };
})();

function canvasTex(w, h, draw, repeat){
  var c = document.createElement('canvas'); c.width = w; c.height = h;
  var g = c.getContext('2d'); draw(g, w, h);
  var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8;
  if (repeat){ t.wrapS = t.wrapT = T.RepeatWrapping; }
  return t;
}
KD.canvasTex = canvasTex;

KD.makeTextures = function(){
  var tx = KD.tex;
  tx.smoke = canvasTex(64,64,function(g){
    var gr = g.createRadialGradient(32,32,2,32,32,31);
    gr.addColorStop(0,'rgba(255,255,255,0.9)'); gr.addColorStop(0.5,'rgba(255,255,255,0.35)'); gr.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0,0,64,64);
  });
  tx.glow = canvasTex(64,64,function(g){
    var gr = g.createRadialGradient(32,32,0,32,32,32);
    gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(0.4,'rgba(255,255,255,0.45)'); gr.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0,0,64,64);
  });
  tx.flame = canvasTex(64,128,function(g){
    var gr = g.createRadialGradient(32,40,0,32,64,64);
    gr.addColorStop(0,'rgba(255,255,240,1)'); gr.addColorStop(0.25,'rgba(255,220,120,0.95)'); gr.addColorStop(0.55,'rgba(255,110,30,0.6)'); gr.addColorStop(1,'rgba(255,60,0,0)');
    g.fillStyle = gr; g.fillRect(0,0,64,128);
  });
  tx.nosFlame = canvasTex(64,128,function(g){
    var gr = g.createRadialGradient(32,40,0,32,64,64);
    gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(0.3,'rgba(255,255,255,0.8)'); gr.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0,0,64,128);
  });
  tx.road = canvasTex(256,512,function(g,w,h){
    g.fillStyle='#38393c'; g.fillRect(0,0,w,h);
    for (var i=0;i<14000;i++){ var v = 38+Math.random()*40|0; g.fillStyle='rgb('+v+','+v+','+(v+3)+')'; g.fillRect(Math.random()*w,Math.random()*h,1.5,1.5); }
    g.fillStyle='rgba(0,0,0,0.18)'; g.fillRect(w*0.22,0,w*0.12,h); g.fillRect(w*0.66,0,w*0.12,h);
    g.fillStyle='#e9e6dc'; g.fillRect(6,0,5,h); g.fillRect(w-11,0,5,h);
    g.fillStyle='#e8c547'; g.fillRect(w/2-4,0,8,h*0.5);
  }, true);
  tx.curb = canvasTex(64,64,function(g){ g.fillStyle='#e8e8e8'; g.fillRect(0,0,64,64); g.fillStyle='#d42a2a'; g.fillRect(0,0,64,32); }, true);
  tx.rail = canvasTex(128,64,function(g){
    g.fillStyle='#9aa1a8'; g.fillRect(0,0,128,64); g.fillStyle='#c9cfd4'; g.fillRect(0,10,128,14); g.fillRect(0,34,128,14);
    g.fillStyle='#5b6167'; g.fillRect(0,0,6,64);
  }, true);
  tx.tirewall = canvasTex(64,64,function(g){
    g.fillStyle='#16171a'; g.fillRect(0,0,64,64); g.fillStyle='#2b6cff'; g.fillRect(0,22,64,20); g.fillStyle='#fff'; g.fillRect(0,30,64,4);
  }, true);
  tx.lotLines = canvasTex(512,512,function(g,w,h){
    g.fillStyle='#424448'; g.fillRect(0,0,w,h);
    for (var i=0;i<26000;i++){ var v = 50+Math.random()*40|0; g.fillStyle='rgb('+v+','+v+','+(v+3)+')'; g.fillRect(Math.random()*w,Math.random()*h,1.6,1.6); }
    g.strokeStyle='rgba(240,236,220,0.75)'; g.lineWidth=4;
    for (var x=0;x<w;x+=64){ g.beginPath(); g.moveTo(x+32,0); g.lineTo(x+32,120); g.stroke(); g.beginPath(); g.moveTo(x+32,h-120); g.lineTo(x+32,h); g.stroke(); }
    g.beginPath(); g.moveTo(0,120); g.lineTo(w,120); g.moveTo(0,h-120); g.lineTo(w,h-120); g.stroke();
  }, true);
  tx.grass = canvasTex(256,256,function(g,w,h){
    g.fillStyle='#ffffff'; g.fillRect(0,0,w,h);
    for (var i=0;i<6000;i++){ var v = 200+Math.random()*55|0; g.fillStyle='rgb('+v+','+v+','+v+')'; g.fillRect(Math.random()*w,Math.random()*h,2,2); }
  }, true);
  tx.honey = canvasTex(128,64,function(g,w,h){
    g.fillStyle='#050506'; g.fillRect(0,0,w,h); g.strokeStyle='#2a2b30'; g.lineWidth=2;
    for (var y=0;y<h+8;y+=8) for (var x=0;x<w+10;x+=10){ var ox = (y/8)%2 ? 5 : 0; g.beginPath(); for (var k=0;k<6;k++){ var a=k/6*Math.PI*2; g.lineTo(x+ox+Math.cos(a)*4, y+Math.sin(a)*4); } g.closePath(); g.stroke(); }
  }, true);
  tx.disc = canvasTex(128,128,function(g){
    g.fillStyle='#6b6e73'; g.fillRect(0,0,128,128);
    g.strokeStyle='rgba(0,0,0,.35)'; g.lineWidth=1;
    for (var i=0;i<40;i++){ g.beginPath(); g.arc(64,64,20+i*1.1,0,7); g.stroke(); }
    g.fillStyle='#222'; for (var k=0;k<24;k++){ var a=k/24*Math.PI*2; g.beginPath(); g.arc(64+Math.cos(a)*46, 64+Math.sin(a)*46, 2.2, 0, 7); g.fill(); }
    g.fillStyle='#333'; g.beginPath(); g.arc(64,64,22,0,7); g.fill();
  });
};

KD.numberTex = function(n){
  return canvasTex(128,128,function(g){
    g.fillStyle='#ffffff'; g.beginPath(); g.arc(64,64,60,0,Math.PI*2); g.fill();
    g.lineWidth=6; g.strokeStyle='#111'; g.stroke();
    g.fillStyle='#111'; g.font='bold 70px "Chakra Petch", Arial'; g.textAlign='center'; g.textBaseline='middle';
    g.fillText(String(n), 64, 68);
  });
};

KD.makeEnv = function(renderer, top, mid, bot){
  var scene = new T.Scene();
  var geo = new T.SphereGeometry(50, 32, 16);
  var cols = [], pos = geo.attributes.position, c = new T.Color();
  var ct = new T.Color(top), cm = new T.Color(mid), cb = new T.Color(bot);
  for (var i=0;i<pos.count;i++){
    var y = pos.getY(i)/50;
    if (y>0) c.copy(cm).lerp(ct, Math.pow(y,0.6)); else c.copy(cm).lerp(cb, Math.min(1,-y*3));
    cols.push(c.r,c.g,c.b);
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(cols,3));
  scene.add(new T.Mesh(geo, new T.MeshBasicMaterial({vertexColors:true, side:T.BackSide})));
  var pm = new T.MeshBasicMaterial({color:0xffffff});
  [[20,25,0],[-18,22,15],[0,30,-20],[30,8,-25]].forEach(function(p){ var m = new T.Mesh(new T.PlaneGeometry(16,4), pm); m.position.set(p[0],p[1],p[2]); m.lookAt(0,0,0); scene.add(m); });
  var gen = new T.PMREMGenerator(renderer);
  var rt = gen.fromScene(scene, 0.02);
  gen.dispose();
  return rt.texture;
};

// ---------- helpers ----------
function mono(pts){ // monotone cubic interpolation, pts sorted [[t,y],...]
  var n = pts.length, d = [], m = [], i;
  for (i=0;i<n-1;i++) d.push((pts[i+1][1]-pts[i][1])/Math.max(1e-6, pts[i+1][0]-pts[i][0]));
  m[0] = d[0]; m[n-1] = d[n-2];
  for (i=1;i<n-1;i++) m[i] = d[i-1]*d[i] <= 0 ? 0 : (d[i-1]+d[i])/2;
  for (i=0;i<n-1;i++){
    if (d[i]===0){ m[i]=0; m[i+1]=0; continue; }
    var a = m[i]/d[i], b = m[i+1]/d[i], s = a*a+b*b;
    if (s > 9){ var tau = 3/Math.sqrt(s); m[i] = tau*a*d[i]; m[i+1] = tau*b*d[i]; }
  }
  return function(t){
    if (t <= pts[0][0]) return pts[0][1]; if (t >= pts[n-1][0]) return pts[n-1][1];
    var k = 0; while (k < n-2 && t > pts[k+1][0]) k++;
    var h = pts[k+1][0]-pts[k][0], s = (t-pts[k][0])/h, s2 = s*s, s3 = s2*s;
    return (2*s3-3*s2+1)*pts[k][1] + (s3-2*s2+s)*h*m[k] + (-2*s3+3*s2)*pts[k+1][1] + (s3-s2)*h*m[k+1];
  };
}
function clean(pts){ pts.sort(function(a,b){return a[0]-b[0];}); var out=[]; pts.forEach(function(p){ if (!out.length || p[0] > out[out.length-1][0]+0.004) out.push(p); }); return out; }
function std(color, metal, rough, extra){ var m = new T.MeshStandardMaterial({color:color, metalness:metal||0, roughness:rough==null?0.6:rough}); if (extra) Object.assign(m, extra); return m; }
var M = {};
function shared(){
  if (M.dark) return M;
  M.dark = std(0x0a0a0b, 0.3, 0.55);
  M.trim = std(0x101012, 0.2, 0.35);
  M.plastic = std(0x16171a, 0.0, 0.75);
  M.carbon = std(0x18191c, 0.6, 0.3);
  M.chrome = std(0xe8e8e8, 1, 0.06);
  M.metal = std(0x8a8d92, 0.9, 0.35);
  M.ti = std(0x6a5acd, 1, 0.2);
  M.well = std(0x050505, 0, 0.95);
  M.amber = new T.MeshStandardMaterial({color:0x553300, emissive:0xff8a00, emissiveIntensity:0.6, roughness:0.3});
  M.white = new T.MeshStandardMaterial({color:0x333333, emissive:0xffffff, emissiveIntensity:0.15, roughness:0.3});
  M.lensClear = new T.MeshPhysicalMaterial({color:0xffffff, metalness:0, roughness:0.02, transparent:true, opacity:0.25, clearcoat:1});
  M.honey = new T.MeshStandardMaterial({map:KD.tex.honey, roughness:0.7, metalness:0.2});
  M.disc = new T.MeshStandardMaterial({map:KD.tex.disc, metalness:0.8, roughness:0.4});
  Object.keys(M).forEach(function(k){ M[k].userData.shared = true; });
  return M;
}

// half cross-section of the body: [xn, yn, v]
var SEC = [[0,0,0],[0.5,0,0.02],[0.88,0.005,0.035],[0.96,0.04,0.05],[0.995,0.11,0.07],[1.0,0.3,0.12],[1.0,0.5,0.17],[0.987,0.635,0.2],[0.996,0.68,0.22],
  [0.985,0.8,0.26],[0.965,0.88,0.29],[0.93,0.935,0.31],[0.86,0.975,0.34],[0.74,0.995,0.37],[0.5,1.0,0.42],[0.25,1.0,0.46],[0,1.0,0.5]];
var CAB = [[1,0],[1,0.4],[1,0.75],[0.97,0.88],[0.9,0.95],[0.75,0.99],[0.45,1],[0,1]];

// body profile functions for a car + kit
function profiles(def, cfg){
  var b = def.b, len = def.len, L = def.L, W = def.W;
  var tf = 1 - def.fo/len, tr = tf - L/len;
  var top;
  if (b.style==='truck'){
    top = mono(clean([[0,b.deck-0.03],[0.015,b.deck],[b.c0-0.012,b.deck],[b.c0+0.012,b.belt],[0.985,b.belt],[1,b.belt-0.06]]));
  } else {
    var p = [[0,b.tail-0.13],[0.018,b.tail],[0.06,b.deck]];
    if (b.c0 > 0.1) p.push([b.c0, b.belt+0.005]); else p[2] = [Math.max(0.04,b.c0), b.deck];
    p.push([b.c1, b.belt],[b.c1+0.06, (b.belt+b.hood)/2+0.01],[0.935, b.hood],[0.982, b.nose+0.05],[1, b.nose]);
    top = mono(clean(p));
  }
  var sill = 0.27;
  var bot0 = mono([[0,0.42],[0.035,0.31],[0.1,sill],[0.9,sill],[0.968,0.3],[1,0.37]]);
  var R = def.r*1.17 + 0.035, wcY = def.r;
  var flare = cfg.kit===2 ? 0.065 : 0;
  var hw0 = mono([[0,W/2-0.11],[0.03,W/2-0.045],[0.1,W/2-0.012],[0.25,W/2],[0.75,W/2],[0.9,W/2-0.012],[0.965,W/2-0.06],[1,W/2-0.17]]);
  function arch(t){ var best = 0; [tf,tr].forEach(function(ta){ var dz = (t-ta)*len; if (Math.abs(dz) < R){ best = Math.max(best, wcY + Math.sqrt(R*R-dz*dz)); } }); return best; }
  return {
    top: top, R:R, wcY:wcY, tf:tf, tr:tr, zf:(tf-0.5)*len, zr:(tr-0.5)*len,
    bot: function(t){ return Math.max(bot0(t), arch(t)); }, bot0: bot0,
    hw: function(t){ var w = hw0(t); if (flare){ [tf,tr].forEach(function(ta){ var dz=(t-ta)*len; w += flare*Math.exp(-dz*dz/0.36); }); } return w; }
  };
}
KD.profiles = profiles;

function loftBody(def, pr){
  var len = def.len, N = 150, n = SEC.length, K = 2*n-1;
  var pos = [], uv = [], idx = [], col = [];
  var fz = [pr.zf, pr.zr], bulge = def.b.style==='kei' ? 0.012 : 0.02;
  function ring(t, noArch){
    var y0 = noArch ? pr.bot0(t) : pr.bot(t), y1 = pr.top(t), w = pr.hw(t);
    if (y1 - y0 < 0.07) y0 = y1 - 0.07;
    var dt = Math.min(t, 1-t), e = 0.16/len;
    if (dt < e){ var k = Math.sqrt(Math.max(0, 1 - Math.pow(1 - dt/e, 2))), mid = (y0+y1)/2; w *= 0.4 + 0.6*k; y0 = mid - (mid-y0)*(0.6+0.4*k); y1 = mid + (y1-mid)*(0.6+0.4*k); }
    var r = [];
    for (var j=0;j<n;j++){ var s = SEC[j], x = s[0]*w, y = y0 + s[1]*(y1-y0) + (s[1]>0.93 ? 0.022*(1-s[0]*s[0])*(s[1]-0.93)/0.07 : 0); r.push([x,y,s[2]]); }
    return r;
  }
  // denser stations near the nose and tail so the rounded ends stay smooth
  function st(i){ var s = i/N; return s - 0.55*Math.sin(2*Math.PI*s)/(2*Math.PI); }
  var rings = [];
  for (var i=0;i<=N;i++){
    var t = st(i), z = (t-0.5)*len, rg = ring(t, false), ref = ring(t, true);
    // livery v on the sides follows absolute height (stripes stay level, arches cut through them)
    var yA = ref[3][1], yB = ref[11][1], yS = ref[0][1];
    for (var j=0;j<n;j++){
      var p = rg[j];
      if (j>=3 && j<=11 && yB - yA > 0.05) p[2] = Math.max(0.036, Math.min(0.31, 0.05 + 0.26*(p[1]-yA)/(yB-yA)));
      // fender bulge around each wheel, at arch height
      if (j>=4 && j<=10){
        for (var q=0;q<2;q++){ var dz = z - fz[q]; var hz = Math.exp(-dz*dz/0.42), hy = Math.exp(-Math.pow((p[1] - (pr.wcY + pr.R*0.75))/0.2, 2)); p[0] += Math.sign(p[0]||1)*bulge*hz*hy; }
      }
      // baked ambient occlusion: darker low down and inside the arches
      var ao = 0.62 + 0.38*Math.max(0, Math.min(1, (p[1] - yS)/0.22));
      for (var q2=0;q2<2;q2++){ var dz2 = z - fz[q2], dy2 = p[1] - pr.wcY, d = Math.sqrt(dz2*dz2 + dy2*dy2); if (d < pr.R + 0.1) ao *= 0.62 + 0.38*Math.max(0, (d - pr.R)/0.1); }
      if (j<=2) ao *= 0.7;
      p.push(ao);
    }
    for (var j2=n-2;j2>=0;j2--){ var qq = rg[j2]; rg.push([-qq[0], qq[1], 1-qq[2], qq[3]]); }
    rings.push(rg);
    rg.forEach(function(p){ pos.push(p[0], p[1], z); uv.push(t, p[2]); col.push(p[3], p[3], p[3]); });
  }
  for (i=0;i<N;i++) for (var k=0;k<K-1;k++){
    var a = i*K+k, b = a+1, c = a+K, d = c+1;
    idx.push(a, b, c, b, d, c);
  }
  // end caps
  [0, N].forEach(function(ii){
    var rg = rings[ii], t = st(ii), z = (t-0.5)*len, base = pos.length/3, cy = 0;
    rg.forEach(function(p){ cy += p[1]; }); cy /= rg.length;
    pos.push(0, cy, z); uv.push(t, 0.5); col.push(0.8,0.8,0.8);
    rg.forEach(function(p){ pos.push(p[0], p[1], z); uv.push(t, p[2]); col.push(p[3],p[3],p[3]); });
    for (var k=0;k<K-1;k++){ if (ii===N) idx.push(base, base+1+k, base+2+k); else idx.push(base, base+2+k, base+1+k); }
  });
  var g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color', new T.Float32BufferAttribute(col,3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function loftCabin(def, pr){
  var b = def.b, len = def.len, roadster = b.style==='roadster';
  var t0 = roadster ? b.rf : b.c0, t1 = b.c1, N = 48, n = CAB.length, K = 2*n-1;
  var base = function(t){ return pr.top(t) - 0.015; };
  var roofF = roadster ? mono([[b.rf, b.roof],[b.c1, base(b.c1)]]) : mono(clean([[b.c0, base(b.c0)],[b.rr, b.roof],[b.rf, b.roof],[b.c1, base(b.c1)]]));
  var pos = [], uv = [], groups = [[],[],[]]; // paint, glass, trim
  var Wh = def.W/2;
  for (var i=0;i<=N;i++){
    var t = t0 + (t1-t0)*i/N, z = (t-0.5)*len, bs = base(t), h = Math.max(0.001, roofF(t) - bs);
    var wb = pr.hw(t)*0.9 - 0.03, wt = wb*0.8, ring = [];
    for (var j=0;j<n;j++){ var c = CAB[j], x = c[0]*(wb - (wb-wt)*c[1]), y = bs + c[1]*h + (c[1]>=0.95 ? 0.018*(1-Math.pow(x/wt,2)) : 0); ring.push([x,y]); }
    for (var j2=n-2;j2>=0;j2--) ring.push([-ring[j2][0], ring[j2][1]]);
    ring.forEach(function(p){ pos.push(p[0], p[1], z); uv.push(t, 0.025 - 0.018*p[0]/Math.max(0.3,wt)); });
  }
  var tb = (b.rr + b.rf)/2;
  for (i=0;i<N;i++){
    var tm = t0 + (t1-t0)*(i+0.5)/N;
    for (var k=0;k<K-1;k++){
      var seg = k < n-1 ? k : (K-2-k), grp;
      if (seg >= 4) grp = (tm > b.rr+0.004 && tm < b.rf-0.004) ? (roadster ? -1 : 0) : 1;
      else if (seg === 3) grp = roadster && tm < b.rf ? -1 : 0;
      else {
        if (roadster) grp = -1;
        else if (tm < b.c0 + b.cp) grp = 0;
        else if (b.bp && Math.abs(tm - tb) < 0.011) grp = 2;
        else grp = 1;
      }
      if (grp < 0) continue;
      var a = i*K+k, bb = a+1, c = a+K, d = c+1;
      groups[grp].push(a, bb, c, bb, d, c);
    }
  }
  var g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv,2));
  var all = groups[0].concat(groups[1], groups[2]);
  g.setIndex(all);
  g.addGroup(0, groups[0].length, 0); g.addGroup(groups[0].length, groups[1].length, 1); g.addGroup(groups[0].length+groups[1].length, groups[2].length, 2);
  g.computeVertexNormals();
  return { geo:g, roofF:roofF, base:base };
}

// ---------- paint / livery texture ----------
function carbonPattern(g){
  var c = document.createElement('canvas'); c.width = c.height = 16; var x = c.getContext('2d');
  x.fillStyle = '#1b1c1f'; x.fillRect(0,0,16,16);
  for (var i=0;i<4;i++) for (var j=0;j<4;j++){ x.fillStyle = (i+j)%2 ? '#2c2e33' : '#141518'; x.fillRect(i*4, j*4, 4, 2); x.fillStyle = (i+j)%2 ? '#141518' : '#26282c'; x.fillRect(i*4, j*4+2, 4, 2); }
  return g.createPattern(c, 'repeat');
}
function rnd(seed){ return function(){ seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
var SPONSORS = [['TURBO RAMEN','#ffd23f','#c4161c'],['NEKO TIRES','#111','#fff'],['KAIDO OIL','#ff2d55','#fff'],['SHIFT ENERGY','#39ff14','#111'],['SUSHI SPEED','#fff','#1f6fff'],
  ['ONIGIRI RACING','#111','#f5c400'],['MOCHI BRAKES','#ffb7c5','#3b2a20'],['YOKAI GAS','#7c4dff','#fff'],['HAKO PARTS','#f2f2f2','#d8263a'],['ZEN SPRINGS','#12b5b0','#fff']];

function paintTexture(def, cfg, size){
  var W = size, H = size/2, b = def.b, len = def.len, ppm = W/len, SH = 0.24*H;
  var cv = document.createElement('canvas'); cv.width = W; cv.height = H; var g = cv.getContext('2d');
  var lv = cfg.livery, P = cfg.paint, P2 = cfg.paint2, P3 = cfg.paint3, R = rnd(cfg.number*131 + lv*7);
  var base = lv===18 ? '#ff8fd0' : lv===17 ? '#140b2e' : lv===6 ? '#f4f4f0' : lv===23 ? '#f4f2ee' : P;
  g.fillStyle = base; g.fillRect(0,0,W,H);
  function sides(fn){ // fn(g, X(t), side) in side frame: x = reading px, y = 0 shoulder .. SH sill
    [['L',[-1,0,0,1,W,0.69*H]],['R',[1,0,0,-1,0,0.31*H]]].forEach(function(s){
      g.save(); g.setTransform.apply(g, s[1]); g.beginPath(); g.rect(0,0,W,SH); g.clip();
      fn(g, function(t){ return s[0]==='L' ? (1-t)*W : t*W; }, s[0]); g.restore();
    });
  }
  function topBand(fn){ g.save(); g.beginPath(); g.rect(0, 0.31*H, W, 0.38*H); g.clip(); fn(g); g.restore(); }
  function roofBand(fn){ g.save(); g.beginPath(); g.rect(0, 0.95*H, W, 0.05*H); g.clip(); fn(g); g.restore(); }
  function txt(s, x, y, px, fill, stroke, align){ g.font = px+'px "Dela Gothic One", "Chakra Petch", Arial'; g.textAlign = align||'center'; g.textBaseline = 'middle'; if (stroke){ g.lineWidth = px*0.14; g.strokeStyle = stroke; g.strokeText(s, x, y); } g.fillStyle = fill; g.fillText(s, x, y); }
  function circle(x,y,r,c){ g.fillStyle = c; g.beginPath(); g.arc(x,y,r,0,7); g.fill(); }
  var dt0 = b.c1 - 0.015, dLen = (b.style==='sedan' ? 0.95 : 1.12)/len, doorMid = dt0 - dLen/2;

  // ---- liveries ----
  function rr(x,y,w,h,r){ g.beginPath(); g.moveTo(x+r,y); g.arcTo(x+w,y,x+w,y+h,r); g.arcTo(x+w,y+h,x,y+h,r); g.arcTo(x,y+h,x,y,r); g.arcTo(x,y,x+w,y,r); g.closePath(); }
  function font(px, w, fam){ g.font = (w||'')+' '+px+'px '+(fam||'"Dela Gothic One", "Chakra Petch", Arial'); }
  function label(sTxt, x, y, px, fill, opts){ opts = opts||{}; font(px, opts.w, opts.fam); g.textAlign = opts.align||'center'; g.textBaseline = 'middle';
    if (opts.skew){ g.save(); g.translate(x,y); g.transform(1,0,-0.25,1,0,0); x = 0; y = 0; }
    if (opts.stroke){ g.lineJoin='round'; g.lineWidth = px*(opts.sw||0.16); g.strokeStyle = opts.stroke; g.strokeText(sTxt, x, y); }
    g.fillStyle = fill; g.fillText(sTxt, x, y); if (opts.skew) g.restore(); }
  var BR = [['NEKO','TIRES','#111','#fff','#ff2d55'],['KAIDO','OIL','#d8263a','#fff','#ffd23f'],['SHIFT','ENERGY','#39ff14','#111','#111'],['RYUSEI','RACING','#1f4fd8','#fff','#9fd3ff'],
    ['HAKO','PARTS','#f2f2f2','#d8263a','#111'],['ZEN','SPRINGS','#12b5b0','#fff','#0b3b3a'],['OKAMI','EXHAUST','#151515','#ff8a00','#ff8a00'],['MOCHI','BRAKES','#ffb7c5','#3b2a20','#3b2a20'],['YOKAI','FUEL','#7c4dff','#fff','#ffd23f'],['TOUGE','TV','#ffd23f','#111','#d8263a']];
  function sponsor(i, x, y, hgt, rot){ hgt *= 1.45; var bd = BR[i%BR.length]; font(hgt*0.62); var w1 = g.measureText(bd[0]).width; font(hgt*0.36,'600','"Chakra Petch", Arial'); var w2 = g.measureText(bd[1]).width; var w = Math.max(w1, w2) + hgt*0.5;
    g.save(); g.translate(x, y); g.rotate(rot||0); g.fillStyle = bd[2]; rr(-w/2, -hgt/2, w, hgt, hgt*0.12); g.fill(); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = Math.max(1, hgt*0.03); g.stroke();
    g.fillStyle = bd[4]; g.fillRect(-w/2, hgt*0.12, w, hgt*0.05);
    label(bd[0], 0, -hgt*0.1, hgt*0.62, bd[3]); label(bd[1], 0, hgt*0.3, hgt*0.3, bd[3], {w:'600', fam:'"Chakra Petch", Arial'}); g.restore(); return w; }
  function roundel(x, y, r, n, ring){ circle(x, y, r, '#fff'); g.lineWidth = r*0.08; g.strokeStyle = ring||'#111'; g.beginPath(); g.arc(x,y,r*0.96,0,7); g.stroke(); label(String(n), x, y+r*0.06, r*1.1, '#111'); }
  function numBox(x, y, h, n, bg, fg){ font(h*0.82); var w = Math.max(h*1.1, g.measureText(String(n)).width + h*0.4); g.fillStyle = bg; rr(x-w/2, y-h/2, w, h, h*0.08); g.fill(); label(String(n), x, y+h*0.05, h*0.82, fg); }
  // per-car zones from the real arch and cabin positions, so graphics land on the right panels of every body
  var aTf = 1 - def.fo/len, aTr = aTf - def.L/len, aR = (def.r*1.17+0.035)/len;
  var zD0 = Math.max(aTr + aR + 0.03, b.c0 - 0.04), zD1 = Math.min(aTf - aR - 0.03, b.c1 - 0.01);
  if (zD1 - zD0 < 0.14){ var zc = (zD0+zD1)/2; zD0 = zc - 0.07; zD1 = zc + 0.07; }
  doorMid = (zD0 + zD1)/2;
  var fT = Math.min(0.95, (zD1 + 0.975)/2), rT = Math.max(0.09, (0.03 + zD0)/2), hood0t = b.c1+0.05, hasHood = b.c1 < 0.88;
  var nose = b.style==='truck' ? 0.97 : 0.985, tail = 0.02;
  function hoodBand(fn){ if (!hasHood) return; g.save(); g.beginPath(); g.rect(hood0t*W, 0.33*H, (0.985-hood0t)*W, 0.34*H); g.clip(); fn(g); g.restore(); }
  function hoodRot(fn){ if (!hasHood) return; g.save(); g.translate((hood0t+0.985)/2*W, 0.5*H); g.rotate(-Math.PI/2); fn(g); g.restore(); }

  if (lv===1){ // racing stripes
    topBand(function(){ g.fillStyle = P2; g.fillRect(0, 0.5*H-0.072*H, W, 0.05*H); g.fillRect(0, 0.5*H+0.022*H, W, 0.05*H); g.fillStyle = P3; g.fillRect(0, 0.5*H-0.076*H, W, 0.004*H); g.fillRect(0, 0.5*H+0.072*H, W, 0.004*H); });
    roofBand(function(){ g.fillStyle = P2; g.fillRect(0, 0.959*H, W, 0.012*H); g.fillRect(0, 0.979*H, W, 0.012*H); });
  } else if (lv===2){ // aggressive side arrow with outline
    sides(function(g,X){ g.lineJoin = 'miter'; g.fillStyle = P2; g.strokeStyle = '#000'; g.lineWidth = SH*0.02;
      g.beginPath(); g.moveTo(X(nose), SH*0.3); g.lineTo(X(doorMid), SH*0.36); g.lineTo(X(zD0), SH*0.3); g.lineTo(X(tail+0.01), SH*0.52); g.lineTo(X(zD0+0.02), SH*0.47); g.lineTo(X(doorMid), SH*0.5); g.lineTo(X(nose), SH*0.4); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = P3; g.beginPath(); g.moveTo(X(nose), SH*0.44); g.lineTo(X(doorMid), SH*0.54); g.lineTo(X(zD0+0.02), SH*0.51); g.lineTo(X(tail+0.06), SH*0.58); g.lineTo(X(zD0+0.03), SH*0.545); g.lineTo(X(doorMid), SH*0.575); g.lineTo(X(nose), SH*0.47); g.closePath(); g.fill(); });
  } else if (lv===3){ // two tone
    sides(function(g){ g.fillStyle = P2; g.fillRect(0, SH*0.56, W, SH); g.fillStyle = P3; g.fillRect(0, SH*0.535, W, SH*0.02); });
  } else if (lv===4){ // classic decals
    sides(function(g,X){ roundel(X(doorMid), SH*0.45, SH*0.38, cfg.number); sponsor(1, X(fT), SH*0.34, SH*0.26); sponsor(0, X(rT+0.03), SH*0.36, SH*0.24); sponsor(3, X(doorMid), SH*0.9, SH*0.13); });
    hoodRot(function(){ roundel(0, 0, 0.13*H, cfg.number); });
  } else if (lv===5){ // works rally tri-stripes
    var wc = ['#d8263a','#ff7a00','#ffc400'];
    sides(function(g,X){ g.fillStyle = '#111'; g.beginPath(); g.moveTo(X(nose), SH*0.79); g.bezierCurveTo(X(0.7), SH*0.77, X(0.45), SH*0.52, X(tail), SH*0.27); g.lineTo(X(tail), SH*0.6); g.bezierCurveTo(X(0.45), SH*0.85, X(0.7), SH*1.0, X(nose), SH*1.02); g.fill();
      wc.forEach(function(c,k){ var o = k*SH*0.085; g.fillStyle = c; g.beginPath(); g.moveTo(X(nose), SH*0.82+o); g.bezierCurveTo(X(0.7), SH*0.8+o, X(0.45), SH*0.55+o, X(tail), SH*0.3+o); g.lineTo(X(tail), SH*0.37+o); g.bezierCurveTo(X(0.45), SH*0.62+o, X(0.7), SH*0.87+o, X(nose), SH*0.89+o); g.fill(); });
      label('WORKS', X(0.2), SH*0.7, SH*0.26, P2, {skew:true}); sponsor(4, X(fT+0.02), SH*0.32, SH*0.22); });
    topBand(function(){ wc.forEach(function(c,k){ g.fillStyle = c; g.fillRect(0, 0.43*H+k*0.03*H, W, 0.022*H); }); });
    roofBand(function(){ wc.forEach(function(c,k){ g.fillStyle = c; g.fillRect(0, 0.962*H+k*0.009*H, W, 0.006*H); }); });
  } else if (lv===6){ // delivery boy: two-tone panda + shop name
    sides(function(g,X){ g.fillStyle = '#111'; g.fillRect(0, SH*0.58, W, SH); label('山田商店', X(doorMid), SH*0.3, SH*0.2, '#111', {fam:'"Dela Gothic One", sans-serif'}); label('(自家用)', X(doorMid), SH*0.47, SH*0.1, '#111', {fam:'"Dela Gothic One", sans-serif'}); });
    topBand(function(){ g.fillStyle = '#111'; g.fillRect(hood0t*W, 0.31*H, (0.99-hood0t)*W, 0.38*H); g.fillRect(0, 0.31*H, b.c0*W*0.9, 0.38*H); });
  } else if (lv===7){ // drift missile: mismatched panels, tape, primer
    var pcol = ['#7a7f86','#c7ccd1','#2a5bd7','#f5c400','#1fa34a','#ffffff','#111111'];
    sides(function(g,X,side){
      var d0 = X(dt0), d1 = X(dt0-dLen); g.fillStyle = pcol[(cfg.number + (side==='L'?1:3))%pcol.length]; g.fillRect(Math.min(d0,d1), 0, Math.abs(d1-d0), SH);
      g.fillStyle = '#9a9ea3'; g.fillRect(Math.min(X(0.985),X(fT+0.06)), 0, Math.abs(X(0.985)-X(fT+0.06)), SH);
      g.fillStyle = 'rgba(230,230,210,.9)'; for (var k=0;k<4;k++){ g.save(); g.translate(X(0.3+R()*0.6), SH*(0.2+R()*0.6)); g.rotate((R()-0.5)*0.8); g.fillRect(-SH*0.15, -SH*0.03, SH*0.3, SH*0.06); g.restore(); }
      g.strokeStyle = 'rgba(40,40,40,.55)'; g.lineWidth = 2; for (var sc=0; sc<14; sc++){ var sx = X(0.05+R()*0.9), sy = SH*(0.5+R()*0.45); g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + (R()-0.5)*SH*0.6, sy + (R()-0.5)*SH*0.08); g.stroke(); }
      sponsor(2, X(rT), SH*0.32, SH*0.22, -0.08); sponsor(6, X(0.5), SH*0.8, SH*0.15, 0.05); sponsor(0, X(fT), SH*0.35, SH*0.18, 0.06);
    });
    hoodBand(function(){ g.fillStyle = '#9a9ea3'; g.fillRect(0,0,W,H); });
  } else if (lv===8){ // GT sponsor race car
    sides(function(g,X){
      g.fillStyle = P2; g.beginPath(); g.moveTo(X(0.02), 0); g.lineTo(X(b.c0+0.06), 0); g.lineTo(X(b.c0-0.06), SH); g.lineTo(X(0.02), SH); g.fill();
      g.fillStyle = P3; g.beginPath(); g.moveTo(X(b.c0+0.07), 0); g.lineTo(X(b.c0+0.09), 0); g.lineTo(X(b.c0-0.03), SH); g.lineTo(X(b.c0-0.05), SH); g.fill();
      numBox(X(doorMid), SH*0.42, SH*0.58, cfg.number, '#fff', '#111');
      sponsor(1, X(rT-0.01), SH*0.4, SH*0.3); sponsor(3, X(fT+0.02), SH*0.33, SH*0.24);
      for (var k=0;k<5;k++){ sponsor(k+4, X(0.12 + k*0.17), SH*0.88, SH*0.13); }
    });
    hoodRot(function(){ sponsor(1, 0, -0.01*H, 0.12*H); });
    topBand(function(){ g.fillStyle = P2; g.fillRect(0, 0.31*H, b.c0*W*0.9, 0.38*H); });
  } else if (lv===9){ // kanji storm
    sides(function(g,X){
      g.fillStyle = 'rgba(0,0,0,.85)'; for (var k=0;k<40;k++){ circle(X(0.3+R()*0.5), SH*R(), SH*(0.005+R()*0.03), 'rgba(15,15,15,.8)'); }
      g.fillStyle = P2; g.beginPath(); g.moveTo(X(0.98), SH*0.15); g.lineTo(X(0.1), SH*0.55); g.lineTo(X(0.1), SH*0.62); g.lineTo(X(0.98), SH*0.25); g.fill();
      g.fillStyle = 'rgba(0,0,0,.9)'; g.beginPath(); g.moveTo(X(zD1), SH*0.05); g.quadraticCurveTo(X(doorMid), SH*0.5, X(zD0-0.02), SH*0.98); g.lineTo(X(zD0-0.05), SH*0.9); g.quadraticCurveTo(X(doorMid)+SH*0.1, SH*0.4, X(zD1)-SH*0.05, SH*0.0); g.fill();
      label('峠', X(doorMid), SH*0.5, SH*0.95, P2, {fam:'"Dela Gothic One", serif', stroke:'#000', sw:0.08});
      label('漂', X(rT+0.03), SH*0.5, SH*0.62, P2, {fam:'"Dela Gothic One", serif', stroke:'#111', sw:0.06});
      label('KAIDO · TOUGE', X(fT), SH*0.3, SH*0.15, '#111', {w:'700', fam:'"Chakra Petch", Arial'});
    });
    hoodRot(function(){ label('峠', 0, 0, 0.16*H, '#111', {fam:'"Dela Gothic One", serif'}); });
  } else if (lv===10){ // shards
    sides(function(g,X){ var cs = [P2, P3, shade(P,-0.3)]; g.lineJoin='miter'; for (var k=0;k<11;k++){ var t0 = 0.05 + k*0.085, c = cs[k%3], tp = t0+0.05+R()*0.05, hy2 = SH*(0.15+R()*0.3); g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.moveTo(X(t0)+6, SH); g.lineTo(X(tp)+6, hy2+6); g.lineTo(X(t0+0.12)+6, SH); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(X(t0), SH); g.lineTo(X(tp), hy2); g.lineTo(X(t0+0.12), SH); g.closePath(); g.fill(); g.strokeStyle = '#000'; g.lineWidth = SH*0.012; g.stroke(); }
      g.fillStyle = P2; g.beginPath(); g.moveTo(X(0.98), SH*0.1); g.lineTo(X(0.6), SH*0.5); g.lineTo(X(0.98), SH*0.4); g.fill(); });
    hoodBand(function(){ g.fillStyle = P2; g.beginPath(); g.moveTo(W, 0.36*H); g.lineTo(hood0t*W, 0.5*H); g.lineTo(W, 0.64*H); g.fill(); });
  } else if (lv===11){ // gradient fade with halftone
    var gr = g.createLinearGradient(0,0,W,0); gr.addColorStop(0, P2); gr.addColorStop(0.45, P2); gr.addColorStop(0.75, P); gr.addColorStop(1, P); g.fillStyle = gr; g.fillRect(0,0,W,H*0.95);
    g.fillStyle = P2; for (var x=0.45*W; x<0.8*W; x+=H*0.018) for (var y=0; y<H*0.95; y+=H*0.018){ var k = 1-(x-0.45*W)/(0.35*W); circle(x + ((y/(H*0.018))%2)*H*0.009, y, H*0.0085*k, P2); }
  } else if (lv===12){ // paint splash
    sides(function(g,X){ var cx = X(0.8), cy = SH*0.45; g.fillStyle = P2; g.beginPath();
      for (var k=0;k<=36;k++){ var a = k/36*Math.PI*2, rad = SH*(0.42 + 0.2*Math.sin(a*5+1) + 0.12*R()); var px = cx + Math.cos(a)*rad*2.6, py = cy + Math.sin(a)*rad; if (k) g.lineTo(px,py); else g.moveTo(px,py); } g.fill();
      for (var d=0; d<10; d++){ var dx = X(0.62+R()*0.33), dl = SH*(0.25+R()*0.45); g.fillRect(dx-SH*0.02, cy, SH*0.04, dl); circle(dx, cy+dl, SH*0.03, P2); }
      for (var k2=0;k2<26;k2++){ circle(X(0.55+R()*0.45), SH*R(), SH*(0.01+R()*0.04), P2); } });
  } else if (lv===13){ // checker fade
    sides(function(g,X){ var sq = SH*0.14; for (var t=0.02;t<0.55;t+=sq/W){ var col = Math.round((t-0.02)*W/sq); for (var y=0;y<SH;y+=sq){ if ((col + Math.round(y/sq))%2===0 && R() < 1.25 - t*2.2){ g.fillStyle = P2; g.fillRect(X(t)-(X(t+sq/W)<X(t)?sq:0), y, sq, sq); } } } });
    topBand(function(){ var sq = 0.035*H; for (var x=0;x<W*0.3;x+=sq) for (var y=0.31*H;y<0.69*H;y+=sq) if ((Math.round(x/sq)+Math.round(y/sq))%2 && R() < 1.2 - x/(W*0.3)){ g.fillStyle = P2; g.fillRect(x,y,sq,sq); } });
  } else if (lv===14){ // tiger
    function stripe(x0, y0, len2, ang, wid){ g.save(); g.translate(x0, y0); g.rotate(ang); g.beginPath(); g.moveTo(0, -wid/2); g.quadraticCurveTo(len2*0.5, -wid*0.9, len2, 0); g.quadraticCurveTo(len2*0.5, wid*0.6, 0, wid/2); g.fill(); g.restore(); }
    g.fillStyle = P2;
    sides(function(g,X){ for (var k=0;k<15;k++){ var x0 = X(0.06 + k*0.063); stripe(x0, 0, SH*(0.45+R()*0.35), Math.PI/2 + (R()-0.5)*0.5, SH*0.09); stripe(x0 + SH*0.15, SH, SH*(0.3+R()*0.3), -Math.PI/2 + (R()-0.5)*0.5, SH*0.07); } });
    topBand(function(){ for (var k=0;k<22;k++){ var x0 = k/22*W; stripe(x0, 0.31*H, 0.13*H, Math.PI/2+(R()-0.5)*0.4, 0.02*H); stripe(x0+0.01*W, 0.69*H, 0.13*H, -Math.PI/2+(R()-0.5)*0.4, 0.02*H); } });
  } else if (lv===15){ // digital camo
    var cols = [P2, P3, shade(P,-0.3), shade(P,0.2)], px = H*0.016;
    for (var x=0;x<W;x+=px) for (var y=0;y<H*0.95;y+=px){ var n = Math.sin(x*0.011+Math.sin(y*0.019)*2.2)+Math.sin(y*0.015+x*0.004)+0.5*Math.sin(x*0.05+y*0.03); if (n>0.35){ g.fillStyle = cols[(Math.floor(n*4)+Math.floor(x/px/9)+Math.floor(y/px/7))%4]; g.fillRect(x,y,px,px); } }
  } else if (lv===16){ // sprayed camo
    var cc2 = [P2, P3, shade(P,-0.35)];
    for (var k=0;k<160;k++){ var x = R()*W, y = R()*H*0.95, r0 = H*(0.02+R()*0.05); g.fillStyle = cc2[k%3]; g.beginPath(); for (var q=0;q<=12;q++){ var a = q/12*Math.PI*2, rd = r0*(0.7+R()*0.6); var px2 = x+Math.cos(a)*rd*1.6, py2 = y+Math.sin(a)*rd; if (q) g.lineTo(px2,py2); else g.moveTo(px2,py2); } g.fill(); }
  } else if (lv===17){ // neon night
    sides(function(g,X){
      var sx = X(0.22); var sg = g.createLinearGradient(0, SH*0.02, 0, SH*0.6); sg.addColorStop(0,'#ffd23f'); sg.addColorStop(1,'#ff2d95');
      g.fillStyle = sg; g.beginPath(); g.arc(sx, SH*0.6, SH*0.45, Math.PI, 0); g.fill();
      g.fillStyle = '#140b2e'; for (var k=0;k<5;k++) g.fillRect(sx-SH*0.5, SH*(0.33+k*0.055), SH, SH*0.01*(k+1));
      g.strokeStyle = '#ff2d95'; g.lineWidth = 2; g.shadowColor='#ff2d95'; g.shadowBlur = 8;
      for (var y=SH*0.62;y<SH;y+=SH*0.075){ g.beginPath(); g.moveTo(0,y); g.lineTo(W,y); g.stroke(); }
      for (var x=0;x<W;x+=SH*0.28){ g.beginPath(); g.moveTo(x, SH*0.6); g.lineTo(x + (x-W/2)*0.12, SH); g.stroke(); }
      g.shadowColor='#38e1ff'; label('MIDNIGHT', X(0.64), SH*0.34, SH*0.2, '#38e1ff', {skew:true}); g.shadowBlur = 0; });
    topBand(function(){ g.strokeStyle='#ff2d95'; g.lineWidth=2; g.beginPath(); g.moveTo(0,0.42*H); g.lineTo(W,0.42*H); g.moveTo(0,0.58*H); g.lineTo(W,0.58*H); g.stroke(); });
  } else if (lv===18){ // bubblegum bot
    var teal = '#3be3d0', pk = '#ff4fa3', ink = '#2a1840';
    sides(function(g,X){
      g.fillStyle = teal; g.beginPath(); g.moveTo(0, SH*0.7); g.bezierCurveTo(W*0.3, SH*0.55, W*0.6, SH*0.9, W, SH*0.66); g.lineTo(W, SH); g.lineTo(0, SH); g.fill();
      for (var i=0;i<18;i++){ var t = R(), y = SH*(0.1+R()*0.5), r = SH*(0.025+R()*0.07); circle(X(t), y, r, 'rgba(255,255,255,.55)'); circle(X(t)-r*0.3, y-r*0.3, r*0.25, '#fff'); }
      var x = X(doorMid), hy = SH*0.45, hw = SH*0.36;
      g.fillStyle = '#fff'; rr(x-hw, hy-hw*0.75, hw*2, hw*1.5, hw*0.35); g.fill(); g.lineWidth = SH*0.025; g.strokeStyle = ink; g.stroke();
      circle(x-hw*0.42, hy-hw*0.05, hw*0.2, ink); circle(x+hw*0.42, hy-hw*0.05, hw*0.2, ink); circle(x-hw*0.47, hy-hw*0.13, hw*0.07, '#fff'); circle(x+hw*0.37, hy-hw*0.13, hw*0.07, '#fff');
      circle(x-hw*0.7, hy+hw*0.3, hw*0.12, '#ffb7c5'); circle(x+hw*0.7, hy+hw*0.3, hw*0.12, '#ffb7c5');
      g.beginPath(); g.arc(x, hy+hw*0.22, hw*0.2, 0.2, Math.PI-0.2); g.stroke(); g.beginPath(); g.moveTo(x, hy-hw*0.75); g.lineTo(x, hy-hw*1.05); g.stroke(); circle(x, hy-hw*1.12, hw*0.12, pk);
      label('BUBBLEGUM', X(rT+0.05), SH*0.3, SH*0.22, '#fff', {stroke:ink, sw:0.18}); label('BOT', X(rT+0.05), SH*0.58, SH*0.3, teal, {stroke:ink, sw:0.18});
      label('ガム', X(fT), SH*0.35, SH*0.26, pk, {stroke:'#fff', sw:0.14});
    });
    topBand(function(){ g.fillStyle = teal; g.fillRect(0, 0.47*H, W, 0.06*H); for (var i=0;i<16;i++) circle(R()*W, 0.33*H+R()*0.34*H, H*(0.01+R()*0.025), 'rgba(255,255,255,.6)'); });
    roofBand(function(){ g.fillStyle = teal; g.fillRect(0, 0.968*H, W, 0.014*H); });
  } else if (lv===19){ // sakura
    sides(function(g,X){
      g.strokeStyle = '#2b1d16'; g.lineCap='round';
      function branch(x,y,a,l,w,dep){ if (dep>4 || l<SH*0.06) return; var x2 = x+Math.cos(a)*l, y2 = y+Math.sin(a)*l; g.lineWidth = w; g.beginPath(); g.moveTo(x,y); g.lineTo(x2,y2); g.stroke();
        if (dep>1) for (var k=0;k<3;k++){ var ang = R()*7, rr2 = SH*0.03; for (var p=0;p<5;p++){ var pa = p/5*Math.PI*2+ang; circle(x2+Math.cos(pa)*rr2*0.7, y2+Math.sin(pa)*rr2*0.7, rr2*0.55, R()<0.5?'#ffc0d0':'#ffe4ec'); } circle(x2, y2, rr2*0.25, '#e0457b'); x2 += (R()-0.5)*SH*0.15; y2 += (R()-0.5)*SH*0.1; }
        branch(x2,y2,a-0.4-R()*0.3,l*0.72,w*0.65,dep+1); branch(x2,y2,a+0.3+R()*0.3,l*0.62,w*0.6,dep+1); }
      var dirS = X(1) > X(0) ? 1 : -1; branch(X(0.03), SH*1.0, -Math.PI/2 + dirS*0.8, SH*0.6, SH*0.07, 0); branch(X(0.97), SH*0.05, Math.PI/2 + dirS*0.9, SH*0.5, SH*0.05, 1);
      for (var i=0;i<70;i++){ var px3 = X(0.1+R()*0.85), py3 = SH*R(); g.save(); g.translate(px3,py3); g.rotate(R()*7); g.fillStyle = R()<0.6?'#ffc0d0':'#ffe4ec'; g.beginPath(); g.ellipse(0,0,SH*0.025,SH*0.012,0,0,7); g.fill(); g.restore(); }
    });
  } else if (lv===20){ // great wave
    sides(function(g,X){
      var wg = g.createLinearGradient(0, SH*0.4, 0, SH); wg.addColorStop(0,'#1f5fbf'); wg.addColorStop(1,'#0c2a6b'); g.fillStyle = wg;
      g.beginPath(); g.moveTo(0, SH); for (var x=0;x<=W;x+=SH*0.1){ g.lineTo(x, SH*(0.55 + 0.08*Math.sin(x/SH*1.7))); } g.lineTo(W, SH); g.fill();
      for (var x2=SH*0.3; x2<W; x2+=SH*0.85){ var cy = SH*(0.55 + 0.08*Math.sin(x2/SH*1.7));
        g.fillStyle = '#1f5fbf'; g.beginPath(); g.arc(x2, cy, SH*0.3, Math.PI*1.05, Math.PI*2.05); g.fill();
        g.strokeStyle = '#f4f2ee'; g.lineWidth = SH*0.03; g.beginPath(); g.arc(x2, cy, SH*0.3, Math.PI*1.1, Math.PI*1.95); g.stroke();
        g.strokeStyle = '#9fc7ff'; g.lineWidth = SH*0.015; g.beginPath(); g.arc(x2, cy, SH*0.2, Math.PI*1.15, Math.PI*1.9); g.stroke();
        for (var f=0; f<6; f++){ circle(x2 + SH*0.25 + Math.cos(-0.6+f*0.22)*SH*0.08, cy - SH*0.27 + Math.sin(f)*SH*0.02, SH*0.022, '#f4f2ee'); } }
    });
  } else if (lv===21){ // hot rod flames
    sides(function(g,X){
      var fl = [['#ffd23f',0.5],['#ff7a00',0.78],['#d8263a',1]].reverse();
      fl.forEach(function(f, idx){ g.fillStyle = f[0]; g.beginPath(); g.moveTo(X(0.99), SH*0.1); var tips = 6, L2 = 0.55*f[1];
        for (var i=0;i<tips;i++){ var t1 = 0.99 - (i+0.5)/tips*L2, t2 = 0.99 - (i+1)/tips*L2, ty = SH*(0.25 + (i%2)*0.3); g.bezierCurveTo(X(t1+0.02), SH*0.0+ty*0.4, X(t1-0.04), ty-SH*0.1, X(t2), ty); g.bezierCurveTo(X(t2+0.03), ty+SH*0.05, X(t2+0.03), ty+SH*0.15, X(t2+0.02), ty+SH*0.2); }
        g.lineTo(X(0.99-L2*0.9), SH*0.95); g.lineTo(X(0.99), SH*0.95); g.closePath(); g.fill(); g.lineJoin = 'round'; g.lineWidth = idx===0 ? SH*0.028 : SH*0.012; g.strokeStyle = '#111'; g.stroke(); });
    });
    hoodBand(function(){ [['#d8263a',1],['#ffd23f',0.6]].forEach(function(f){ g.fillStyle=f[0]; g.beginPath(); g.moveTo(W, 0.36*H); for (var i=0;i<6;i++){ var x = W - (i+1)*W*0.035*f[1]; g.quadraticCurveTo(x+W*0.02, 0.5*H + (i%2?-1:1)*0.1*H, x, 0.5*H); } g.lineTo(W, 0.64*H); g.fill(); }); });
  } else if (lv===22){ // rally club
    sides(function(g,X){
      g.fillStyle = P2; g.fillRect(0, SH*0.5, W, SH*0.08);
      var mud = ['rgba(92,64,40,.85)','rgba(120,88,58,.7)'];
      for (var k=0;k<220;k++){ var t = R(), y = SH*(0.65 + Math.pow(R(),0.6)*0.35), r = SH*(0.005+R()*0.035); circle(X(t), y, r, mud[k%2]); }
      g.fillStyle = '#fff'; rr(X(doorMid)-SH*0.42, SH*0.12, SH*0.84, SH*0.32, SH*0.04); g.fill(); g.lineWidth = SH*0.015; g.strokeStyle = '#111'; g.stroke();
      label(String(cfg.number), X(doorMid), SH*0.29, SH*0.26, '#111'); label('KAIDO RALLY', X(fT), SH*0.3, SH*0.15, '#fff', {w:'700', fam:'"Chakra Petch", Arial', stroke:'#111', sw:0.2});
      sponsor(5, X(rT), SH*0.32, SH*0.22);
    });
    hoodRot(function(){ g.fillStyle = '#fff'; rr(-0.09*H, -0.05*H, 0.18*H, 0.1*H, 0.01*H); g.fill(); label(String(cfg.number), 0, 0.003*H, 0.08*H, '#111'); });
  } else if (lv===23){ // patrol
    sides(function(g,X){ g.fillStyle = '#111'; g.fillRect(0, 0, W, SH); g.fillStyle = '#f4f2ee'; var d0 = X(dt0+0.01), d1 = X(dt0-dLen-0.01); g.fillRect(Math.min(d0,d1), 0, Math.abs(d1-d0), SH);
      label('PATROL', X(doorMid), SH*0.4, SH*0.15, '#111'); g.fillStyle = '#d8263a'; g.fillRect(Math.min(d0,d1), SH*0.62, Math.abs(d1-d0), SH*0.06); label('KAIDO PREFECTURE', X(doorMid), SH*0.8, SH*0.07, '#111', {w:'700', fam:'"Chakra Petch", Arial'}); });
    topBand(function(){ g.fillStyle = '#111'; g.fillRect(0, 0.31*H, W, 0.38*H); });
  }


  if (lv===24){ // claw marks
    sides(function(g,X){ for (var k=0;k<3;k++){ var x0 = X(zD1) + (X(zD0)-X(zD1))*(0.1+k*0.22), x1 = x0 + (X(zD0)-X(zD1))*0.5; g.fillStyle = '#0a0a0a'; g.beginPath(); g.moveTo(x0, SH*0.05); g.quadraticCurveTo((x0+x1)/2 + SH*0.05, SH*0.45, x1, SH*0.95); g.lineTo(x1 - SH*0.12, SH*0.9); g.quadraticCurveTo((x0+x1)/2 - SH*0.08, SH*0.45, x0 - SH*0.04, SH*0.1); g.closePath(); g.fill();
        g.strokeStyle = P2; g.lineWidth = SH*0.02; g.stroke(); }
      label('鬼', X(fT), SH*0.45, SH*0.5, P2, {fam:'"Dela Gothic One", serif', stroke:'#000', sw:0.08}); });
    hoodBand(function(){ g.fillStyle = '#0a0a0a'; for (var k=0;k<3;k++){ var y0 = (0.38 + k*0.09)*H; g.beginPath(); g.moveTo(W, y0); g.lineTo(hood0t*W, y0 + 0.05*H); g.lineTo(hood0t*W, y0 + 0.08*H); g.lineTo(W, y0+0.04*H); g.fill(); } });
  } else if (lv===25){ // blackout
    g.fillStyle = '#0b0b0c'; g.fillRect(0, 0, W, H*0.95);
    sides(function(g,X){ g.fillStyle = P2; g.fillRect(0, SH*0.06, W, SH*0.018); g.fillRect(0, SH*0.9, W, SH*0.012);
      label('STEALTH', X(rT+0.02), SH*0.5, SH*0.17, 'rgba(0,0,0,0)', {stroke:P2, sw:0.06}); label(String(cfg.number), X(fT), SH*0.5, SH*0.3, P2, {skew:true}); });
    roofBand(function(){ g.fillStyle = P2; g.fillRect(0, 0.974*H, W, 0.004*H); });
  } else if (lv===26){ // carbon strike
    sides(function(g,X){ g.fillStyle = carbonPattern(g); g.beginPath(); g.moveTo(0, SH*0.55); g.lineTo(X(zD1)<X(zD0)? 0 : W, SH*0.55); g.lineTo(W, SH); g.lineTo(0, SH); g.fill();
      g.fillStyle = carbonPattern(g); g.beginPath(); g.moveTo(X(nose), SH*0.2); g.lineTo(X(zD1), SH*0.55); g.lineTo(X(nose), SH*0.55); g.fill();
      g.strokeStyle = P2; g.lineWidth = SH*0.03; g.shadowColor = P2; g.shadowBlur = 10; g.beginPath(); g.moveTo(0, SH*0.55); g.lineTo(W, SH*0.55); g.moveTo(X(nose), SH*0.2); g.lineTo(X(zD1), SH*0.55); g.stroke(); g.shadowBlur = 0; });
    hoodBand(function(){ g.fillStyle = carbonPattern(g); g.fillRect(0,0,W,H); });
    roofBand(function(){ g.fillStyle = carbonPattern(g); g.fillRect(0,0,W,H); });
  } else if (lv===27){ signature(def.id); }

  function signature(id){
    var col = { kitsune:['#f4f2ee','#ff6a13','#d8263a'], shiden:['#1d0f33','#b388ff','#ffffff'], ryu:['#0c0c0e','#1fa34a','#d4af37'], kei:['#f4efe0','#2f8f3a','#d8263a'],
      hayate:['#f4f4f0','#111111','#d8263a'], raijin:['#0c2a6b','#ffd23f','#ffffff'], tora:['#ff6a13','#111111','#ffffff'], kaminari:['#f5c400','#111111','#ffffff'],
      oni:['#8c0f1f','#111111','#ffd23f'], hayabusa:['#f2f2f2','#3a4a6b','#9fb6d8'], tengu:['#2e3440','#d8263a','#111111'] }[id] || [P,P2,P3];
    var B0 = col[0], C1 = col[1], C2 = col[2];
    g.fillStyle = B0; g.fillRect(0, 0, W, H*0.95);
    var KJ = { kitsune:'狐', shiden:'紫電', ryu:'龍', kei:'八百屋', hayate:'峠', raijin:'雷神', tora:'虎', kaminari:'雷', oni:'鬼', hayabusa:'隼', tengu:'天狗' }[id] || '峠';
    sides(function(g,X){
      if (id==='kitsune'){ for (var k=0;k<9;k++){ var y0 = SH*(0.08+k*0.1), xs = X(doorMid), xe = X(tail+0.01); g.fillStyle = k%2 ? C1 : C2; g.beginPath(); g.moveTo(xs, y0); g.bezierCurveTo(xs+(xe-xs)*0.4, y0-SH*0.35, xs+(xe-xs)*0.7, y0+SH*0.25, xe, y0-SH*0.08); g.bezierCurveTo(xs+(xe-xs)*0.7, y0+SH*0.38, xs+(xe-xs)*0.4, y0+SH*0.08, xs, y0+SH*0.1); g.fill(); g.strokeStyle='#111'; g.lineWidth=SH*0.012; g.stroke(); circle(xe, y0-SH*0.06, SH*0.035, '#fff'); } }
      else if (id==='shiden' || id==='raijin' || id==='kaminari'){ var bolts = id==='kaminari' ? 1 : 3; for (var k=0;k<bolts;k++){ var y = SH*(0.25 + k*0.25), x0 = X(nose), x1 = X(tail+0.02), seg = 9; g.fillStyle = C1; g.strokeStyle = id==='kaminari' ? '#000' : C2; g.lineWidth = SH*0.015; g.beginPath(); g.moveTo(x0, y-SH*0.06);
          for (var q=1;q<=seg;q++){ var xx = x0 + (x1-x0)*q/seg; g.lineTo(xx, y + (q%2?1:-1)*SH*(id==='kaminari'?0.2:0.1) - SH*0.06); } for (var q2=seg;q2>=0;q2--){ var xx2 = x0 + (x1-x0)*q2/seg; g.lineTo(xx2, y + (q2%2?1:-1)*SH*(id==='kaminari'?0.2:0.1) + SH*(id==='kaminari'?0.08:0.03)); } g.closePath(); g.fill(); g.stroke(); }
        if (id==='raijin'){ var cx = X(doorMid), cy = SH*0.5, rr3 = SH*0.32; circle(cx, cy, rr3, C2); for (var tq=0;tq<3;tq++){ var a = tq/3*Math.PI*2; g.fillStyle = B0; g.beginPath(); g.arc(cx+Math.cos(a)*rr3*0.45, cy+Math.sin(a)*rr3*0.45, rr3*0.35, a, a+Math.PI*1.3); g.quadraticCurveTo(cx, cy, cx+Math.cos(a)*rr3*0.45, cy+Math.sin(a)*rr3*0.45); g.fill(); } } }
      else if (id==='ryu'){ g.lineCap='round'; for (var pass=0; pass<2; pass++){ g.strokeStyle = pass ? C1 : C2; g.lineWidth = pass ? SH*0.16 : SH*0.21; g.beginPath(); for (var t=0.02;t<=0.97;t+=0.01){ var yy = SH*(0.5 + 0.28*Math.sin(t*16)); if (t===0.02) g.moveTo(X(t), yy); else g.lineTo(X(t), yy); } g.stroke(); }
        g.fillStyle = C2; for (var t2=0.04;t2<0.95;t2+=0.025){ var y3 = SH*(0.5 + 0.28*Math.sin(t2*16)); g.beginPath(); g.arc(X(t2), y3, SH*0.035, 0, 7); g.fill(); } }
      else if (id==='kei'){ g.fillStyle = C1; g.fillRect(0, SH*0.62, W, SH); g.fillStyle = C2; g.fillRect(0, SH*0.58, W, SH*0.04);
        var cx2 = X((tail+zD0)/2), cy2 = SH*0.35; g.fillStyle = '#fff'; rr(cx2 - SH*0.55, cy2 - SH*0.22, SH*1.1, SH*0.44, SH*0.06); g.fill(); g.strokeStyle = C1; g.lineWidth = SH*0.02; g.stroke();
        label('八百屋', cx2, cy2 - SH*0.04, SH*0.22, C1, {fam:'"Dela Gothic One", sans-serif'}); label('FRESH VEGGIES', cx2, cy2 + SH*0.14, SH*0.08, C2, {w:'700', fam:'"Chakra Petch", Arial'});
        [[0.62,'#d8263a'],[0.7,'#ff8a00'],[0.78,'#7cc243']].forEach(function(v){ if (v[0] < zD1) { circle(X(v[0]), SH*0.36, SH*0.09, v[1]); g.fillStyle = '#2f8f3a'; g.fillRect(X(v[0])-SH*0.01, SH*0.22, SH*0.02, SH*0.06); } }); }
      else if (id==='hayate'){ g.fillStyle = C1; g.fillRect(0, SH*0.58, W, SH); g.fillStyle = C2; g.fillRect(0, SH*0.54, W, SH*0.03); label('TOUGE KING', X(rT+0.03), SH*0.32, SH*0.13, C1, {skew:true}); label('86', X(doorMid), SH*0.33, SH*0.32, C2, {skew:true, stroke:'#000', sw:0.08}); }
      else if (id==='tora'){ g.fillStyle = C1; for (var k=0;k<20;k++){ var x0 = X(0.03 + k*0.048), w2 = SH*(0.04+R()*0.05); g.beginPath(); g.moveTo(x0, 0); g.lineTo(x0+w2*2, SH*0.25); g.lineTo(x0+w2*0.6, SH*0.38); g.lineTo(x0+w2*2.4, SH*0.62); g.lineTo(x0-w2*0.4, SH*0.45); g.lineTo(x0+w2*0.8, SH*0.22); g.closePath(); g.fill(); }
        for (var k3=0;k3<3;k3++){ g.fillStyle = '#fff'; g.save(); g.translate(X(fT) + k3*SH*0.12, SH*0.55); g.rotate(-0.5); g.fillRect(-SH*0.02, -SH*0.25, SH*0.04, SH*0.5); g.restore(); } }
      else if (id==='oni'){ var ox = X(doorMid), oy = SH*0.58, ms = SH*0.34;
        g.fillStyle = '#e8dcc0'; g.strokeStyle = '#000'; g.lineWidth = SH*0.012; [-1,1].forEach(function(hs){ g.beginPath(); g.moveTo(ox+hs*ms*0.45, oy-ms*0.55); g.quadraticCurveTo(ox+hs*ms*0.95, oy-ms*1.1, ox+hs*ms*0.7, oy-ms*1.55); g.quadraticCurveTo(ox+hs*ms*0.55, oy-ms*1.0, ox+hs*ms*0.15, oy-ms*0.65); g.closePath(); g.fill(); g.stroke(); });
        g.fillStyle = C1; g.beginPath(); g.moveTo(ox-ms, oy-ms*0.5); g.quadraticCurveTo(ox, oy-ms*0.9, ox+ms, oy-ms*0.5); g.quadraticCurveTo(ox+ms*1.05, oy+ms*0.4, ox, oy+ms*0.85); g.quadraticCurveTo(ox-ms*1.05, oy+ms*0.4, ox-ms, oy-ms*0.5); g.fill(); g.strokeStyle = C2; g.lineWidth = SH*0.015; g.stroke();
        g.fillStyle = C2; [-1,1].forEach(function(hs){ g.beginPath(); g.moveTo(ox+hs*ms*0.7, oy-ms*0.25); g.lineTo(ox+hs*ms*0.12, oy-ms*0.05); g.lineTo(ox+hs*ms*0.6, oy+ms*0.05); g.closePath(); g.fill(); });
        g.fillStyle = '#d8263a'; g.beginPath(); g.moveTo(ox-ms*0.5, oy+ms*0.35); g.quadraticCurveTo(ox, oy+ms*0.55, ox+ms*0.5, oy+ms*0.35); g.lineTo(ox+ms*0.4, oy+ms*0.55); g.quadraticCurveTo(ox, oy+ms*0.7, ox-ms*0.4, oy+ms*0.55); g.fill();
        g.fillStyle = '#fff'; [-0.32,0.32].forEach(function(fx){ g.beginPath(); g.moveTo(ox+fx*ms-ms*0.06, oy+ms*0.38); g.lineTo(ox+fx*ms+ms*0.06, oy+ms*0.38); g.lineTo(ox+fx*ms, oy+ms*0.6); g.fill(); });
        g.fillStyle = C1; g.beginPath(); g.moveTo(X(nose), SH*0.85); g.lineTo(X(zD0), SH*0.95); g.lineTo(X(tail), SH*0.7); g.lineTo(X(tail), SH); g.lineTo(X(nose), SH); g.fill(); }
      else if (id==='hayabusa'){ var dirF = X(1)>X(0)?-1:1; for (var row=0; row<4; row++){ for (var k=0;k<12;k++){ var t = tail + 0.02 + k*0.045 + row*0.015, y = SH*(0.3 + row*0.18); if (t > zD1) continue; g.fillStyle = (k+row)%3 ? C1 : C2; g.beginPath(); g.ellipse(X(t), y, SH*0.2, SH*0.07, dirF*0.3, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = SH*0.01; g.stroke(); } } }
      else if (id==='tengu'){ var tx = X(doorMid), ty2 = SH*0.48; g.fillStyle = C1; g.beginPath(); g.ellipse(tx, ty2, SH*0.3, SH*0.36, 0, 0, 7); g.fill(); g.fillStyle = C1; g.beginPath(); var dirN = X(1) > X(0) ? 1 : -1; g.moveTo(tx, ty2); g.lineTo(tx + dirN*SH*0.75, ty2 + SH*0.08); g.lineTo(tx, ty2 + SH*0.14); g.fill();
        g.fillStyle = '#111'; g.beginPath(); g.moveTo(tx-SH*0.2, ty2-SH*0.12); g.lineTo(tx-SH*0.02, ty2-SH*0.06); g.lineTo(tx-SH*0.2, ty2-SH*0.02); g.fill(); g.beginPath(); g.moveTo(tx+SH*0.2, ty2-SH*0.12); g.lineTo(tx+SH*0.02, ty2-SH*0.06); g.lineTo(tx+SH*0.2, ty2-SH*0.02); g.fill();
        for (var k=0;k<10;k++){ g.fillStyle = '#111'; g.beginPath(); g.ellipse(X(0.05+k*0.04), SH*(0.8 - (k%2)*0.1), SH*0.15, SH*0.04, -0.5, 0, 7); g.fill(); } }
      label(KJ, X(id==='kei' ? fT : rT+0.02), SH*(id==='kei'?0.4:0.32), SH*(KJ.length>1?0.22:0.36), id==='kei' ? C2 : C2, {fam:'"Dela Gothic One", serif', stroke: id==='hayabusa'||id==='kitsune'||id==='kei'||id==='hayate' ? '#111' : '#000', sw:0.07});
    });
    topBand(function(){ g.fillStyle = C1; g.fillRect(0, 0.47*H, W, 0.06*H); g.fillStyle = C2; g.fillRect(0, 0.455*H, W, 0.012*H); g.fillRect(0, 0.533*H, W, 0.012*H); });
    roofBand(function(){ g.fillStyle = C1; g.fillRect(0, 0.967*H, W, 0.014*H); });
    hoodRot(function(){ label(KJ, 0, 0, 0.12*H, C2, {fam:'"Dela Gothic One", serif', stroke:'#000', sw:0.07}); });
  }

  // hood
  var hood0 = (b.c1+0.05)*W, hood1 = 0.982*W;
  if (cfg.hood>=2){ g.save(); g.beginPath(); g.rect(hood0, 0.335*H, hood1-hood0, 0.33*H); g.clip(); g.fillStyle = carbonPattern(g); g.fillRect(0,0,W,H); g.restore(); }
  if (cfg.hood===1 || cfg.hood===3){ g.fillStyle = '#0b0b0c'; for (var v=0;v<2;v++) for (var s2=0;s2<6;s2++){ var x = hood0 + (hood1-hood0)*(0.25+s2*0.05); g.fillRect(x, H*(v?0.56:0.39), (hood1-hood0)*0.028, H*0.05); } }
  // seams on hood and boot lid
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2;
  if (b.style!=='truck'){ g.strokeRect(hood0, 0.345*H, hood1-hood0-W*0.006, 0.31*H); g.strokeRect(0.02*W, 0.35*H, (b.c0-0.035)*W, 0.3*H); }
  // interior visible through the glass
  var ic = KD.INTERIOR[cfg.interior||0][1];
  g.fillStyle = b.style==='roadster' ? ic : '#0d0d0f'; g.fillRect((b.c0+0.008)*W, 0.335*H, (b.c1-b.c0-0.016)*W, 0.33*H);
  // roof
  if (cfg.roof===1){ g.save(); g.beginPath(); g.rect(b.rr*W, 0.95*H, (b.rf-b.rr)*W, 0.05*H); g.clip(); g.fillStyle = carbonPattern(g); g.fillRect(0,0,W,H); g.restore(); }
  if (cfg.roof===2){ g.fillStyle = '#0b0b0c'; g.fillRect(b.rr*W, 0.95*H, (b.rf-b.rr)*W, 0.05*H); }
  // door seams, handles, markers, fuel cap
  sides(function(g,X,side){
    g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = Math.max(1.5, ppm*0.004);
    var cuts = [dt0, dt0-dLen]; if (b.style==='sedan') cuts.push(dt0-dLen-0.85/len);
    if (b.style==='truck') cuts = [0.97, b.c0+0.03];
    cuts.forEach(function(t){ g.beginPath(); g.moveTo(X(t), SH*0.02); g.lineTo(X(t), SH*0.93); g.stroke(); });
    g.beginPath(); g.moveTo(X(cuts[0]), SH*0.93); g.lineTo(X(cuts[cuts.length-1]), SH*0.93); g.stroke();
    for (var d=0; d<cuts.length-1; d++){ var hx = X(cuts[d+1] + 0.09/len*1.4); g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(hx - ppm*0.06, SH*0.2, ppm*0.12, SH*0.05); }
    g.fillStyle = '#ff8a00'; g.fillRect(X(0.93) - ppm*0.04, SH*0.38, ppm*0.08, SH*0.04);
    if (side==='R' && b.style!=='truck'){ g.strokeStyle='rgba(0,0,0,.4)'; g.beginPath(); g.arc(X(0.17), SH*0.28, ppm*0.08, 0, 7); g.stroke(); }
  });
  if (b.style==='truck'){
    var cw = Math.round(b.c0*W), sh0 = Math.round(0.12*SH);
    g.drawImage(cv, 0, Math.round(0.69*H), cw, sh0, 0, 0, cw, Math.round(0.03*H));
    g.drawImage(cv, 0, Math.round(0.31*H) - sh0, cw, sh0, 0, Math.round(0.03*H), cw, Math.round(0.03*H));
  }
  var t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.anisotropy = 8;
  return t;
}
function shade(hex, k){ var c = new T.Color(hex); c.convertLinearToSRGB(); var r=c.r,gg=c.g,bb=c.b; if (k>0){ r+= (1-r)*k; gg+=(1-gg)*k; bb+=(1-bb)*k; } else { r*=1+k; gg*=1+k; bb*=1+k; } return 'rgb('+(r*255|0)+','+(gg*255|0)+','+(bb*255|0)+')'; }
KD.paintTexture = paintTexture;

function plateTex(cfg, front){
  return canvasTex(256,128,function(g){
    g.fillStyle='#f6f6f0'; g.fillRect(0,0,256,128); g.strokeStyle='#1b6b3a'; g.lineWidth=6; g.strokeRect(5,5,246,118);
    g.fillStyle='#1b6b3a'; g.textAlign='center'; g.font='600 30px "Chakra Petch", Arial'; g.fillText('KAIDO '+(300+cfg.number), 128, 42);
    g.font='bold 58px "Chakra Petch", Arial'; var n = ('0'+cfg.number).slice(-2); g.fillText(n+'-'+n, 140, 105);
    g.font='600 30px "Chakra Petch", Arial'; g.fillText('D', 34, 100);
  });
}

// ---------- wheels ----------
function rimShape(style, R){
  var sh = new T.Shape(); sh.absarc(0,0,R,0,Math.PI*2,false);
  function sector(a0i,a1i,a0o,a1o,ri,ro){ var p = new T.Path(); p.moveTo(ri*Math.cos(a0i), ri*Math.sin(a0i)); p.absarc(0,0,ri,a0i,a1i,false); p.lineTo(ro*Math.cos(a1o), ro*Math.sin(a1o)); p.absarc(0,0,ro,a1o,a0o,true); p.lineTo(ri*Math.cos(a0i), ri*Math.sin(a0i)); sh.holes.push(p); }
  function spokes(n, hi, ho, ri, ro, off){ for (var i=0;i<n;i++){ var a = i/n*Math.PI*2 + (off||0), b = (i+1)/n*Math.PI*2 + (off||0); sector(a+hi, b-hi, a+ho, b-ho, ri*R, ro*R); } }
  if (style===0) spokes(5, 0.3, 0.12, 0.3, 0.88);
  else if (style===1){ spokes(16, 0.06, 0.045, 0.3, 0.58); spokes(16, 0.055, 0.035, 0.62, 0.9, Math.PI/16); }
  else if (style===2) spokes(8, 0.14, 0.08, 0.3, 0.88);
  else if (style===3){ for (var i=0;i<14;i++){ var a = i/14*Math.PI*2; sector(a, a+0.12, a+0.3, a+0.4, R*0.42, R*0.88); } }
  else if (style===4) spokes(6, 0.26, 0.12, 0.3, 0.88);
  else if (style===5){ for (var k=0;k<8;k++){ var a2 = k/8*Math.PI*2, p = new T.Path(); p.absarc(Math.cos(a2)*R*0.56, Math.sin(a2)*R*0.56, R*0.08, 0, Math.PI*2, true); sh.holes.push(p); } }
  else if (style===6){ spokes(5, 0.3, 0.3, 0.3, 0.88); for (var y=0;y<5;y++){ var c = y/5*Math.PI*2; sector(c-0.07, c+0.07, c-0.15, c+0.15, R*0.6, R*0.86); } }
  else if (style===7) spokes(10, 0.15, 0.07, 0.3, 0.88);
  else spokes(7, 0.2, 0.09, 0.3, 0.88);
  return sh;
}
function tireTex(white){
  return canvasTex(512,128,function(g,w,h){
    g.fillStyle='#161616'; g.fillRect(0,0,w,h);
    g.fillStyle='#0c0c0c'; for (var x=0;x<w;x+=10){ g.save(); g.translate(x, h*0.5); g.rotate(0.5); g.fillRect(-1, -h*0.13, 3, h*0.26); g.restore(); }
    g.fillStyle='#090909'; g.fillRect(0, h*0.44, w, 3); g.fillRect(0, h*0.55, w, 3);
    if (white){ g.fillStyle='#f0f0f0'; g.font='bold 15px "Chakra Petch", Arial'; g.textAlign='center';
      for (var k=0;k<2;k++){ g.save(); g.translate(w*(0.25+k*0.5), h*0.17); g.fillText('KAIDO  RACING', 0, 5); g.restore(); g.save(); g.translate(w*(0.25+k*0.5), h*0.83); g.scale(1,-1); g.fillText('KAIDO  RACING', 0, 5); g.restore(); } }
  }, true);
}
function buildWheel(def, cfg, side, front, mats){
  var size = cfg.wheelSize, rO = def.r*(1 + (size-1)*0.3), rimR = Math.min(rO-0.055, def.r*(0.58 + (size-0.9)*0.75));
  var tw = def.tw*(0.85 + (cfg.tireWidth||0.5)*0.3) + (cfg.kit===2?0.03:0);
  var pivot = new T.Group(); pivot.rotation.order = 'YZX';
  var spin = new T.Group(); pivot.add(spin);
  var h = tw/2, prof = [[rimR,-h*0.86],[rimR+(rO-rimR)*0.55,-h],[rO-0.022,-h*0.97],[rO-0.005,-h*0.82],[rO,-h*0.6],[rO,h*0.6],[rO-0.005,h*0.82],[rO-0.022,h*0.97],[rimR+(rO-rimR)*0.55,h],[rimR,h*0.86]];
  var tg = new T.LatheGeometry(prof.map(function(p){ return new T.Vector2(p[0], p[1]); }), 36); tg.rotateZ(Math.PI/2);
  var tire = new T.Mesh(tg, mats.tire); tire.castShadow = true; spin.add(tire);
  var barrel = new T.Mesh(new T.CylinderGeometry(rimR*0.99, rimR*0.99, tw*0.86, 30, 1, true), mats.barrel); barrel.rotation.z = Math.PI/2; spin.add(barrel);
  var dish = cfg.rim===2 ? 0.075 : cfg.rim===4 ? 0.04 : 0.02;
  var face = new T.Group(); face.position.x = side*(tw*0.43 - dish);
  var fg = new T.ExtrudeGeometry(rimShape(cfg.rim, rimR*(cfg.rim===2?0.8:0.94)), {depth:0.022, bevelEnabled:true, bevelThickness:0.006, bevelSize:0.006, bevelSegments:1, curveSegments:12});
  fg.rotateY(side>0 ? Math.PI/2 : -Math.PI/2);
  var fm = new T.Mesh(fg, mats.rim); face.add(fm);
  var lip = new T.Mesh(new T.RingGeometry(cfg.rim===2 ? rimR*0.78 : rimR*0.92, rimR*1.03, 40), cfg.rim===2 ? mats.lip : mats.rim); lip.rotation.y = side*Math.PI/2; lip.position.x = side*(tw*0.43) + side*0.003; spin.add(lip);
  if (dish > 0.03){ var cone = new T.Mesh(new T.CylinderGeometry(rimR*(cfg.rim===2?0.78:0.92), rimR*(cfg.rim===2?0.8:0.94), dish, 30, 1, true), cfg.rim===2 ? mats.lip : mats.rim); cone.material.side = T.DoubleSide; cone.rotation.z = Math.PI/2; cone.position.x = side*(tw*0.43 - dish/2); spin.add(cone); }
  var cap = new T.Mesh(new T.CylinderGeometry(rimR*0.16, rimR*0.18, 0.04, 16), mats.rim); cap.rotation.z = Math.PI/2; cap.position.x = side*0.02; face.add(cap);
  var nutG = new T.CylinderGeometry(0.011, 0.011, 0.03, 6);
  for (var i=0;i<5;i++){ var a = i/5*Math.PI*2, nut = new T.Mesh(nutG, M.chrome); nut.rotation.z = Math.PI/2; nut.position.set(side*0.025, Math.cos(a)*rimR*0.25, Math.sin(a)*rimR*0.25); face.add(nut); }
  spin.add(face);
  var disc = new T.Mesh(new T.CylinderGeometry(rimR*0.82, rimR*0.82, 0.026, 28), [M.metal, M.disc, M.disc]); disc.rotation.z = Math.PI/2; disc.position.x = side*(tw*0.43 - dish - 0.07); spin.add(disc);
  var cal = new T.Mesh(new T.BoxGeometry(0.06, rimR*0.42, 0.13), mats.caliper);
  var ca = front ? 2.3 : 0.85; cal.position.set(side*(tw*0.43 - dish - 0.06), Math.cos(ca)*rimR*0.72, -Math.sin(ca)*rimR*0.72*(front?1:-1)); cal.rotation.x = ca*(front?1:-1); pivot.add(cal);
  return { pivot:pivot, spin:spin, rO:rO, tw:tw };
}

// ---------- aero bits ----------
function airfoil(chord, th, span){
  var s = new T.Shape(); s.moveTo(0,0); s.bezierCurveTo(-0.05*chord, th, -0.45*chord, th*1.15, -chord, th*0.25); s.lineTo(-chord, 0.05*th); s.bezierCurveTo(-0.5*chord, -0.15*th, -0.1*chord, -0.25*th, 0, 0);
  var g = new T.ExtrudeGeometry(s, {depth:span, bevelEnabled:false, curveSegments:8}); g.translate(0,0,-span/2); g.rotateY(-Math.PI/2); return g;
}
function plate(w, h, d, r){ var s = new T.Shape(), x=-w/2, y=-h/2; s.moveTo(x+r,y); s.lineTo(x+w-r,y); s.quadraticCurveTo(x+w,y,x+w,y+r); s.lineTo(x+w,y+h-r); s.quadraticCurveTo(x+w,y+h,x+w-r,y+h); s.lineTo(x+r,y+h); s.quadraticCurveTo(x,y+h,x,y+h-r); s.lineTo(x,y+r); s.quadraticCurveTo(x,y,x+r,y);
  var g = new T.ExtrudeGeometry(s, {depth:d, bevelEnabled:true, bevelThickness:Math.min(0.006,d/3), bevelSize:Math.min(0.006,r/2), bevelSegments:2, curveSegments:6}); g.translate(0,0,-d/2); return g; }

// ---------- main builder ----------
KD.buildCar = function(cfg, opts){
  shared(); opts = opts || {};
  var def = KD.carDef(cfg.car), b = def.b, len = def.len, W = def.W;
  var pr = profiles(def, cfg);
  var fin = KD.FINISHES.find(function(f){return f.id===cfg.finish;}) || KD.FINISHES[0];
  if (fin.gold) cfg = Object.assign({}, cfg, { paint:'#f0c04a' });   // 24K Gold: the body itself turns gold
  var root = new T.Group(), body = new T.Group(); root.add(body);
  var offZ = -(pr.zf + pr.zr)/2; // wheelbase centre at origin
  var shell = new T.Group(); shell.position.z = offZ; body.add(shell);
  var tex = paintTexture(def, cfg, opts.texSize || 2048); tex._own = true;
  var paint = new T.MeshPhysicalMaterial({map:tex, metalness:fin.metal, roughness:fin.rough, clearcoat:fin.cc, clearcoatRoughness:0.06, envMapIntensity:1.0});
  if (fin.pearl){ paint.sheen = new T.Color(cfg.paint3); }
  if (fin.candy){ paint.emissive = new T.Color(cfg.paint).multiplyScalar(0.05); }
  var accent = new T.MeshPhysicalMaterial({color:cfg.paint2, metalness:0.3, roughness:0.35, clearcoat:0.8});
  var bodyPaint = new T.MeshPhysicalMaterial({color:cfg.paint, metalness:fin.metal, roughness:fin.rough, clearcoat:fin.cc, clearcoatRoughness:0.06});
  var tints = [0.22,0.45,0.72,0.9];
  var glass = new T.MeshPhysicalMaterial({color:0x0b0f16, metalness:0.0, roughness:0.03, transparent:true, opacity:tints[cfg.tint]==null?0.72:tints[cfg.tint], clearcoat:1, envMapIntensity:1.6, side:T.DoubleSide});
  var lightMat = new T.MeshStandardMaterial({color:0xffffff, emissive:new T.Color(cfg.lights), emissiveIntensity:0.25, roughness:0.15});
  var tailMat = new T.MeshStandardMaterial({color:0x3a0000, emissive:0xff1a1a, emissiveIntensity:0.7, roughness:0.25});
  var intMat = std(KD.INTERIOR[cfg.interior||0][1], 0.05, 0.8);

  var paintAO = paint.clone(); paintAO.vertexColors = true;
  var bodyMesh = new T.Mesh(loftBody(def, pr), paintAO); bodyMesh.castShadow = true; bodyMesh.receiveShadow = true; shell.add(bodyMesh);
  var cab = loftCabin(def, pr);
  var cabMesh = new T.Mesh(cab.geo, [paint, glass, M.trim]); cabMesh.castShadow = true; shell.add(cabMesh);
  function Z(t){ return (t-0.5)*len; }

  // wheel wells (dark liners so you can't see through the arches)
  [pr.zf, pr.zr].forEach(function(zw){
    var w = W - def.tw*2 - 0.12;
    var well = new T.Mesh(new T.CylinderGeometry(pr.R, pr.R, w, 20, 1, false, 0, Math.PI), M.well); well.rotation.z = Math.PI/2; well.rotation.y = 0; well.position.set(0, pr.wcY, zw);
    well.rotation.set(0, 0, Math.PI/2); shell.add(well);
  });

  // truck bed
  if (b.style==='truck'){
    var bedL = (b.c0-0.02)*len;
    [-1,1].forEach(function(sd){ var w = new T.Mesh(new T.BoxGeometry(0.05,0.3,bedL), bodyPaint); w.position.set(sd*(W/2-0.04), b.deck+0.15, Z(0)+bedL/2+0.04); shell.add(w);
      var pg = new T.PlaneGeometry(bedL, 0.3), uvA = pg.attributes.uv, t0b = 0.04/len, t1b = t0b + bedL/len;
      // plane: x along length (rear->front), y up. Left wall uses rows v .97-1, right wall v .94-.97 (shoulder at top)
      for (var q=0;q<uvA.count;q++){ var ux = uvA.getX(q), uy = uvA.getY(q); var tt = sd>0 ? t1b - (t1b-t0b)*ux : t0b + (t1b-t0b)*ux; uvA.setXY(q, tt, sd>0 ? 0.97 + 0.03*uy : 0.97 - 0.03*uy); }
      var face = new T.Mesh(pg, paint); face.rotation.y = sd>0 ? Math.PI/2 : -Math.PI/2;
      face.position.set(sd*(W/2-0.04+0.026), b.deck+0.15, Z(0)+bedL/2+0.04); shell.add(face); });
    var tg = new T.Mesh(new T.BoxGeometry(W-0.06,0.3,0.05), bodyPaint); tg.position.set(0, b.deck+0.15, Z(0)+0.04); shell.add(tg);
    var hb = new T.Mesh(new T.BoxGeometry(W-0.1,0.12,0.05), M.dark); hb.position.set(0, b.deck+0.36, Z(b.c0)-0.06); shell.add(hb);
  }

  // headlights
  var hlState = { on:false, k:0, pops:[] };
  var tl = 0.978, hy = pr.top(tl) - 0.075, hz = Z(0.984) - 0.035, hx = pr.hw(tl)*0.6;
  var lightUnits = [];
  [-1,1].forEach(function(sd){
    var u = new T.Group(); u.position.set(sd*hx, hy, hz); shell.add(u);
    var slope = Math.atan2(pr.top(0.94)-pr.top(1), 0.06*len);
    if (b.lights==='popup'){
      var pv = new T.Group(); pv.position.set(sd*hx, pr.top(0.955)+0.005, Z(0.955)-0.12); pv.rotation.x = 0; shell.add(pv);
      var lid = new T.Mesh(plate(0.36,0.2,0.03,0.03), bodyPaint); lid.rotation.x = -Math.PI/2 + slope; lid.position.z = 0.11; pv.add(lid);
      var lamp = new T.Mesh(plate(0.3,0.11,0.06,0.02), M.trim); lamp.position.set(0, -0.08, 0.17); pv.add(lamp);
      var lens = new T.Mesh(new T.PlaneGeometry(0.26,0.09), lightMat); lens.position.set(0,-0.08,0.205); pv.add(lens);
      hlState.pops.push(pv); u.visible = false;
    } else if (b.lights==='round'){
      var rl = new T.Mesh(new T.CylinderGeometry(0.085,0.085,0.05,20), M.chrome); rl.rotation.x = Math.PI/2; u.add(rl);
      var lf = new T.Mesh(new T.CircleGeometry(0.075, 20), lightMat); lf.position.z = 0.03; u.add(lf);
      u.position.y = Math.min(hy, b.nose-0.15); u.position.z = Z(1)+0.005;
    } else {
      var dims = { slim:[0.42,0.085], big:[0.46,0.15], projector:[0.42,0.12], rect:[0.36,0.13] }[b.lights] || [0.4,0.1];
      var hous = new T.Mesh(plate(dims[0], dims[1], 0.12, 0.03), M.trim); u.add(hous); var refl = new T.Mesh(new T.PlaneGeometry(dims[0]*0.92, dims[1]*0.8), M.chrome); refl.position.z = 0.07; u.add(refl);
      var lensM = new T.Mesh(plate(dims[0]*1.02, dims[1]*1.05, 0.01, 0.03), M.lensClear); lensM.position.z = 0.08; u.add(lensM);
      if (b.lights==='projector' || b.lights==='big'){ [-0.1, 0.08].forEach(function(px, k){ var pj = new T.Mesh(new T.CircleGeometry(k?0.04:0.05, 18), lightMat); pj.position.set(sd*px, 0, 0.072); u.add(pj); var ring = new T.Mesh(new T.RingGeometry(k?0.04:0.05, (k?0.04:0.05)+0.012, 18), M.chrome); ring.position.set(sd*px,0,0.071); u.add(ring); }); }
      else { var strip = new T.Mesh(new T.PlaneGeometry(dims[0]*0.8, dims[1]*0.5), lightMat); strip.position.z = 0.072; u.add(strip); }
      var drl = new T.Mesh(new T.PlaneGeometry(dims[0]*0.85, 0.012), M.white); drl.position.set(0, -dims[1]*0.38, 0.073); u.add(drl);
      if (b.lights==='rect'){ var am = new T.Mesh(new T.PlaneGeometry(0.06, dims[1]*0.7), M.amber); am.position.set(sd*dims[0]*0.42, 0, 0.073); u.add(am); }
      u.rotation.x = -slope*0.35; u.rotation.y = sd*0.15;
    }
    lightUnits.push(u);
  });
  // front fascia: intake, grille, fogs, plate
  var nb = pr.bot(1), nt = pr.top(1);
  var intake = new T.Mesh(plate(W*0.46, Math.min(0.14, (nt-nb)*0.4), 0.08, 0.03), M.honey); intake.position.set(W*0.06, nb + 0.09, Z(1)-0.02); shell.add(intake);
  if (b.lights!=='popup' && b.style!=='truck'){ var gr2 = new T.Mesh(plate(W*0.3, 0.06, 0.06, 0.02), M.honey); gr2.position.set(0, nt - 0.06, Z(1)-0.015); shell.add(gr2); }
  if (b.grille === 'lux'){ // tall chrome slat grille and a hood ornament
    var gh = (nt - nb)*0.72, gw = 0.52, gy = nb + 0.07 + gh/2, gz = Z(1) - 0.01;
    var gfr = new T.Mesh(plate(gw+0.05, gh+0.05, 0.07, 0.03), M.chrome); gfr.position.set(0, gy, gz-0.02); shell.add(gfr);
    var gin = new T.Mesh(plate(gw, gh, 0.06, 0.02), std(0x050506, 0.5, 0.3)); gin.position.set(0, gy, gz-0.005); shell.add(gin);
    for (var gs=0; gs<11; gs++){ var sl = new T.Mesh(new T.BoxGeometry(0.014, gh*0.96, 0.03), M.chrome); sl.position.set(-gw/2 + 0.03 + gs*(gw-0.06)/10, gy, gz+0.02); shell.add(sl); }
    var orn = new T.Group(), ob = new T.Mesh(new T.CylinderGeometry(0.018, 0.024, 0.03, 12), M.chrome); orn.add(ob);
    var ost = new T.Mesh(new T.BoxGeometry(0.008, 0.07, 0.03), M.chrome); ost.position.y = 0.05; orn.add(ost);
    orn.position.set(0, nt + 0.015, Z(1) - 0.12); shell.add(orn);
  }
  [-1,1].forEach(function(sd){ var fog = new T.Mesh(new T.CircleGeometry(0.035, 14), M.white); fog.position.set(sd*W*0.38, nb+0.1, Z(1)+0.022); shell.add(fog); });
  var pm = new T.MeshStandardMaterial({map:plateTex(cfg,true), roughness:0.5}); pm.map._own = true;
  var fp = new T.Mesh(new T.PlaneGeometry(0.33,0.165), pm); fp.position.set(-W*0.28, nb+0.1, Z(1)+0.03); shell.add(fp);
  var rp = new T.Mesh(new T.PlaneGeometry(0.33,0.165), pm); rp.position.set(0, (pr.bot(0)+pr.top(0))/2 - 0.02, Z(0)-0.012); rp.rotation.y = Math.PI; shell.add(rp);

  // tail lights
  var ty = pr.top(0) - 0.1, tz = Z(0) - 0.008, tws = pr.hw(0.01);
  function tailBox(w,h,x){ var m = new T.Mesh(plate(w,h,0.03,Math.min(w,h)/3), tailMat); m.position.set(x, ty, tz); shell.add(m); }
  if (b.tails==='bar'){ tailBox(tws*1.6, 0.07, 0); var rev = new T.Mesh(new T.PlaneGeometry(0.1,0.04), M.white); rev.position.set(0.18, ty, tz-0.02); rev.rotation.y=Math.PI; shell.add(rev); }
  else if (b.tails==='rect'){ [-1,1].forEach(function(sd){ tailBox(0.34, 0.11, sd*(tws-0.22)); }); }
  else { var rr = b.tails==='quad' ? 0.075 : 0.062; [-1,1].forEach(function(sd){ [0.16, 0.36].forEach(function(o){ var c = new T.Mesh(new T.CylinderGeometry(rr, rr, 0.04, 20), tailMat); c.rotation.x = Math.PI/2; c.position.set(sd*(tws-o), ty, tz); shell.add(c); var ring = new T.Mesh(new T.TorusGeometry(rr, 0.01, 6, 20), M.chrome); ring.position.set(sd*(tws-o), ty, tz-0.02); shell.add(ring); }); }); }

  // mirrors + wipers
  var mt = b.c1 - 0.03;
  [-1,1].forEach(function(sd){
    var mx = sd*(pr.hw(mt)*0.9 + 0.035), my = b.belt + 0.075;
    var hx = mx + sd*0.05;
    var mir = new T.Mesh(plate(0.17, 0.095, 0.075, 0.042), bodyPaint); mir.position.set(hx, my, Z(mt)); mir.rotation.y = sd*0.12; mir.castShadow = true; shell.add(mir);
    var mg = new T.Mesh(plate(0.145, 0.072, 0.006, 0.03), M.chrome); mg.position.set(hx - sd*0.004, my, Z(mt) - 0.04); mg.rotation.y = sd*0.12; shell.add(mg);
    var mb = new T.Mesh(plate(0.172, 0.02, 0.077, 0.01), M.dark); mb.position.set(hx, my - 0.045, Z(mt)); mb.rotation.y = sd*0.12; shell.add(mb);
    var st = new T.Mesh(new T.BoxGeometry(0.11, 0.024, 0.05), M.dark); st.position.set(mx - sd*0.035, my - 0.045, Z(mt) + 0.005); st.rotation.z = sd*0.55; shell.add(st);
    if (b.style!=='roadster'){ var wip = new T.Mesh(new T.BoxGeometry(0.5, 0.012, 0.015), M.dark); wip.position.set(sd*0.2, cab.base(b.c1)+0.035, Z(b.c1)-0.08); wip.rotation.y = sd*0.08; shell.add(wip); }
  });

  // interior
  var seatT = b.style==='roadster' ? b.c0 + 0.05 : b.c0 + (b.c1-b.c0)*0.38, by = b.belt;
  [-1,1].forEach(function(sd){
    var bucket = cfg.seats===1;
    var back = new T.Mesh(plate(0.46, 0.62, 0.1, 0.08), bucket ? std(0x111114,0,0.7) : intMat); back.position.set(sd*0.36, by-0.1, Z(seatT)); back.rotation.x = -0.22; shell.add(back);
    var head = new T.Mesh(plate(0.24, 0.16, 0.1, 0.05), bucket ? std(0x111114,0,0.7) : intMat); head.position.set(sd*0.36, by+0.25, Z(seatT)-0.06); head.rotation.x = -0.22; shell.add(head);
    if (bucket){ [-1,1].forEach(function(s2){ var bl = new T.Mesh(plate(0.06,0.55,0.14,0.02), accent); bl.position.set(sd*0.36+s2*0.2, by-0.1, Z(seatT)+0.03); bl.rotation.x=-0.22; shell.add(bl); }); }
  });
  var dash = new T.Mesh(plate(W*0.62, 0.12, 0.3, 0.05), std(0x101012,0,0.8)); dash.position.set(0, by-0.02, Z(b.c1)-0.38); shell.add(dash);
  var sw = new T.Mesh(new T.TorusGeometry(0.17, 0.018, 8, 24), std(0x0d0d0d,0,0.6)); sw.position.set(-0.36, by+0.08, Z(b.c1)-0.6); sw.rotation.x = -0.5; shell.add(sw);
  if (b.style==='sedan'){ var rs = new T.Mesh(plate(W*0.72, 0.5, 0.1, 0.06), intMat); rs.position.set(0, by+0.02, Z(b.c0+0.07)); rs.rotation.x = -0.3; shell.add(rs); }
  if (cfg.cage || b.style==='roadster'){
    var cm = std(cfg.cage ? 0xd8263a : 0x222226, 0.4, 0.4), hoopT = b.style==='roadster' ? seatT - 0.04 : seatT - 0.06, hz2 = Z(hoopT), top = b.style==='roadster' ? by+0.45 : cab.roofF(hoopT)-0.06;
    var curve = new T.CatmullRomCurve3([new T.Vector3(-0.6, by-0.1, hz2), new T.Vector3(-0.55, top, hz2), new T.Vector3(0.55, top, hz2), new T.Vector3(0.6, by-0.1, hz2)]);
    shell.add(new T.Mesh(new T.TubeGeometry(curve, 16, 0.022, 6), cm));
    if (cfg.cage && b.style!=='roadster'){ [-1,1].forEach(function(sd){ var c2 = new T.CatmullRomCurve3([new T.Vector3(sd*0.55, top, hz2), new T.Vector3(sd*0.5, cab.roofF(b.rf)-0.06, Z(b.rf)), new T.Vector3(sd*0.55, by, Z(b.c1)-0.15)]); shell.add(new T.Mesh(new T.TubeGeometry(c2, 12, 0.02, 6), cm)); });
      var diag = new T.CatmullRomCurve3([new T.Vector3(-0.55, top, hz2), new T.Vector3(0.58, by, hz2-0.02)]); shell.add(new T.Mesh(new T.TubeGeometry(diag, 4, 0.02, 6), cm)); }
  }
  if (b.style==='roadster'){ // windshield frame
    var wf = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(-pr.hw(b.c1)*0.85, cab.base(b.c1), Z(b.c1)), new T.Vector3(-pr.hw(b.rf)*0.7, b.roof, Z(b.rf)), new T.Vector3(pr.hw(b.rf)*0.7, b.roof, Z(b.rf)), new T.Vector3(pr.hw(b.c1)*0.85, cab.base(b.c1), Z(b.c1))]), 24, 0.02, 6), bodyPaint);
    shell.add(wf);
  }

  // windshield banner
  if (cfg.banner){
    var bt = KD.canvasTex(512,64,function(g){ g.fillStyle='#0c0c0e'; g.fillRect(0,0,512,64); g.fillStyle='#fff'; g.font='40px "Dela Gothic One", Arial'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(String(cfg.banner).slice(0,18).toUpperCase(), 256, 34); });
    bt._own = true;
    var zA = Z(b.rf), yA = cab.roofF(b.rf), zB = Z(b.c1), yB = cab.base(b.c1), s = 0.1, px = zA + (zB-zA)*s, py = yA + (yB-yA)*s;
    var dz = zB-zA, dy = yB-yA, l = Math.hypot(dz,dy), nY = dz/l, nZ = -dy/l;
    var ban = new T.Mesh(new T.PlaneGeometry(pr.hw(b.rf)*1.3, 0.1), new T.MeshStandardMaterial({map:bt, transparent:true, opacity:0.92, roughness:0.3}));
    ban.position.set(0, py + nY*0.012, px + nZ*0.012); ban.lookAt(0, py + nY, px + nZ); shell.add(ban);
  }

  // aero
  var p2c = new T.Color(cfg.paint2); var aeroMat = (p2c.r*0.3 + p2c.g*0.59 + p2c.b*0.11) < 0.02 ? M.carbon : accent;
  var deckT = (b.style==='coupe'||b.style==='sedan') ? Math.min(0.1, b.c0*0.45) : b.style==='roadster' ? 0.1 : 0.05, deckY = pr.top(deckT), deckZ = Z(deckT), dW = pr.hw(deckT)*2;
  var lipT = 0.045, lipY = pr.top(lipT), lipZ = Z(lipT);
  if (b.style==='truck' && cfg.spoiler) { deckY = b.roof; deckZ = Z(b.c0)+0.1; dW = W*0.85; }
  function wedge(h, depth, w){ var s = new T.Shape(); s.moveTo(0,0); s.lineTo(-depth,0); s.lineTo(-depth, h); s.quadraticCurveTo(-depth*0.4, h*0.3, 0, 0); var g = new T.ExtrudeGeometry(s, {depth:w, bevelEnabled:true, bevelThickness:0.005, bevelSize:0.005, bevelSegments:1}); g.translate(0,0,-w/2); g.rotateY(-Math.PI/2); return g; }
  if (cfg.spoiler===1){ var lp = new T.Mesh(wedge(0.035, 0.1, pr.hw(lipT)*1.8), aeroMat); lp.position.set(0, lipY-0.008, lipZ+0.06); shell.add(lp); }
  if (cfg.spoiler===2){ var dt2 = 0.07, dk = new T.Mesh(wedge(0.075, 0.24, pr.hw(dt2)*1.9), bodyPaint); dk.position.set(0, pr.top(dt2)-0.015, Z(dt2)+0.1); shell.add(dk); }
  if (cfg.spoiler>=3 && cfg.spoiler<=5){
    var tall = cfg.spoiler===4, swan = cfg.spoiler===5, hgt = tall ? 0.42 : swan ? 0.3 : 0.24, span = tall ? W*1.0 : W*0.92, chord = tall ? 0.3 : 0.27;
    var wz = deckZ, wy = deckY + hgt;
    var wing = new T.Mesh(airfoil(chord, 0.045, span), aeroMat); wing.position.set(0, wy, wz+chord*0.5); wing.rotation.x = 0.1; wing.castShadow = true; shell.add(wing);
    if (tall){ var w2 = new T.Mesh(airfoil(chord*0.45, 0.03, span*0.98), aeroMat); w2.position.set(0, wy+0.07, wz-chord*0.45); w2.rotation.x = 0.35; shell.add(w2); }
    [-1,1].forEach(function(sd){
      var epg = plate(chord*1.15, tall?0.17:0.12, 0.01, 0.025); epg.rotateY(Math.PI/2); var ep = new T.Mesh(epg, aeroMat); ep.position.set(sd*span/2, wy+0.01, wz); shell.add(ep);
      if (swan){ var sc = new T.CatmullRomCurve3([new T.Vector3(sd*W*0.25, deckY, wz+0.02), new T.Vector3(sd*W*0.25, wy+0.08, wz-0.05), new T.Vector3(sd*W*0.25, wy+0.03, wz+0.12)]); shell.add(new T.Mesh(new T.TubeGeometry(sc, 10, 0.014, 6), M.carbon)); }
      else { var upg = plate(0.11, hgt, 0.016, 0.01); upg.rotateY(Math.PI/2); var up = new T.Mesh(upg, M.carbon); up.position.set(sd*W*0.25, deckY+hgt/2-0.01, wz+0.02); shell.add(up); }
    });
  }
  if (cfg.spoiler===6 && b.style!=='roadster'){ var rsp = new T.Mesh(airfoil(0.25, 0.03, pr.hw(b.rr)*1.4), aeroMat); rsp.position.set(0, cab.roofF(b.rr)+0.03, Z(b.rr)+0.1); rsp.rotation.x = 0.15; shell.add(rsp); }
  var fz = Z(1), fyb = pr.bot(1);
  if (cfg.front>=1){ var lipG = plate(W*0.94, 0.3, 0.025, 0.12); lipG.rotateX(Math.PI/2); var lipM = new T.Mesh(lipG, M.carbon); lipM.position.set(0, fyb-0.015, fz-0.14 + (cfg.front===3?0.08:0)); lipM.scale.set(cfg.front===3?1:0.9, 1, cfg.front===3 ? 1.5 : 1); shell.add(lipM); }
  if (cfg.front===2){ [-1,1].forEach(function(sd){ [0,1].forEach(function(k){ var cn = new T.Mesh(plate(0.16,0.012,0.12,0.004), M.carbon); cn.position.set(sd*(W/2-0.1), fyb+0.1+k*0.08, fz-0.05); cn.rotation.z = sd*0.25; cn.rotation.y = sd*0.3; shell.add(cn); }); }); }
  if (cfg.skirts===1){ var sl = (pr.tf - pr.tr)*len - pr.R*2 - 0.05; [-1,1].forEach(function(sd){ var sk = new T.Mesh(plate(0.07, 0.08, sl, 0.02), M.carbon); sk.position.set(sd*(pr.hw(0.5)+0.005), 0.25, (pr.zf+pr.zr)/2); shell.add(sk); }); }
  if (cfg.diffuser===1){ var df = new T.Mesh(new T.BoxGeometry(W*0.7, 0.02, 0.32), M.carbon); df.position.set(0, pr.bot(0.02)+0.01, Z(0)+0.17); df.rotation.x = -0.14; shell.add(df);
    for (var f=0;f<5;f++){ var fn = new T.Mesh(new T.BoxGeometry(0.012, 0.06, 0.3), M.carbon); fn.position.set((f-2)*W*0.14, pr.bot(0.02)+0.04, Z(0)+0.16); shell.add(fn); } }
  if (cfg.kit===1){ [pr.zf, pr.zr].forEach(function(zw){ [-1,1].forEach(function(sd){
    var fl = new T.Mesh(new T.TorusGeometry(pr.R+0.025, 0.05, 6, 22, Math.PI), M.plastic); fl.rotation.y = Math.PI/2; fl.scale.set(1,1,0.55); fl.position.set(sd*(pr.hw((zw/len)+0.5)+0.02), pr.wcY, zw); shell.add(fl);
    for (var bo=0;bo<6;bo++){ var a = (bo+0.5)/6*Math.PI, bolt = new T.Mesh(new T.CylinderGeometry(0.012,0.012,0.012,8), M.chrome); bolt.rotation.z = Math.PI/2; bolt.position.set(sd*(pr.hw((zw/len)+0.5)+0.05), pr.wcY + Math.sin(a)*(pr.R+0.03), zw + Math.cos(a)*(pr.R+0.03)); shell.add(bolt); }
  }); }); }

  // exhaust
  var exMat = cfg.exhaust===4 ? M.ti : M.chrome, tips = [], ez = Z(0) - 0.03, ey = pr.bot(0) + 0.02;
  function tip(x, y, z, r, dirX){ var e = new T.Mesh(new T.CylinderGeometry(r, r*0.9, 0.16, 16, 1, true), exMat); e.material.side = T.DoubleSide; if (dirX){ e.rotation.z = Math.PI/2; } else e.rotation.x = Math.PI/2; e.position.set(x, y, z); shell.add(e);
    var inner = new T.Mesh(new T.CircleGeometry(r*0.85, 14), M.well); inner.position.set(dirX ? x - dirX*0.03 : x, y, dirX ? z : z+0.03); inner.rotation.y = dirX ? dirX*Math.PI/2 : Math.PI; shell.add(inner); tips.push({x:x, y:y, z:z+offZ, side:dirX||0}); }
  if (cfg.exhaust===0) tip(-W*0.3, ey, ez, 0.045);
  else if (cfg.exhaust===1 || cfg.exhaust===4) { tip(-W*0.3, ey, ez, 0.05); tip(W*0.3, ey, ez, 0.05); }
  else if (cfg.exhaust===2) { [-0.36,-0.25,0.25,0.36].forEach(function(k){ tip(W*k, ey, ez, 0.04); }); }
  else tip(-pr.hw(pr.tr)-0.03, 0.28, Z(pr.tr + (pr.R+0.15)/len), 0.045, -1);

  // ---- extra detail: trims, arch lips, handles, badges, antenna, lights ----
  function sideX(t, y){ var y0 = pr.bot(t), y1 = pr.top(t), w = pr.hw(t), yn = clamp01((y-y0)/Math.max(0.05,y1-y0));
    for (var j=0;j<SEC.length-1;j++){ var a = SEC[j], c2 = SEC[j+1]; if (yn >= a[1] && yn <= c2[1] && c2[1] > a[1]){ var k = (yn-a[1])/(c2[1]-a[1]); return w*(a[0]+(c2[0]-a[0])*k); } }
    return w; }
  function clamp01(x){ return x<0?0:x>1?1:x; }
  var chromeTrim = (b.style==='sedan' || b.style==='hatch' || b.style==='truck') ? M.chrome : M.trim;
  if (b.style!=='roadster'){
    [-1,1].forEach(function(sd){
      var pts = [], t;
      for (t=b.c0+0.012; t<=b.c1-0.012; t+=0.02) pts.push(new T.Vector3(sd*(pr.hw(t)*0.9-0.02), cab.base(t)+0.012, Z(t)));
      if (pts.length > 2) shell.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 40, 0.011, 5), chromeTrim));
      var rp2 = [];
      for (t=Math.max(b.c0+0.02, b.rr-0.03); t<=Math.min(b.c1-0.02, b.rf+0.04); t+=0.02){ var wb2 = pr.hw(t)*0.9-0.03, wt2 = wb2*0.8, rh = cab.roofF(t), bs2 = cab.base(t); rp2.push(new T.Vector3(sd*wt2*0.95, bs2 + (rh-bs2)*0.93, Z(t))); }
      if (rp2.length > 2) shell.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(rp2), 30, 0.008, 5), M.trim));
    });
    var cowlW = (pr.hw(b.c1)*0.9-0.03)*2, cowl = new T.Mesh(new T.BoxGeometry(cowlW, 0.02, 0.14), M.plastic); cowl.position.set(0, cab.base(b.c1)+0.012, Z(b.c1)-0.03); shell.add(cowl);
    if (b.style!=='truck'){ var cm3 = new T.Mesh(new T.BoxGeometry(0.28, 0.025, 0.02), tailMat); var tr3 = Math.max(b.c0+0.01, b.rr-0.015); cm3.position.set(0, cab.roofF(tr3)-0.03, Z(tr3)+0.01); shell.add(cm3); }
    if (b.style==='hatch'){ var rw = new T.Mesh(new T.BoxGeometry(0.4, 0.012, 0.015), M.dark); rw.position.set(0.05, cab.base(b.c0)+0.12, Z(b.c0)+0.06); rw.rotation.z = 0.5; shell.add(rw); }
  }
  // door handles, side indicators, fuel cap
  var hT = (b.c1 - 0.015) - ((b.style==='sedan' ? 0.95 : 1.12)/len) + 0.13/len, hY = b.belt - 0.1;
  var hTs = [hT]; if (b.style==='sedan') hTs.push(hT - 0.85/len);
  [-1,1].forEach(function(sd){
    hTs.forEach(function(tt){ var hx2 = sideX(tt, hY); var hdl = new T.Mesh(plate(0.13, 0.03, 0.025, 0.012), bodyPaint); hdl.rotation.y = sd*Math.PI/2; hdl.position.set(sd*(hx2+0.008), hY, Z(tt)); shell.add(hdl);
      var rec = new T.Mesh(plate(0.15, 0.045, 0.01, 0.015), M.dark); rec.rotation.y = sd*Math.PI/2; rec.position.set(sd*(hx2+0.001), hY, Z(tt)); shell.add(rec); });
    var it = 0.905, iy = pr.bot(it) + (pr.top(it)-pr.bot(it))*0.7, ind = new T.Mesh(plate(0.07, 0.025, 0.012, 0.01), M.amber); ind.rotation.y = sd*Math.PI/2; ind.position.set(sd*(sideX(it, iy)+0.004), iy, Z(it)); shell.add(ind);
  });
  if (b.style!=='truck'){ var ft = 0.17, fy = b.belt - 0.12, fc = new T.Mesh(new T.CylinderGeometry(0.075, 0.075, 0.01, 20), bodyPaint); fc.rotation.z = Math.PI/2; fc.position.set(-(sideX(ft, fy)+0.004), fy, Z(ft)); shell.add(fc); }
  // badges
  var badgeTex = KD.canvasTex(256,128,function(g){ g.fillStyle='#d8dbe0'; g.beginPath(); g.ellipse(128,64,120,58,0,0,7); g.fill(); g.lineWidth=8; g.strokeStyle='#7d8188'; g.stroke(); g.fillStyle='#1a1b1e'; g.font='bold 64px "Chakra Petch", Arial'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('KD', 128, 68); }); badgeTex._own = true;
  var badgeMat = new T.MeshStandardMaterial({map:badgeTex, metalness:0.7, roughness:0.25, transparent:true});
  var fb = new T.Mesh(new T.PlaneGeometry(0.12, 0.06), badgeMat); fb.position.set(0, Math.min(pr.top(1)-0.03, nb + 0.2), Z(1)+0.02); shell.add(fb);
  var nameTex = KD.canvasTex(512,96,function(g){ g.fillStyle='#e9ebef'; g.font='italic 700 64px "Chakra Petch", Arial'; g.textAlign='right'; g.textBaseline='middle'; g.fillText(def.name.toUpperCase(), 500, 50); }); nameTex._own = true;
  var rb = new T.Mesh(new T.PlaneGeometry(0.42, 0.08), new T.MeshStandardMaterial({map:nameTex, metalness:0.8, roughness:0.2, transparent:true})); rb.position.set(-pr.hw(0.01)*0.45, pr.top(0)-0.2, Z(0)-0.013); rb.rotation.y = Math.PI; shell.add(rb);
  // antenna
  if (b.style==='fastback' && def.power > 220000 && b.style!=='roadster'){
    var fin = new T.Shape(); fin.moveTo(0,0); fin.lineTo(-0.16,0); fin.quadraticCurveTo(-0.04,0.02,0,0.06); fin.lineTo(0,0);
    var fg2 = new T.ExtrudeGeometry(fin, {depth:0.04, bevelEnabled:true, bevelThickness:0.006, bevelSize:0.006, bevelSegments:1}); fg2.translate(0,0,-0.02); fg2.rotateY(-Math.PI/2);
    var fm2 = new T.Mesh(fg2, bodyPaint); var at = Math.max(b.rr-0.02, b.c0+0.02); fm2.position.set(0, cab.roofF(at)+0.012, Z(at)+0.05); shell.add(fm2);
  } else if (b.style!=='roadster'){
    var an = new T.Mesh(new T.CylinderGeometry(0.0025, 0.004, 0.36, 5), M.dark); var at2 = 0.12; an.position.set(-sideX(at2, pr.top(at2)-0.02)*0.85, pr.top(at2)+0.17, Z(at2)); an.rotation.x = -0.12; shell.add(an);
  }
  // tow hooks
  if (b.grille !== 'lux'){
  var hook = new T.Mesh(plate(0.05, 0.035, 0.07, 0.01), std(0xd42a2a, 0.3, 0.4)); hook.position.set(W*0.3, nb+0.02, Z(1)+0.02); shell.add(hook);
  var hook2 = hook.clone(); hook2.position.set(W*0.32, pr.bot(0)+0.04, Z(0)-0.02); shell.add(hook2);
  }
  // dash gauges and shifter
  var gm2 = new T.MeshBasicMaterial({color:0x38e1ff});
  [-0.44, -0.3].forEach(function(gx){ var gg = new T.Mesh(new T.CircleGeometry(0.035, 16), gm2); gg.position.set(gx, by+0.06, Z(b.c1)-0.535); gg.rotation.y = Math.PI; shell.add(gg); });
  var knob = new T.Mesh(new T.SphereGeometry(0.03, 10, 8), std(0x111111, 0.3, 0.3)); knob.position.set(0, by-0.02, Z(seatT)+0.32); shell.add(knob);
  // grille surround
  var sur = new T.Mesh(plate(W*0.46+0.035, Math.min(0.14, (nt-nb)*0.4)+0.035, 0.06, 0.04), chromeTrim===M.chrome ? M.chrome : M.trim); sur.position.set(W*0.06, nb + 0.09, Z(1)-0.035); shell.add(sur);

  // underglow
  var glowMat = new T.MeshBasicMaterial({map:KD.tex.glow, color:cfg.glow==='off'?0x000000:cfg.glow, transparent:true, blending:T.AdditiveBlending, depthWrite:false, opacity:0.95});
  var glow = new T.Mesh(new T.PlaneGeometry(W*1.9, len*1.25), glowMat); glow.rotation.x = -Math.PI/2; glow.position.y = 0.04; glow.visible = cfg.glow!=='off'; root.add(glow);

  // flames
  function flameSprite(map, color){ var s = new T.Sprite(new T.SpriteMaterial({map:map, color:color||0xffffff, blending:T.AdditiveBlending, depthWrite:false, transparent:true})); s.visible = false; body.add(s); return s; }
  var flames = tips.map(function(tp){ var f = flameSprite(KD.tex.flame); f.position.set(tp.x + tp.side*0.15, tp.y, tp.side ? tp.z : tp.z-0.22); return f; });
  var nos = tips.map(function(tp){ var f = flameSprite(KD.tex.nosFlame, new T.Color(cfg.nos)); f.position.set(tp.x + tp.side*0.3, tp.y, tp.side ? tp.z : tp.z-0.38); return f; });
  if (b.rocket){ // big rocket nozzle in the middle of the tail, with its own boost flame
    var nzY = (pr.bot(0) + pr.top(0))/2 + 0.02, nzZ = Z(0) - 0.12;
    var nz = new T.Mesh(new T.CylinderGeometry(0.19, 0.13, 0.32, 24, 1, true), M.chrome); nz.rotation.x = Math.PI/2; nz.position.set(0, nzY, nzZ); shell.add(nz);
    var nzIn = new T.Mesh(new T.CircleGeometry(0.17, 24), std(0x0a0a0c, 0.6, 0.2)); nzIn.rotation.y = Math.PI; nzIn.position.set(0, nzY, nzZ - 0.1); shell.add(nzIn);
    var nzRing = new T.Mesh(new T.TorusGeometry(0.19, 0.025, 8, 24), std(0xff7a1a, 0.4, 0.3)); nzRing.position.set(0, nzY, nzZ - 0.16); shell.add(nzRing);
    var nzG = new T.Group(); nzG.position.set(0, nzY, nzZ - 0.75); nzG.scale.set(2.3, 2.3, 2.3); body.add(nzG);
    var nzF = new T.Sprite(new T.SpriteMaterial({map:KD.tex.nosFlame, color:new T.Color(cfg.nos), blending:T.AdditiveBlending, depthWrite:false, transparent:true})); nzF.visible = false; nzG.add(nzF); nos.push(nzF);
  }

  // light glows (visible with lights on / braking)
  function glowSprite(color, x, y, z, sc){ var sp = new T.Sprite(new T.SpriteMaterial({map:KD.tex.glow, color:color, blending:T.AdditiveBlending, depthWrite:false, transparent:true, opacity:0.9})); sp.position.set(x, y, z+offZ); sp.scale.set(sc, sc*0.6, 1); sp.visible = false; body.add(sp); return sp; }
  var hlGlow = [-1,1].map(function(sd){ return glowSprite(cfg.lights, sd*hx, b.lights==='popup' ? pr.top(0.95)+0.08 : hy, Z(1)+0.12, 0.9); });
  var tlGlow = [-1,1].map(function(sd){ return glowSprite(0xff2020, sd*(tws-0.22), ty, Z(0)-0.1, 0.55); });
  // wheels
  var mats = { tire:new T.MeshStandardMaterial({map:tireTex(cfg.whiteLetters), roughness:0.88, metalness:0}),
    rim:std(cfg.rimColor, KD.RIMFIN[cfg.rimFin||0].metal, KD.RIMFIN[cfg.rimFin||0].rough), barrel:std(0x2a2b2e, 0.8, 0.4, {side:T.DoubleSide}),
    lip:std(0xdedede, 1, 0.08), caliper:std(cfg.caliper||'#d42a2a', 0.3, 0.35), spring:std(cfg.caliper||'#d42a2a', 0.4, 0.35) };
  mats.tire.map._own = true;
  var wheels = [], poke = (cfg.poke||0)*0.05 + (cfg.kit===2?0.055:cfg.kit===1?0.04:0);
  var wr = def.r*(1 + (cfg.wheelSize-1)*0.3);
  [[1,1],[-1,1],[1,-1],[-1,-1]].forEach(function(p){
    var side = p[0], front = p[1]===1, wb = buildWheel(def, cfg, side, front, mats);
    var halfT = W/2 - wb.tw/2 + 0.004 + poke; // flush with the fender lip
    wb.pivot.position.set(side*halfT, wr, p[1]*def.L/2);
    wb.pivot.rotation.z = side*cfg.camber*0.14;
    var helix = []; for (var hk=0; hk<=60; hk++){ var ha = hk/60*Math.PI*2*6; helix.push(new T.Vector3(-side*0.21 + Math.cos(ha)*0.05, 0.06 + hk/60*0.24, Math.sin(ha)*0.05)); }
    var spring = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(helix), 160, 0.009, 5), mats.spring); wb.pivot.add(spring);
    var damper = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.3, 8), M.metal); damper.position.set(-side*0.21, 0.2, 0); wb.pivot.add(damper);
    root.add(wb.pivot);
    wheels.push({pivot:wb.pivot, spin:wb.spin, front:front, side:side});
  });
  // ride height: body sits so the arch clears the tire
  var drop = (0.5 - cfg.stance)*0.1 + (wr - def.r);
  var archTop = pr.wcY + pr.R, tireTop = 2*wr;
  var bodyY = Math.max(drop, tireTop - archTop + 0.006);
  body.position.y = bodyY;

  // weaponized cars: guns, missile pods, armor bars, ram and mine box
  var guns = [];
  if (def.weap){
    var gm = std(0x1c1d20, 0.8, 0.35), am = std(0x2b2d31, 0.6, 0.6);
    var roofY = b.roof + 0.02, hoodY = b.hood + 0.05, frontZ = Z(0.97), roofZ = Z((b.rr + b.rf)/2);
    function gun(x, y, z){ var g = new T.Group(); var housing = new T.Mesh(new T.BoxGeometry(0.16, 0.14, 0.42), gm); g.add(housing);
      [-0.035, 0.035].forEach(function(o){ var bl = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 0.55, 8), gm); bl.rotation.x = Math.PI/2; bl.position.set(o, 0, 0.42); g.add(bl); });
      g.position.set(x, y, z); shell.add(g); guns.push(g); return g; }
    if (def.id==='bulwark'){ var tur = new T.Mesh(new T.CylinderGeometry(0.28, 0.32, 0.16, 16), am); tur.position.set(0, roofY + 0.08, roofZ); shell.add(tur); gun(-0.12, roofY + 0.22, roofZ + 0.1); gun(0.12, roofY + 0.22, roofZ + 0.1); }
    else { [-1,1].forEach(function(sd){ gun(sd*W*0.26, hoodY, Z(b.c1 + 0.09)); }); }
    if (def.weap.missiles){ [-1,1].forEach(function(sd){ var pod = new T.Mesh(new T.BoxGeometry(0.24, 0.2, 0.7), gm); pod.position.set(sd*W*(def.id==='bulwark' ? 0.36 : 0.27), roofY + 0.1, def.id==='bulwark' ? roofZ - 0.2 : roofZ - 0.05); shell.add(pod);
      for (var mi=0; mi<4; mi++){ var tipM = new T.Mesh(new T.CircleGeometry(0.035, 8), std(0xd8263a, 0.2, 0.5)); tipM.position.set(pod.position.x + (mi%2 ? 0.05 : -0.05), pod.position.y + (mi<2 ? 0.045 : -0.045), pod.position.z + 0.351); shell.add(tipM); } }); }
    if (def.weap.mines){ var mb = new T.Mesh(new T.BoxGeometry(W*0.5, 0.16, 0.22), gm); mb.position.set(0, b.tail - 0.25, Z(0) - 0.06); shell.add(mb); }
    // ram bar and window armor
    var ram = new T.Mesh(new T.BoxGeometry(W*0.92, 0.12, 0.12), am); ram.position.set(0, pr.bot(1) + 0.2, frontZ + 0.18); shell.add(ram);
    [-0.32, 0.32].forEach(function(xx){ var up = new T.Mesh(new T.BoxGeometry(0.08, 0.42, 0.08), am); up.position.set(xx*W, pr.bot(1) + 0.38, frontZ + 0.16); shell.add(up); });
  }

  var blob = new T.Mesh(new T.PlaneGeometry(W*1.25, len*1.08), new T.MeshBasicMaterial({map:KD.tex.glow, color:0x000000, transparent:true, opacity:0.6, depthWrite:false}));
  blob.rotation.x = -Math.PI/2; blob.position.y = 0.02; root.add(blob);

  var api = { root:root, body:body, bodyY:bodyY, guns:guns, paints:[paint, paintAO, bodyPaint, accent], wheels:wheels, r:wr, def:def, flames:flames, nos:nos, glow:glow, cfg:cfg, lightMat:lightMat, tailMat:tailMat,
    lightsOn:false,
    setLights:function(on){ api.lightsOn = on; lightMat.emissiveIntensity = on ? 2.4 : 0.25; hlGlow.forEach(function(g2){ g2.visible = on && (b.lights!=='popup' || hlState.k > 0.6); }); tlGlow.forEach(function(g2){ g2.visible = on || api.braking; }); },
    setBrake:function(on){ api.braking = on; tailMat.emissiveIntensity = on ? 2.6 : (api.lightsOn ? 1.2 : 0.7); tlGlow.forEach(function(g2){ g2.visible = on || api.lightsOn; g2.material.opacity = on ? 1 : 0.55; g2.scale.set(on?0.75:0.5, on?0.45:0.3, 1); }); },
    tick:function(dt){ var tgt = api.lightsOn ? 1 : 0; hlState.k += (tgt - hlState.k)*Math.min(1, dt*6); hlState.pops.forEach(function(pv){ pv.rotation.x = -hlState.k*1.15; pv.children[1].visible = pv.children[2].visible = hlState.k > 0.08; }); }
  };
  return api;
};
})();
