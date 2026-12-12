import { describeSurface, loadSurfaces } from './pbr.mjs';
import { localDate, sunAt } from './solar.mjs';
import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { RGBELoader } from './vendor/RGBELoader.js';
import { createDrawing, drawingGrid } from './drawing.mjs';
import { finishAppearance } from './finishes.mjs';
import { createInteriorLights, createNightSky } from './lighting.mjs';
import { makeChapel } from './chapel.mjs';
import { barcelonaPavilion, churchOfLight, corePlacement, cylinderPlacement, farnsworthHouse, glassHouse, stairPlacement } from './state.mjs';

const box = new THREE.BoxGeometry(1, 1, 1);
const cylinder = new THREE.CylinderGeometry(.5, .5, 1, 12);
const pavilionWaterHeight = .60;
const parquetBoardLength = 4;
const parquetTileUnits = parquetBoardLength * 2;
const parquetTileMeters = parquetTileUnits * Math.SQRT2 * .18;
const pavingTiles = { brick: [1.10, 1.10], wood: [.838, .21], herringboneWood: [parquetTileMeters, parquetTileMeters] };

function randomGenerator(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function textureFor(colors, wood = false, joints = true) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const random = randomGenerator(19);
  ctx.fillStyle = colors[0];
  ctx.fillRect(0, 0, 256, 256);
  for (let index = 0; index < 1800; index++) {
    ctx.globalAlpha = random() * .24;
    ctx.fillStyle = index % 3 ? colors[1] : colors[2];
    ctx.fillRect(random() * 256, random() * 256, (wood ? 92 : 22) * random() + 1, random() * 2 + .6);
  }
  if (joints) {
    ctx.globalAlpha = .45;
    ctx.fillStyle = colors[2];
    ctx.fillRect(0, 0, 256, 2);
    ctx.fillRect(0, 0, 2, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

function basicMaterial(color, roughness = .9) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

function roofing(color, transient) {
  const map = textureFor(['#d9d7d2', '#eeebe4', '#b7b5ad'], false, false);
  map.repeat.set(6, 4);
  const material = new THREE.MeshStandardMaterial({ color, map, bumpMap: map, bumpScale: .013, roughness: .93 });
  transient.push(material);
  return material;
}

function parquetTexture(colors) {
  const canvas = document.createElement('canvas');
  const size = canvas.width = canvas.height = 512;
  const context = canvas.getContext('2d');
  context.fillStyle = colors[2];
  context.fillRect(0, 0, size, size);
  context.fillStyle = '#0003';
  context.fillRect(0, 0, size, size);
  const unit = size / (parquetTileUnits * Math.SQRT2);
  const period = parquetTileUnits * 2;
  const edge = .023;
  const wrap = (value, period) => ((value % period) + period) % period;
  context.translate(size / 2, size / 2);
  context.scale(unit, unit);
  context.rotate(Math.PI / 4);
  for (let y = -parquetTileUnits * 2; y <= parquetTileUnits; y++) {
    for (let x = -parquetTileUnits * 2; x <= parquetTileUnits; x++) {
      // Each diagonal band alternates the start of a horizontal and a vertical board.
      const phase = wrap(x - y, parquetTileUnits);
      if (phase !== 0 && phase !== parquetTileUnits - 1) continue;
      const vertical = phase !== 0;
      const random = randomGenerator(31 + wrap(x - y, period) * 89 + wrap(x + y, period) * 193);
      context.save();
      context.translate(x + (vertical ? 1 : 0), y);
      if (vertical) context.rotate(Math.PI / 2);
      const length = parquetBoardLength - edge * 2;
      const width = 1 - edge * 2;
      context.beginPath();
      context.rect(edge, edge, length, width);
      context.clip();
      context.fillStyle = colors[0];
      context.fillRect(edge, edge, length, width);
      context.fillStyle = random() < (vertical ? .44 : .56) ? colors[1] : colors[2];
      context.globalAlpha = .09 + random() * .26;
      context.fillRect(edge, edge, length, width);
      for (let grain = 0; grain < 35; grain++) {
        const startX = random() * parquetBoardLength;
        const startY = random();
        const run = .28 + random() * 2.65;
        const drift = (random() - .5) * .09;
        context.strokeStyle = grain % 3 ? colors[2] : colors[1];
        context.globalAlpha = .15 + random() * .37;
        context.lineWidth = .006 + random() * .019;
        context.beginPath();
        context.moveTo(startX, startY);
        context.bezierCurveTo(startX + run * .3, startY + drift, startX + run * .72, startY - drift, startX + run, startY + drift);
        context.stroke();
      }
      context.fillStyle = colors[1];
      context.globalAlpha = .62;
      context.fillRect(edge, edge, length, .018);
      context.restore();
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

function finishTexture({ style, palette: colors }, herringbone = false) {
  if (style === 'herringboneWood') return parquetTexture(colors);
  const linear = style === 'wood' || style === 'metal';
  const panelJoints = !['brick', 'metal', 'textile', 'cork', 'resin', 'mineral'].includes(style);
  const texture = textureFor(colors, linear, panelJoints);
  const ctx = texture.image.getContext('2d');
  const random = randomGenerator(73);
  ctx.globalAlpha = 1;
  if (style === 'cork') {
    for (let mark = 0; mark < 740; mark++) {
      const x = random() * 256;
      const y = random() * 256;
      const r = .45 + random() * 2.7;
      ctx.beginPath();
      ctx.ellipse(x, y, r * (1 + random()), r, random() * Math.PI, 0, Math.PI * 2);
      ctx.fillStyle = colors[mark % 3];
      ctx.globalAlpha = .45 + random() * .43;
      ctx.fill();
    }
  } else if (style === 'textile') {
    ctx.globalAlpha = .18;
    for (let thread = 0; thread < 256; thread += 3) {
      ctx.fillStyle = colors[1];
      ctx.fillRect(thread, 0, 1.4, 256);
      ctx.fillStyle = colors[2];
      ctx.fillRect(0, thread, 256, 1.2);
    }
  } else if (style === 'marble' || style === 'travertine') {
    const layered = style === 'travertine';
    const slope = layered ? .09 : .56;
    for (let vein = 0; vein < 78; vein++) {
      const offset = random() * 460 - 100;
      const phase = random() * Math.PI * 2;
      const breadth = (layered ? 1.6 : 10) + random() * 7;
      ctx.strokeStyle = colors[vein % 2 ? 1 : 2];
      ctx.globalAlpha = .06 + random() * .32;
      ctx.lineWidth = vein % 4 ? .45 + random() * 1.6 : 3.5 + random() * 6;
      ctx.beginPath();
      for (let x = 0; x <= 256; x += 2) {
        const variation = Math.sin(x * .029 + phase) + .32 * Math.sin(x * .11 + phase) + .10 * Math.sin(x * .48);
        ctx.lineTo(x, offset - x * slope + breadth * variation);
      }
      ctx.stroke();
    }
    if (layered) {
      ctx.globalAlpha = .26;
      ctx.fillStyle = colors[2];
      for (let pore = 0; pore < 480; pore++) {
        ctx.fillRect(random() * 256, random() * 256, .5 + random() * 4, .4 + random() * .9);
      }
    }
  } else if (style === 'brick') {
    const size = 32;
    ctx.fillStyle = '#a48b77';
    ctx.fillRect(0, 0, 256, 256);
    const brickFace = (x, y, w, h) => {
      ctx.fillStyle = colors[Math.floor(random() * colors.length)];
      ctx.fillRect(x + 1.25, y + 1.25, w - 2.5, h - 2.5);
      ctx.fillStyle = '#e7b5942f';
      ctx.fillRect(x + 2, y + 2, w - 4, 1.5);
    };
    if (herringbone) {
      for (let row = -2; row < 10; row++) for (let column = -2; column < 10; column++) {
        const left = column * size + (row % 2 ? size / 2 : 0);
        const top = row * size;
        brickFace(left, top, size / 2, size);
        brickFace(left + size / 2, top, size, size / 2);
      }
    } else {
      for (let row = 0; row < 8; row++) for (let column = -1; column < 8; column++) {
        brickFace(column * 64 + (row % 2) * size, row * size, 64, size);
      }
    }
  }
  texture.needsUpdate = true;
  return texture;
}

function surfaceFinish(appearance, map) {
  const { style, roughness, metalness, opacity } = appearance;
  const bumpScale = { cork: .036, textile: .036, travertine: .014, brick: .025, marble: .004,
    concrete: .018, wood: .009, herringboneWood: .011, basalt: .014, granite: .012, mineral: .016 }[style] ?? 0;
  const material = new THREE.MeshStandardMaterial({
    map, roughness, metalness, opacity, transparent: opacity < 1, depthWrite: opacity === 1,
    bumpMap: bumpScale ? map : null, bumpScale,
  });
  material.userData.drawingColor = appearance.palette[0];
  if (style === 'herringboneWood') material.userData.drawingPattern = true;
  return material;
}

function architecturalGlass(color, mode, opacity, side = THREE.FrontSide) {
  const clear = mode === 'clear';
  const transparent = mode !== 'opaque';
  const material = new THREE.MeshPhysicalMaterial({
    color, side, transparent, depthWrite: !transparent, forceSinglePass: true,
    opacity: clear ? opacity : mode === 'frosted' ? .74 : 1,
    roughness: clear ? .09 : .67, ior: 1.51,
    specularIntensity: clear ? 1 : .65,
    clearcoat: clear ? .96 : 0, clearcoatRoughness: .09,
  });
  material.userData.glass = true;
  return material;
}

function waterNormalMap() {
  const canvas = document.createElement('canvas');
  const size = canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  const image = context.createImageData(size, size);
  const waves = [[3, 8, .036], [8, 11, .030], [11, -5, .014], [20, 2, .009]];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let nx = 0;
      let ny = 0;
      for (const [u, v, amplitude] of waves) {
        const derivative = amplitude * Math.cos((x * u + y * v) * (2 * Math.PI / size) + v);
        const length = Math.hypot(u, v);
        nx += derivative * u / length;
        ny += derivative * v / length;
      }
      const offset = 4 * (y * size + x);
      image.data.set([128 + nx * 255, 128 + ny * 255, 255, 255], offset);
    }
  }
  context.putImageData(image, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

function addPoolReflection(material, texture) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.poolReflection = { value: texture };
    shader.vertexShader = `varying vec4 poolScreenPosition;\n${shader.vertexShader}`.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\npoolScreenPosition = gl_Position;',
    );
    shader.fragmentShader = `uniform sampler2D poolReflection;\nvarying vec4 poolScreenPosition;\n${shader.fragmentShader}`.replace(
      '#include <opaque_fragment>',
      `
        vec2 reflectedUV = poolScreenPosition.xy / poolScreenPosition.w * vec2(0.5, -0.5) + 0.5;
        vec2 ripples = (texture2D(normalMap, vNormalMapUv).rg - 0.5) * 0.11;
        vec3 reflection = texture2D(poolReflection, reflectedUV + ripples).rgb;
        float facing = clamp(dot(normal, geometryViewDir), 0.0, 1.0);
        float reflectionWeight = 0.13 + 0.60 * pow(1.0 - facing, 2.0);
        outgoingLight += reflectionWeight * (reflection - totalSpecular);
        #include <opaque_fragment>
      `,
    );
  };
}

function createPoolReflection() {
  const target = new THREE.WebGLRenderTarget(640, 512, { type: THREE.HalfFloatType });
  const reflectedCamera = new THREE.OrthographicCamera();
  const forward = new THREE.Vector3();
  const worldUp = new THREE.Vector3();
  const clip = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -pavilionWaterHeight + .01)];
  return {
    texture: target.texture,
    render(renderer, scene, camera, surfaces, reflectionBackground) {
      reflectedCamera.copy(camera, false);
      reflectedCamera.position.y = 2 * pavilionWaterHeight - camera.position.y;
      camera.getWorldDirection(forward);
      forward.y *= -1;
      worldUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
      // Reflect the camera and flip its image vertically so the horizontal axis stays aligned.
      reflectedCamera.up.set(-worldUp.x, worldUp.y, -worldUp.z);
      reflectedCamera.lookAt(forward.add(reflectedCamera.position));

      const background = scene.background;
      const clippingPlanes = renderer.clippingPlanes;
      surfaces.forEach((surface) => { surface.visible = false; });
      scene.background = reflectionBackground ?? background;
      renderer.clippingPlanes = clip;
      renderer.setRenderTarget(target);
      try {
        renderer.render(scene, reflectedCamera);
      } finally {
        renderer.setRenderTarget(null);
        renderer.clippingPlanes = clippingPlanes;
        scene.background = background;
        surfaces.forEach((surface) => { surface.visible = true; });
      }
    },
  };
}

function paving(parent, transient, x, y, z, width, depth, kind, fields) {
  const appearance = finishAppearance(kind);
  const { style } = appearance;
  const map = finishTexture(appearance, style === 'brick');
  const [tileWidth, tileDepth] = pavingTiles[style] ?? [.838, .61];
  map.repeat.set(width / tileWidth, depth / tileDepth);
  const material = surfaceFinish(appearance, map);
  describeSurface(material, kind, appearance, width, depth, true);
  transient.push(material);
  const geometry = new THREE.PlaneGeometry(width, depth);
  geometry.rotateX(-Math.PI / 2);
  const plane = new THREE.Mesh(geometry, material);
  plane.position.set(x, y + .006, z);
  plane.receiveShadow = true;
  plane.userData.ownedGeometry = true;
  plane.userData.fields = fields;
  parent.add(plane);
}

function object(parent, geometry, material, x, y, z, w, h, d) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function cuboid(parent, material, x, y, z, w, h, d) {
  return object(parent, box, material, x, y, z, w, h, d);
}

function roofPart(mesh) {
  mesh.userData.roof = true;
  return mesh;
}

function shaft(parent, material, start, end, thickness) {
  const vector = new THREE.Vector3().subVectors(end, start);
  const center = start.clone().lerp(end, .5);
  const mesh = object(parent, cylinder, material, center.x, center.y, center.z, thickness, vector.length(), thickness);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vector.normalize());
  return mesh;
}

