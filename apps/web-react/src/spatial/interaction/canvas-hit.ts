export function entityForRenderId(renderId:string,map: Map<string,string|undefined>):string|undefined {
  const mapped = map.get(renderId);
  if (mapped) return mapped;
  if (renderId.startsWith('record:')) return renderId.slice('record:'.length);
  if (renderId.startsWith('portal:')) return renderId.slice('portal:'.length);
  if (renderId.startsWith('aggregate:')) return undefined;
  return renderId;
}
