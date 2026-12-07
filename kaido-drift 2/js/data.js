// Kaido Drift - static data: cars, tracks, customization options
var KD = window.KD = {};

// Original JDM-inspired designs (not licensed models). Real-world proportions in metres.
// b: body shape. t = 0 at rear bumper, 1 at front bumper.
KD.CARS = [
  { id:'kitsune', engine:'i4', name:'Kitsune S', tag:'90s FR coupe', diff:'Easy', desc:'Balanced, forgiving and happy to hold angle all day. The best first car.',
    mass:1240, power:185000, wf:0.54, len:4.445, W:1.695, L:2.525, fo:0.88, r:0.315, tw:0.225, mu:1.08, lock:56, color:'#d8263a', color2:'#141414',
    b:{style:'coupe', tail:0.97, deck:0.99, belt:0.94, hood:0.83, nose:0.66, roof:1.285, c0:0.20, rr:0.34, rf:0.58, c1:0.73, lights:'slim', tails:'rect', cp:0.04} },
  { id:'shiden', engine:'i4', name:'Shiden 180', tag:'pop-up fastback', diff:'Easy', desc:'Long, smooth and predictable. Pop-up lights and a lazy, stable slide.',
    mass:1230, power:175000, wf:0.54, len:4.54, W:1.69, L:2.475, fo:0.95, r:0.31, tw:0.225, mu:1.06, lock:55, color:'#f2f2f2', color2:'#1f1f22',
    b:{style:'fastback', tail:0.98, deck:1.0, belt:0.93, hood:0.80, nose:0.64, roof:1.29, c0:0.07, rr:0.33, rf:0.57, c1:0.72, lights:'popup', tails:'bar', cp:0.07} },
  { id:'ryu', engine:'i6', name:'Ryu Chaser', tag:'4-door turbo sedan', diff:'Easy', desc:'Long wheelbase, turbo six, four doors. Slides forever and never bites.',
    mass:1450, power:220000, wf:0.54, len:4.715, W:1.755, L:2.73, fo:0.92, r:0.32, tw:0.235, mu:1.08, lock:55, color:'#c7ccd1', color2:'#141414',
    b:{style:'sedan', tail:0.99, deck:1.0, belt:0.96, hood:0.86, nose:0.70, roof:1.39, c0:0.22, rr:0.33, rf:0.60, c1:0.74, lights:'rect', tails:'bar', cp:0.04, bp:true} },
  { id:'kei', engine:'i3', name:'Mame Kei', tag:'kei truck (for fun)', diff:'Easy', desc:'Tiny, slow and hilarious. Wins no races, wins every heart.',
    mass:720, power:52000, wf:0.50, len:3.395, W:1.475, L:1.90, fo:0.30, r:0.26, tw:0.165, mu:1.0, lock:52, color:'#e8eef2', color2:'#3b3b3b',
    b:{style:'truck', tail:0.95, deck:0.92, belt:1.02, hood:1.0, nose:0.95, roof:1.73, c0:0.56, rr:0.60, rf:0.93, c1:0.99, lights:'round', tails:'rect', cp:0.03} },
  { id:'hayate', engine:'i4', name:'Hayate 86', tag:'80s hatchback', diff:'Medium', desc:'Light and honest but low on power. Keep your momentum and it rewards you.',
    mass:950, power:115000, wf:0.53, len:4.20, W:1.625, L:2.40, fo:0.80, r:0.29, tw:0.205, mu:1.06, lock:52, color:'#f2f2f2', color2:'#141414',
    b:{style:'hatch', tail:0.98, deck:1.0, belt:0.93, hood:0.86, nose:0.70, roof:1.33, c0:0.05, rr:0.22, rf:0.60, c1:0.75, lights:'popup', tails:'bar', cp:0.08, bp:true} },
  { id:'raijin', engine:'i6', name:'Raijin GT', tag:'twin-turbo coupe', diff:'Medium', desc:'Heavy but brutal. Huge power keeps it sideways, weight makes it push.',
    mass:1560, power:300000, wf:0.56, len:4.60, W:1.785, L:2.665, fo:0.95, r:0.33, tw:0.245, mu:1.10, lock:53, color:'#2a5bd7', color2:'#101010',
    b:{style:'coupe', tail:1.0, deck:1.03, belt:0.96, hood:0.88, nose:0.72, roof:1.36, c0:0.21, rr:0.31, rf:0.57, c1:0.72, lights:'big', tails:'quad', cp:0.05} },
  { id:'tora', engine:'i6', name:'Tora Supreme', tag:'straight-six legend', diff:'Medium', desc:'Smooth six, long nose, big power. Wants a committed driver.',
    mass:1490, power:255000, wf:0.53, len:4.52, W:1.81, L:2.55, fo:0.93, r:0.33, tw:0.245, mu:1.09, lock:54, color:'#ff6a13', color2:'#141414',
    b:{style:'fastback', tail:0.98, deck:0.99, belt:0.93, hood:0.81, nose:0.62, roof:1.275, c0:0.12, rr:0.31, rf:0.56, c1:0.71, lights:'projector', tails:'round', cp:0.06} },
  { id:'kaminari', engine:'v6', name:'Kaminari Z', tag:'V6 roadster coupe', diff:'Medium', desc:'Short overhangs, wide track, torquey V6. A great all-rounder.',
    mass:1440, power:230000, wf:0.53, len:4.31, W:1.815, L:2.65, fo:0.82, r:0.34, tw:0.245, mu:1.10, lock:54, color:'#f5c400', color2:'#141414',
    b:{style:'fastback', tail:1.0, deck:1.03, belt:0.99, hood:0.85, nose:0.66, roof:1.315, c0:0.10, rr:0.29, rf:0.52, c1:0.68, lights:'big', tails:'rect', cp:0.08} },
  { id:'oni', engine:'rotary', name:'Oni RX', tag:'rotary sports car', diff:'Hard', desc:'Screaming rotary, short wheelbase, razor sharp. Snaps if you get lazy.',
    mass:1260, power:205000, wf:0.50, len:4.285, W:1.76, L:2.425, fo:0.82, r:0.32, tw:0.235, mu:1.12, lock:52, color:'#c4161c', color2:'#101010',
    b:{style:'fastback', tail:0.93, deck:0.95, belt:0.88, hood:0.74, nose:0.58, roof:1.23, c0:0.12, rr:0.33, rf:0.53, c1:0.70, lights:'popup', tails:'round', cp:0.05} },
  { id:'hayabusa', engine:'i4', name:'Hayabusa RS', tag:'high-rev roadster', diff:'Hard', desc:'Open top, 9000 rpm, tiny wheelbase. Pure skill, zero forgiveness.',
    mass:1250, power:184000, wf:0.50, len:4.135, W:1.75, L:2.40, fo:0.80, r:0.32, tw:0.235, mu:1.12, lock:50, color:'#e8e8ea', color2:'#141414',
    b:{style:'roadster', tail:0.98, deck:0.97, belt:0.92, hood:0.82, nose:0.62, roof:1.20, c0:0.34, rr:0.40, rf:0.555, c1:0.64, lights:'slim', tails:'rect', cp:0.03} },
  { id:'tengu', engine:'v6', name:'Tengu GT', tag:'modern super GT', diff:'Hard', desc:'Monster twin-turbo power and modern bulk. Fast, but it fights back.',
    mass:1740, power:420000, wf:0.55, len:4.71, W:1.895, L:2.78, fo:0.98, r:0.35, tw:0.255, mu:1.12, lock:52, color:'#7a7f86', color2:'#101010',
    b:{style:'fastback', tail:1.02, deck:1.05, belt:0.99, hood:0.88, nose:0.68, roof:1.37, c0:0.16, rr:0.30, rf:0.55, c1:0.70, lights:'big', tails:'quad', cp:0.06} },
];
KD.carDef = function(id){ return KD.CARS.find(function(c){ return c.id===id; }) || KD.CARS[0]; };