function landscapeMaterial(asset, width, depth, color, bumpScale, onLoad) {
  const map = new THREE.TextureLoader().load(new URL(`./assets/${asset}.jpg`, import.meta.url).href, onLoad);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(width, depth);
  map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ color, map, bumpMap: map, bumpScale, roughness: .94 });
}

function leafClusterMap() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  const random = randomGenerator(210);
  const foliage = ['#374520', '#48572a', '#596836', '#607139', '#73824c', '#88905a', '#9b9960'];
  for (let spray = 0; spray < 15; spray++) {
    const direction = spray * 2.4 + random() * .6;
    const radius = 19 + random() * 25;
    const dx = Math.cos(direction);
    const dy = Math.sin(direction);
    const origin = 23 + random() * 28;
    const x = 64 + dx * radius;
    const y = 64 + dy * radius;
    context.strokeStyle = '#676744';
    context.lineWidth = .8;
    context.beginPath();
    context.moveTo(64 + dx * origin * .2, 64 + dy * origin * .2);
    context.quadraticCurveTo(64 + dx * origin, 64 + dy * origin - 6, x + dx * 13, y + dy * 13);
    context.stroke();
    for (let leaf = 0; leaf < 42; leaf++) {
      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random()) * 17;
      context.fillStyle = foliage[Math.floor(random() * foliage.length)];
      context.beginPath();
      context.ellipse(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, 1.9 + random() * 2.8,
        .9 + random() * 1.35, direction + (random() - .5) * 2.2, 0, Math.PI * 2);
      context.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function meadowVariation(x, z) {
  return Math.sin(x * .26 + Math.cos(z * .28)) * Math.cos(z * .22) + .44 * Math.cos(z * .61 + x * .38);
}

function meadowElevation(x, z) {
  const distance = Math.max(Math.abs(x) - 19, -z - 8, z - 14);
  return THREE.MathUtils.smoothstep(distance, 0, 10) * meadowVariation(x, z) * .24;
}

function plot(scene, onLoad) {
  const random = randomGenerator(47);
  const ground = new THREE.PlaneGeometry(200, 160, 56, 48);
  ground.rotateX(-Math.PI / 2);
  const positions = ground.getAttribute('position');
  const shades = new Float32Array(positions.count * 3);
  for (let index = 0; index < positions.count; index++) {
    const x = positions.getX(index);
    const z = positions.getZ(index);
    const meadow = meadowVariation(x, z);
    positions.setY(index, meadowElevation(x, z));
    shades.set([.79 + .10 * meadow, .86 + .075 * meadow, .70 + .10 * meadow], index * 3);
  }
  ground.setAttribute('color', new THREE.BufferAttribute(shades, 3));
  ground.computeVertexNormals();
  const groundMaterial = landscapeMaterial('leafy_grass', 67, 53, '#abc98c', .028, onLoad);
  groundMaterial.vertexColors = true;
  const field = new THREE.Mesh(ground, groundMaterial);
  field.position.y = -.03;
  field.receiveShadow = true;
  scene.add(field);

  const leaves = new THREE.MeshStandardMaterial({
    map: leafClusterMap(), roughness: .94, side: THREE.DoubleSide, alphaTest: .43, alphaToCoverage: true,
  });
  const bark = basicMaterial('#554a3c');
  const trees = [
    [-23, -7, 5.8], [-19, -11, 7.6], [-12, -13, 6.7], [-7, -16, 7.2], [0, -13, 7.6],
    [7, -15, 6.9], [13, -10, 7.8], [18, -8, 6.4], [24, -7, 7.2], [25, 1, 5.3],
    [-29, -16, 7.2], [-24, -22, 8], [-18, -21, 7], [-10, -23, 9], [-3, -22, 7.6],
    [3, -25, 8.7], [12, -22, 8.1], [20, -21, 8.6], [27, -17, 7.4], [33, -9, 8.6],
  ];
  const branches = 8;
  const clusters = 8;
  const canopy = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), leaves, trees.length * branches * clusters);
  const piece = new THREE.Object3D();
  const tint = new THREE.Color();
  let clusterIndex = 0;
  for (const [x, z, size] of trees) {
    const trunk = new THREE.Vector3(x, -.42, z);
    const fork = new THREE.Vector3(x + (random() - .5) * .6, size * .48, z + (random() - .5) * .5);
    const top = new THREE.Vector3(fork.x + (random() - .5) * .5, size * .83, fork.z + random() * .4);
    shaft(scene, bark, trunk, fork, size * .041);
    shaft(scene, bark, fork, top, size * .024);
    const twist = random() * Math.PI * 2;
    const leafTone = .20 + random() * .08;
    for (let branch = 0; branch < branches; branch++) {
      const angle = twist + branch * 2.4 + random() * .6;
      const lift = branch / (branches - 1);
      const radius = size * (.34 - .25 * lift) * (.65 + random() * .65);
      const end = new THREE.Vector3(x + Math.cos(angle) * radius, size * (.61 + lift * .36), z + Math.sin(angle) * radius);
      const start = fork.clone().lerp(top, lift * .86);
      const elbow = start.clone().lerp(end, .54);
      elbow.y -= size * .036;
      shaft(scene, bark, start, elbow, size * (.016 - lift * .007));
      shaft(scene, bark, elbow, end, size * .008);
      for (let index = 0; index < clusters; index++) {
        const along = .49 + random() * .57;
        const spread = size * .22;
        piece.position.copy(start).lerp(end, along);
        piece.position.x += (random() - .5) * spread;
        piece.position.y += (random() - .32) * spread;
        piece.position.z += (random() - .5) * spread;
        const scale = size * (.22 + random() * .15) * (1 - lift * .25);
        piece.scale.set(scale, scale * (.74 + random() * .33), 1);
        piece.rotation.set((random() - .5) * 2.8, random() * Math.PI * 2, (random() - .5) * 1.6);
        piece.updateMatrix();
        canopy.setMatrixAt(clusterIndex, piece.matrix);
        tint.setHSL(leafTone + random() * .04, .21 + random() * .15, .50 + random() * .27);
        canopy.setColorAt(clusterIndex++, tint);
      }
    }
  }
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  scene.add(canopy);

  const cover = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 3), basicMaterial('#627b3c'), 1100);
  for (let index = 0; index < cover.count; index++) {
    let x = (random() - .5) * 72;
    let z = (random() - .45) * 54;
    if (x > -20 && x < 15 && z > -6 && z < 14) z += z < 4 ? -10 : 13;
    const size = .09 + random() * .18;
    piece.position.set(x, meadowElevation(x, z) + size / 2 - .045, z);
    piece.scale.set(size * .19, size, size * .19);
    piece.rotation.set((random() - .5) * .35, random() * Math.PI * 2, (random() - .5) * .35);
    piece.updateMatrix();
    cover.setMatrixAt(index, piece.matrix);
  }
  cover.receiveShadow = true;
  scene.add(cover);
}

