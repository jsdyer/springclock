// All dates use the same leap calendar. A row is [year, site-days, median, Q1, Q3].
export const labels = {
  bloom:'First bloom', frog:'Frog calls', ice:'Ice off', leaf:'Leafing out', mid:'Mid bloom'
};
export const agency = {bloom:'PlantWatch', mid:'PlantWatch', leaf:'PlantWatch', frog:'FrogWatch', ice:'IceWatch'};
export const defaultPreset = {kind:'bloom', name:'Bunchberry', a:'NS', b:'NL', year:1998};
export const presets = {
  bloom:defaultPreset,
  frog:{kind:'frog',name:'Spring Peeper',a:'NS',b:'ON',year:2012},
  ice:{kind:'ice',name:'Ice off',a:'BC',b:'ON',year:2004},
  leaf:{kind:'leaf', name:'Aspen Poplar', a:'MB', b:'SK', year:2006},
  mid:{kind:'mid', name:'Dandelion', a:'SK', b:'NS',year:2005}
};
export const number = n => n.toLocaleString('en-CA');
export const days = n => number(Math.abs(n)) + (Math.abs(n) === 1 ? ' day' : ' days');
const df = new Intl.DateTimeFormat('en-CA', { timeZone:'UTC', month:'short', day:'numeric' });
export function day(value) {
  return df.format(Date.UTC(2000, 0, Math.round(value))).replace('.', '');
}
export function midpoint(value) {
  if (Number.isInteger(value)) return day(value);
  return '≈ ' + day(value);
}
export const dateText = iso => new Intl.DateTimeFormat('en-GB', {day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(iso));
export function median(xs) {
  if (!xs.length) return null;
  const a = xs.slice().sort((a,b)=>a-b);
  const k = Math.floor(a.length/2);
  return a.length%2 ? a[k] : (a[k-1]+a[k])/2;
}
export function pairs(s, a, b) {
  const right = new Map((s.regions[b] || []).map(r=>[r[0], r]));
  return s.regions[a].filter(r=>!b || right.has(r[0])).map(row=>{
    const other = right.get(row[0]);
    return {year:row[0], left:row, right:other, lead:other ? other[2]-row[2] : null};
  });
}
export function summary(rows) {
  return {
    n:rows.length, lead:median(rows.map(r=>r.lead).filter(n=>n !== null)),
    count:rows.reduce((sum,r)=>sum+r.left[1]+(r.right?.[1]||0),0),
    left:rows.filter(r=>r.lead>0).length, right:rows.filter(r=>r.lead<0).length,
    ties:rows.filter(r=>r.lead===0).length
  };
}
export function select(data, q={}) {
  const matching = data.series.filter(s=>s.kind===q.kind);
  const s = matching.find(s=>s.name===q.name) ||
    matching.find(s=>s.name===presets[s.kind]?.name) || matching[0] ||
    data.series.find(s=>s.kind===defaultPreset.kind && s.name===defaultPreset.name) || data.series[0];
  const keys=Object.keys(s.regions);
  const a=keys.includes(q.a) ? q.a : keys.slice().sort((x,y)=>s.regions[y].length-s.regions[x].length)[0];
  const options = keys.filter(k=>k!==a).map(k=>({k,count:pairs(s,a,k).length}))
    .filter(o=>o.count).sort((x,y)=>y.count-x.count);
  const b = q.b==='solo' ? '' : (options.find(o=>o.k===q.b)?.k || options[0]?.k || '');
  const rows=pairs(s,a,b);
  const index=closest(rows.map(r=>r.year),q.year);
  return {s,a,b,options,rows,index,stat:summary(rows)};
}
export function closest(values, v) {
  const i = +v || values[0];
  return values.reduce((best,y,idx)=>Math.abs(y-i)<Math.abs(values[best]-i) ? idx : best,0);
}
export function almanac(data, region, year) {
  const all=[...new Set(data.series.flatMap(s=>Object.keys(s.regions)))].sort();
  const code=all.includes(region) ? region : all[0];
  const years=[...new Set(data.series.flatMap(s=>(s.regions[code]||[]).map(r=>r[0])))].sort((a,b)=>a-b);
  const chosen=years[closest(years,year)];
  const entries=data.series.map(s=>({s, row:s.regions[code]?.find(r=>r[0]===chosen)}))
    .filter(i=>i.row).sort((a,b)=>a.row[2]-b.row[2]);
  return {all,code,years,year:chosen,entries};
}
export function regionsByDate(s, year) {
  return Object.entries(s.regions).map(([k,rows])=>({k,row:rows.find(r=>r[0]===year)}))
    .filter(r=>r.row).sort((a,b)=>a.row[2]-b.row[2]);
}
export function challenges(data) {
  const quiz=[];
  for(const s of data.series) {
    const keys=Object.keys(s.regions);
    keys.forEach((a,i)=>{
      for (const b of keys.slice(i+1)) {
        for(const r of pairs(s,a,b)) {
          if (Math.abs(r.lead)>=4) quiz.push({kind:s.kind,name:s.name,a,b,year:r.year});
        }
      }
    });
  }
  return quiz;
}
export function csv(rows) {
  return rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n';
}
