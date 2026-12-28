// The villa is used by the lighting, camera, set and weather stations. One frame and one plan keep their things apart.
// Local frame: x to the right of the front door side, z out over the terrace, floor .16 above the ground.
export const VILLA = { x: 60.24, z: 8.468, yaw: -1.1341691669813554, floor: .16 };
export const vf = (x, z, r = 0) => { const c = Math.cos(VILLA.yaw), s = Math.sin(VILLA.yaw); return { x: VILLA.x + x * c + z * s, z: VILLA.z - x * s + z * c, yaw: VILLA.yaw + r }; };
export const plan = {
  standin: [.62, -2.75, -Math.PI / 2 - .25], look: [-1.05, -3.05], ledA: [-.85, -4.35, .95], ledB: [.95, -4.35, .15], boardStand: [-.55, -3.75, .9], windowLamp: [.72, .75, Math.PI], meter: [-.45, -1.478],
  kit: [-6.7, .2], dayMark: [-4.05, 2.75, Math.PI / 2], sheet: [-.35, 1.75], sheetLamp: [-.35, .75, 0], sister: [1.35, 2.75], camera: [-1.52, 6.17], porch: [-3.05, .55], track: [-4.2, 4.35], desk: [2.75, .1], monitor: [-3.3, .15]
};
