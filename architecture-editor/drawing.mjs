import * as THREE from './vendor/three.module.min.js';

const paper = new THREE.Color('#eaf0f4');
const coolGlass = new THREE.Color('#a3c6d7');
const measure = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function drawingGrid() {
  const group = new THREE.Group();
  for (const [spacing, color] of [[1, '#dce6ed'], [5, '#c5d4df']]) {
    const grid = new THREE.GridHelper(160, 160 / spacing, color, color);
    grid.position.y = spacing === 5 ? -.015 : -.025;
    grid.material.toneMapped = false;
    group.add(grid);
  }
  return group;
}

function dimensionLabel(value, scale) {
  const canvas = document.createElement('canvas');
  canvas.width = 288;
  canvas.height = 78;
  const context = canvas.getContext('2d');
  context.fillStyle = '#f7fbff';
  context.strokeStyle = '#a6bacb';
  context.lineWidth = 2;
  context.beginPath();
  context.roundRect(2, 2, canvas.width - 4, canvas.height - 4, 17);
  context.fill();
  context.stroke();
  context.fillStyle = '#253f57';
  context.font = '600 43px system-ui, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(`${measure.format(value)} m`, canvas.width / 2, canvas.height / 2 + 1);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map, toneMapped: false, depthTest: false, depthWrite: false });
  const label = new THREE.Sprite(material);
  label.scale.set(scale * 3.6, scale * .975, 1);
  label.renderOrder = 8;
  return label;
}

function addDimensions(group, bounds, state) {
  const { length, width } = state;
  const scale = Math.max(1, length / 32);
  const reach = scale * 1.45;
  const left = -length / 2;
  const right = length / 2;
  const front = width / 2;
  const back = -width / 2;
  const base = Math.max(front, bounds.max.z) + reach;
  const side = Math.max(right, bounds.max.x) + reach;
  const y = .052;
  const tick = .29 * scale;
  const points = [
    left, y, base, right, y, base,
    left, y, front, left, y, base + tick * 1.5,
    right, y, front, right, y, base + tick * 1.5,
    side, y, back, side, y, front,
    right, y, back, side + tick * 1.5, y, back,
    right, y, front, side + tick * 1.5, y, front,
  ];
  for (const [x, z] of [[left, base], [right, base], [side, front], [side, back]]) {
    points.push(x - tick, y, z + tick, x + tick, y, z - tick);
  }
  const rails = new THREE.BufferGeometry();
  rails.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const ink = new THREE.LineBasicMaterial({ color: '#587085', toneMapped: false });
  group.add(new THREE.LineSegments(rails, ink));
  const lengthLabel = dimensionLabel(length, scale);
  lengthLabel.position.set(0, y, base + .85 * scale);
  const widthLabel = dimensionLabel(width, scale);
  widthLabel.position.set(side + .82 * scale, y, 0);
  group.add(lengthLabel, widthLabel);
  bounds.expandByPoint(new THREE.Vector3(widthLabel.position.x + widthLabel.scale.x / 2, y, base + 1.45 * scale));
  return [rails, ink, lengthLabel.material, widthLabel.material, lengthLabel.material.map, widthLabel.material.map];
}

export function createDrawing(house, state, changedFields) {
  const group = new THREE.Group();
  const edges = new Map();
  const faces = new Map();
  const ink = new THREE.LineBasicMaterial({ color: '#4a6174', transparent: true, opacity: .85, toneMapped: false });
  const paneInk = ink.clone();
  paneInk.color.set('#648fa8');
  const editInk = ink.clone();
  editInk.color.set('#9d5734');

  house.updateMatrixWorld(true);
  house.traverse((source) => {
    if (!source.isMesh) return;
    const original = source.material;
    const glass = original.userData.glass;
    if (!faces.has(original)) {
      const map = original.userData.drawingPattern ? (original.userData.preview ?? original.map) : null;
      const color = map ? paper : new THREE.Color(original.userData.drawingColor ?? original.color).lerp(glass ? coolGlass : paper, glass ? .45 : .72);
      faces.set(original, new THREE.MeshLambertMaterial({
        color, map, side: original.side, toneMapped: false,
        transparent: original.transparent, opacity: glass && original.transparent ? original.opacity * .82 : original.opacity,
        depthWrite: original.depthWrite, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
      }));
    }
    if (!edges.has(source.geometry)) edges.set(source.geometry, new THREE.EdgesGeometry(source.geometry, 27));
    const piece = new THREE.Mesh(source.geometry, faces.get(original));
    piece.matrixAutoUpdate = false;
    piece.matrix.copy(source.matrixWorld);
    piece.renderOrder = source.renderOrder;
    piece.userData.roof = source.userData.roof;
    const changed = source.userData.fields?.some((field) => changedFields.includes(field));
    const lines = new THREE.LineSegments(edges.get(source.geometry), changed ? editInk : glass ? paneInk : ink);
    lines.renderOrder = 4;
    piece.add(lines);
    group.add(piece);
  });
  const bounds = new THREE.Box3().setFromObject(house);
  const dimensions = addDimensions(group, bounds, state);
  return {
    group,
    bounds,
    dispose() {
      [...edges.values(), ...faces.values(), ink, paneInk, editInk, ...dimensions].forEach((item) => item.dispose());
    },
  };
}