function makeHouse(state) {
  const group = new THREE.Group();
  const transient = [];
  const material = (color, roughness) => {
    const result = basicMaterial(color, roughness);
    transient.push(result);
    return result;
  };
  const mark = (mesh, keys) => {
    mesh.userData.fields = keys;
    return mesh;
  };
  const steel = material('#eae8df', .48);
  const columns = material(state.columnColor, .52);
  const aluminum = material('#c6c8bf', .43);
  const roof = roofing('#d3d0c5', transient);
  const serviceWood = material('#a78057', .76);
  const darkWood = material('#70533a');
  const leather = material('#5b5b4c');
  const { length, width, height, deckLength, deckWidth } = state;
  const mainY = 1.37;
  const deckY = .66;
  const roofY = mainY + height;
  const { x: stairsX, width: stairWidth, deckX } = stairPlacement(state);
  const deckNear = width / 2 + .23;
  const deckZ = deckNear + deckWidth / 2;
  const westWall = -length * .214;
  const eastWall = length / 2 - .045;
  const left = -length / 2;
  const { x: coreX, z: coreZ, sizeX: coreLength, sizeZ: coreWidth } = corePlacement(state);

  mark(cuboid(group, steel, 0, mainY - .193, 0, length, .382, width), ['length', 'width']);
  paving(group, transient, 0, mainY, 0, length, width, state.floorMaterial, ['length', 'width', 'floorMaterial']);
  if (state.floorMaterial !== 'travertine') {
    paving(group, transient, (left + westWall) / 2, mainY + .003, 0, westWall - left, width, 'travertine', []);
  }
  roofPart(mark(cuboid(group, steel, 0, roofY + .196, 0, length, .392, width), ['length', 'width', 'height']));
  roofPart(mark(cuboid(group, roof, 0, roofY + .398, 0, length - .27, .025, width - .27), ['length', 'width', 'height']));
  roofPart(cuboid(group, roof, length * .15, roofY + .53, -.78, Math.min(4.8, length * .3), .26, Math.min(2.0, width * .32)));

  mark(cuboid(group, steel, deckX, deckY - .163, deckZ, deckLength, .322, deckWidth), ['deckLength', 'deckWidth']);
  paving(group, transient, deckX, deckY, deckZ, deckLength, deckWidth, state.deckMaterial, ['deckLength', 'deckWidth', 'deckMaterial']);
  for (const fraction of [-.405, 0, .405]) {
    for (const edge of [-1, 1]) {
      cuboid(group, steel, deckX + fraction * deckLength, deckY / 2, deckZ + edge * (deckWidth / 2 + .055), .18, deckY, .19);
    }
  }

  for (const edge of [-1, 1]) {
    for (const fraction of [-.426, -.142, .142, .426]) {
      const x = fraction * length;
      const z = edge * (width / 2 + .105);
      const h = roofY + .27;
      mark(cuboid(group, columns, x, h / 2, z, .092, h, .193), ['columnColor', 'height', 'width', 'length']);
      for (const flange of [-1, 1]) {
        mark(cuboid(group, columns, x, h / 2, z + flange * .094, .205, h, .035), ['columnColor', 'height', 'width', 'length']);
      }
    }
  }

  function stairs(top, bottom, z, depth, count) {
    const tread = material('#c6bda6');
    const rise = (top - bottom) / count;
    for (let step = 0; step < count; step++) {
      const y = top - rise * step - .09;
      const stepZ = z + (step + .5) * depth;
      mark(cuboid(group, steel, stairsX, y - .028, stepZ, stairWidth, .13, depth + .034), ['stairX', 'deckWidth', 'deckLength']);
      mark(cuboid(group, tread, stairsX, y + .043, stepZ, stairWidth - .025, .041, depth + .02), ['stairX', 'deckWidth', 'deckLength']);
    }
  }
  stairs(mainY, deckY, width / 2, .36, 6);
  stairs(deckY, 0, deckNear + deckWidth, .30, 5);

  function glazing(direction, alongX, fixed, start, end, rails) {
    const tint = state[`tint${direction}`];
    const mode = state[`glass${direction}`];
    const frameKey = `glass${direction}`;
    const glass = architecturalGlass(tint, mode, .27);
    transient.push(glass);
    const span = end - start;
    const middle = (start + end) / 2;
    const y = mainY + height / 2;
    const inset = .032;
    const face = new THREE.PlaneGeometry(span, height - .08);
    const panel = new THREE.Mesh(face, glass);
    panel.userData.ownedGeometry = true;
    panel.castShadow = mode === 'opaque';
    if (alongX) {
      panel.position.set(middle, y, fixed - (direction === 'South' ? inset : -inset));
      panel.rotation.y = direction === 'South' ? 0 : Math.PI;
    } else {
      panel.position.set(fixed - (direction === 'East' ? inset : -inset), y, middle);
      panel.rotation.y = direction === 'East' ? Math.PI / 2 : -Math.PI / 2;
    }
    panel.renderOrder = 3;
    group.add(mark(panel, [frameKey, `tint${direction}`]));

    for (const point of [0, ...rails, 1]) {
      const axis = start + point * span;
      if (alongX) cuboid(group, aluminum, axis, y, fixed, .048, height, .066);
      else cuboid(group, aluminum, fixed, y, axis, .066, height, .048);
    }
    for (const edgeY of [mainY + .018, roofY - .021]) {
      if (alongX) cuboid(group, aluminum, middle, edgeY, fixed, span, .044, .062);
      else cuboid(group, aluminum, fixed, edgeY, middle, .062, .044, span);
    }
    if (direction === 'West') {
      for (const z of [-.24, .24]) cuboid(group, aluminum, fixed - .065, mainY + 1.12, z, .086, .41, .045);
    }
  }

  const frontRail = [0.10, .40, .60, .90];
  glazing('South', true, width / 2 - .05, westWall, eastWall, frontRail);
  glazing('North', true, -width / 2 + .05, westWall, eastWall, frontRail);
  glazing('West', false, westWall, -width / 2 + .05, width / 2 - .05, [.35, .5, .65]);
  glazing('East', false, eastWall, -width / 2 + .05, width / 2 - .05, [.33, .66]);

  const coreH = Math.min(2.28, height - .29);
  mark(cuboid(group, serviceWood, coreX, mainY + coreH / 2, coreZ, coreLength, coreH, coreWidth), ['coreX', 'coreZ']);
  for (let index = -3; index < 4; index++) {
    const x = coreX + index * coreLength / 8;
    cuboid(group, darkWood, x, mainY + coreH / 2, coreZ + coreWidth / 2 + .005, .014, coreH - .12, .015);
  }
  cuboid(group, darkWood, coreX, mainY + .47, coreZ + coreWidth / 2 + .018, .99, .57, .026);
  cuboid(group, darkWood, length * .398, mainY + .96, .28, .53, 1.92, Math.min(3.4, width * .37));

  const seatZ = width * .34;
  const nearFoot = material('#737467');
  for (const offset of [-1.0, .72]) {
    const x = westWall + (eastWall - westWall) * .31 + offset;
    cuboid(group, nearFoot, x, mainY + .22, seatZ, 1.03, .25, .68);
    cuboid(group, leather, x, mainY + .41, seatZ, 1.10, .20, .71);
    cuboid(group, leather, x, mainY + .69, seatZ + .30, 1.10, .53, .15);
  }
  cuboid(group, darkWood, westWall + (eastWall - westWall) * .34, mainY + .30, seatZ - .9, 1.55, .08, .64);
  cuboid(group, aluminum, westWall + (eastWall - westWall) * .34, mainY + .14, seatZ - .9, .12, .28, .56);

  group.userData.interiorLights = [
    { at: [-length * .10, roofY - .19, width * .24], toward: [-length * .05, mainY, width * .40], color: '#ffd8a6', power: 32, shadow: true },
    { at: [length * .33, roofY - .22, width * .12], toward: [length * .29, mainY, width * .28], color: '#ffe0bc', power: 31 },
    { at: [length * .06, mainY + height * .58, width * .18], color: '#ffdab3', power: 18 },
    { at: [length * .34, mainY + height * .55, -width * .15], color: '#ffd3a8', power: 12 },
  ];
  group.userData.transient = transient;
  return group;
}

