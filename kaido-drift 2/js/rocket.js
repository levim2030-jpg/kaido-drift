// Kaido Drift - Skyrocket flight (the secret car). Free drift only.
// On the ground it drives like any car (with unlimited boost). J jumps, J again in the air is a
// double jump, and boosting in the air pushes the car along its nose so it can fly.
// Air control: W/S pitch (W = nose down), A/D turn, hold Space + A/D to roll.
(function(){
var R = KD.Rocket = {};
var G = 13, THRUST = 27, JUMP = 7, DJUMP = 6, MAXV = 62;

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
  } else if (c.jumps > 0){
    c.jumps--; c.vy = Math.max(c.vy, 0) + DJUMP; A.burst(520, 0.14, 0.3);
  }
};

// physics substep: normal driving on the ground, flight in the air
R.step = function(c, inp, dt, trk, assist){
  if (!c.fly){ c.step(inp, dt, trk, assist); c.bank = 0; return; }
  c.airT += dt;
  var roll = !!inp.hand;
  var tp = ((inp.brake||0) - (inp.throttle||0))*3.4, ty = roll ? 0 : (inp.steer||0)*2.6, tr = roll ? -(inp.steer||0)*4.2 : 0;
  var k = Math.min(1, dt*9);
  c.pr += (tp - c.pr)*k; c.yr += (ty - c.yr)*k; c.rr += (tr - c.rr)*k;
  c.fp = wrap(c.fp + c.pr*dt); c.h = wrap(c.h + c.yr*dt); c.fr = wrap(c.fr + c.rr*dt);
  var boosting = !!inp.nos, cp = Math.cos(c.fp);
  if (boosting){ c.fvx += Math.sin(c.h)*cp*THRUST*dt; c.vy += Math.sin(c.fp)*THRUST*dt; c.fvz += Math.cos(c.h)*cp*THRUST*dt; }
  c.vy -= G*dt;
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
    c.fly = false; c.y = gh; c.vy = 0; c.yPrevG = gh; c.pitch = 0; c.bank = 0; c.r = 0;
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