// handling profiles per difficulty
KD.HANDLING = {
  Easy:   { align:0.95, slipCap:0.23, yawDamp:0.7, hold:1.12, momentum:1.35, guard:1.25, initGrip:0.92, angleK:4.2, turnG:1.55, turnK:7, bite:4, driftG:1.3 },
  Medium: { align:0.86, slipCap:0.24, yawDamp:0.45, hold:1.06, momentum:1.1,  guard:1.3, initGrip:1.0, angleK:3.8, turnG:1.4, turnK:5.5, bite:3, driftG:1.2 },
  Hard:   { align:0.6, slipCap:0.25, yawDamp:0.25, hold:0.97, momentum:0.75,  guard:1.22,  initGrip:1.08, angleK:1.6, turnG:1.25, turnK:4, bite:2, driftG:1.05 }
};

KD.PAINTS = ['#f2f2f2','#111111','#7a7f86','#c7ccd1','#d8263a','#8c0f1f','#ff6a13','#f5c400','#c6e600','#1fa34a',
  '#0b5d3a','#12b5b0','#2a5bd7','#0c2a6b','#6a3fd2','#ff4fa3','#ffb7c5','#8a5a2b','#e3c08a','#00e5ff','#3b2a20','#b9a7ff','#ff8f6b','#2e3440'];
