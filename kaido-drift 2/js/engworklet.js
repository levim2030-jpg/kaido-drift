// Kaido Drift - engine sound worklet.
// Each cylinder fires a short exhaust pulse at its real crank angle (4-stroke cycle = 720 degrees).
// Pulses travel down one exhaust pipe per bank (a delay line with reflection = pipe resonance),
// then through a muffler filter. Small random changes per firing keep it from sounding like a buzzer.
var ENGINES = {
  //      firing angles (deg)                 bank per cylinder        pulse len (deg)  pipe ms per bank  rpm scale  level
  i3:    { fire:[0,240,480],                      bank:[0,0,0],                 dur:95,  pipe:[4.6,4.6], scale:1.0,  lvl:0.98, rough:0.16, pf:0.8, mix:0.35, lp:3200 },
  i4:    { fire:[0,180,360,540],                  bank:[0,0,0,0],               dur:85,  pipe:[3.9,3.9], scale:1.0,  lvl:1.0,  rough:0.1, pf:1.0, mix:0.22, lp:4200 },
  i6:    { fire:[0,120,240,360,480,600],          bank:[0,0,0,0,0,0],           dur:75,  pipe:[3.1,3.1], scale:1.0,  lvl:1.02, rough:0.07, pf:1.28, mix:0.3, lp:5200 },
  v2:    { fire:[0,270],                          bank:[0,0],                   dur:120, pipe:[5.2,5.2], scale:0.75, lvl:1.08, rough:0.2, pf:0.55, mix:0.5, lp:1700 },
  v4:    { fire:[0,90,360,450],                   bank:[0,1,0,1],               dur:95,  pipe:[3.7,4.4], scale:0.9,  lvl:1.05, rough:0.13, pf:0.9, mix:0.38, lp:3000 },
  v6:    { fire:[0,120,240,360,480,600],          bank:[0,1,0,1,0,1],           dur:80,  pipe:[3.4,3.9], scale:0.95, lvl:1.04,  rough:0.08, pf:1.15, mix:0.3, lp:4000 },
  v8:    { fire:[0,90,180,270,360,450,540,630],   bank:[0,1,0,0,1,0,1,1],       dur:85,  pipe:[4.4,5.3], scale:0.82, lvl:1.04,  rough:0.11, pf:0.82, mix:0.5, lp:1900 },
  v10:   { fire:[0,72,144,216,288,360,432,504,576,648], bank:[0,1,0,1,0,1,0,1,0,1], dur:68, pipe:[2.9,3.3], scale:0.92, lvl:1.12, rough:0.06, pf:1.45, mix:0.35, lp:6000 },
  v12:   { fire:[0,60,120,180,240,300,360,420,480,540,600,660], bank:[0,1,0,1,0,1,0,1,0,1,0,1], dur:58, pipe:[2.4,2.7], scale:0.95, lvl:1.22, rough:0.04, pf:1.7, mix:0.32, lp:7000 },
  v16:   { fire:[0,45,90,135,180,225,270,315,360,405,450,495,540,585,630,675], bank:[0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1], dur:50, pipe:[3.0,3.4], scale:0.72, lvl:1.38, rough:0.04, pf:1.35, mix:0.42, lp:3800 },
  rotary:{ fire:[0,180,360,540],                  bank:[0,0,0,0],               dur:160, pipe:[2.7,2.7], scale:1.0,  lvl:0.84, rough:0.22, buzz:1, pf:1.35, mix:0.45, lp:6500 },
  ev:    { electric:1 }
};
var KINDS = ['i4','i3','i6','v2','v4','v6','v8','v10','v12','v16','rotary','ev'];
// pitch of the free BaseCar recordings (Bungee Engine Audio, MIT) measured every 0.5 s
var ACCF = [50,51,54,57,60,63,66,69,72,75,79,82,86,89,94,98,102,108,113,120,127,134,141,149,156,164,171,178,186,192,199];
var DCCF = [192,185,178,172,166,159,154,149,143,138,133,128,123,118,112,106,99,94,89,84,80,76,71,67,61,56,51,42,41];
// time (s) in a recording where its pitch equals f
function timeFor(tab, f){
  var up = tab[tab.length-1] > tab[0], n = tab.length;
  for (var i = 0; i < n-1; i++){ var a = tab[i], b = tab[i+1]; if ((up && f >= a && f <= b) || (!up && f <= a && f >= b)) return (i + (f - a)/(b - a || 1))*0.5; }
  return up ? (f < tab[0] ? 0 : (n-1)*0.5) : (f > tab[0] ? 0 : (n-1)*0.5);
}
function mod(a, m){ a %= m; return a < 0 ? a + m : a; }

