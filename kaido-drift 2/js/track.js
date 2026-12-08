// Kaido Drift - track generation, scenery, collision queries
(function(){
var T = THREE;

function hash2(x, z){ var s = Math.sin(x*12.9898 + z*78.233)*43758.5453; return s - Math.floor(s); }
function noise2(x, z){
  var xi = Math.floor(x), zi = Math.floor(z), xf = x-xi, zf = z-zi;
  var u = xf*xf*(3-2*xf), v = zf*zf*(3-2*zf);
  var a = hash2(xi,zi), b = hash2(xi+1,zi), c = hash2(xi,zi+1), d = hash2(xi+1,zi+1);
  return (a + (b-a)*u + (c-a)*v + (a-b-c+d)*u*v)*2-1;
}
function fbm(x,z){ return noise2(x,z)*0.6 + noise2(x*2.1+5,z*2.1-3)*0.3 + noise2(x*4.3,z*4.3)*0.1; }

var THEMES = {
  touge:{ sky:['#1c2140','#e8875a','#2a2a30'], fog:'#4a3f55', fogD:[60,520], ground:'#2c3a24', sun:'#ffb27a', sunI:1.3, hemi:['#9aa6ff','#2a2418',0.55], night:false, wall:'rail', tree:'pine' },
  sakura:{ sky:['#4f8fe0','#cfe6ff','#5a6b4a'], fog:'#c8dcf0', fogD:[120,800], ground:'#4c7a35', sun:'#fff3e0', sunI:2.0, hemi:['#cfe6ff','#4c5a3a',0.75], night:false, wall:'tirewall', tree:'sakura' },
  docks:{ sky:['#03050c','#1a2440','#05060a'], fog:'#0b1020', fogD:[40,420], ground:'#2d2f33', sun:'#8aa2ff', sunI:0.35, hemi:['#3b4a7a','#0c0c10',0.35], night:true, wall:'concrete', tree:'none' },
  city:{ sky:['#05060f','#2a1a4a','#07070c'], fog:'#140f28', fogD:[50,480], ground:'#26272c', sun:'#9aa6ff', sunI:0.3, hemi:['#5a4a9a','#0c0c12',0.4], night:true, wall:'concrete', tree:'none' },
  desert:{ sky:['#3f86d8','#f6d7a0','#b07a48'], fog:'#e8c99a', fogD:[150,900], ground:'#c9a46a', sun:'#fff0d0', sunI:2.2, hemi:['#ffe7c2','#8a5a30',0.8], night:false, wall:'tirewall', tree:'none' },
  snow:{ sky:['#0e1630','#5a6fa8','#1a2030'], fog:'#9fb0d0', fogD:[50,460], ground:'#e8eef6', sun:'#cfe0ff', sunI:1.0, hemi:['#c8d8ff','#6a7a90',0.7], night:false, wall:'rail', tree:'pine' },
  lot:{ sky:['#2b2f52','#f0a070','#2a2a2e'], fog:'#6a5a6a', fogD:[120,600], ground:'#3a3c40', sun:'#ffc89a', sunI:1.3, hemi:['#a8b0ff','#3a3430',0.6], night:false, wall:'tirewall', tree:'none' }
};
KD.THEMES = THEMES;

KD.buildTrack = function(def){
  var th = THEMES[def.theme];
  var group = new T.Group();
  var trk = { def:def, theme:th, group:group, lot:!!def.lot };
  if (def.lot) return buildLot(trk);

  var vpts = def.pts.map(function(p){ return new T.Vector3(p[0], p[2], p[1]); });
  var curve = new T.CatmullRomCurve3(vpts, true, 'centripetal');
  var len = curve.getLength(), N = Math.round(len/2);
  var sp = curve.getSpacedPoints(N); sp.pop();
  var ds = len/N, w = def.width, hw = w/2, curbW = 1.2, wallOff = hw + curbW + 0.6;
  var X = new Float32Array(N), Z = new Float32Array(N), H = new Float32Array(N), TX = new Float32Array(N), TZ = new Float32Array(N), HD = new Float32Array(N), K = new Float32Array(N);
  var i;
  for (i=0;i<N;i++){ X[i]=sp[i].x; Z[i]=sp[i].z; H[i]=sp[i].y; }
  for (i=0;i<N;i++){
    var a = (i-1+N)%N, b = (i+1)%N, tx = X[b]-X[a], tz = Z[b]-Z[a], l = Math.hypot(tx,tz);
    TX[i]=tx/l; TZ[i]=tz/l; HD[i]=Math.atan2(TX[i], TZ[i]);
  }
  for (i=0;i<N;i++){ var d = HD[(i+1)%N]-HD[(i-1+N)%N]; while(d>Math.PI)d-=2*Math.PI; while(d<-Math.PI)d+=2*Math.PI; K[i]=d/(2*ds); }
  var K2 = new Float32Array(N);
  for (i=0;i<N;i++){ var acc=0; for (var j=-4;j<=4;j++) acc += K[(i+j+N)%N]; K2[i]=acc/9; }
  Object.assign(trk, { N:N, ds:ds, len:len, X:X, Z:Z, H:H, TX:TX, TZ:TZ, HD:HD, K:K2, width:w, hw:hw, wallOff:wallOff });

  // ribbon helper: offsets a..b from centre (left normal = (TZ,-TX)), y offset
  function ribbon(o1, o2, y1, y2, vScale, matl, uFlip){
    var pos = [], uv = [], idx = [], dist = 0;
    for (var k=0;k<=N;k++){
      var q = k%N, lx = TZ[q], lz = -TX[q];
      pos.push(X[q]+lx*o1, H[q]+y1, Z[q]+lz*o1, X[q]+lx*o2, H[q]+y2, Z[q]+lz*o2);
      uv.push(uFlip?1:0, dist/vScale, uFlip?0:1, dist/vScale);
      dist += ds;
      if (k<N){ var v = k*2; idx.push(v, v+1, v+2, v+1, v+3, v+2); }
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv,2));
    g.setIndex(idx); g.computeVertexNormals();
    var m = new T.Mesh(g, matl); m.receiveShadow = true; group.add(m); return m;
  }
  var roadMat = new T.MeshStandardMaterial({map:KD.tex.road, roughness:0.88, metalness:0.0});
  if (th.night) roadMat.roughness = 0.55;
  ribbon(hw, -hw, 0.02, 0.02, 24, roadMat);
  var curbMat = new T.MeshStandardMaterial({map:KD.tex.curb, roughness:0.6});
  ribbon(hw+curbW, hw, 0.06, 0.03, 3, curbMat);
  ribbon(-hw, -hw-curbW, 0.03, 0.06, 3, curbMat);
  var verge = new T.MeshStandardMaterial({color: th.night?0x232428:0x5a5650, roughness:0.95});
  ribbon(wallOff+3, hw+curbW, -0.3, 0.05, 10, verge);
  ribbon(-hw-curbW, -wallOff-3, 0.05, -0.3, 10, verge);
  var wallTex = th.wall==='rail' ? KD.tex.rail : th.wall==='tirewall' ? KD.tex.tirewall : null;
  var wallMat = new T.MeshStandardMaterial({map:wallTex, color: wallTex?0xffffff:0x8d8f94, roughness:0.6, metalness: th.wall==='rail'?0.5:0, side:T.DoubleSide});
  var wh = th.wall==='concrete'?1.1:0.9;
  ribbon(wallOff, wallOff, 0.1, wh, 4, wallMat);
  ribbon(-wallOff, -wallOff, wh, 0.1, 4, wallMat);
  // start line
  var chk = KD.canvasTex(256,32,function(g){ for (var x=0;x<16;x++) for (var y=0;y<2;y++){ g.fillStyle=(x+y)%2?'#111':'#f4f4f4'; g.fillRect(x*16,y*16,16,16);} });
  var sl = new T.Mesh(new T.PlaneGeometry(w, 2), new T.MeshStandardMaterial({map:chk, roughness:0.7}));
  sl.position.set(X[0], H[0]+0.04, Z[0]); sl.rotation.set(-Math.PI/2, 0, 0); sl.rotateOnWorldAxis(new T.Vector3(0,1,0), HD[0]); group.add(sl);
  // gantry
  var gm = new T.MeshStandardMaterial({color:0x222428, metalness:0.6, roughness:0.4});
  [-1,1].forEach(function(sd){ var p = new T.Mesh(new T.BoxGeometry(0.4,7,0.4), gm); p.position.set(X[0]+TZ[0]*sd*(wallOff+0.5), H[0]+3.5, Z[0]-TX[0]*sd*(wallOff+0.5)); group.add(p); });
  var bannerTex = KD.canvasTex(512,64,function(g){ g.fillStyle='#d8263a'; g.fillRect(0,0,512,64); g.fillStyle='#fff'; g.font='bold 40px "Dela Gothic One", Arial'; g.textAlign='center'; g.fillText('KAIDO DRIFT', 256, 47); });
  var bn = new T.Mesh(new T.BoxGeometry(wallOff*2+1, 1.4, 0.3), [gm,gm,gm,gm,new T.MeshBasicMaterial({map:bannerTex}),new T.MeshBasicMaterial({map:bannerTex})]);
  bn.position.set(X[0], H[0]+6.6, Z[0]); bn.rotation.y = HD[0]; group.add(bn);

  // bounds
  var minX=1e9,maxX=-1e9,minZ=1e9,maxZ=-1e9;
  for (i=0;i<N;i++){ minX=Math.min(minX,X[i]); maxX=Math.max(maxX,X[i]); minZ=Math.min(minZ,Z[i]); maxZ=Math.max(maxZ,Z[i]); }
  trk.bounds = {minX:minX, maxX:maxX, minZ:minZ, maxZ:maxZ};

  // nearest sample (global)
  function nearestGlobal(x, z, stride){
    var best=1e18, bi=0; for (var k=0;k<N;k+=stride){ var dx=X[k]-x, dz=Z[k]-z, dd=dx*dx+dz*dz; if (dd<best){best=dd;bi=k;} }
    return {i:bi, d:Math.sqrt(best)};
  }
  trk.nearestGlobal = nearestGlobal;
  function groundH(x, z){
    var n = nearestGlobal(x, z, 2), base = H[n.i] - 0.5, d = n.d;
    var f = fbm(x*0.012, z*0.012);
    if (def.theme==='touge' || def.theme==='snow') return base + Math.max(0, d-wallOff-6)*0.5*(f*0.9+0.25) + Math.max(0,d-wallOff-6)*0.15;
    return base + Math.max(0, d-wallOff-45)*0.06*(f+0.6);
  }
  trk.groundH = groundH;

  // terrain
  var pad = 260, gx0 = minX-pad, gz0 = minZ-pad, gW = maxX-minX+pad*2, gD = maxZ-minZ+pad*2, res = 110;
  var tg = new T.PlaneGeometry(gW, gD, res, res); tg.rotateX(-Math.PI/2);
  var tp = tg.attributes.position, cols = [], gc = new T.Color(th.ground), cc = new T.Color();
  for (i=0;i<tp.count;i++){
    var x = tp.getX(i) + gx0 + gW/2, z = tp.getZ(i) + gz0 + gD/2, hh = groundH(x, z);
    tp.setXYZ(i, x, hh, z);
    var nv = fbm(x*0.03, z*0.03)*0.12; cc.copy(gc).offsetHSL(0, 0, nv); cols.push(cc.r, cc.g, cc.b);
  }
  tg.setAttribute('color', new T.Float32BufferAttribute(cols,3));
  tg.computeVertexNormals();
  var terrain = new T.Mesh(tg, new T.MeshStandardMaterial({vertexColors:true, map:KD.tex.grass, roughness:0.95}));
  KD.tex.grass.repeat.set(60,60);
  terrain.receiveShadow = true; group.add(terrain);
  if (def.theme==='docks'){
    var water = new T.Mesh(new T.PlaneGeometry(4000,4000), new T.MeshStandardMaterial({color:0x061224, metalness:0.7, roughness:0.15}));
    water.rotation.x=-Math.PI/2; water.position.y=-3; group.add(water);
  }

  scenery(trk, group);

  // query: lateral offset etc. hint = last index
  trk.query = function(x, z, hint){
    var bi = -1, best = 1e18, k;
    if (hint != null && hint >= 0){
      for (k=-30;k<=30;k++){ var q=(hint+k+N)%N, dx=X[q]-x, dz=Z[q]-z, dd=dx*dx+dz*dz; if (dd<best){best=dd;bi=q;} }
      if (best > 900) bi = -1;
    }
    if (bi<0){ bi = nearestGlobal(x,z,1).i; }
    var dx2 = x-X[bi], dz2 = z-Z[bi];
    var along = dx2*TX[bi] + dz2*TZ[bi], lat = dx2*TZ[bi] - dz2*TX[bi];
    var nb = along>=0 ? (bi+1)%N : (bi-1+N)%N, t = Math.min(1, Math.abs(along)/ds);
    return { i:bi, lat:lat, along:along, h: H[bi] + (H[nb]-H[bi])*t, nx:TZ[bi], nz:-TX[bi] };
  };
  trk.gridSlot = function(k){
    var back = 8 + Math.floor(k/2)*7, q = (N - Math.round(back/ds) + N)%N, side = (k%2===0?1:-1)*hw*0.45;
    return { x: X[q]+TZ[q]*side, z: Z[q]-TX[q]*side, h:H[q], heading:HD[q], i:q };
  };
  trk.map = []; for (i=0;i<N;i+=3) trk.map.push([X[i],Z[i]]);
  return trk;
};

function scenery(trk, group){
  var def = trk.def, th = trk.theme, N = trk.N, X=trk.X, Z=trk.Z, H=trk.H, TX=trk.TX, TZ=trk.TZ, wo = trk.wallOff;
  var dummy = new T.Object3D(), rnd = mulberry(def.id.length*977);
  // distance from a point to the nearest part of the road centre line (any part of the track)
  function latDist(x, z){ var best = 1e9; for (var li=0; li<N; li++){ var dx = X[li]-x, dz = Z[li]-z, d = dx*dx + dz*dz; if (d < best) best = d; } return Math.sqrt(best); }
  // true when something of this radius at (x, z) stays outside the walls, with a little gap
  function clearOf(x, z, rad){ return latDist(x, z) - rad > wo + 1.5; }
  // true when a w x d rectangle centred at (x, z) and turned by ang stays clear of the road everywhere
  function boxClear(x, z, w, d, ang){
    var c = Math.cos(ang), s = Math.sin(ang);
    for (var u=-1; u<=1; u+=0.5) for (var v=-1; v<=1; v+=0.5){
      var lx = u*w/2, lz = v*d/2, px = x + lx*c + lz*s, pz = z - lx*s + lz*c;
      if (latDist(px, pz) < wo + 1.5) return false;
    }
    return true;
  }
  function freeSpot(x, z, minD){ return trk.nearestGlobal(x, z, 2).d > minD; }
  if (th.tree==='pine' || th.tree==='sakura'){
    var count = th.tree==='pine' ? 900 : 520, pts = [];
    for (var a=0; a<count*3 && pts.length<count; a++){
      var q = Math.floor(rnd()*N), sd = rnd()<0.5?-1:1, off = wo + 5 + rnd()*(th.tree==='pine'?70:45);
      var x = X[q]+TZ[q]*sd*off, z = Z[q]-TX[q]*sd*off;
      if (!freeSpot(x,z,wo+4)) continue;
      pts.push([x, trk.groundH(x,z), z, 0.7+rnd()*0.8]);
    }
    var trunk = new T.InstancedMesh(new T.CylinderGeometry(0.25,0.35,3,6), new T.MeshStandardMaterial({color:0x4a3322, roughness:0.9}), pts.length);
    var canopyGeo = th.tree==='pine' ? new T.ConeGeometry(2.4, 7, 7) : new T.IcosahedronGeometry(3.2, 0);
    var canopy = new T.InstancedMesh(canopyGeo, new T.MeshStandardMaterial({color:0xffffff, roughness:0.85, flatShading:true}), pts.length);
    var col = new T.Color();
    pts.forEach(function(p, k){
      dummy.position.set(p[0], p[1]+1.5*p[3], p[2]); dummy.scale.set(p[3],p[3],p[3]); dummy.rotation.set(0, rnd()*6, 0); dummy.updateMatrix(); trunk.setMatrixAt(k, dummy.matrix);
      dummy.position.set(p[0], p[1]+(th.tree==='pine'?6:5)*p[3], p[2]); dummy.updateMatrix(); canopy.setMatrixAt(k, dummy.matrix);
      if (th.tree==='pine') col.setHSL(0.3+rnd()*0.06, 0.35, 0.16+rnd()*0.08);
      else if (rnd()<0.72) col.setHSL(0.93+rnd()*0.04, 0.75, 0.78+rnd()*0.08); else col.setHSL(0.27, 0.45, 0.32);
      canopy.setColorAt(k, col);
    });
    trunk.castShadow = canopy.castShadow = true;
    group.add(trunk); group.add(canopy);
  }
  // street lamps
  var lampN = Math.floor(N*trk.ds/55), poleGeo = new T.CylinderGeometry(0.12,0.16,7,6), pm = new T.MeshStandardMaterial({color:0x2a2c30, metalness:0.6, roughness:0.4});
  var poles = new T.InstancedMesh(poleGeo, pm, lampN), heads = new T.InstancedMesh(new T.BoxGeometry(1.2,0.25,0.5), new T.MeshStandardMaterial({color:0xffffff, emissive:0xffe0a8, emissiveIntensity: th.night?2:0.6}), lampN);
  var glowMat = new T.SpriteMaterial({map:KD.tex.glow, color:0xffc070, blending:T.AdditiveBlending, depthWrite:false, transparent:true, opacity: th.night?0.8:0.25});
  for (var l=0;l<lampN;l++){
    var q2 = Math.floor(l*N/lampN), sd2 = l%2?1:-1, o2 = wo+1.2, lx = X[q2]+TZ[q2]*sd2*o2, lz = Z[q2]-TX[q2]*sd2*o2;
    if (latDist(lx, lz) < wo + 0.6){ dummy.scale.set(0,0,0); dummy.updateMatrix(); poles.setMatrixAt(l, dummy.matrix); heads.setMatrixAt(l, dummy.matrix); continue; }
    dummy.rotation.set(0, trk.HD[q2], 0); dummy.scale.set(1,1,1);
    dummy.position.set(lx, H[q2]+3.5, lz); dummy.updateMatrix(); poles.setMatrixAt(l, dummy.matrix);
    var hx = lx - TZ[q2]*sd2*1.0, hz = lz + TX[q2]*sd2*1.0;
    dummy.position.set(hx, H[q2]+7, hz); dummy.updateMatrix(); heads.setMatrixAt(l, dummy.matrix);
    var spr = new T.Sprite(glowMat); spr.position.set(hx, H[q2]+6.7, hz); spr.scale.set(6,6,6); group.add(spr);
    if (th.night){ var pool = new T.Mesh(new T.CircleGeometry(7, 20), new T.MeshBasicMaterial({map:KD.tex.glow, color:0x6a5030, transparent:true, blending:T.AdditiveBlending, depthWrite:false}));
      pool.rotation.x=-Math.PI/2; pool.position.set(hx - TZ[q2]*sd2*3, H[q2]+0.06, hz + TX[q2]*sd2*3); group.add(pool); }
  }
  group.add(poles); group.add(heads);
  if (def.theme==='docks'){
    var cn = 700, box = new T.InstancedMesh(new T.BoxGeometry(12,2.6,2.45), new T.MeshStandardMaterial({color:0xffffff, roughness:0.7, metalness:0.3}), cn), cc = new T.Color(), placed=0;
    var cpal = ['#b8332e','#2f6db5','#e0a72e','#3a8f55','#d9d9d9','#7a4bb0','#c4612a','#1f8a8a'];
    for (var t=0;t<cn*4 && placed<cn;t++){
      var q3 = Math.floor(rnd()*N), sd3 = rnd()<0.5?-1:1, off3 = wo+14+rnd()*90, cx = X[q3]+TZ[q3]*sd3*off3, cz = Z[q3]-TX[q3]*sd3*off3;
      if (!freeSpot(cx,cz,wo+12)) continue;
      var stack = 1+Math.floor(rnd()*3), ang = Math.round(rnd()*2)*Math.PI/2;
      for (var st=0; st<stack && placed<cn; st++){
        dummy.position.set(cx, -0.5+1.3+st*2.6, cz); dummy.rotation.set(0,ang,0); dummy.scale.set(1,1,1); dummy.updateMatrix();
        box.setMatrixAt(placed, dummy.matrix); cc.set(cpal[Math.floor(rnd()*cpal.length)]); box.setColorAt(placed, cc); placed++;
      }
    }
    box.count = placed; box.castShadow = true; group.add(box);
    for (var c2=0;c2<6;c2++){
      var q4 = Math.floor(c2*N/6+10)%N, crane = new T.Group(), red = new T.MeshStandardMaterial({color:0xc23b2b, roughness:0.6, emissive:0x220000});
      [[-6,-6],[6,-6],[-6,6],[6,6]].forEach(function(lg){ var leg = new T.Mesh(new T.BoxGeometry(0.8,34,0.8), red); leg.position.set(lg[0],17,lg[1]); crane.add(leg); });
      var boom = new T.Mesh(new T.BoxGeometry(2,2,70), red); boom.position.set(0,34,8); crane.add(boom);
      var bl = new T.Sprite(new T.SpriteMaterial({map:KD.tex.glow, color:0xff2020, blending:T.AdditiveBlending, transparent:true})); bl.position.set(0,36,42); bl.scale.set(4,4,4); crane.add(bl);
      crane.position.set(X[q4]+TZ[q4]*(wo+40), -0.5, Z[q4]-TX[q4]*(wo+40)); crane.rotation.y = trk.HD[q4]; group.add(crane);
    }
  }
  if (def.theme==='city'){
    // downtown blocks with lit windows on both sides of the street
    var wc = document.createElement('canvas'); wc.width = 64; wc.height = 128; var wg = wc.getContext('2d'); wg.fillStyle = '#0c0d14'; wg.fillRect(0,0,64,128);
    for (var wy=4; wy<128; wy+=8) for (var wx=4; wx<64; wx+=8){ if (Math.random() < 0.45){ wg.fillStyle = ['#ffd58a','#9fd3ff','#ffffff','#ff9ad5'][Math.floor(Math.random()*4)]; wg.globalAlpha = 0.5 + Math.random()*0.5; wg.fillRect(wx, wy, 5, 4); wg.globalAlpha = 1; } }
    var wtex = new T.CanvasTexture(wc); wtex.wrapS = wtex.wrapT = T.RepeatWrapping; wtex.encoding = T.sRGBEncoding; wtex.repeat.set(2, 3);
    var bm = new T.MeshStandardMaterial({ color:0x1a1c26, emissive:0xffffff, emissiveMap:wtex, emissiveIntensity:0.9, roughness:0.8, map:wtex });
    var nb = 140, bmesh = new T.InstancedMesh(new T.BoxGeometry(1,1,1), bm, nb), dm = new T.Object3D(), rb = mulberry(7), placed2 = 0;
    for (var bi=0; bi<nb*3 && placed2<nb; bi++){
      var qb = Math.floor(rb()*N), sdb = rb()<0.5?-1:1, ob = wo + 9 + rb()*30, bx = X[qb] + TZ[qb]*ob*sdb, bz = Z[qb] - TX[qb]*ob*sdb;
      var bw = 10 + rb()*14, bh = 12 + rb()*60, bd = 10 + rb()*14;
      if (!boxClear(bx, bz, bw, bd, trk.HD[qb])) continue;
      dm.position.set(bx, bh/2 - 0.5, bz); dm.rotation.set(0, trk.HD[qb], 0); dm.scale.set(bw, bh, bd); dm.updateMatrix(); bmesh.setMatrixAt(placed2++, dm.matrix);
    }
    bmesh.count = placed2; group.add(bmesh);
    // neon signs
    var neon = ['#ff2d55','#38e1ff','#b388ff','#ffd23f'];
    for (var ni=0; ni<24; ni++){ var qn = Math.floor(ni*N/24), sdn = ni%2 ? 1 : -1; if (!clearOf(X[qn] + TZ[qn]*(wo+3)*sdn, Z[qn] - TX[qn]*(wo+3)*sdn, 2.5)) continue; var sgn = new T.Mesh(new T.PlaneGeometry(6, 1.6), new T.MeshBasicMaterial({ color:neon[ni%4] })); sgn.position.set(X[qn] + TZ[qn]*(wo+3)*sdn, 6 + (ni%3)*2, Z[qn] - TX[qn]*(wo+3)*sdn); sgn.rotation.y = trk.HD[qn] + (sdn>0 ? -Math.PI/2 : Math.PI/2); group.add(sgn); }
  }
  if (def.theme==='desert'){
    // red rock formations and mesas
    var rm2 = new T.MeshStandardMaterial({ color:0xb4532a, roughness:0.95, flatShading:true }), rr2 = mulberry(11);
    var rocks = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), rm2, 160), dr = new T.Object3D(), np2 = 0;
    for (var ri=0; ri<500 && np2<160; ri++){
      var qr = Math.floor(rr2()*N), sdr = rr2()<0.5?-1:1, orr = wo + 8 + rr2()*120, rx = X[qr] + TZ[qr]*orr*sdr, rz = Z[qr] - TX[qr]*orr*sdr;
      var big = rr2() < 0.15, sc = big ? 14 + rr2()*20 : 1.5 + rr2()*5;
      if (!clearOf(rx, rz, sc*1.05)) continue;
      dr.position.set(rx, (big ? sc*0.8 : sc*0.4) - 0.5, rz); dr.rotation.set(rr2()*3, rr2()*3, rr2()*3); dr.scale.set(sc, big ? sc*1.8 : sc*0.8, sc); dr.updateMatrix(); rocks.setMatrixAt(np2++, dr.matrix);
    }
    rocks.count = np2; rocks.castShadow = true; group.add(rocks);
  }
  if (def.theme==='sakura'){
    var gs = new T.Mesh(new T.BoxGeometry(60,8,12), new T.MeshStandardMaterial({color:0xdadde2, roughness:0.7}));
    var q5 = 12, gOff = wo + 12;
    for (var tries=0; tries<N; tries++){ var qq = (12 + tries*3) % N; if (boxClear(X[qq]+TZ[qq]*gOff, Z[qq]-TX[qq]*gOff, 60, 12, trk.HD[qq] + Math.PI/2)){ q5 = qq; break; } }
    gs.position.set(X[q5]+TZ[q5]*gOff, 3.5, Z[q5]-TX[q5]*gOff); gs.rotation.y = trk.HD[q5] + Math.PI/2; group.add(gs);
    var roofS = new T.Mesh(new T.BoxGeometry(62,0.6,14), new T.MeshStandardMaterial({color:0xd8263a})); roofS.position.copy(gs.position); roofS.position.y=9; roofS.rotation.y=gs.rotation.y; group.add(roofS);
  }
}