function makeGlassHouse(state) {
  const group = new THREE.Group();
  const transient = [];
  const material = (color, roughness) => {
    const result = basicMaterial(color, roughness);
    transient.push(result);
    return result;
  };
  const mark = (mesh, fields) => {
    mesh.userData.fields = fields;
    return mesh;
  };
  const { length, width, height, coreDiameter } = state;
  const floorY = .26;
  const roofY = floorY + height;
  const slab = material('#754b40');
  const frame = material(state.columnColor, .61);
  const roof = roofing('#53554f', transient);
  const trim = material('#2d312c', .53);
  const walnut = material('#74523c', .68);
  const fabric = material('#d2bd99');
  const leather = material('#93784f', .67);
  const steel = material('#73766d', .44);
  const sizeFields = ['length', 'width', 'height'];
  const frameFields = [...sizeFields, 'columnColor'];

  mark(cuboid(group, slab, 0, floorY / 2, 0, length + .10, floorY, width + .10), ['length', 'width']);
  paving(group, transient, 0, floorY, 0, length, width, state.floorMaterial, ['length', 'width', 'floorMaterial']);
  roofPart(mark(cuboid(group, frame, 0, roofY + .134, 0, length + .08, .268, width + .08), frameFields));
  roofPart(mark(cuboid(group, roof, 0, roofY + .276, 0, length - .16, .032, width - .16), sizeFields));

  function glazing(side, alongLong, fixed, span) {
    const mode = state[`glass${side}`];
    const glass = architecturalGlass(state[`tint${side}`], mode, .22);
    transient.push(glass);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(span - .11, height - .06), glass);
    panel.userData.ownedGeometry = true;
    panel.castShadow = mode === 'opaque';
    panel.renderOrder = 3;
    const middle = floorY + height / 2;
    if (alongLong) {
      panel.position.set(0, middle, fixed);
      panel.rotation.y = side === 'West' ? 0 : Math.PI;
    } else {
      panel.position.set(fixed, middle, 0);
      panel.rotation.y = side === 'South' ? Math.PI / 2 : -Math.PI / 2;
    }
    group.add(mark(panel, [`glass${side}`, `tint${side}`]));

    const doorHalf = Math.min(.53, span * .085);
    const intermediate = alongLong ? [-span / 6, span / 6] : [];
    for (const axis of [-span / 2, ...intermediate, -doorHalf, doorHalf, span / 2]) {
      const thickness = Math.abs(axis) === span / 2 || intermediate.includes(axis) ? .115 : .055;
      if (alongLong) mark(cuboid(group, frame, axis, middle, fixed, thickness, height, .097), frameFields);
      else mark(cuboid(group, frame, fixed, middle, axis, .097, height, thickness), frameFields);
    }
    const doorTop = floorY + Math.min(2.25, height - .23);
    if (alongLong) {
      mark(cuboid(group, frame, 0, doorTop, fixed, doorHalf * 2, .047, .080), frameFields);
      cuboid(group, steel, doorHalf - .14, floorY + 1.05, fixed + Math.sign(fixed) * .045, .22, .022, .074);
      cuboid(group, slab, 0, .077, fixed + Math.sign(fixed) * .26, doorHalf * 2 + .28, .154, .48);
    } else {
      mark(cuboid(group, frame, fixed, doorTop, 0, .080, .047, doorHalf * 2), frameFields);
      cuboid(group, steel, fixed + Math.sign(fixed) * .045, floorY + 1.05, doorHalf - .14, .074, .022, .22);
      cuboid(group, slab, fixed + Math.sign(fixed) * .26, .077, 0, .48, .154, doorHalf * 2 + .28);
    }
  }

  // The long facades are west and east. Model +X points south and +Z points west.
  glazing('West', true, width / 2 - .035, length - .07);
  glazing('East', true, -width / 2 + .035, length - .07);
  glazing('South', false, length / 2 - .035, width - .07);
  glazing('North', false, -length / 2 + .035, width - .07);

  const core = cylinderPlacement(state);
  const barrelHeight = height + .68;
  const barrelAppearance = finishAppearance(state.coreMaterial);
  const barrelMap = finishTexture(barrelAppearance);
  if (barrelAppearance.style === 'herringboneWood') {
    barrelMap.repeat.set(Math.max(1, Math.round(Math.PI * coreDiameter / parquetTileMeters)), barrelHeight / parquetTileMeters);
  } else {
    barrelMap.repeat.set((Math.PI * coreDiameter) / 1.62, barrelHeight / .55);
  }
  const barrel = surfaceFinish(barrelAppearance, barrelMap);
  describeSurface(barrel, state.coreMaterial, barrelAppearance, Math.PI * coreDiameter, barrelHeight);
  transient.push(barrel);
  const drum = new THREE.CylinderGeometry(.5, .5, 1, 64);
  const shell = object(group, drum, barrel, core.x, floorY + barrelHeight / 2, core.z, coreDiameter, barrelHeight, coreDiameter);
  shell.userData.ownedGeometry = true;
  mark(shell, ['coreDiameter', 'coreMaterial', 'coreX', 'coreZ', 'height']);
  const rim = object(group, cylinder, trim, core.x, floorY + barrelHeight + .02, core.z, coreDiameter * .82, .07, coreDiameter * .82);
  mark(rim, ['coreDiameter', 'coreX', 'coreZ', 'height']);
  const hearth = cuboid(group, trim, core.x, floorY + .53, core.z + coreDiameter / 2 - .035, coreDiameter * .43, .69, .13);
  mark(hearth, ['coreDiameter', 'coreX', 'coreZ']);

  const seatingX = length * .20;
  const seatingZ = width * .16;
  cuboid(group, fabric, seatingX, floorY + .035, seatingZ, Math.min(5.2, length * .34), .026, Math.min(3.75, width * .43));
  cuboid(group, walnut, seatingX - .25, floorY + .38, seatingZ, 1.44, .07, .75);
  for (const dx of [-.57, .57]) cuboid(group, trim, seatingX - .25 + dx, floorY + .18, seatingZ, .064, .33, .57);
  const seatX = seatingX + 1.55;
  for (const offset of [-.64, .64]) {
    cuboid(group, steel, seatX, floorY + .22, seatingZ + offset, .76, .36, .75);
    cuboid(group, leather, seatX, floorY + .46, seatingZ + offset, .81, .19, .75);
    cuboid(group, leather, seatX + .35, floorY + .69, seatingZ + offset, .16, .54, .75);
  }
  cuboid(group, walnut, length * .29, floorY + .54, -width * .16, Math.min(3.55, length * .26), 1.08, .62);
  cuboid(group, walnut, -length * .14, floorY + .47, width * .34, 1.56, .09, .84);
  cuboid(group, walnut, -length * .14, floorY + .22, width * .34, .095, .41, .55);
  cuboid(group, fabric, length * .31, floorY + .47, -width * .30, 1.76, .20, Math.min(2.03, width * .30));
  group.userData.interiorLights = [
    { at: [length * .22, roofY - .18, width * .23], toward: [length * .16, floorY, width * .22], color: '#ffd1a0', power: 42, shadow: true },
    { at: [-length * .31, roofY - .25, -width * .02], toward: [-length * .24, floorY, width * .21], color: '#ffd9aa', power: 25 },
    { at: [length * .23, floorY + height * .55, width * .17], color: '#ffce9a', power: 17 },
    { at: [-length * .20, floorY + height * .58, width * .10], color: '#ffdbba', power: 14 },
  ];
  group.userData.transient = transient;
  return group;
}

