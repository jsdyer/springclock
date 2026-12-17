const plantKinds = new Set(['bloom','mid','leaf']);

export function plantLinks(mapping, selection) {
  const {s,a,b}=selection;
  if (!plantKinds.has(s.kind) || !Object.hasOwn(mapping,s.name)) return [];
  const [taxon,species]=mapping[s.name];
  return [a,b].filter(code=>code && Object.hasOwn(s.regions,code)).map(province=>({
    province,species,href:'/plantatlas/?'+new URLSearchParams({taxon,species,province})+'#native'
  }));
}

// A linked report is an explicit selection. Never substitute another species,
// event, region or nearest year if a target disappears from the archive.
export function matchesReport(params, mapping, data) {
  if (!params.has('taxon') && !params.has('species')) return true;
  if (!['kind','name','a','b','year','taxon','species'].every(k=>params.getAll(k).length===1)) return false;
  const {kind,name,a,b,year,taxon,species}=Object.fromEntries(params);
  if (!plantKinds.has(kind) || b!=='solo' || !Object.hasOwn(mapping,name) ||
      taxon!==mapping[name][0] || species!==mapping[name][1] || params.has('view')) return false;
  const series=data.series.find(s=>s.kind===kind && s.name===name);
  return !!series && Object.hasOwn(series.regions,a) && series.regions[a].some(row=>String(row[0])===year);
}