KD.FINISHES = [
  {id:'gloss', name:'Gloss', metal:0.1, rough:0.28, cc:1},
  {id:'metallic', name:'Metallic', metal:0.6, rough:0.32, cc:1},
  {id:'pearl', name:'Pearl', metal:0.35, rough:0.2, cc:1, pearl:true},
  {id:'matte', name:'Matte', metal:0.05, rough:0.82, cc:0},
  {id:'satin', name:'Satin', metal:0.3, rough:0.5, cc:0.3},
  {id:'chrome', name:'Chrome', metal:1.0, rough:0.05, cc:1},
  {id:'candy', name:'Candy', metal:0.85, rough:0.12, cc:1, candy:true},
];
KD.RIMS = ['Five Spoke','Mesh','Deep Dish','Turbofan','Six Spoke','Steelie','Y-Spoke','Ten Spoke','Seven Spoke'];
KD.RIMCOLORS = ['#c9ccd0','#e8e8e8','#ffffff','#9aa0a8','#6b7078','#3a3d44','#1b1b1b','#0b0b0b','#d4af37','#f2c94c','#b87333','#8a5a2b','#e3c08a',
  '#ff2d55','#d8263a','#8c0f1f','#ff6a13','#ffb000','#f5e400','#c6e600','#39d353','#1fa34a','#0b5d3a','#12b5b0','#38e1ff','#2a7bd7','#2a5bd7','#0c2a6b',
  '#7a5cff','#6a3fd2','#ff4fa3','#ffb7c5'];
KD.RIMFIN = [{name:'Gloss', metal:0.6, rough:0.25},{name:'Chrome', metal:1, rough:0.04},{name:'Matte', metal:0.2, rough:0.7},{name:'Brushed', metal:0.9, rough:0.35},{name:'Satin', metal:0.5, rough:0.45},{name:'Anodized', metal:0.85, rough:0.18}];
KD.SPOILERS = ['None','Lip','Ducktail','GT Wing','Tall Wing','Swan Neck','Roof Spoiler'];
KD.FRONTS = ['Stock','Front Lip','Lip + Canards','Splitter'];
KD.KITS = ['Stock','Overfenders','Widebody'];
KD.SKIRTS = ['Stock','Side Skirts'];
KD.DIFFUSERS = ['Stock','Diffuser'];
KD.HOODS = ['Paint','Vented','Carbon','Carbon Vented'];
KD.ROOFS = ['Paint','Carbon','Gloss Black'];
KD.EXHAUSTS = ['Single','Dual','Quad','Side Exit','Burnt Titanium'];
KD.LIVERIES = ['None','Racing Stripes','Side Stripe','Two Tone','Classic Decals','Works Rally','Delivery Boy','Drift Missile','GT Sponsor','Kanji Storm',
  'Shards','Gradient Fade','Paint Splash','Checker Fade','Tiger','Digital Camo','Sprayed Camo','Neon Night','Bubblegum Bot','Sakura','Great Wave','Hot Rod Flames','Rally Club','Patrol','Claw Marks','Blackout','Carbon Strike','Signature (this car only)'];
