import * as THREE from './vendor/three.module.min.js';

export function createNightSky() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const context = canvas.getContext('2d');
  const horizon = context.createLinearGradient(0, 0, 0, 290);
  horizon.addColorStop(0, '#070f22');
  horizon.addColorStop(.65, '#13233d');
  horizon.addColorStop(.89, '#344355');
  horizon.addColorStop(1, '#181e2a');
  context.fillStyle = horizon;
  context.fillRect(0, 0, canvas.width, canvas.height);
  let seed = 11;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let star = 0; star < 400; star++) {
    const x = random() * canvas.width;
    const y = random() * 217;
    const size = .38 + random() * .96;
    context.fillStyle = '#c9d9f5';
    context.globalAlpha = (.20 + random() * .56) * (1 - .72 * y / 217);
    context.fillRect(x, y, size, size);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.mapping = THREE.EquirectangularReflectionMapping;
  return map;
}

export function createInteriorLights(locations) {
  const group = new THREE.Group();
  for (const { at, toward, color, power, shadow } of locations) {
    if (!toward) {
      const fill = new THREE.PointLight(color, power, 13);
      fill.position.fromArray(at);
      group.add(fill);
      continue;
    }

    const light = new THREE.SpotLight(color, power, 20, Math.PI * .30, .83);
    light.position.fromArray(at);
    light.target.position.fromArray(toward);
    light.castShadow = Boolean(shadow);
    light.shadow.mapSize.set(512, 512);
    light.shadow.camera.near = .18;
    light.shadow.bias = -.0002;
    light.shadow.normalBias = .022;
    light.shadow.radius = 2;
    group.add(light, light.target);
  }
  return group;
}