function makePavilion(state, poolReflection) {
  const group = new THREE.Group();
  const transient = [];
  const { length, width, height, poolWidth } = state;
  // Positions come from the graphic scale and outlines on reconstruction sheet 4.1.
  const x = (point) => (point - 1144.5) * length / 1915;
  const z = (point) => (point - 918) * width / 626;
  const floorY = .79;
  const roofY = floorY + height;
  const dimensions = ['length', 'width', 'height'];
  const mark = (mesh, fields) => { mesh.userData.fields = fields; return mesh; };
  const material = (color, roughness) => {
    const result = basicMaterial(color, roughness);
    transient.push(result);
    return result;
  };
  const solid = (paint, ax, bx, az, bz, bottom, top, fields = []) => mark(cuboid(group, paint, (ax + bx) / 2, (bottom + top) / 2, (az + bz) / 2, bx - ax, top - bottom, bz - az), fields);
  const slab = material('#cac1ac');
  const ceiling = material('#eeeae1', .69);
  const roofTop = roofing('#dedad0', transient);
  const chrome = material(state.columnColor, .33);
  chrome.metalness = .34;

  const outline = [[187, 605], [218, 605], [218, 415], [523, 415], [523, 605], [1623, 605],
    [1623, 637], [2102, 637], [2102, 1084], [1513, 1084], [1513, 1194], [1623, 1194], [1623, 1231], [187, 1231]];
  const large = { left: x(223), right: x(960), front: z(1194), back: z(1194) - poolWidth };
  const small = { left: x(1919), right: x(2067), front: z(1047), back: z(640) };
  const shape = new THREE.Shape(outline.map(([px, pz]) => new THREE.Vector2(x(px), -z(pz))));
  shape.closePath();
  for (const { left, right, front, back } of [large, small]) {
    const opening = new THREE.Path([[left, front], [right, front], [right, back], [left, back]].map(([px, pz]) => new THREE.Vector2(px, -pz)));
    opening.closePath();
    shape.holes.push(opening);
  }
  const body = new THREE.ExtrudeGeometry(shape, { depth: floorY, bevelEnabled: false });
  body.rotateX(-Math.PI / 2);
  const bodyMesh = new THREE.Mesh(body, slab);
  bodyMesh.userData.ownedGeometry = true;
  bodyMesh.receiveShadow = true;
  bodyMesh.castShadow = true;
  group.add(mark(bodyMesh, ['length', 'width', 'poolWidth']));

  const floorLook = finishAppearance(state.floorMaterial);
  const floorMap = finishTexture(floorLook, floorLook.style === 'brick');
  if (floorLook.style === 'herringboneWood') floorMap.repeat.setScalar(1 / parquetTileMeters);
  else floorMap.repeat.set(1 / 1.09, floorLook.style === 'wood' ? 3.7 : 1 / 1.09);
  const tiled = surfaceFinish(floorLook, floorMap);
  describeSurface(tiled, state.floorMaterial, floorLook, 1, 1, true);
  transient.push(tiled);
  const tileShape = new THREE.ShapeGeometry(shape);
  tileShape.rotateX(-Math.PI / 2);
  const tiles = new THREE.Mesh(tileShape, tiled);
  tiles.position.y = floorY + .007;
  tiles.receiveShadow = true;
  tiles.userData.ownedGeometry = true;
  group.add(mark(tiles, ['floorMaterial', 'length', 'width', 'poolWidth']));

  function basin(bounds, color, bottom, fields) {
    const { left, right, front, back } = bounds;
    solid(material(bottom), left, right, back, front, .05, .36, fields);
    const normalMap = waterNormalMap();
    normalMap.repeat.set((right - left) / 4, (front - back) / 4);
    normalMap.anisotropy = 8;
    const paint = new THREE.MeshPhysicalMaterial({
      color, normalMap, normalScale: new THREE.Vector2(.85, .85),
      roughness: .14, metalness: .25, ior: 1.33,
      clearcoat: 1, clearcoatRoughness: .10, clearcoatNormalMap: normalMap,
    });
    addPoolReflection(paint, poolReflection);
    transient.push(paint);
    const pond = new THREE.Mesh(new THREE.PlaneGeometry(right - left, front - back), paint);
    pond.userData.ownedGeometry = true;
    pond.rotation.x = -Math.PI / 2;
    pond.position.set((left + right) / 2, pavilionWaterHeight, (back + front) / 2);
    pond.receiveShadow = true;
    group.add(mark(pond, fields));
    return pond;
  }
  group.userData.poolSurfaces = [
    basin(large, state.poolColor, '#69716b', ['poolWidth', 'poolColor']),
    basin(small, '#394d4b', '#343e3d', []),
  ];

  for (const roof of [
    solid(ceiling, x(1070), x(1919), z(604), z(1084), roofY, roofY + .26, dimensions),
    solid(roofTop, x(1073), x(1916), z(607), z(1081), roofY + .26, roofY + .285, dimensions),
    solid(ceiling, x(197), x(546), z(394), z(742), roofY, roofY + .24, dimensions),
    solid(roofTop, x(200), x(543), z(397), z(739), roofY + .24, roofY + .265, dimensions),
  ]) roofPart(roof);
  for (const px of [1145, 1378, 1611, 1845]) for (const pz of [715, 973]) {
    const fields = ['columnColor', ...dimensions];
    solid(chrome, x(px) - .103, x(px) + .103, z(pz) - .036, z(pz) + .036, floorY, roofY, fields);
    solid(chrome, x(px) - .036, x(px) + .036, z(pz) - .103, z(pz) + .103, floorY, roofY, fields);
  }

  function stoneWall(ax, az, bx, bz, finish, field, wallHeight = height) {
    const look = finishAppearance(finish);
    const map = finishTexture(look);
    const span = Math.hypot(x(bx) - x(ax), z(bz) - z(az));
    if (look.style === 'herringboneWood') map.repeat.set(span / parquetTileMeters, wallHeight / parquetTileMeters);
    else map.repeat.set(span / 2.2, 1);
    const paint = surfaceFinish(look, map);
    describeSurface(paint, finish, look, span, wallHeight);
    transient.push(paint);
    const wall = cuboid(group, paint, (x(ax) + x(bx)) / 2, floorY + wallHeight / 2, (z(az) + z(bz)) / 2, span, wallHeight, .23);
    wall.rotation.y = -Math.atan2(z(bz) - z(az), x(bx) - x(ax));
    mark(wall, field ? [field, ...dimensions] : dimensions);
  }
  stoneWall(1555, 807, 1753, 807, state.wallMaterial, 'wallMaterial');
  stoneWall(465, 675, 1161, 675, 'travertine', null);
  stoneWall(1115, 960, 1432, 960, state.screenMaterial, 'screenMaterial');
  stoneWall(1580, 637, 2070, 637, state.screenMaterial, 'screenMaterial');
  stoneWall(2070, 637, 2070, 1050, state.screenMaterial, 'screenMaterial');
  stoneWall(1710, 1050, 2070, 1050, state.screenMaterial, 'screenMaterial');
  for (const [ax, az, bx, bz] of [[218, 415, 218, 1195], [218, 1195, 484, 1195], [218, 415, 523, 415], [523, 415, 523, 605]]) {
    stoneWall(ax, az, bx, bz, 'travertine', null);
  }
  solid(slab, x(476), x(1040), z(688), z(710), floorY, floorY + .42);

  for (const [ax, az, bx, bz, side] of [
    [1292, 730, 1660, 730, 'North'], [1660, 639, 1660, 730, 'East'],
    [1292, 962, 1292, 1047, 'West'], [1292, 1047, 1712, 1047, 'South'],
    [1833, 710, 1833, 977, 'East'], [1330, 730, 1330, 957, 'West'],
    [218, 605, 523, 605, 'South'],
  ]) {
    const start = new THREE.Vector3(x(ax), floorY + height / 2, z(az));
    const end = new THREE.Vector3(x(bx), floorY + height / 2, z(bz));
    const span = start.distanceTo(end);
    const midpoint = start.clone().lerp(end, .5);
    const mode = state[`glass${side}`];
    const glass = architecturalGlass(state[`tint${side}`], mode, .25, THREE.DoubleSide);
    transient.push(glass);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(span, height), glass);
    panel.position.copy(midpoint);
    panel.rotation.y = -Math.atan2(end.z - start.z, end.x - start.x);
    panel.userData.ownedGeometry = true;
    panel.castShadow = mode === 'opaque';
    panel.renderOrder = 3;
    group.add(mark(panel, [`glass${side}`, `tint${side}`]));
    const panes = Math.max(1, Math.round(span / 2.45));
    for (let position = 0; position <= panes; position++) {
      const point = start.clone().lerp(end, position / panes);
      cuboid(group, chrome, point.x, point.y, point.z, .044, height, .044);
    }
  }

  for (let step = 0; step < 7; step++) {
    const start = 1513 + step * 110 / 7;
    solid(slab, x(start), x(start + 110 / 7), z(1084), z(1194), 0, floorY * ((7 - step) / 7));
  }

  // A simplified figure locates the sculpture in the smaller reflecting pool.
  const figure = material('#5f6052', .76);
  const figureX = x(2002);
  const figureZ = z(688);
  solid(slab, figureX - .46, figureX + .46, figureZ - .40, figureZ + .40, .37, .71);
  const head = new THREE.IcosahedronGeometry(1, 1);
  const skull = object(group, head, figure, figureX + .065, 2.48, figureZ, .15, .19, .14);
  skull.userData.ownedGeometry = true;
  for (const [from, to, diameter] of [
    [[-.08, .74, 0], [.02, 1.64, 0], .16], [[.14, .74, .035], [.06, 1.64, 0], .15],
    [[.015, 1.55, 0], [.055, 2.27, 0], .32], [[-.05, 2.20, 0], [-.33, 2.51, .10], .105],
    [[-.33, 2.51, .10], [-.17, 2.75, .16], .09], [[.14, 2.19, 0], [.37, 2.48, -.10], .105],
    [[.37, 2.48, -.10], [.20, 2.74, -.15], .09],
  ]) {
    shaft(group, figure, new THREE.Vector3(figureX + from[0], from[1], figureZ + from[2]), new THREE.Vector3(figureX + to[0], to[1], figureZ + to[2]), diameter);
  }

  const benchPaint = material('#9e927e');
  const upholstery = material('#dcd4c2');
  for (const offset of [0, 1.18]) {
    const seatX = x(1720) + offset;
    cuboid(group, benchPaint, seatX, floorY + .23, z(947), .72, .30, .70);
    cuboid(group, upholstery, seatX, floorY + .435, z(947), .78, .125, .73);
    cuboid(group, upholstery, seatX, floorY + .65, z(958), .78, .39, .13);
  }
  group.userData.interiorLights = [
    { at: [x(1500), roofY - .22, z(925)], toward: [x(1540), floorY, z(989)], color: '#ffe5c9', power: 49, shadow: true },
    { at: [x(1820), roofY - .18, z(802)], toward: [x(1780), floorY, z(911)], color: '#ffe5c9', power: 36 },
    { at: [x(1430), floorY + height * .61, z(891)], color: '#ffe4c3', power: 17 },
    { at: [x(553), floorY + height * .64, z(746)], color: '#ffeacf', power: 15 },
  ];
  group.userData.transient = transient;
  return group;
}