function mulberry(a){ return function(){ a|=0; a=a+0x6D2B79F5|0; var t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
KD.rng = mulberry;

function buildLot(trk){
  var def = trk.def, th = trk.theme, group = trk.group, S = def.size, hs = S/2;
  var tex = KD.tex.lotLines; tex.repeat.set(S/60, S/60);
  var floor = new T.Mesh(new T.PlaneGeometry(S, S), new T.MeshStandardMaterial({map:tex, roughness:0.85}));
  floor.rotation.x = -Math.PI/2; floor.receiveShadow = true; group.add(floor);
  var ground = new T.Mesh(new T.PlaneGeometry(3000,3000), new T.MeshStandardMaterial({color:th.ground, roughness:1})); ground.rotation.x=-Math.PI/2; ground.position.y=-0.05; group.add(ground);
  var wm = new T.MeshStandardMaterial({map:KD.tex.tirewall, roughness:0.7});
  KD.tex.tirewall.repeat.set(S/3, 1);
  [[0,hs,0],[0,-hs,0],[hs,0,1],[-hs,0,1]].forEach(function(p){ var w = new T.Mesh(new T.BoxGeometry(S,1.2,1), wm); w.position.set(p[0],0.6,p[1]); if(p[2]) w.rotation.y=Math.PI/2; group.add(w); });
  // cones
  var cones = [], i;
  function circle(cx, cz, r, n){ for (i=0;i<n;i++){ var a=i/n*Math.PI*2; cones.push([cx+Math.cos(a)*r, cz+Math.sin(a)*r]); } }
  circle(70, 60, 22, 18); circle(-60, 70, 16, 14); circle(-60, 20, 16, 14);
  for (i=0;i<9;i++) cones.push([-110+i*28, -80]);
  for (i=0;i<6;i++) cones.push([60+(i%2)*14, -40 - i*18]);
  var coneMesh = new T.InstancedMesh(new T.ConeGeometry(0.35, 0.9, 10), new T.MeshStandardMaterial({color:0xff6a13, roughness:0.5}), cones.length);
  coneMesh.castShadow = true; group.add(coneMesh);
  trk.cones = cones.map(function(c){ return {x:c[0], z:c[1], x0:c[0], z0:c[1], vx:0, vz:0, tilt:0, t:0}; });
  trk.coneMesh = coneMesh;
  var dummy = new T.Object3D();
  trk.updateCones = function(dt, cars){
    var dirty = false;
    trk.cones.forEach(function(c, k){
      cars.forEach(function(car){ var dx=c.x-car.x, dz=c.z-car.z, d=dx*dx+dz*dz; if (d<2.6){ var sp=Math.hypot(car.wvx,car.wvz); c.vx = car.wvx*0.9+dx*2; c.vz = car.wvz*0.9+dz*2; c.t = 6; if (car.onCone) car.onCone(sp); } });
      if (c.vx||c.vz||c.t>0){ c.x+=c.vx*dt; c.z+=c.vz*dt; c.vx*=0.97; c.vz*=0.97; c.tilt=Math.min(1.5,c.tilt+Math.hypot(c.vx,c.vz)*dt*0.6);
        if (Math.abs(c.vx)<0.05&&Math.abs(c.vz)<0.05){c.vx=c.vz=0;} c.t-=dt; if (c.t<=0){ c.x=c.x0; c.z=c.z0; c.tilt=0; c.vx=c.vz=0; c.t=0; } dirty=true; }
    });
    if (dirty || !trk._init){ trk._init=true; trk.cones.forEach(function(c,k){ dummy.position.set(c.x, c.tilt>0.5?0.3:0.45, c.z); dummy.rotation.set(c.tilt,k,0); dummy.updateMatrix(); coneMesh.setMatrixAt(k,dummy.matrix); }); coneMesh.instanceMatrix.needsUpdate=true; }
  };
  trk.updateCones(0, []);
  // light poles
  var pm = new T.MeshStandardMaterial({color:0x2a2c30, metalness:0.6});
  for (i=0;i<12;i++){ var a2=i/12*Math.PI*2, x=Math.cos(a2)*(hs-6), z=Math.sin(a2)*(hs-6);
    var p = new T.Mesh(new T.CylinderGeometry(0.2,0.3,12,6), pm); p.position.set(x,6,z); group.add(p);
    var s = new T.Sprite(new T.SpriteMaterial({map:KD.tex.glow, color:0xffd59a, blending:T.AdditiveBlending, transparent:true, opacity:0.6})); s.position.set(x,12,z); s.scale.set(8,8,8); group.add(s); }
  // background hills
  var rnd = mulberry(7);
  for (i=0;i<40;i++){ var a3 = rnd()*Math.PI*2, d3 = 420+rnd()*500; var hill = new T.Mesh(new T.ConeGeometry(80+rnd()*120, 60+rnd()*120, 6), new T.MeshStandardMaterial({color:0x3a3348, roughness:1, flatShading:true}));
    hill.position.set(Math.cos(a3)*d3, 20, Math.sin(a3)*d3); group.add(hill); }
  trk.size = S; trk.hw = hs;
  trk.bounds = {minX:-hs, maxX:hs, minZ:-hs, maxZ:hs};
  // ---- lot playground: ramps, containers, barriers, tyre stacks, parked cars, donut pad ----
  var boxes = [], ramps = [];
  function solid(x, z, w, d, h, a, mat, geo){ var m = new T.Mesh(geo || new T.BoxGeometry(w, h, d), mat); m.position.set(x, h/2, z); m.rotation.y = a||0; m.castShadow = true; m.receiveShadow = true; group.add(m); boxes.push({ x:x, z:z, hx:w/2, hz:d/2, a:a||0 }); return m; }
  var cCols = [0xb33a2a, 0x2a63c9, 0x2f8f3a, 0xd8a12a, 0x6d6f73];
  for (var ci=0; ci<5; ci++){ var cm = new T.MeshStandardMaterial({ map:KD.tex.container || null, color:cCols[ci], roughness:0.6, metalness:0.3 }); solid(-140 + ci*13, 145, 12, 2.6, 2.6, 0, cm); if (ci%2===0) solid(-140 + ci*13, 145, 12, 2.6, 5.2, 0, cm); }
  var jm = new T.MeshStandardMaterial({ color:0xd8d8d2, roughness:0.9 });
  for (var ji=0; ji<7; ji++) solid(-135 + (ji%2)*7, -10 + ji*9, 1.2, 5.5, 1.0, 0, jm);
  var tm = new T.MeshStandardMaterial({ color:0x141414, roughness:0.9 }), tg = new T.CylinderGeometry(0.45, 0.45, 1.6, 12);
  [[30,100],[34,100],[30,104],[110,40],[110,44],[-20,-140],[-16,-140]].forEach(function(p){ solid(p[0], p[1], 0.9, 0.9, 1.6, 0, tm, tg); });
  // a ring painted on the floor for donuts
  var ring = new T.Mesh(new T.RingGeometry(11.6, 12.2, 64), new T.MeshBasicMaterial({ color:0xf4f2ee, transparent:true, opacity:0.75 })); ring.rotation.x = -Math.PI/2; ring.position.set(10, 0.03, 10); group.add(ring);
  // ramps: x, z, heading, length, width, height (kicker) or tabletop
  var rm = new T.MeshStandardMaterial({ color:0x9a9ca3, roughness:0.8 }), stripe = new T.MeshStandardMaterial({ color:0xffc83d, roughness:0.6 });
  function ramp(x, z, a, L, Wd, Hh, table){
    var sh = new T.Shape(); if (table){ sh.moveTo(-L/2,0); sh.lineTo(-L/2+L*0.3,Hh); sh.lineTo(L/2-L*0.3,Hh); sh.lineTo(L/2,0); } else { sh.moveTo(-L/2,0); sh.lineTo(L/2,Hh); sh.lineTo(L/2,0); } sh.closePath();
    var g = new T.ExtrudeGeometry(sh, { depth:Wd, bevelEnabled:false }); g.translate(0,0,-Wd/2); g.rotateY(-Math.PI/2);
    var m = new T.Mesh(g, rm); m.position.set(x, 0, z); m.rotation.y = a; m.castShadow = true; m.receiveShadow = true; group.add(m);
    [-1,1].forEach(function(sd){ var e = new T.Mesh(new T.BoxGeometry(0.15, 0.05, L), stripe); e.position.set(x + Math.cos(a)*sd*Wd/2, 0.03, z - Math.sin(a)*sd*Wd/2); e.rotation.y = a; group.add(e); });
    ramps.push({ x:x, z:z, a:a, L:L, W:Wd, H:Hh, table:!!table });
  }
  ramp(110, -120, Math.PI/2, 9, 7, 1.3); ramp(-110, -125, -Math.PI/2, 9, 7, 1.3); ramp(0, 125, 0, 26, 9, 1.6, true); ramp(120, 95, Math.PI, 8, 6, 1.1);
  trk.boxes = boxes; trk.ramps = ramps;
  // parked cars to weave between (built after the track so they use the shared car builder)
  [['stallion',125,135,0.3],['falke',135,128,0.3],['trail',145,121,0.3],['cruiser',155,114,0.3]].forEach(function(pc){
    try { var cfgP = KD.defaultCfg(pc[0]); cfgP.number = 7; var mdl = KD.buildCar(cfgP, { texSize:512 }); mdl.root.position.set(pc[1], 0, pc[2]); mdl.root.rotation.y = pc[3]; group.add(mdl.root);
      var dP = KD.carDef(pc[0]); boxes.push({ x:pc[1], z:pc[2], hx:dP.W/2, hz:dP.len/2, a:pc[3] }); } catch(e){}
  });
  // height of ramps under a point
  trk.lotH = function(x, z){
    var h = 0;
    for (var i=0;i<ramps.length;i++){ var r = ramps[i], dx = x - r.x, dz = z - r.z, ca = Math.cos(r.a), sa = Math.sin(r.a);
      var lz = dx*sa + dz*ca, lx = dx*ca - dz*sa; // lz along the ramp, lx across
      if (Math.abs(lx) > r.W/2 || Math.abs(lz) > r.L/2) continue;
      var t = (lz + r.L/2)/r.L, y = r.table ? r.H*Math.min(1, t/0.3, (1 - t)/0.3) : r.H*t; if (y > h) h = y; }
    return h;
  };
  trk.query = function(x, z){ return { i:0, lat:0, along:0, h:trk.lotH(x, z) }; };
  trk.groundH = function(x, z){ return x == null ? 0 : trk.lotH(x, z); };
  trk.gridSlot = function(k){ return { x: -20 + (k%4)*10, z: -130 + Math.floor(k/4)*10, h:0, heading:0, i:0 }; };
  trk.map = null;
  return trk;
}
})();
