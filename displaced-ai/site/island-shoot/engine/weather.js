// Weather states and the values every other system reads. `state` is the blended result for this frame.
import * as THREE from 'three';
import { shared } from './chunks.js';

export const STATES = {
  clear:    { cloud: .34, dark: 0,   wind: .22, rain: 0,   fog: .00085, sun: 1,    disc: 1,   shade: .35, haze: 1.0, cirrus: .55, sea: .38, label: 'Clear' },
  overcast: { cloud: .86, dark: .45, wind: .34, rain: 0,   fog: .0018,  sun: .20,  disc: .04, shade: .15, haze: 2.4, cirrus: .3,  sea: .5, label: 'Overcast' },
  windy:    { cloud: .52, dark: .12, wind: .78, rain: 0,   fog: .0011,  sun: .92,  disc: .9,  shade: .72, haze: 1.3, cirrus: .8,  sea: .8, label: 'Windy' },
  rain:     { cloud: .93, dark: .74, wind: .5,  rain: .65, fog: .0042,  sun: .06,  disc: 0,   shade: 0,   haze: 3.2, cirrus: 0,   sea: .66, label: 'Rain' },
  squall:   { cloud: .97, dark: .95, wind: 1,   rain: 1,   fog: .0070,  sun: .03,  disc: 0,   shade: 0,   haze: 3.6, cirrus: 0,   sea: 1, label: 'Squall' },
};
const KEYS = ['cloud', 'dark', 'wind', 'rain', 'fog', 'sun', 'disc', 'shade', 'haze', 'cirrus', 'sea'];

export class Weather {
  constructor(G) {
    this.G = G; this.name = 'clear'; this.state = { ...STATES.clear, windX: .88, windZ: -.47 }; this.from = null; this.t = 1; this.secs = 1; this.wet = 0;
    this.forecast = [{ minutes: 360, state: 'clear' }]; this.auto = false; this.now = { wind: 0, cloud: 0, rain: 0, windSpeed: 0 }; this.gust = 0; this._apply();
  }
  set(name, seconds = 12) {
    if (!STATES[name]) { console.warn('[island] unknown weather', name); return; }
    const jump = seconds <= 0.05; this.from = { ...this.state }; this.to = STATES[name]; this.name = name; this.t = jump ? 1 : 0; this.secs = Math.max(.01, seconds);
    if (jump) { for (const k of KEYS) this.state[k] = this.to[k]; this.wet = this.to.rain > .1 ? 1 : 0; this._apply(); if (this.G.sky?.started) { this.G.sky.update(0); this.G.sky.refresh(); } }
    this.G.events.emit('weather', { state: name });
  }
  _apply() {
    const s = this.state, n = this.now; n.wind = s.wind; n.cloud = s.cloud; n.rain = s.rain; n.windSpeed = 2 + 15 * s.wind; // m/s
    n.dir = Math.atan2(s.windX, s.windZ); shared.uWind.value.set(s.windX, s.windZ, Math.min(1.15, s.wind * (.85 + .3 * this.gust)), 0); shared.uWet.value = this.wet;
  }
  update(dt) {
    const s = this.state; if (this.t < 1) { this.t = Math.min(1, this.t + dt / this.secs); const k = this.t * this.t * (3 - 2 * this.t); for (const q of KEYS) s[q] = this.from[q] + (this.to[q] - this.from[q]) * k; }
    const time = this.G.loop.time; this.gust = Math.sin(time * .31) * .5 + Math.sin(time * .83 + 1.3) * .3 + Math.sin(time * 1.9) * .2;
    const goal = s.rain > .05 ? Math.min(1, .55 + s.rain) : 0; this.wet += Math.sign(goal - this.wet) * Math.min(Math.abs(goal - this.wet), dt * (goal > this.wet ? .09 : .012));
    this._apply();
    if (this.auto) { let cur = null; for (const f of this.forecast) if (f.minutes <= this.G.time.minutes) cur = f; if (cur && cur.state !== this.name) this.set(cur.state, 20); }
  }
}

