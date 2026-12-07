// Kaido Drift - Skyrocket flight (the secret car). Free drift only.
// On the ground it drives like any car (with unlimited boost). J jumps, J again in the air is a
// double jump, and boosting in the air pushes the car along its nose so it can fly.
// Air control: W/S pitch (W = nose down), A/D turn, hold Space + A/D to roll.
// Second jump with a direction held is a flip, like Rocket League: W front flip, S back flip,
// A/D side flip, each with a burst of speed that way. With no direction it is a high double jump.
(function(){
var R = KD.Rocket = {};
var G = 13, THRUST = 27, JUMP = 7, DJUMP = 10, MAXV = 62, FLIP_T = 0.6, FLIP_V = 11;

R.is = function(c){ return !!(c && c.cfg && KD.carDef(c.cfg.car).rocket); };
function groundAt(c, trk){
  if (trk.lot) return trk.lotH ? trk.lotH(c.x, c.z) : 0;
  var q = trk.query(c.x, c.z, c.hint); c.hint = q.i; return q.h;
}
function wrap(a){ while (a > Math.PI) a -= 2*Math.PI; while (a < -Math.PI) a += 2*Math.PI; return a; }

// once per frame: unlimited boost, and J presses become jumps
R.frame = function(c, inp, A){
  c.nos = 1;
  var j = !!inp.hop, edge = j && !c.jHeld; c.jHeld = j;
  if (!edge) return;
  if (!c.fly){
    c.fly = true; c.jumps = 1; c.airT = 0; c.vy = JUMP;
    c.fvx = c.wvx; c.fvz = c.wvz; c.fp = c.pitch || 0; c.fr = 0; c.pr = c.yr = c.rr = 0;
    A.burst(380, 0.16, 0.35); A.burst(2400, 0.1, 0.08, 'highpass');
  } else if (c.jumps > 0 && !c.flip){
    c.jumps--;
    var fwd = (inp.throttle||0) - (inp.brake||0), side = inp.steer||0;
    if (Math.abs(fwd) > 0.3 || Math.abs(side) > 0.3){
      // flip: spin once around the chosen axis and get pushed that way
      var sh = Math.sin(c.h), ch = Math.cos(c.h), pitchFlip = Math.abs(fwd) >= Math.abs(side);
      if (pitchFlip){ var d = fwd > 0 ? 1 : -1; c.fvx += sh*FLIP_V*d; c.fvz += ch*FLIP_V*d; c.flip = { axis:'p', dir:-d, t:0, a0:c.fp }; }
      else { var sd = side > 0 ? 1 : -1; c.fvx += ch*FLIP_V*sd; c.fvz += -sh*FLIP_V*sd; c.flip = { axis:'r', dir:-sd, t:0, a0:c.fr }; }
      c.vy = Math.max(c.vy, 1.5); c.pr = c.yr = c.rr = 0;
      A.burst(700, 0.22, 0.3); A.burst(3000, 0.18, 0.08, 'highpass');
    } else { c.vy = Math.max(c.vy, 0) + DJUMP; A.burst(520, 0.14, 0.3); }
  }
};

// physics substep: normal driving on the ground, flight in the air
R.step = function(c, inp, dt, trk, assist){
  if (!c.fly){ c.step(inp, dt, trk, assist); c.bank = 0; return; }
  c.airT += dt;
  var Gs = G*(KD.grav || 1);
  if (c.flip){ // flipping: the spin takes over the air controls until it is done
    var fl = c.flip, rate = 2*Math.PI/FLIP_T*fl.dir; fl.t += dt;
    if (fl.t >= FLIP_T){ if (fl.axis === 'p') c.fp = fl.a0; else c.fr = fl.a0; c.flip = null; }
    else if (fl.axis === 'p') c.fp = wrap(c.fp + rate*dt); else c.fr = wrap(c.fr + rate*dt);
    c.pr = c.yr = c.rr = 0;
  }
  var roll = !!inp.hand;
  var tp = ((inp.brake||0) - (inp.throttle||0))*3.4, ty = roll ? 0 : (inp.steer||0)*2.6, tr = roll ? -(inp.steer||0)*4.2 : 0;
  var k = Math.min(1, dt*9);
  if (c.flip){ tp = ty = tr = 0; }
  c.pr += (tp - c.pr)*k; c.yr += (ty - c.yr)*k; c.rr += (tr - c.rr)*k;
  c.fp = wrap(c.fp + c.pr*dt); c.h = wrap(c.h + c.yr*dt); c.fr = wrap(c.fr + c.rr*dt);
  var boosting = !!inp.nos, cp = Math.cos(c.fp);
  if (boosting){ c.fvx += Math.sin(c.h)*cp*THRUST*dt; c.vy += Math.sin(c.fp)*THRUST*dt; c.fvz += Math.cos(c.h)*cp*THRUST*dt; }
  c.vy -= Gs*dt;
  var dr = 1 - 0.06*dt; c.fvx *= dr; c.fvz *= dr;
  var sp = Math.hypot(c.fvx, c.vy, c.fvz); if (sp > MAXV){ var f = MAXV/sp; c.fvx *= f; c.vy *= f; c.fvz *= f; }
  c.x += c.fvx*dt; c.y += c.vy*dt; c.z += c.fvz*dt;
  if (trk.lot){ // stay inside the parking lot walls
    var lim = trk.hw - 1.6;
    if (Math.abs(c.x) > lim){ c.x = lim*Math.sign(c.x); c.fvx *= -0.3; }
    if (Math.abs(c.z) > lim){ c.z = lim*Math.sign(c.z); c.fvz *= -0.3; }
  }
  var gh = groundAt(c, trk);
  if (c.y <= gh && c.vy <= 0 && c.airT > 0.12){
    // touch down: back to normal driving, keep the speed you landed with
    var hard = -c.vy;
    c.fly = false; c.flip = null; c.y = gh; c.vy = 0; c.yPrevG = gh; c.pitch = 0; c.bank = 0; c.r = 0;
    c.wvx = c.fvx; c.wvz = c.fvz; c.syncLocal();
    c.impact = hard > 7 ? hard*0.5 : 0;
    return;
  }
  if (c.y < gh) c.y = gh;
  // values the HUD, camera, sound and visuals read
  c.wvx = c.fvx; c.wvz = c.fvz; c.syncLocal();
  c.pitch = c.fp; c.bank = c.fr; c.nosOn = boosting; c.prevThrottle = boosting ? 1 : (inp.throttle||0);
  c.rpm += ((boosting ? 7200 : 3800) - c.rpm)*Math.min(1, dt*3);
  c.slipR = 0; c.spin = false; c.delta = 0; c.impact = 0; c.backfire = 0;
  c.wf = (c.wf||0) + 6*dt; c.wr = c.wf;
};
})();
