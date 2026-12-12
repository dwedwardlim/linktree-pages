import { maxTextLength } from './state.mjs';
import { catalog } from './catalog.mjs';
import { validDate } from './solar.mjs';

export function validateProject(obj) {
  if (!obj || ![1,2].includes(obj.v) || !catalog.has(obj.id) || typeof obj.text!=='string' || obj.text.length>maxTextLength
    || !validDate(obj.date) || !Number.isInteger(obj.minutes) || obj.minutes<0 || obj.minutes>=1440
    || !['day','night','drawing'].includes(obj.stage) || !['roof','planRoof','ai'].every(k=>typeof obj[k]==='boolean')) {
    throw new Error('저장한 편집본의 형식이나 길이를 확인해 주세요.');
  }
  const {v,id,text,date,minutes,stage,roof,planRoof,ai}=obj;
  const result={v,id,text,date,minutes,stage,roof,planRoof,ai};
  if (obj.camera !== undefined) {
    const {eye, target, zoom}=obj.camera ?? {};
    const vector=v=>Array.isArray(v) && v.length===3 && v.every(n=>Number.isFinite(n) && Math.abs(n)<=10000);
    if (!vector(eye) || !vector(target) || !Number.isFinite(zoom) || zoom<.35 || zoom>3.41 ||
        eye[1]<=target[1] || Math.abs(Math.hypot(...eye.map((n,i)=>n-target[i]))-90)>20) {
      throw new Error('시점 정보가 올바르지 않습니다.');
    }
    result.camera={eye,target,zoom};
    const {inside}=obj.camera;
    if (inside!==undefined) {
      if (id!=='church-of-light' || !vector(inside) || Math.abs(inside[0])>Math.PI ||
          Math.abs(inside[1])>1.2 || inside[2]<.65 || inside[2]>2.5) throw new Error('예배당 시점이 올바르지 않습니다.');
      result.camera.inside=inside;
    }
  }
  return result;
}

const prefix='architecture-editor.1.';
export function draft(id) {
  const raw=localStorage.getItem(prefix+'draft.'+id);
  if (!raw) return null;
  const data=validateProject(JSON.parse(raw));
  return data.id===id ? data : null;
}
export function saveDraft(data) {
  localStorage.setItem(prefix+'draft.'+data.id,JSON.stringify(validateProject(data)));
}
export function saved(id) {
  const rows=JSON.parse(localStorage.getItem(prefix+'versions.'+id) || '[]');
  if (!Array.isArray(rows)) throw new Error('invalid archive');
  return rows.filter(row=>row?.data?.id===id && typeof row.title==='string' && Number.isFinite(row.at))
    .map(row=>({title:row.title.slice(0,50),at:row.at,data:validateProject(row.data)}));
}
export function saveVersion(data,title) {
  const rows=saved(data.id);
  if (rows.length>=25) throw new RangeError('저장본이 25개입니다. 이전 저장본을 정리해 주세요.');
  rows.unshift({title:title.trim().slice(0,50)||'편집본',at:Date.now(),data:validateProject(data)});
  localStorage.setItem(prefix+'versions.'+data.id,JSON.stringify(rows));
}
export function removeVersion(id,at) {
  localStorage.setItem(prefix+'versions.'+id,JSON.stringify(saved(id).filter(row=>row.at!==at)));
}

// Keep the prose in the fragment. No URL shortening or server storage.
async function transform(bytes, stream) {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  const blocks=[];
  let length=0;
  for (;;) {
    const {value,done}=await reader.read();
    if (done) break;
    length+=value.length;
    if(length>196608) {
      await reader.cancel();
      throw new Error('편집본이 너무 큽니다.');
    }
    blocks.push(value);
  }
  return new Uint8Array(await new Blob(blocks).arrayBuffer());
}
export async function shareLink(data,href) {
  const url=new URL(href);
  url.search='';
  url.searchParams.set('building',data.id);
  let bytes=new TextEncoder().encode(JSON.stringify(validateProject(data)));
  const gzip=typeof CompressionStream==='function';
  if(gzip) bytes=await transform(bytes,new CompressionStream('gzip'));
  let binary='';
  for(const byte of bytes) binary+=String.fromCharCode(byte);
  const encoded=btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  url.hash='edit='+(gzip?'g':'u')+encoded;
  return url.href;
}
export async function readShare(hash) {
  if (hash.length>262160 || !/^#edit=[gu][a-zA-Z0-9_-]+$/.test(hash)) throw new Error('공유 주소를 확인해 주세요.');
  const raw=atob(hash.slice(7).replaceAll('-','+').replaceAll('_','/'));
  let bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
  if(hash[6]==='g') bytes=await transform(bytes,new DecompressionStream('gzip'));
  return validateProject(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
}