// Rain: camera-following streaks, splashes on the ground, spray at the cliffs. All placed in the vertex shader and
// clipped by a top-down height map, so it stays dry under roofs and awnings.
export class Rain {
  constructor(G) {
    this.G = G; const n = G.quality === 'high' ? 9000 : G.quality === 'medium' ? 5500 : 2600;
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n; this.n = n;
    const U = this.u = { uTime: shared.uTime, uWind: shared.uWind, uAmt: { value: 0 }, uFall: { value: 0 }, uCam: { value: new THREE.Vector3() }, tTop: { value: null }, uCol: { value: new THREE.Color() }, uEye: { value: new THREE.Vector3() } };
    const top = 'uniform sampler2D tTop; float topAt(vec2 p){ return textureLod(tTop,p/512.+.5,0.).r; }';
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: /* glsl */`attribute vec4 seed; uniform float uTime,uAmt,uFall; uniform vec4 uWind; uniform vec3 uCam; varying vec2 vU; varying float vA; ${top}
void main(){ vec3 B=vec3(26.,17.,26.); float sp=9.5+seed.w*2.5; vec3 v=vec3(uWind.x*uWind.z*7.,-sp,uWind.y*uWind.z*7.); vec3 p=seed.xyz*B; p+=v*uTime; vec3 c=uCam+vec3(0.,1.,0.); p=mod(p-c,B)-B*.5+c; 
  vec3 d=normalize(v); vec3 e=normalize(cameraPosition-p); vec3 r=normalize(cross(d,e)); float dist=distance(p,cameraPosition); float len=.34+.28*seed.w; vec3 q=p+d*position.y*len+r*position.x*(.0032+.0010*dist);
  float on=step(seed.x*.999+fract(seed.y*7.)*0.,uAmt); if(p.y<topAt(p.xz)) on=0.; vA=on*smoothstep(.3,2.,dist)*smoothstep(13.,8.,dist); vU=vec2(position.x,position.y); gl_Position=on>0.?projectionMatrix*viewMatrix*vec4(q,1.):vec4(2.,2.,2.,1.); }`,
      fragmentShader: 'uniform vec3 uCol; varying vec2 vU; varying float vA; void main(){ float a=(1.-vU.x*vU.x)*smoothstep(0.,.3,vU.y)*smoothstep(1.,.6,vU.y); gl_FragColor=vec4(uCol,a*vA*.42); }' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 30; this.mesh.visible = false; this.mesh.raycast = () => {};
    const n2 = n >> 2, g2 = new THREE.InstancedBufferGeometry(); g2.setAttribute('position', g.attributes.position); g2.setIndex(g.index); g2.setAttribute('seed', new THREE.InstancedBufferAttribute(s.slice(0, n2 * 4), 4)); g2.instanceCount = n2;
    this.splash = new THREE.Mesh(g2, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: /* glsl */`attribute vec4 seed; uniform float uTime,uAmt; uniform vec3 uCam; varying vec2 vU; varying float vA; ${top}
void main(){ float T=.28+.2*seed.w; float cyc=uTime/T+seed.z*13.; float f=fract(cyc),id=floor(cyc); vec2 rnd=fract(sin(vec2(id*12.9+seed.x*78.2,id*39.3+seed.y*11.1))*43758.5); vec2 xz=uCam.xz+(rnd-.5)*22.; float y=max(topAt(xz),0.); vec3 p=vec3(xz.x,y+.01,xz.y); float s=(.010+.026*f);
  vec4 mv=viewMatrix*vec4(p,1.); mv.xy+=vec2(position.x*s,position.y*s*1.1); float on=step(seed.x,uAmt); vA=on*(1.-f)*.75; vU=vec2(position.x,position.y); gl_Position=on>0.?projectionMatrix*mv:vec4(2.,2.,2.,1.); }`,
      fragmentShader: 'uniform vec3 uCol; varying vec2 vU; varying float vA; void main(){ float r=length(vec2(vU.x,vU.y*1.2)); float a=smoothstep(1.,.75,r)*smoothstep(.35,.8,r)+.5*smoothstep(.25,0.,abs(vU.x)-.05)*smoothstep(1.,0.,vU.y); gl_FragColor=vec4(uCol*1.2,a*vA*.38); }' }));
    this.splash.frustumCulled = false; this.splash.renderOrder = 29; this.splash.visible = false; this.splash.raycast = () => {};
    G.scene.add(this.mesh, this.splash);
  }
  // Highest static surface over the island at half a metre, read by the rain, the ground (dry under cover) and the grass.
  bakeTop() {
    const G = this.G, r = G.renderer, S = G.quality === 'low' ? 512 : 1024;
    const cam = new THREE.OrthographicCamera(-256, 256, -256, 256, 1, 101); cam.position.set(0, 80, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.layers.set(1); cam.updateMatrixWorld();
    const rt = this.top = this.top || new THREE.WebGLRenderTarget(S, S, { type: THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying float y; void main(){ vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\np=modelMatrix*p; y=p.y; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: 'varying float y; void main(){ gl_FragColor=vec4(y,0.,0.,1.); }' });
    const s = G.scene, old = s.overrideMaterial, bg = s.background, se = r.shadowMap.enabled, cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(); const hid = []; s.traverse(o => { if ((o.userData.noTop) && o.visible) { o.visible = false; hid.push(o); } });
    s.overrideMaterial = m; r.shadowMap.enabled = false; r.setClearColor(0, 1); r.setRenderTarget(rt); r.autoClear = true; r.render(s, cam); r.setRenderTarget(null); r.setClearColor(cc, ca); s.overrideMaterial = old; r.shadowMap.enabled = se; hid.forEach(o => { o.visible = true; });
    this.u.tTop.value = rt.texture; shared.tTop = shared.tTop || { value: null }; shared.tTop.value = rt.texture;
  }
  update() {
    const w = this.G.weather.state; const on = w.rain > .02; this.mesh.visible = this.splash.visible = on; if (!on) return;
    this.u.uAmt.value = w.rain; this.u.uCam.value.copy(this.G.camera.position); const y = Math.max(.1, shared.uSun.value.y); this.u.uCol.value.setRGB(.62, .70, .78).multiplyScalar(.35 + 1.5 * y);
  }
}