KD.LIGHTS = ['#fff4dc','#cfe6ff','#ffd23f','#7cc7ff','#b388ff','#ff7ab6','#7dffb0'];
KD.SMOKE = ['#e8e8e8','#ff3b3b','#ffa31a','#ffe14d','#3bff6a','#38c8ff','#6b5bff','#ff4fd8','#222222'];
KD.GLOW = ['off','#ff2d55','#00e5ff','#7c4dff','#39ff14','#ffb300','#ffffff'];
KD.NOS = ['#3fa9ff','#b04dff','#ff3b6b','#39ffb0','#ffd23f'];
KD.CALIPERS = ['#d42a2a','#f5c400','#2a5bd7','#1b1b1b','#ff6a13','#39d353','#c9ccd0'];
KD.INTERIOR = [['Black','#1a1b1e'],['Red','#7a1218'],['Tan','#8a6a45'],['Blue','#1d2f5a']];
KD.TINT = ['Clear','Light','Dark','Limo'];
KD.HORNS = ['Classic','Truck','Dual Tone','Clown','Rising'];
KD.EXSOUND = ['Stock','Sport','Straight Pipe'];
// engine sound swaps (sound only, like GTA's engine sound swaps): [label, voice]
KD.ENGSND = [['Stock',null],['V2','v2'],['V4','v4'],['V6','v6'],['V8','v8'],['V10','v10'],['V12','v12'],['V16','v16'],['Electric','ev'],['Inline-3','i3'],['Inline-4','i4'],['Inline-6','i6'],['Rotary','rotary']];

KD.defaultCfg = function(carId){
  var c = KD.carDef(carId);
  return { car:c.id, paint:c.color, paint2:c.color2, paint3:'#ffffff', finish:'gloss', livery:0, number:Math.floor(Math.random()*98)+1,
    hood:0, roof:0, tint:2, banner:'',
    rim:0, rimColor:'#c9ccd0', rimFin:0, wheelSize:1.0, tireWidth:0.5, poke:0.3, stance:0.5, camber:0.3, whiteLetters:0, caliper:'#d42a2a',
    spoiler: c.id==='kei'||c.id==='hayate'||c.id==='ryu' ? 0 : 1, front: c.id==='kei' ? 0 : 1, kit:0, skirts:0, diffuser:0, exhaust:1,
    lights:'#fff4dc', glow:'off', smoke:'#e8e8e8', nos:'#3fa9ff',
    interior:0, seats:0, cage:0, horn:0, exSound:1, engineSnd:0,
    engine:1, turbo:1, weight:0, susp:1, steerAdd:1, grip:1, diffType:1, gearing:1, bottle:1 };
};

// Track definitions. pts: [x, z, height]
KD.TRACKS = [
  { id:'kurogane', name:'Kurogane Pass', kind:'Touge', time:'Dusk', desc:'Mountain pass with hairpins and elevation. Pure touge.',
    width:13, theme:'touge',
    pts:[[0,0,0],[110,8,2],[205,48,6],[250,135,10],[228,220,14],[150,248,16],[105,205,15],[62,262,18],[-20,300,21],
         [-105,272,19],[-138,192,15],[-88,142,11],[-150,88,8],[-232,62,6],[-258,-25,4],[-190,-82,2],[-95,-62,1]] },
  { id:'sakura', name:'Sakura Circuit', kind:'Circuit', time:'Day', desc:'Technical circuit with chicanes, lined with cherry trees.',
    width:16, theme:'sakura',
    pts:[[0,0,0],[150,0,0],[222,32,0],[242,102,0],[200,152,0],[140,140,0],[108,192,0],[150,250,0],[100,302,0],[0,292,0],
         [-62,240,0],[-40,180,0],[-102,138,0],[-172,160,0],[-222,100,0],[-202,22,0],[-120,-10,0]] },
  { id:'minato', name:'Minato Docks', kind:'Highway', time:'Night', desc:'Fast, wide sweepers through the container port.',
    width:20, theme:'docks',
    pts:[[0,0,0],[250,0,0],[352,82,0],[332,202,0],[200,232,0],[122,172,0],[30,222,0],[-100,232,0],[-200,150,0],[-182,40,0],[-100,-20,0]] },
  { id:'lot', name:'Training Lot', kind:'Open lot', time:'Evening', desc:'Huge open lot with cone patterns. Learn to link drifts.',
    width:0, theme:'lot', lot:true, size:340 },
];
