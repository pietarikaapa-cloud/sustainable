import * as THREE from 'three';
const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
// One full-screen triangle.
export class Quad {
  constructor(material) { this.mesh = new THREE.Mesh(geo, material); this.mesh.frustumCulled = false; }
  get material() { return this.mesh.material; }
  render(r) { const s = r.shadowMap.enabled; r.shadowMap.enabled = false; r.render(this.mesh, cam); r.shadowMap.enabled = s; }
}
export const quadVert = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