export function createViewer(element) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = .93;
  renderer.domElement.setAttribute('aria-label', '회전하고 확대할 수 있는 판스워스 하우스 3D 모델');
  element.append(renderer.domElement);

  const scene = new THREE.Scene();
  let framePending = false;
  let contextLost = false;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let building = farnsworthHouse;
  let house;
  let inside=false;
  let look=[0,0,1];
  const inChapel=()=>inside && building===churchOfLight && stageMode!=='drawing';
  let stageMode = 'day';
  let solarDate = localDate(building.id);
  let minutes = 840;
  let daySky;
  let nightSky;
  function refresh() {
    if (framePending || contextLost) return;
    framePending = true;
    requestAnimationFrame(renderFrame);
  }
  renderer.domElement.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    contextLost = true;
    const message = element.querySelector('#render-message');
    message.textContent = '3D 화면을 복구하는 중입니다. 본문은 계속 편집할 수 있습니다.';
    message.hidden = false;
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    element.querySelector('#render-message').hidden = true;
    renderer.shadowMap.needsUpdate = true;
    refresh();
  });
  const countryHorizon = new THREE.Color('#c7d0c6');
  const cityHorizon = new THREE.Color('#d2d1cb');
  const nightHorizon = new THREE.Color('#222e43');
  const drawingPaper = new THREE.Color('#edf3f7');
  const fog = new THREE.FogExp2(countryHorizon, .0018);
  scene.environmentRotation.y = -.65;
  scene.backgroundRotation.copy(scene.environmentRotation);
  new RGBELoader().load(new URL('./assets/meadow.hdr', import.meta.url).href, (sky) => {
    sky.mapping = THREE.EquirectangularReflectionMapping;
    daySky = sky;
    applyLighting();
  });
  const skyLight = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -39, right: 39, top: 39, bottom: -39, near: 1, far: 100 });
  sun.shadow.normalBias = .065;
  sun.shadow.bias = -.00015;
  sun.shadow.radius = 2.8;
  scene.add(sun, skyLight);
  const landscape = new THREE.Group();
  plot(landscape, refresh);
  scene.add(landscape);
  const plazaFinish = landscapeMaterial('concrete_floor_02', 45, 32, '#bdbab1', .012, refresh);
  // Keep fine concrete relief without a high contrast repeating colour grid.
  plazaFinish.map = null;
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(360, 260), plazaFinish);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = -.035;
  plaza.receiveShadow = true;
  scene.add(plaza);
  const grid = drawingGrid();
  scene.add(grid);

  function applyLighting() {
    const solar = sunAt(building.id, solarDate, minutes);
    const daylight = THREE.MathUtils.smoothstep(solar.altitude, -5, 25);
    const sunlight = THREE.MathUtils.smoothstep(solar.altitude, 0, 13);
    const chapel=building===churchOfLight;
    const pavilion = building === barcelonaPavilion || chapel;
    const blueprint = stageMode === 'drawing';
    const night = stageMode === 'night';
    if (night) nightSky ??= createNightSky();
    scene.background = blueprint ? drawingPaper : night ? nightHorizon : pavilion ? cityHorizon : daySky ?? countryHorizon;
    scene.backgroundBlurriness = night ? 0 : .13;
    scene.backgroundIntensity = night ? .9 : .23 + .61 * daylight;
    scene.environment = blueprint ? null : night ? nightSky : daySky ?? null;
    scene.environmentIntensity = night ? .23 : .18 + .42 * daylight;
    scene.fog = blueprint ? null : fog;
    fog.color.copy(night ? nightHorizon : pavilion ? cityHorizon : countryHorizon);
    fog.density = night ? .0022 : .0014;

    renderer.toneMappingExposure = night ? 1.23 : .90;
    skyLight.color.set(night ? '#96b4e2' : blueprint ? '#f0f7ff' : '#deebff');
    skyLight.groundColor.set(night ? '#6470a4' : blueprint ? '#c8d3e0' : '#817257');
    skyLight.intensity = night ? .41 : blueprint ? 2.04 : .34 + .19 * daylight;
    if (night || blueprint) {
      sun.color.set(night ? '#9cbaf2' : '#ffffff');
      sun.intensity = night ? .32 : 1;
      sun.position.set(...(night ? [17, 23, -27] : [-24, 42, 21]));
    } else {
      sun.color.set('#ff944b').lerp(new THREE.Color('#fff2db'), daylight);
      sun.intensity = sunlight * (3.55 - .7 * solar.position[1]);
      sun.position.fromArray(solar.position).multiplyScalar(50);
    }
    sun.castShadow = !blueprint && (night || sunlight > 0);
    const extent=chapel ? 17 : 39;
    Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent});
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias=chapel ? .012 : .065;
    sun.shadow.radius=chapel?1.4:2.8;
    if (inChapel()) {
      scene.environmentIntensity=night ? .055 : .14*daylight;
      skyLight.intensity=night ? .13 : .18+.26*daylight;
      if (!night) sun.intensity*=1.65;
    }
    if (chapel && house?.userData.aperture) {
      const {aperture,bounce,spill}=house.userData;
      const transmission=Math.sqrt(currentState.slit/.2);
      aperture.emissiveIntensity=night ? (inChapel() ? .045 : 1.25) : inChapel() ? .65+2.6*daylight : 0;
      aperture.color.set(inChapel() ? '#fffff4' : '#1c2428');
      aperture.emissive.set(night ? '#ffd598' : '#fff9ed');
      bounce.intensity=night ? .6 : daylight*transmission*2.7;
      spill.value=inChapel() && !night ? daylight*transmission : 0;
    }
    landscape.visible = !blueprint && !pavilion;
    plaza.visible = !blueprint && pavilion;
    grid.visible = blueprint;
    renderer.shadowMap.needsUpdate = true;
    refresh();
  }

  const camera = new THREE.OrthographicCamera(-30, 30, 30, -30, .15, 230);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = .15;
  controls.enablePan = true;
  controls.minZoom = .62;
  controls.maxZoom = 3.4;
  controls.minPolarAngle = .16;
  controls.maxPolarAngle = Math.PI / 2 - .035;
  const eye=new THREE.PerspectiveCamera(59,1,.035,180);
  function interiorView() {
    const {length,height,width}=currentState;
    const distance=.625*length;
    const pitch=Math.atan2((height+1.1)*.44-2.53,distance)+look[1];
    eye.position.set(-length*.125,2.53,0);
    eye.lookAt(eye.position.x+Math.cos(look[0]),2.53+Math.tan(pitch),Math.sin(look[0]));
    eye.fov=THREE.MathUtils.radToDeg(2*Math.atan(Math.max(height+1.1,width/eye.aspect)*.84/distance));
    eye.zoom=look[2];
    eye.updateProjectionMatrix();
    return eye;
  }
  let drag;
  const canvas=renderer.domElement;
  canvas.addEventListener('pointerdown',event=>{
    if (!inChapel() || !event.isPrimary) return;
    canvas.setPointerCapture(event.pointerId);
    drag={x:event.clientX,y:event.clientY,id:event.pointerId};
  });
  canvas.addEventListener('pointermove',event=>{
    if (!inChapel() || drag?.id!==event.pointerId) return;
    look[0]=THREE.MathUtils.euclideanModulo(look[0]-(event.clientX-drag.x)*.003/look[2]+Math.PI,2*Math.PI)-Math.PI;
    look[1]=THREE.MathUtils.clamp(look[1]+(event.clientY-drag.y)*.003/look[2],-1.2,1.2);
    drag.x=event.clientX;drag.y=event.clientY;
    refresh();
  });
  canvas.addEventListener('lostpointercapture',()=>{
    if (drag) element.dispatchEvent(new Event('view-end'));
    drag=undefined;
  });
  canvas.addEventListener('wheel',event=>{
    if (!inChapel()) return;
    event.preventDefault();
    look[2]=THREE.MathUtils.clamp(look[2]*Math.exp(-event.deltaY*.001),.65,2.5);
    refresh();
    element.dispatchEvent(new Event('view-end'));
  },{passive:false});
  let currentState = farnsworthHouse.original;
  let drawing;
  function frameDrawing(overhead) {
    const bounds = drawing.bounds;
    bounds.getCenter(controls.target);
    camera.position.copy(controls.target).add(overhead ? new THREE.Vector3(0, 86, .01) : new THREE.Vector3(34, 51, 70));
    camera.lookAt(controls.target);
    camera.updateMatrixWorld();
    const projectedSize = bounds.clone().applyMatrix4(camera.matrixWorldInverse).getSize(new THREE.Vector3());
    camera.zoom = Math.min(
      (camera.right - camera.left) * .86 / projectedSize.x,
      (camera.top - camera.bottom) * .70 / projectedSize.y,
      building===churchOfLight ? 1.76 : 1.38,
    );
  }

  const home = (overhead = false) => {
    if (stageMode === 'drawing' && drawing) {
      frameDrawing(overhead);
    } else if (building === farnsworthHouse) {
      camera.position.set(-46, 26, 74.3);
      camera.zoom = 1.08;
      controls.target.set(-4.0, 1.37, 1.70);
    } else if (building === churchOfLight) {
      camera.position.set(64,31,53);
      camera.zoom=1.95;
      controls.target.set(0,3,.35);
    } else if (building === glassHouse) {
      camera.position.set(-40, 22, 72);
      camera.zoom = 1.34;
      controls.target.set(0, 1.12, 0);
    } else {
      camera.position.set(29, 35, 90);
      camera.zoom = .70;
      controls.target.set(0, 1.6, 0);
    }
    camera.updateProjectionMatrix();
    controls.update();
  };
  function resize() {
    const { clientWidth: width, clientHeight: height } = element;
    if (!width || !height) return;
    const aspect = width / height;
    eye.aspect=aspect;
    const frustum = Math.max(25.5, 44 / aspect);
    camera.top = frustum / 2;
    camera.bottom = -frustum / 2;
    camera.right = frustum * aspect / 2;
    camera.left = -frustum * aspect / 2;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    refresh();
  }
  applyLighting();
  home();
  resize();
  new ResizeObserver(resize).observe(element);

  let roofVisible = true;
  let glowing = [];
  let glowStarted = 0;
  let poolReflection;
  let interior;
  let changedFields = [];
  function releaseLayers() {
    if (drawing) {
      scene.remove(drawing.group);
      drawing.dispose();
      drawing = undefined;
    }
    if (interior) {
      interior.traverse((light) => light.shadow?.dispose());
      interior = undefined;
    }
  }

  function syncLayers() {
    controls.enabled=!inChapel();
    if (!house) return;
    const blueprint = stageMode === 'drawing';
    const night = stageMode === 'night';
    if (blueprint && !drawing) {
      drawing = createDrawing(house, currentState, changedFields);
      scene.add(drawing.group);
    }
    if (night && !interior) {
      interior = createInteriorLights(house.userData.interiorLights);
      house.add(interior);
    }
    if (interior) interior.visible = night;
    house.visible = !blueprint;
    if (drawing) drawing.group.visible = blueprint;
    for (const group of [house, drawing?.group]) {
      group?.traverse((part) => { if (part.userData.roof) part.visible = roofVisible; });
    }
    renderer.shadowMap.needsUpdate = true;
    refresh();
  }
  // OrbitControls emits changes during damping. Stop requesting frames once it settles.
  controls.addEventListener('change', refresh);
  controls.addEventListener('end', () => element.dispatchEvent(new Event('view-end')));
  function renderFrame() {
    framePending = false;
    if (contextLost) return;
    controls.update();
    if (glowing.length) {
      const elapsed = performance.now() - glowStarted;
      const strength = Math.max(0, 1 - elapsed / 1250) * .58;
      glowing.forEach((mat) => { mat.emissive.set('#a6a455'); mat.emissiveIntensity = strength; });
      if (strength > 0) refresh();
      else glowing = [];
    }
    if (stageMode !== 'drawing' && building === barcelonaPavilion && house) {
      poolReflection.render(renderer, scene, camera, house.userData.poolSurfaces, stageMode === 'night' ? nightHorizon : daySky);
    }
    renderer.render(scene, inChapel()?interiorView():camera);
  }

  return {
    update(state, keys = [], nextBuilding = farnsworthHouse) {
      currentState = state;
      changedFields = keys;
      if (house) {
        releaseLayers();
        scene.remove(house);
        house.traverse((mesh) => { if (mesh.userData.ownedGeometry) mesh.geometry.dispose(); });
        const textures = new Set();
        house.userData.transient.forEach((mat) => {
          if (mat.map) textures.add(mat.map);
          if (mat.normalMap) textures.add(mat.normalMap);
          if (mat.roughnessMap) textures.add(mat.roughnessMap);
          if (mat.userData.preview) textures.add(mat.userData.preview);
          mat.dispose();
        });
        textures.forEach((texture) => texture.dispose());
      }
      const changedBuilding = nextBuilding !== building;
      if (changedBuilding) {
        building = nextBuilding;
        look=[0,0,1];
      }
      if (building === churchOfLight) {
        house=makeChapel(state);
      } else if (building === barcelonaPavilion) {
        poolReflection ??= createPoolReflection();
        house = makePavilion(state, poolReflection.texture);
      } else {
        house = building === glassHouse ? makeGlassHouse(state) : makeHouse(state);
      }
      scene.add(house);
      if (changedBuilding || building===churchOfLight) applyLighting();
      const active = new Map();
      house.traverse((mesh) => {
        if (reducedMotion.matches || !mesh.userData.fields?.some((field) => keys.includes(field))) return;
        const base = mesh.material;
        if (!active.has(base)) {
          const variant = base.clone();
          variant.onBeforeCompile = base.onBeforeCompile;
          variant.customProgramCacheKey = base.customProgramCacheKey;
          active.set(base, variant);
          house.userData.transient.push(variant);
        }
        mesh.material = active.get(base);
      });
      const target = house;
      loadSurfaces(target, () => house === target, refresh);
      glowing = [...active.values()];
      glowStarted = performance.now();
      syncLayers();
      if (changedBuilding) home();
    },
    setInside(value) {
      if (inside===value) return;
      inside=value;
      controls.enabled=!inChapel();
      applyLighting();
    },
    setTime(date, value) {
      solarDate = date;
      minutes = value;
      applyLighting();
    },
    setMode(mode, showRoof) {
      const changedCamera = (stageMode === 'drawing') !== (mode === 'drawing');
      stageMode = mode;
      roofVisible = showRoof;
      applyLighting();
      syncLayers();
      if (changedCamera) {
        controls.minPolarAngle = mode === 'drawing' ? .0001 : .16;
        controls.minZoom = mode === 'drawing' ? .36 : .62;
        home();
      }
    },
    setRoofVisible(visible) {
      if (roofVisible === visible) return;
      roofVisible = visible;
      syncLayers();
    },
    cameraState() {
      return { eye:camera.position.toArray(), target:controls.target.toArray(), zoom:camera.zoom, ...(inside && building===churchOfLight ? {inside:[...look]} : {}) };
    },
    restoreCamera({eye,target,zoom,inside:angles}) {
      if (angles) look=[...angles];
      camera.position.fromArray(eye);
      controls.target.fromArray(target);
      camera.zoom=zoom;
      camera.updateProjectionMatrix();
      controls.update();
      refresh();
    },
    home() { if (inChapel()) look=[0,0,1]; else home(); refresh(); },
    plan() { if (stageMode === 'drawing') { home(true); refresh(); } },
    zoom(factor) {
      if (inChapel()) { look[2]=THREE.MathUtils.clamp(look[2]*factor,.65,2.5); refresh(); return; }
      camera.zoom = THREE.MathUtils.clamp(camera.zoom * factor, controls.minZoom, controls.maxZoom);
      camera.updateProjectionMatrix();
      refresh();
    },
  };
}
