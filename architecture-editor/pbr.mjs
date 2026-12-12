import * as THREE from './vendor/three.module.min.js';

// Asset, repeat in metres, approximate mean sRGB for tinting, normal strength.
const sets = {
  travertine: ['Travertine001', 3.6, '#bca98d', .45],
  goldOnyx: ['Onyx001', 3.1, '#b8aca1', .26],
  greenMarble: ['Marble012', 3, '#b4b3bb', .32],
  marble: ['Marble012', 3, '#b4b3bb', .32],
  wood: ['wood_floor', 2.4, '#99694c', .54],
  herringboneWood: ['herringbone_parquet', 3.2, '#ad825e', .6],
  brick: ['red_brick', 1.7, '#95654c', .68],
  brickFloor: ['herringbone_brick', 1.8, '#573b31', .55],
  concrete: ['concrete_floor_02', 3, '#837967', .4],
  basalt: ['volcanic_rock_tiles', 2.3, '#504840', .55],
  granite: ['granite_tile', 2.2, '#454344', .5],
  slate: ['slate_floor', 2.4, '#32272a', .45],
  tile: ['interior_tiles', 2.1, '#bcaa93', .45],
  terrazzo: ['terrazzo_tiles', 2.4, '#a47e64', .4],
};
const cache = new Map();
function images(id) {
  if (cache.has(id)) {
    const hit = cache.get(id);
    cache.delete(id);
    cache.set(id, hit);
    return hit;
  }
  const loader = new THREE.TextureLoader();
  const task = Promise.all(['color','normal','rough'].map(channel =>
    loader.loadAsync(new URL('./assets/pbr/'+id+'-'+channel+'.jpg', import.meta.url).href)
  )).catch(error => {
    if (cache.get(id) === task) cache.delete(id);
    throw error;
  });
  cache.set(id,task);
  if (cache.size > 5) cache.delete(cache.keys().next().value);
  return task;
}

export function describeSurface(material, finish, appearance, width, height, floor = false) {
  let kind = finish === 'goldOnyx' || finish === 'greenMarble' ? finish : appearance.style;
  if (floor && kind === 'brick') kind = 'brickFloor';
  if (!Object.hasOwn(sets,kind)) return;
  const [,scale] = sets[kind];
  material.userData.pbr = {kind, repeat:[width/scale,height/scale], tint:appearance.palette[0], roughness:appearance.roughness};
}

// The initial procedural map remains available to drawing mode and on network errors.
// Texture clones share a source, while their UV transforms belong to the individual mesh.
export function loadSurfaces(house, isCurrent, refresh) {
  const materials = new Set();
  house.traverse(mesh => { if (mesh.material?.userData.pbr) materials.add(mesh.material); });
  for (const material of materials) {
    const {kind,repeat,tint,roughness} = material.userData.pbr;
    const [id,,mean,strength] = sets[kind];
    images(id).then(sources => {
      if (!isCurrent()) return;
      const maps = sources.map((source,index)=>{
        const map = source.clone();
        map.wrapS = map.wrapT = THREE.RepeatWrapping;
        map.colorSpace = index===0 ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        map.repeat.set(...repeat);
        map.anisotropy = index===0 ? 8 : 4;
        map.needsUpdate = true;
        return map;
      });
      material.userData.preview = material.map;
      [material.map, material.normalMap, material.roughnessMap] = maps;
      material.bumpMap = null;
      material.normalScale.setScalar(strength);
      const base = new THREE.Color(mean);
      const color = new THREE.Color(tint);
      for (const ch of ['r','g','b']) material.color[ch] = Math.min(4.5, color[ch]/base[ch]);
      material.roughness = Math.min(1, roughness*1.2);
      material.needsUpdate = true;
      refresh();
    }).catch(()=>{ /* Keep the procedural finish if any map is unavailable. */ });
  }
}