class KDEngine extends AudioWorkletProcessor {
  static get parameterDescriptors(){
    return [
      { name:'rpm', defaultValue:900, minValue:0, maxValue:20000, automationRate:'k-rate' },
      { name:'load', defaultValue:0, minValue:0, maxValue:1, automationRate:'k-rate' },
      { name:'tone', defaultValue:1, minValue:0, maxValue:2, automationRate:'k-rate' },
      { name:'kind', defaultValue:0, minValue:0, maxValue:20, automationRate:'k-rate' }
    ];
  }
  constructor(opts){
    super(opts);
    this.sr = sampleRate; this.th = 0; this.rpm = 900; this.load = 0; this.tone = 1;
    this.seed = 1234567;
    this.pA = new Float32Array(24); this.pPos = new Float32Array(24); this.pLen = new Float32Array(24); this.pBank = new Uint8Array(24); this.pN = new Float32Array(24); this.np = 0;
    this.dl = [new Float32Array(2048), new Float32Array(2048)]; this.dw = 0;
    this.f = [[0,0],[0,0]]; this.hpY = 0; this.hpX = 0; this.tY = 0; this.tX = 0; this.mix = 0; this.ph = 0; this.ph2 = 0; this.lfo = 0;
    var o = arguments[0] && arguments[0].processorOptions; this.setType(o && o.type || 'i4');
    this.buf = null; this.gl = Math.round(0.07*this.sr); this.hop = this.gl >> 1; this.gc = 0;
    this.gr = []; for (var g = 0; g < 6; g++) this.gr.push({ on:false, src:null, pos:0, rate:1, i:0, w:0 });
    this.lpS = 0; this.mixS = 1;
    var self = this; this.port.onmessage = function(e){ if (e.data && e.data.acc) self.buf = e.data; };
  }
  rnd(){ this.seed = (this.seed*1664525 + 1013904223) >>> 0; return this.seed/4294967296; }
  setType(t){
    var E = ENGINES[t] || ENGINES.i4; this.E = E; this.type = t;
    this.jit = new Float32Array(E.fire ? E.fire.length : 0);
    this.norm = E.fire ? 1/Math.sqrt(E.fire.length/4) : 1;
  }
  fire(bank, amp, len){
    var i = this.np < 24 ? this.np++ : 0;
    this.pA[i] = amp; this.pPos[i] = 0; this.pLen[i] = len; this.pBank[i] = bank; this.pN[i] = 0.25 + this.rnd()*0.5;
  }
  grain(src, t, rate, w){
    if (!src || w < 0.001) return;
    for (var g = 0; g < this.gr.length; g++){ var G = this.gr[g]; if (!G.on){ G.on = true; G.src = src; G.pos = Math.max(0, Math.min(src.length - this.gl*rate - 2, t*this.sr + (this.rnd()-0.5)*0.01*this.sr)); G.rate = rate; G.i = 0; G.w = w; return; } }
  }
  grains(){
    var v = 0, gl = this.gl;
    for (var g = 0; g < this.gr.length; g++){ var G = this.gr[g]; if (!G.on) continue;
      var p = G.pos + G.i*G.rate, i0 = p|0, fr = p - i0, sm = G.src[i0]*(1-fr) + G.src[i0+1]*fr;
      v += sm*G.w*(0.5 - 0.5*Math.cos(2*Math.PI*G.i/gl));
      if (++G.i >= gl) G.on = false; }
    return v;
  }
  process(inputs, outputs, params){
    var out = outputs[0][0]; if (!out) return true;
    var kind = KINDS[Math.round(params.kind[0])] || 'i4'; if (kind !== this.type) this.setType(kind);
    var n = out.length, sr = this.sr, E = this.E;
    var rpmT = params.rpm[0], loadT = params.load[0], toneT = params.tone[0];
    if (E.electric){ this.electric(out, n, rpmT, loadT); return true; }
    var fireA = E.fire, banks = E.bank, nc = fireA.length;
    var d0 = Math.round(E.pipe[0]*sr/1000), d1 = Math.round(E.pipe[1]*sr/1000);
    for (var s = 0; s < n; s++){
      this.rpm += (rpmT - this.rpm)*0.0025; this.load += (loadT - this.load)*0.003; this.tone += (toneT - this.tone)*0.001;
      var rpm = this.rpm*E.scale, load = this.load;
      var dps = rpm/60*360/sr, prev = this.th; this.th += dps;
      if (this.th >= 720){ this.th -= 720; for (var j=0;j<nc;j++) this.jit[j] = (this.rnd()-0.5)*(E.rough*14); }
      // fire any cylinder whose angle we just passed
      for (var k = 0; k < nc; k++){
        var a = fireA[k] + this.jit[k];
        if (mod(a - prev, 720) < dps){
          var amp = (0.22 + 0.78*load)*(1 + (this.rnd()-0.5)*2*E.rough);
          if (load < 0.05 && rpm > 1800){ amp = 0.14 + this.rnd()*0.06; if (this.rnd() < 0.012*this.tone) amp = 0.9; } // overrun burble and pops
          var len = Math.min(0.0075*sr, Math.max(0.0007*sr, E.dur/dps));
          this.fire(banks[k], amp, len);
        }
      }
      // sum the active pulses per bank
      var in0 = 0, in1 = 0;
      for (var p = 0; p < this.np; p++){
        var x = this.pPos[p]/this.pLen[p];
        if (x >= 1){ this.np--; this.pA[p] = this.pA[this.np]; this.pPos[p] = this.pPos[this.np]; this.pLen[p] = this.pLen[this.np]; this.pBank[p] = this.pBank[this.np]; this.pN[p] = this.pN[this.np]; p--; continue; }
        // sharp rise, slower fall (exhaust valve blowdown), with a bit of turbulence
        var env = x < 0.1 ? x/0.1 : Math.pow((1 - x)/0.9, 1.8);
        var v = this.pA[p]*env*(1 + (this.rnd()*2 - 1)*this.pN[p]*(E.buzz ? 0.9 : 0.35));
        if (this.pBank[p]) in1 += v; else in0 += v;
        this.pPos[p]++;
      }
      // exhaust pipes: delay with an inverting reflection from the open end
      var w = this.dw, L0 = this.dl[0], L1 = this.dl[1];
      var y0 = in0 - 0.55*L0[(w - d0 + 2048) & 2047];
      var y1 = in1 - 0.55*L1[(w - d1 + 2048) & 2047];
      L0[w] = y0; L1[w] = y1; this.dw = (w + 1) & 2047;
      // muffler: 2-pole low-pass, opens up with throttle, rpm and the exhaust choice
      var fc = Math.min(0.6, (520 + this.tone*800 + load*1100 + rpm*0.12)/sr*Math.PI*2), q = 0.55;
      var f0 = this.f[0], f1 = this.f[1];
      f0[0] += fc*(y0 - f0[0] - q*(f0[0] - f0[1])); f0[1] += fc*(f0[0] - f0[1]);
      f1[0] += fc*(y1 - f1[0] - q*(f1[0] - f1[1])); f1[1] += fc*(f1[0] - f1[1]);
      var m = f0[1] + f1[1]*0.95;
      // rasp: turbulent noise riding on each pulse, high-passed so it adds bite without hiss between firings
      var turb = (in0 + in1)*(this.rnd()*2 - 1)*(0.05 + 0.08*load)*(0.55 + 0.45*this.tone)*(E.buzz ? 1.8 : 1);
      this.tY = 0.9*(this.tY + turb - this.tX); this.tX = turb; m += this.tY;
      // DC blocker and gentle saturation
      var hp = m - this.hpX + 0.995*this.hpY; this.hpX = m; this.hpY = hp;
      var o = hp*E.lvl*this.norm*2.4*(1 + 0.25*load);
      var syn = o/(1 + Math.abs(o)*0.6);
      // recorded layer: grains taken from the rev-up (on throttle) and rev-down (off throttle) recordings at the matching pitch
      var B = this.buf, rec = 0, mixT = B ? E.mix : 1;
      this.mixS += (mixT - this.mixS)*0.0005;
      if (B){
        if (--this.gc <= 0){
          this.gc = this.hop;
          var fT = rpm/30*E.pf, wi = Math.max(0, Math.min(1, (58 - fT)/16))*(1 - 0.6*load), wa = (1 - wi)*load, wd = (1 - wi)*(1 - load);
          var fa = Math.max(ACCF[0], Math.min(ACCF[ACCF.length-1], fT)), fd = Math.max(DCCF[DCCF.length-1], Math.min(DCCF[0], fT));
          this.grain(B.acc, timeFor(ACCF, fa), Math.max(0.5, Math.min(2.4, fT/fa)), wa);
          this.grain(B.dcc, timeFor(DCCF, fd), Math.max(0.5, Math.min(2.4, fT/fd)), wd);
          this.grain(B.idle, 0.2 + this.rnd()*(B.idle.length/this.sr - 0.6), Math.max(0.6, Math.min(1.8, fT/41)), wi);
        }
        rec = this.grains();
        var a = Math.min(1, E.lp/sr*Math.PI*2*(0.7 + 0.5*this.tone)); this.lpS += a*(rec - this.lpS); rec = this.lpS*(3.4 + 0.8*load);
        rec = rec/(1 + Math.abs(rec)*0.4);
      }
      out[s] = syn*this.mixS + rec*(1 - this.mixS);
    }
    for (var c = 1; c < outputs[0].length; c++) outputs[0][c].set(out);
    return true;
  }
  electric(out, n, rpmT, loadT){
    var sr = this.sr;
    for (var s = 0; s < n; s++){
      this.rpm += (rpmT - this.rpm)*0.0025; this.load += (loadT - this.load)*0.003;
      var f = 70 + this.rpm*0.26, g = (0.03 + 0.6*this.load)*Math.max(0.12, Math.min(1, (this.rpm - 900)/2500)); // near silent when idling, like a real EV
      this.ph += f/sr*Math.PI*2; if (this.ph > 1e4) this.ph -= Math.PI*2*1000;
      this.ph2 += f*0.43/sr*Math.PI*2; if (this.ph2 > 1e4) this.ph2 -= Math.PI*2*1000;
      this.lfo += 5.3/sr;
      var v = Math.sin(this.ph)*0.55 + Math.sin(2*this.ph)*0.12 + Math.sin(3*this.ph + 0.4)*0.05 + Math.sin(this.ph2)*0.22*(0.4 + 0.6*this.load);
      v *= 1.35*g*(1 + 0.04*Math.sin(this.lfo*Math.PI*2));
      out[s] = v*0.9 + (this.rnd()*2 - 1)*0.006*g;
    }
  }
}
registerProcessor('kd-engine', KDEngine);
