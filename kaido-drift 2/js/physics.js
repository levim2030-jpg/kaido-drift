// Kaido Drift - vehicle dynamics (two-axle tire model tuned for drifting) and bots
(function(){
var G = 9.81, GEARS = [3.5, 2.25, 1.62, 1.25, 1.0, 0.82], FINAL = 4.1;
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
function pac(a){ return Math.sin(1.35*Math.atan(8.5*a)); }
KD.clamp = clamp;

function Car(cfg){
  this.x=0; this.z=0; this.y=0; this.h=0; this.u=0; this.v=0; this.r=0; this.delta=0; this.steerIn=0;
  this.ax=0; this.ay=0; this.gear=1; this.rpm=900; this.hint=-1; this.spin=false; this.beta=0; this.slipR=0;
  this.wvx=0; this.wvz=0; this.wf=0; this.wr=0; this.backfire=0; this.prevThrottle=0; this.impact=0; this.pitch=0;
  this.boost=0; this.nos=1; this.nosOn=false; this.shift=0;
  this.setCfg(cfg);
}
Car.prototype.setCfg = function(cfg){
  this.cfg = cfg;
  var d = this.def = KD.carDef(cfg.car);
  this.H = KD.HANDLING[d.diff] || KD.HANDLING.Medium;
  this.m = d.mass - [0,50,100,150][cfg.weight||0]; this.L = d.L; this.b = d.wf*d.L; this.a = d.L - this.b; this.I = this.m*this.a*this.b*1.15;
  this.P = d.power*[1,1.12,1.25,1.4][cfg.engine==null?1:cfg.engine];
  this.turboGain = [0,0.16,0.3,0.46][cfg.turbo==null?1:cfg.turbo];
  this.turboLag = [0,0.35,0.6,0.9][cfg.turbo==null?1:cfg.turbo];
  this.lock = (d.lock + [0,4,8,12][cfg.steerAdd==null?1:cfg.steerAdd]) * Math.PI/180;
  this.mu = d.mu * [0.9,1.0,1.1][cfg.grip==null?1:cfg.grip];
  this.susp = cfg.susp==null?1:cfg.susp; this.hcg = [0.55,0.45,0.32][this.susp]; this.rollScale = [1.7,1,0.45][this.susp];
  this.yawExtra = [-0.06,0,0.12][this.susp];
  this.diff = cfg.diffType==null?1:cfg.diffType;
  this.final = [4.6,4.1,3.6][cfg.gearing==null?1:cfg.gearing];
  this.nosCap = [2.6,3.6,5.0][cfg.bottle==null?1:cfg.bottle];
  this.wheelR = d.r*(1 + ((cfg.wheelSize||1)-1)*0.3);
};
Car.prototype.place = function(x, z, h, heading, hint){
  this.x=x; this.z=z; this.y=h; this.vy=0; this.h=heading; this.u=this.v=this.r=0; this.delta=0; this.hint=hint==null?-1:hint; this.wvx=this.wvz=0; this.boost=0;
};
// inp: steer (-1..1, + = left), throttle, brake, hand, nos
Car.prototype.step = function(inp, dt, trk, assist){
  var H = this.H, ax = (assist==null?0.5:assist) - 0.5; // user assist offset around the car's own profile
  var m=this.m, a=this.a, b=this.b, L=this.L, u=this.u, v=this.v, r=this.r;
  var ue = Math.max(Math.abs(u), 0.6);
  var beta = Math.atan2(v, ue); this.beta = beta;
  var drifting = Math.abs(beta) > 0.13 && u > 4;
  // nitrous
  this.nosOn = !!(inp.nos && this.nos > 0 && u > 2);
  if (this.nosOn){ this.nos = Math.max(0, this.nos - dt/this.nosCap); }
  // steering: front slip is held near peak grip at speed, full lock for low speed and counter-steer
  var rate = (drifting?9:7.5) * dt;
  this.steerIn += clamp(inp.steer - this.steerIn, -rate, rate);
  var betaF = Math.atan2(v + a*r, ue);
  var spd01 = clamp((u-3)/7, 0, 1);
  var wD = clamp((Math.abs(beta)-0.08)/0.14, 0, 1);
  var gripAuth = this.lock + (H.slipCap*(1+ax*0.3) - this.lock)*spd01;
  var auth = gripAuth + (this.lock - gripAuth)*wD;
  var align = u > 3 ? clamp(betaF, -this.lock, this.lock) * (1 + (clamp(H.align + ax*0.3, 0.2, 1) - 1)*wD) : 0;
  var target = clamp(align + this.steerIn*auth, -this.lock, this.lock);
  this.delta += clamp(target - this.delta, -9*dt, 9*dt);
  var d = this.delta, cd = Math.cos(d), sd = Math.sin(d);
  // loads with longitudinal transfer (suspension changes it)
  var dN = clamp(m*this.ax*this.hcg/L, -m*G*0.3, m*G*0.3);
  var Nf = m*G*b/L - dN, Nr = m*G*a/L + dN;
  var dir = beta < 0 ? 1 : -1, into = clamp(this.steerIn*dir, -1, 1);
  var capF = this.mu*Nf, capR = this.mu*Nr*(H.initGrip + (H.hold + ax*0.1 - H.initGrip)*wD)*(1 - 0.14*Math.max(0, into)*wD);
  // engine with turbo lag
  var thr = inp.throttle, brk = inp.brake, sgn = u>=0?1:-1;
  var want = thr*(this.rpm > 2600 ? 1 : 0.3);
  this.boost += (want - this.boost)*Math.min(1, dt/Math.max(0.05, this.turboLag*(want>this.boost?1:0.25)));
  var P = this.P*(1 + this.turboGain*this.boost)*(this.nosOn?1.6:1); // nitrous feeds the engine: power goes through the rear tyres
  var Fdrive = 0, FbF = 0, FbR = 0, rev = false;
  if (brk > 0 && u < 0.8){ rev = true; Fdrive = u > -9 ? -brk*m*3.2 : 0; }
  else if (brk > 0){ FbF = brk*m*G*0.62; FbR = brk*m*G*0.4; }
  var gearF = this.final/4.1;
  if (thr > 0 && !rev){
    Fdrive = thr * Math.min(m*G*1.3*gearF, P / Math.max(Math.abs(u), 2.5)) * (gearF>1?1.06:gearF<1?0.94:1);
    var vmax = 8300/9.549/(0.82*this.final)*this.wheelR*(this.nosOn?1.05:1);
    if (u > vmax) Fdrive = 0;
  }
  if (this.shift > 0){ this.shift -= dt; Fdrive *= 0.35; }
  var Fxr = Fdrive - FbR*sgn, latR = 1;
  if (inp.hand){ Fxr = -sgn*Math.min(Math.abs(u)*m*2, capR*0.85) + Fdrive*0.3; latR = 0.6; }
  this.spin = false;
  var spinAt = this.diff===0 ? 0.84 : this.diff===2 ? 0.86 : 0.92;
  if (Math.abs(Fxr) > capR*spinAt){ if (Fdrive > 0 && !inp.hand) this.spin = true; Fxr = Math.sign(Fxr)*capR*spinAt; if (this.diff===0 && this.spin) Fxr *= 0.85; }
  var Fyrmax = Math.sqrt(Math.max(capR*capR - Fxr*Fxr, 0))*latR*(this.diff===2 && this.spin ? 0.9 : 1);
  var Fxf = -sgn*Math.min(FbF, capF*0.95);
  var Fyfmax = Math.sqrt(Math.max(capF*capF - Fxf*Fxf, 0));
  var af = Math.atan2(v + a*r, ue) - d*sgn, ar = Math.atan2(v - b*r, ue);
  var Fyf = -Fyfmax*pac(af), Fyr = -Fyrmax*pac(ar);
  this.slipR = Math.abs(ar);
  // drift momentum + nitrous push along the car's nose
  var Fas = 0;
  var FasV = 0, sp0 = Math.max(1, Math.hypot(u, v));
  if (Math.abs(beta) > 0.12 && thr > 0 && u > 2){ var Fm = H.momentum*(1+ax*0.6)*m*3.4*Math.min(1, Math.abs(beta)/0.6)*thr*(this.diff===0?0.8:1)*(this.nosOn?1.15:1); Fas = Fm*u/sp0; FasV = Fm*v/sp0; }
  var drag = 0.4*u*Math.abs(u) + (Math.abs(u)>0.2 ? 0.013*m*G*sgn : u*m*0.5);
  var Fu = Fxr + Fxf*cd - Fyf*sd + Fas - drag;
  var Fv = Fyr + Fyf*cd + Fxf*sd + FasV;
  var du = Fu/m + v*r, dv = Fv/m - u*r;
  var damp = Math.max(0.05, H.yawDamp + this.yawExtra + ax*0.25 + (this.diff===2 && u < 10 ? 0.2 : 0));
  var dr = (a*(Fyf*cd + Fxf*sd) - b*Fyr)/this.I - r*damp;
  // spin guard: past the car's limit, gently pull the slide back
  var lim = H.guard - ax*0.2;
  if (Math.abs(beta) > lim && u > 3) dr -= Math.sign(beta)*(Math.abs(beta)-lim)*9;
  u += du*dt; v += dv*dt; r += dr*dt;
  // low speed / reverse: kinematic blend
  var kb = u < -0.3 ? 1 : 1 - clamp((u-1.5)/3, 0, 1);
  if (kb > 0){
    var dk = this.steerIn*this.lock*0.75, rk = u*Math.tan(dk)/L;
    r += (rk - r)*kb; v += (rk*b - v)*kb;
  }
  if (Math.abs(u) < 0.05 && thr===0 && brk===0){ u *= 0.9; }
  // drift angle control: steer into the slide for more angle (up to ~70 deg), countersteer to straighten.
  // The yaw rate is blended toward the rate that keeps the nose at the target angle off the travel direction.
  var spdNow = Math.hypot(u, v);
  var thv = Math.atan2(u*Math.sin(this.h) + v*Math.cos(this.h), u*Math.cos(this.h) - v*Math.sin(this.h));
  if (this.pthv == null) this.pthv = thv;
  var dth = thv - this.pthv; while (dth > Math.PI) dth -= 2*Math.PI; while (dth < -Math.PI) dth += 2*Math.PI; this.pthv = thv;
  if (wD <= 0) this.tgtS = null;
  if (wD > 0 && spdNow > 6){
    var tgtRaw = clamp(0.25 + 0.32*thr + 0.5*into*(0.45 + 0.55*thr) + (this.nosOn ? 0.2 : 0), 0.05, 1.22); // throttle and steering both set the angle
    if (this.tgtS == null) this.tgtS = Math.abs(beta);
    this.tgtS += clamp(tgtRaw - this.tgtS, -1.6*dt, 1.6*dt); // eases between angles so the slide flows instead of snapping
    var tgt = this.tgtS;
    var cur = this.h - thv; while (cur > Math.PI) cur -= 2*Math.PI; while (cur < -Math.PI) cur += 2*Math.PI;
    var rDes = dth/dt + 3.2*(dir*tgt - cur);
    var kb = H.angleK*(1+ax*0.8)*wD*clamp((spdNow-6)/6, 0, 1);
    r += (rDes - r)*Math.min(1, kb*dt);
    // drift line: the rear pushes the car around the corner, so the path curves while sliding
    var aLat = (H.driftG + ax*0.2)*G*wD*clamp(Math.abs(cur)/0.55, 0.35, 1.15)*(0.75 + 0.35*into)*(1.1 - 0.2*thr)*(this.nosOn ? 1.4 : 1);
    var dPhi = Math.min(Math.abs(beta), aLat/spdNow*dt), phi = Math.atan2(v, u) - Math.sign(beta)*dPhi;
    u = spdNow*Math.cos(phi); v = spdNow*Math.sin(phi);
  }
  // arcade turning: in grip driving the car heads for a target yaw rate and the tyres bite,
  // so it follows its nose instead of washing wide
  var gW = (1 - wD) * clamp((u-3)/5, 0, 1) * (inp.hand ? 0.15 : 1);
  if (gW > 0){
    var rLim = (H.turnG + ax*0.2)*G / Math.max(u, 3);
    var rT = clamp(u*Math.tan(this.steerIn*this.lock*0.9)/L, -rLim, rLim);
    r += (rT - r)*Math.min(1, H.turnK*gW*dt);
    if (!this.spin){ var vk = Math.min(1, H.bite*gW*dt), vn = v*(1-vk), sp2 = u*u + v*v - vn*vn; u = (u>=0?1:-1)*Math.sqrt(Math.max(0, sp2)); v = vn; }
  }
  this.ax = this.ax*0.9 + (du - v*r)*0.1; this.ay = this.ay*0.85 + (dv + u*r)*0.15;
  this.u=u; this.v=v; this.r=r;
  var sh = Math.sin(this.h), ch = Math.cos(this.h);
  this.wvx = u*sh + v*ch; this.wvz = u*ch - v*sh;
  this.x += this.wvx*dt; this.z += this.wvz*dt; this.h += r*dt;
  this.impact = 0;
  if (trk) this.collideTrack(trk, dt);
  // drivetrain for sound / visuals
  var wsp = Math.abs(u) + (this.spin ? 9 + thr*12 : 0);
  if (inp.hand) wsp = Math.abs(u)*0.2;
  var k = 9.549*this.final/this.wheelR;
  var rpm = wsp*GEARS[this.gear-1]*k;
  if (rpm > 7600 && this.gear < 6 && !this.spin){ this.gear++; this.shift = 0.12; this.backfire = 0.12; this.shifted = true; }
  else if (rpm < 3300 && this.gear > 1){ this.gear--; }
  rpm = wsp*GEARS[this.gear-1]*k;
  var idle = 900 + thr*2500;
  this.rpm += (clamp(Math.max(rpm, idle), 800, 8300) - this.rpm)*Math.min(1, dt*12);
  if (this.prevThrottle > 0.6 && thr < 0.1 && this.rpm > 3500){ this.backfire = 0.65; this.liftPop = Math.min(1, (this.rpm - 3000)/4500); this.blowoff = this.turboGain > 0; }
  this.prevThrottle = thr; this.backfire = Math.max(0, this.backfire - dt);
  this.wf += u/this.wheelR*dt; this.wr += (inp.hand ? 0 : (u + (this.spin?14:0))/this.wheelR)*dt;
};
Car.prototype.addNos = function(x){ this.nos = Math.min(1, this.nos + x); };
Car.prototype.syncLocal = function(){
  var sh = Math.sin(this.h), ch = Math.cos(this.h);
  this.u = this.wvx*sh + this.wvz*ch; this.v = this.wvx*ch - this.wvz*sh;
};
Car.prototype.collideTrack = function(trk, dt){
  var hit = 0;
  if (trk.lot){
    var lim = trk.hw - 1.6;
    if (this.x > lim){ this.x = lim; if (this.wvx>0){ hit=this.wvx; this.wvx*=-0.3; this.wvz*=0.9; } }
    if (this.x < -lim){ this.x = -lim; if (this.wvx<0){ hit=-this.wvx; this.wvx*=-0.3; this.wvz*=0.9; } }
    if (this.z > lim){ this.z = lim; if (this.wvz>0){ hit=this.wvz; this.wvz*=-0.3; this.wvx*=0.9; } }
    if (this.z < -lim){ this.z = -lim; if (this.wvz<0){ hit=-this.wvz; this.wvz*=-0.3; this.wvx*=0.9; } }
    // solid props: push the car out of each box and bounce off it
    var bx = trk.boxes || [];
    for (var bi=0; bi<bx.length; bi++){ var B = bx[bi], ca = Math.cos(B.a), sa = Math.sin(B.a), dx = this.x - B.x, dz = this.z - B.z;
      var lx = dx*ca - dz*sa, lz = dx*sa + dz*ca, ex = B.hx + 1.05, ez = B.hz + 1.05;
      if (Math.abs(lx) < ex && Math.abs(lz) < ez){
        var px = ex - Math.abs(lx), pz = ez - Math.abs(lz), nx, nz;
        if (px < pz){ lx = (lx < 0 ? -ex : ex); nx = (dx*ca - dz*sa) < 0 ? -1 : 1; nz = 0; } else { lz = (lz < 0 ? -ez : ez); nz = (dx*sa + dz*ca) < 0 ? -1 : 1; nx = 0; }
        var wnx = nx*ca + nz*sa, wnz = -nx*sa + nz*ca; // normal back in world space
        this.x = B.x + lx*ca + lz*sa; this.z = B.z - lx*sa + lz*ca;
        var vn = this.wvx*wnx + this.wvz*wnz; if (vn < 0){ hit = Math.max(hit, -vn); this.wvx -= 1.35*vn*wnx; this.wvz -= 1.35*vn*wnz; this.wvx *= 0.85; this.wvz *= 0.85; }
      } }
    var gh = trk.lotH ? trk.lotH(this.x, this.z) : 0, sh2 = Math.sin(this.h), ch2 = Math.cos(this.h);
    if (trk.lotH){ var hf = trk.lotH(this.x + sh2*1.3, this.z + ch2*1.3), hb = trk.lotH(this.x - sh2*1.3, this.z - ch2*1.3); this.pitch = Math.atan((hf - hb)/2.6); }
    // little jumps off the ramps: keep some height and fall back down
    this.vy = (this.vy||0) - 9.8*(KD.grav || 1)*dt; this.y += this.vy*dt;
    if (this.y <= gh){ var climb = (gh - (this.yPrevG||0))/Math.max(dt, 1e-3); this.y = gh; this.vy = Math.max(0, Math.min(6, climb*0.9)); if (gh < 0.05 && climb < 0.5) this.vy = 0; }
    this.yPrevG = gh;
  } else {
    var q = trk.query(this.x, this.z, this.hint); this.hint = q.i;
    var limit = trk.wallOff - 1.05;
    if (Math.abs(q.lat) > limit){
      var s = q.lat > 0 ? 1 : -1, pen = Math.abs(q.lat) - limit;
      this.x -= s*q.nx*pen; this.z -= s*q.nz*pen;
      var vn = (this.wvx*q.nx + this.wvz*q.nz)*s;
      if (vn > 0){
        hit = vn;
        this.wvx -= s*q.nx*vn*1.3; this.wvz -= s*q.nz*vn*1.3;
        this.wvx *= 0.93; this.wvz *= 0.93;
      }
    }
    this.y += (q.h - this.y)*Math.min(1, dt*20);
    var i2 = (q.i+1)%trk.N, slope = (trk.H[i2]-trk.H[q.i])/trk.ds;
    this.pitch = Math.atan(slope*Math.cos(this.h - trk.HD[q.i]));
  }
  if (hit){ this.r *= 0.55; this.syncLocal(); this.impact = hit; }
};
// soft push away from another car (only this car is moved)
Car.prototype.bump = function(ox, oz, ovx, ovz, rad){
  var dx = this.x-ox, dz = this.z-oz, d = Math.hypot(dx,dz);
  if (d > rad || d < 0.001) return 0;
  var nx = dx/d, nz = dz/d, pen = rad - d;
  this.x += nx*pen*0.6; this.z += nz*pen*0.6;
  var rel = (this.wvx-ovx)*nx + (this.wvz-ovz)*nz;
  if (rel < 0){ this.wvx -= nx*rel*0.8; this.wvz -= nz*rel*0.8; this.r += (Math.random()-0.5)*rel*0.08; this.syncLocal(); }
  return -rel;
};
KD.Car = Car;

// ---- Bots: kinematic racers following a speed profile with visual drift angle ----
KD.speedProfile = function(trk, latAcc, top, accel, decel){
  var N = trk.N, vmax = new Float32Array(N), i;
  for (i=0;i<N;i++){ var k = Math.abs(trk.K[i]) + 1e-4; vmax[i] = Math.min(top, Math.sqrt(latAcc/k)); }
  for (var pass=0;pass<2;pass++){
    for (i=N-1;i>=0;i--){ var nx = vmax[(i+1)%N]; vmax[i] = Math.min(vmax[i], Math.sqrt(nx*nx + 2*decel*trk.ds)); }
    for (i=0;i<N;i++){ var pv = vmax[(i-1+N)%N]; vmax[(i)%N] = Math.min(vmax[i], Math.sqrt(pv*pv + 2*accel*trk.ds)); }
  }
  return vmax;
};
function Bot(trk, slot, profile, skill, cfg, name){
  var g = trk.gridSlot(slot);
  this.trk = trk; this.s = g.i*trk.ds; this.prog = -(trk.N - g.i)*trk.ds; this.lane = 0; this.laneT = 0; this.latOff = (slot%2===0?1:-1)*trk.hw*0.45;
  this.speed = 0; this.profile = profile; this.skill = skill; this.cfg = cfg; this.name = name;
  this.x = g.x; this.z = g.z; this.y = g.h; this.h = g.heading; this.yawOff = 0; this.wvx = 0; this.wvz = 0; this.lap = 0; this.done = false; this.finishT = 0;
  this.wobble = Math.random()*10; this.wf = 0; this.drift = 0;
}
Bot.prototype.step = function(dt, playerProg, rubber){
  var trk = this.trk, N = trk.N, ds = trk.ds;
  var fi = ((this.s/ds)%N+N)%N, i0 = Math.floor(fi), i1 = (i0+1)%N, t = fi - i0;
  var target = this.profile[i0]*this.skill*(this.done?0.6:1);
  if (rubber){ var gap = playerProg - this.prog; target *= clamp(1 + gap*0.0009, 0.9, 1.08); }
  var acc = target > this.speed ? 6.5*this.skill : -14;
  this.speed += clamp(target - this.speed, -14*dt, Math.abs(acc)*dt);
  this.s += this.speed*dt; this.prog += this.speed*dt;
  this.wobble += dt;
  var k = trk.K[i0], lane = clamp(-Math.sign(k)*Math.min(1, Math.abs(k)*40)*trk.hw*0.5 + Math.sin(this.wobble*0.3)*1.2, -trk.hw*0.7, trk.hw*0.7);
  this.latOff += (lane - this.latOff)*Math.min(1, dt*0.8);
  var X = trk.X[i0] + (trk.X[i1]-trk.X[i0])*t, Z = trk.Z[i0] + (trk.Z[i1]-trk.Z[i0])*t;
  var nx = trk.TZ[i0], nz = -trk.TX[i0];
  var px = this.x, pz = this.z;
  this.x = X + nx*this.latOff; this.z = Z + nz*this.latOff; this.y = trk.H[i0] + (trk.H[i1]-trk.H[i0])*t;
  this.wvx = (this.x-px)/Math.max(dt,1e-4); this.wvz = (this.z-pz)/Math.max(dt,1e-4);
  var hd = trk.HD[i0], dh = trk.HD[i1]-hd; while(dh>Math.PI)dh-=2*Math.PI; while(dh<-Math.PI)dh+=2*Math.PI;
  var want = clamp(trk.K[(i0+4)%N]*this.speed*this.speed*0.03, -0.75, 0.75);
  this.drift += (want - this.drift)*Math.min(1, dt*2.5);
  this.h = hd + dh*t + this.drift;
  this.wf += this.speed/0.31*dt;
};
KD.Bot = Bot;
})();
