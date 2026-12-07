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
  // ---------- Muscle ----------
  { id:'stallion', cat:'Muscle', engine:'v8', name:'Stallion 68', tag:'classic V8 fastback', diff:'Medium', desc:'Long hood, big V8, lazy steering. Smokes the rears on command.',
    mass:1520, power:250000, wf:0.56, len:4.72, W:1.83, L:2.74, fo:1.0, r:0.33, tw:0.24, mu:1.0, lock:50, color:'#1d5a3a', color2:'#f2f2f2',
    b:{style:'fastback', tail:0.95, deck:0.97, belt:0.92, hood:0.88, nose:0.74, roof:1.31, c0:0.13, rr:0.30, rf:0.50, c1:0.62, lights:'round', tails:'bar', cp:0.03} },
  { id:'brute', cat:'Muscle', engine:'v8', name:'Brute SS', tag:'70s big-block coupe', diff:'Hard', desc:'Huge torque, heavy nose, no manners. Respect the throttle.',
    mass:1680, power:330000, wf:0.57, len:5.05, W:1.92, L:2.92, fo:1.05, r:0.34, tw:0.25, mu:1.02, lock:50, color:'#e05a10', color2:'#111111',
    b:{style:'coupe', tail:0.98, deck:1.0, belt:0.95, hood:0.92, nose:0.80, roof:1.33, c0:0.25, rr:0.33, rf:0.55, c1:0.64, lights:'round', tails:'bar', cp:0.03} },
  { id:'thunder', cat:'Muscle', engine:'v8', name:'Thunder 392', tag:'modern supercharged muscle', diff:'Hard', desc:'Supercharged V8, wide body, endless smoke. Heavy but furious.',
    mass:1820, power:470000, wf:0.56, len:5.02, W:1.92, L:2.95, fo:1.0, r:0.35, tw:0.26, mu:1.08, lock:52, color:'#2b2b30', color2:'#d8263a',
    b:{style:'coupe', tail:1.03, deck:1.06, belt:1.0, hood:0.95, nose:0.78, roof:1.41, c0:0.22, rr:0.31, rf:0.55, c1:0.67, lights:'projector', tails:'bar', cp:0.04} },
  // ---------- Euro ----------
  { id:'falke', cat:'Euro', engine:'i6', name:'Falke M', tag:'German straight-six coupe', diff:'Easy', desc:'Perfect balance, smooth six. The most predictable slide in the game.',
    mass:1480, power:250000, wf:0.51, len:4.48, W:1.80, L:2.70, fo:0.85, r:0.33, tw:0.245, mu:1.08, lock:55, color:'#2a63c9', color2:'#111111',
    b:{style:'coupe', tail:0.99, deck:1.02, belt:0.96, hood:0.86, nose:0.68, roof:1.37, c0:0.22, rr:0.32, rf:0.58, c1:0.72, lights:'projector', tails:'rect', cp:0.05} },
  { id:'bergmann', cat:'Euro', engine:'v8', name:'Bergmann GT', tag:'German V8 grand tourer', diff:'Medium', desc:'Twin-turbo V8 and a long wheelbase. Fast, stable, a little heavy.',
    mass:1690, power:390000, wf:0.53, len:4.75, W:1.90, L:2.85, fo:0.92, r:0.35, tw:0.26, mu:1.1, lock:52, color:'#9aa2ab', color2:'#111111',
    b:{style:'fastback', tail:1.0, deck:1.03, belt:0.98, hood:0.87, nose:0.66, roof:1.36, c0:0.12, rr:0.31, rf:0.56, c1:0.71, lights:'projector', tails:'bar', cp:0.05} },
  { id:'corsa', cat:'Euro', engine:'v12', name:'Corsa 12', tag:'Italian V12 GT', diff:'Hard', desc:'Front V12 screaming to 8000. Gorgeous, fast and very twitchy.',
    mass:1620, power:500000, wf:0.50, len:4.66, W:1.97, L:2.72, fo:0.95, r:0.35, tw:0.26, mu:1.12, lock:52, color:'#c8102e', color2:'#111111',
    b:{style:'fastback', tail:0.96, deck:1.0, belt:0.93, hood:0.82, nose:0.60, roof:1.28, c0:0.11, rr:0.27, rf:0.48, c1:0.62, lights:'slim', tails:'round', cp:0.06} },
  // ---------- Luxury ----------
  { id:'monarch', cat:'Luxury', engine:'v12', name:'Monarch S62', tag:'two-tone luxury limousine', diff:'Easy', desc:'Long, heavy, silky V12 limo on air suspension. Press J for a classy little bounce, with a soundtrack.',
    mass:2350, power:450000, wf:0.53, len:5.46, W:2.03, L:3.40, fo:0.95, r:0.37, tw:0.25, mu:1.06, lock:46, color:'#141418', color2:'#b9bec6', color3:'#e2e2e2', livery:3, hydro:'soft', song:true,
    b:{style:'sedan', tail:1.02, deck:1.05, belt:1.0, hood:0.96, nose:0.84, roof:1.50, c0:0.20, rr:0.32, rf:0.62, c1:0.74, lights:'projector', tails:'bar', cp:0.03, bp:true, grille:'lux'} },
  // ---------- Super ----------
  { id:'fulmine', cat:'Super', engine:'v10', name:'Fulmine V10', tag:'mid-engine supercar', diff:'Hard', desc:'Low, wide and loud. Huge grip until it lets go, then hang on.',
    mass:1450, power:470000, wf:0.43, len:4.52, W:1.95, L:2.65, fo:1.0, r:0.34, tw:0.27, mu:1.18, lock:50, color:'#9be000', color2:'#111111',
    b:{style:'fastback', tail:0.92, deck:0.96, belt:0.86, hood:0.74, nose:0.52, roof:1.16, c0:0.24, rr:0.40, rf:0.60, c1:0.72, lights:'slim', tails:'bar', cp:0.08} },
  { id:'volt', cat:'Super', engine:'ev', name:'Volt X', tag:'electric hypercar', diff:'Medium', desc:'Instant torque, silent speed. Easy to slide, hard to catch.',
    mass:1900, power:500000, wf:0.48, len:4.75, W:1.98, L:2.90, fo:0.95, r:0.35, tw:0.27, mu:1.14, lock:52, color:'#e8ecf2', color2:'#1fd1ff',
    b:{style:'fastback', tail:0.97, deck:1.0, belt:0.90, hood:0.78, nose:0.58, roof:1.22, c0:0.16, rr:0.36, rf:0.62, c1:0.74, lights:'slim', tails:'bar', cp:0.06} },
  { id:'spectre', cat:'Super', engine:'v16', name:'Spectre 16', tag:'V16 hypercar', diff:'Hard', desc:'Sixteen cylinders, absurd power. Only for the brave.',
    mass:1950, power:650000, wf:0.45, len:4.55, W:2.0, L:2.71, fo:1.0, r:0.36, tw:0.28, mu:1.2, lock:50, color:'#1a1f3a', color2:'#c9a227',
    b:{style:'fastback', tail:0.98, deck:1.02, belt:0.90, hood:0.78, nose:0.55, roof:1.21, c0:0.22, rr:0.38, rf:0.60, c1:0.72, lights:'projector', tails:'quad', cp:0.07} },
  // ---------- Lowrider ----------
  { id:'cruiser', cat:'Lowrider', engine:'v8', name:'Cruiser 64', tag:'lowrider with hydraulics', diff:'Easy', desc:'Big, soft and slow. Press J to hop, keep tapping (or hold J) to pump it until it stands up.',
    mass:1750, power:180000, wf:0.55, len:5.35, W:1.98, L:3.02, fo:1.05, r:0.31, tw:0.2, mu:1.0, lock:48, color:'#6a1b9a', color2:'#f2f2f2', hydro:true,
    b:{style:'sedan', tail:0.95, deck:0.98, belt:0.92, hood:0.90, nose:0.78, roof:1.38, c0:0.25, rr:0.34, rf:0.60, c1:0.70, lights:'round', tails:'round', cp:0.02, bp:true} },
  // ---------- Off-road ----------
  { id:'ranger', cat:'Off-road', engine:'v8', name:'Ranger 4x4', tag:'lifted pickup', diff:'Medium', desc:'Tall, heavy and fun. Big tyres, big slides, big smiles.',
    mass:2100, power:300000, wf:0.56, len:5.3, W:1.98, L:3.2, fo:0.95, r:0.43, tw:0.29, mu:0.98, lock:48, color:'#b33a2a', color2:'#1a1a1a',
    b:{style:'truck', tail:1.15, deck:1.12, belt:1.22, hood:1.18, nose:1.0, roof:1.95, c0:0.38, rr:0.42, rf:0.62, c1:0.68, lights:'rect', tails:'rect', cp:0.03} },
  { id:'trail', cat:'Off-road', engine:'v6', name:'Trail Boss', tag:'boxy off-road SUV', diff:'Easy', desc:'Short, tough and stable. A friendly beast.',
    mass:1950, power:220000, wf:0.54, len:4.6, W:1.9, L:2.8, fo:0.8, r:0.41, tw:0.28, mu:1.0, lock:50, color:'#e2c35a', color2:'#1a1a1a',
    b:{style:'hatch', tail:1.12, deck:1.16, belt:1.18, hood:1.12, nose:0.98, roof:1.9, c0:0.04, rr:0.08, rf:0.66, c1:0.72, lights:'round', tails:'rect', cp:0.03} },
  // ---------- Weaponized (Combat mode only) ----------
  { id:'bulwark', cat:'Weaponized', engine:'v8', name:'Bulwark', tag:'armored SUV, guns + missiles', diff:'Medium', desc:'Armored, heavy, roof guns and homing missiles. Combat mode only.',
    mass:2600, power:380000, wf:0.55, len:4.95, W:2.02, L:2.95, fo:0.85, r:0.42, tw:0.29, mu:1.05, lock:50, color:'#2f3a2a', color2:'#111111', weap:{ hp:170, guns:true, missiles:true, mines:false },
    b:{style:'hatch', tail:1.14, deck:1.18, belt:1.2, hood:1.1, nose:0.96, roof:1.88, c0:0.05, rr:0.1, rf:0.64, c1:0.71, lights:'rect', tails:'rect', cp:0.03} },
  { id:'ravager', cat:'Weaponized', engine:'v8', name:'Ravager', tag:'armored muscle, guns + mines', diff:'Medium', desc:'Spiked muscle car with hood guns and proximity mines. Combat mode only.',
    mass:1900, power:420000, wf:0.56, len:4.9, W:1.98, L:2.85, fo:1.0, r:0.36, tw:0.27, mu:1.06, lock:52, color:'#3a3a3a', color2:'#c8102e', weap:{ hp:140, guns:true, missiles:false, mines:true },
    b:{style:'coupe', tail:1.0, deck:1.03, belt:0.98, hood:0.94, nose:0.80, roof:1.36, c0:0.24, rr:0.33, rf:0.54, c1:0.65, lights:'rect', tails:'bar', cp:0.03} },
  { id:'viper', cat:'Weaponized', engine:'v10', name:'Viper Strike', tag:'light attack car, guns + missiles', diff:'Hard', desc:'Fast and fragile, nose guns and missiles. Combat mode only.',
    mass:1500, power:430000, wf:0.47, len:4.5, W:1.95, L:2.65, fo:0.95, r:0.34, tw:0.27, mu:1.14, lock:52, color:'#d7d93a', color2:'#111111', weap:{ hp:110, guns:true, missiles:true, mines:false },
    b:{style:'fastback', tail:0.93, deck:0.97, belt:0.87, hood:0.76, nose:0.54, roof:1.18, c0:0.22, rr:0.38, rf:0.60, c1:0.72, lights:'slim', tails:'bar', cp:0.07} },
  // ---------- Secret (unlocked by tapping the menu logo 5 times; free drift only) ----------
  { id:'skyrocket', cat:'Secret', secret:true, rocket:true, engine:'v8', name:'Skyrocket', tag:'rocket-powered battle car', diff:'Easy', desc:'Press J to jump (twice for a double jump), hold Shift to boost and fly. W/S pitch, A/D turn, hold Space + A/D to roll. Free drift only.',
    mass:1300, power:320000, wf:0.5, len:3.95, W:2.02, L:2.55, fo:0.62, r:0.42, tw:0.32, mu:1.16, lock:56, color:'#1e6bff', color2:'#ff7a1a', livery:1,
    b:{style:'fastback', tail:1.02, deck:1.04, belt:0.96, hood:0.84, nose:0.62, roof:1.34, c0:0.16, rr:0.34, rf:0.60, c1:0.70, lights:'slim', tails:'bar', cp:0.07, rocket:true} }
];
KD.CARS.forEach(function(c){ c.cat = c.cat || 'JDM'; });
KD.CATS = ['JDM','Muscle','Euro','Luxury','Super','Lowrider','Off-road','Weaponized','Secret'];
KD.secretOn = function(){ try { return localStorage.getItem('kd_secret') === '1'; } catch(e){ return false; } };
// the other secrets: 'moon' (moon gravity in free drift) and 'gold' (24K Gold paint)
KD.hasSecret = function(k){ try { return localStorage.getItem('kd_sec_'+k) === '1'; } catch(e){ return false; } };
KD.grav = 1;   // gravity scale; moon gravity sets it lower in free drift
KD.isWeap = function(id){ return !!KD.carDef(id).weap; };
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
  {id:'gold', name:'24K Gold', metal:0.72, rough:0.2, cc:1, gold:true, secret:'gold'},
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
  var cfg = { car:c.id, paint:c.color, paint2:c.color2, paint3:'#ffffff', finish:'gloss', livery:0, number:Math.floor(Math.random()*98)+1,
    hood:0, roof:0, tint:2, banner:'',
    rim:0, rimColor:'#c9ccd0', rimFin:0, wheelSize:1.0, tireWidth:0.5, poke:0.3, stance:0.5, camber:0.3, whiteLetters:0, caliper:'#d42a2a',
    spoiler: c.id==='kei'||c.id==='hayate'||c.id==='ryu' ? 0 : 1, front: c.id==='kei' ? 0 : 1, kit:0, skirts:0, diffuser:0, exhaust:1,
    lights:'#fff4dc', glow:'off', smoke:'#e8e8e8', nos:'#3fa9ff',
    interior:0, seats:0, cage:0, horn:0, exSound:1, engineSnd:0, bounce:1,
    engine:1, turbo:1, weight:0, susp:1, steerAdd:1, grip:1, diffType:1, gearing:1, bottle:1 };
  if (c.livery != null) cfg.livery = c.livery;
  if (c.color3) cfg.paint3 = c.color3;
  if (c.b && c.b.grille === 'lux'){ cfg.spoiler = 0; cfg.front = 0; cfg.rim = 7; cfg.rimColor = '#dfe2e6'; cfg.caliper = '#2b2b2e'; cfg.tint = 3; }
  return cfg;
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
  { id:'neon', name:'Neon City', kind:'Street', time:'Night', desc:'Tight downtown street circuit under neon signs and towers.',
    width:14, theme:'city',
    pts:[[0,0,0],[150,0,0],[178,22,0],[178,112,0],[156,135,0],[70,135,0],[48,156,0],[48,222,0],[26,245,0],[-78,245,0],[-100,222,0],[-100,64,0],[-78,42,0],[-34,40,0],[-14,20,0]] },
  { id:'canyon', name:'Red Canyon', kind:'Desert', time:'Day', desc:'Fast desert sweepers between red rock mesas.',
    width:15, theme:'desert',
    pts:[[0,0,0],[180,20,2],[300,120,5],[280,260,8],[150,320,6],[40,260,3],[-60,330,4],[-200,280,6],[-260,140,4],[-180,40,2],[-80,-30,1]] },
  { id:'yuki', name:'Yuki Pass', kind:'Snow touge', time:'Dusk', desc:'Snowy mountain pass with tight switchbacks and big drops.',
    width:12, theme:'snow',
    pts:[[0,0,0],[90,30,3],[160,110,8],[120,190,13],[30,170,16],[-40,230,20],[-130,200,22],[-150,110,18],[-90,60,12],[-160,-10,8],[-110,-80,4],[-40,-60,1]] },
  { id:'lot', name:'Training Lot', kind:'Open lot', time:'Evening', desc:'Huge open lot with cone patterns. Learn to link drifts.',
    width:0, theme:'lot', lot:true, size:340 },
];
