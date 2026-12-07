// Kaido Drift - tire smoke, skid marks, sparks
(function(){
var T = THREE;
function Smoke(scene, max){
  this.max = max; this.n = 0; this.head = 0;
  var g = new T.BufferGeometry();
  this.pos = new Float32Array(max*3); this.col = new Float32Array(max*3); this.al = new Float32Array(max); this.sz = new Float32Array(max);
  this.vel = new Float32Array(max*3); this.life = new Float32Array(max); this.ttl = new Float32Array(max); this.grow = new Float32Array(max); this.a0 = new Float32Array(max);
  g.setAttribute('position', new T.BufferAttribute(this.pos,3));
  g.setAttribute('color', new T.BufferAttribute(this.col,3));
  g.setAttribute('alpha', new T.BufferAttribute(this.al,1));
  g.setAttribute('size', new T.BufferAttribute(this.sz,1));
  this.mat = new T.ShaderMaterial({
    uniforms:{ map:{value:KD.tex.smoke}, scale:{value:window.innerHeight/2}, fogColor:{value:new T.Color()}, fogNear:{value:50}, fogFar:{value:500}, gam:{value:0.4545} },
    vertexShader:'attribute float alpha; attribute float size; attribute vec3 color; varying float vA; varying vec3 vC; varying float vD; uniform float scale;'+
      'void main(){ vA=alpha; vC=color; vec4 mv=modelViewMatrix*vec4(position,1.0); vD=-mv.z; gl_PointSize=size*scale/max(-mv.z,0.1); gl_Position=projectionMatrix*mv; }',
    fragmentShader:'uniform sampler2D map; uniform float gam; uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; varying float vA; varying vec3 vC; varying float vD;'+
      'void main(){ vec4 t=texture2D(map, gl_PointCoord); float f=smoothstep(fogNear,fogFar,vD); gl_FragColor=vec4(pow(mix(vC,fogColor,f),vec3(gam)), t.a*vA); }',
    transparent:true, depthWrite:false
  });
  this.points = new T.Points(g, this.mat); this.points.frustumCulled = false; this.geo = g;
  scene.add(this.points);
}
Smoke.prototype.emit = function(x,y,z, vx,vy,vz, color, size, ttl, alpha, grow){
  var i = this.head; this.head = (this.head+1)%this.max;
  this.pos[i*3]=x; this.pos[i*3+1]=y; this.pos[i*3+2]=z;
  this.vel[i*3]=vx; this.vel[i*3+1]=vy; this.vel[i*3+2]=vz;
  this.col[i*3]=color.r; this.col[i*3+1]=color.g; this.col[i*3+2]=color.b;
  this.sz[i]=size; this.life[i]=ttl; this.ttl[i]=ttl; this.a0[i]=alpha; this.al[i]=alpha; this.grow[i]=grow;
};
Smoke.prototype.update = function(dt){
  for (var i=0;i<this.max;i++){
    if (this.life[i] <= 0){ if (this.al[i]!==0) this.al[i]=0; continue; }
    this.life[i] -= dt;
    var k = this.life[i]/this.ttl[i];
    this.pos[i*3]+=this.vel[i*3]*dt; this.pos[i*3+1]+=this.vel[i*3+1]*dt; this.pos[i*3+2]+=this.vel[i*3+2]*dt;
    this.vel[i*3]*=1-dt*1.6; this.vel[i*3+2]*=1-dt*1.6; this.vel[i*3+1] += (this.grow[i]>0?0.5:-9)*dt;
    this.sz[i] += this.grow[i]*dt;
    this.al[i] = this.a0[i]*Math.min(1, k*1.4)*Math.min(1,(1-k)*8+0.2);
  }
  var g = this.geo; g.attributes.position.needsUpdate = g.attributes.alpha.needsUpdate = g.attributes.size.needsUpdate = g.attributes.color.needsUpdate = true;
};
KD.Smoke = Smoke;

function Skids(scene, max){
  this.max = max; this.head = 0;
  this.pos = new Float32Array(max*4*3); this.al = new Float32Array(max*4);
  var idx = new Uint32Array(max*6);
  for (var i=0;i<max;i++){ var v=i*4; idx.set([v,v+1,v+2,v+1,v+3,v+2], i*6); }
  var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.pos,3)); g.setAttribute('alpha', new T.BufferAttribute(this.al,1)); g.setIndex(new T.BufferAttribute(idx,1));
  this.geo = g;
  this.mesh = new T.Mesh(g, new T.ShaderMaterial({
    vertexShader:'attribute float alpha; varying float vA; void main(){ vA = alpha; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader:'varying float vA; void main(){ gl_FragColor = vec4(0.02,0.02,0.02, vA); }',
    transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2, side:T.DoubleSide }));
  this.mesh.frustumCulled = false; scene.add(this.mesh);
}
Skids.prototype.add = function(a, b, w, alpha){ // a,b = {x,y,z} points, segment from a to b
  var dx = b.x-a.x, dz = b.z-a.z, l = Math.hypot(dx,dz); if (l < 0.05 || l > 4) return;
  var nx = -dz/l*w, nz = dx/l*w, i = this.head*12, p = this.pos, al = alpha==null ? 0.55 : alpha, k = this.head*4;
  p[i]=a.x+nx; p[i+1]=a.y; p[i+2]=a.z+nz; p[i+3]=a.x-nx; p[i+4]=a.y; p[i+5]=a.z-nz;
  p[i+6]=b.x+nx; p[i+7]=b.y; p[i+8]=b.z+nz; p[i+9]=b.x-nx; p[i+10]=b.y; p[i+11]=b.z-nz;
  var a0 = a.al==null ? al : a.al; this.al[k]=a0; this.al[k+1]=a0; this.al[k+2]=al; this.al[k+3]=al; b.al = al;
  this.head = (this.head+1)%this.max; this.dirty = true;
};
Skids.prototype.flush = function(){ if (this.dirty){ this.geo.attributes.position.needsUpdate = true; this.geo.attributes.alpha.needsUpdate = true; this.dirty = false; } };
Skids.prototype.clear = function(){ this.pos.fill(0); this.al.fill(0); this.dirty = true; };
KD.Skids = Skids;
})();
