import {matchesReport,plantLinks} from './plants.mjs';
let plantNames={};
import {agency, labels, presets, defaultPreset, days, number, midpoint, day, dateText, select, almanac, challenges, regionsByDate, csv} from './model.mjs';
const $=id=>document.getElementById(id);
function node(tag, text, cls='') {
  const el=document.createElement(tag);
  el.className=cls;
  if (text!==undefined) el.textContent=text;
  return el;
}
function link(url, text) {
  const a=node('a',text);
  a.href=url;
  return a;
}
function options(id,entries,value) {
  $(id).replaceChildren(...entries.map(([k,label])=>new Option(label,k)));
  $(id).value=String(value);
}
function query() {
  return Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
}
let data, current, quiz, view, calendar, question, timer, shareTimer;
function title(s) {
  return s.kind==='ice' ? 'Ice off' : s.name+' · '+labels[s.kind].toLowerCase();
}
let showRegions=false;
function updateURL() {
  const q = view==='calendar' ? {view,place:calendar.code,year:calendar.year} :
    view==='guess' ? {view,...question} :
    {kind:current.s.kind,name:current.s.name,a:current.a,b:current.b||'solo',year:current.rows[current.index].year};
  if (view==='compare' && showRegions) q.chart='canada';
  history.replaceState(null,'','#'+new URLSearchParams(q));
  $('share').textContent='Copy link';
}
function goto(mode) {
  stop();
  $('missing-report').hidden=true;
  $('bottom').hidden=false;
  view=mode;
  for(const button of $('views').children) {
    const active=button.dataset.view===mode;
    button.setAttribute('aria-pressed',String(active));
    $(button.dataset.view).hidden=!active;
  }
}
function reference(series, text) {
  const names=[...new Set(series.map(s=>agency[s.kind]))];
  const credit=$('evidence');
  credit.replaceChildren(node('strong','Check these records '),text+' · ');
  names.forEach((name,i)=>{
    const source=data.sources.find(d=>d.name===name);
    if(i) credit.append(' · ');
    credit.append(link(source.url,source.name+' XML'));
  });
  credit.append(' · ',link('https://www.naturewatch.ca/download/','August 2026 archive'));
}
function sourceNotes() {
  for(const src of data.sources) {
    const p=node('p');
    p.append('NatureWatch Canada, ',link('https://www.naturewatch.ca/','www.naturewatch.ca'),', ',
      link(src.url,src.name+' data'),' from '+dateText(src.from)+' to '+dateText(src.to)+
      ', University of Ottawa, Canada. Downloaded on '+dateText(src.downloaded)+'. '+
      number(src.count)+' qualifying site-days across all included events.');
    $('credits').append(p);
  }
}
function scale(rows,wide=false) {
  const start=wide ? 1 : Math.max(1,Math.floor(Math.min(...rows.map(r=>r[3])))-9);
  const end=wide ? 244 : Math.min(244,Math.ceil(Math.max(...rows.map(r=>r[4])))+9);
  return value=>100*(value-start)/(end-start)+'%';
}
function dot(pos,cls='dot') {
  const mark=node('i',undefined,cls);
  mark.style.left=pos;
  return mark;
}
function band(r,project) {
  const line=node('div',undefined,'line');
  line.setAttribute('aria-hidden','true');
  const mid=dot(project(r[3]),'spread');
  mid.style.right='calc(100% - '+project(r[4])+')';
  line.append(mid,dot(project(r[2])));
  return line;
}
function indicesForScale(project,x) {
  const zero=parseFloat(project(0));
  return Math.round((x-zero)/(parseFloat(project(1))-zero));
}
function axis(project) {
  const axis=node('div',undefined,'axis');
  axis.setAttribute('aria-hidden','true');
  const indices=[1,32,61,92,122,153,183,214];
  indices.forEach((d,i)=>{
    if (parseFloat(project(d))>=0 && parseFloat(project(d))<94) {
      const tick=node('span',['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug'][i]);
      tick.style.left=project(d);
      axis.append(tick);
    }
  });
  if(axis.childElementCount<3) {
    const near=x=>indicesForScale(project,x);
    axis.replaceChildren();
    for(const x of [0,40,84]) {
      const tick=node('span',day(near(x)));
      tick.style.left=project(near(x));
      axis.append(tick);
    }
  }
  return axis;
}
function plot(selection) {
  const r=selection.rows[selection.index];
  const el=node('div',undefined,'plot');
  // Keep scale fixed when replaying. A single unusually early or late year remains visible.
  const project=scale(selection.rows.flatMap(p=>p.right?[p.left,p.right]:[p.left]));
  const mark=(row,k,cls)=>{
    const block=node('div',undefined,'region '+cls);
    const head=node('div',undefined,'region-head');
    const label=node('div');
    const range=day(row[3])+' – '+day(row[4]);
    label.append(node('strong',data.regions[k]),node('small',number(row[1])+' reports · middle half '+range));
    head.append(label,node('b',midpoint(row[2])));
    block.append(head,band(row,project));
    return block;
  };
  el.append(mark(r.left,selection.a,'left'),axis(project));
  if (r.right) el.append(mark(r.right,selection.b,'right'));
  return el;
}
function leadSentence(t,r) {
  if(!r.right) return data.regions[t.a]+' · '+r.year+' · '+number(r.left[1])+' reports.';
  if(r.lead===0) return 'Both medians fall on the same date in '+r.year+'.';
  return 'The median in '+data.regions[r.lead>0?t.a:t.b]+' was '+days(r.lead)+' earlier in '+r.year+'.';
}
function drawYear() {
  const t=current, r=t.rows[t.index];
  $('year').value=r.year;
  $('visual').replaceChildren(plot(t));
  $('difference').textContent=leadSentence(t,r);
  $('prev').disabled=t.index===0;
  $('next').disabled=t.index===t.rows.length-1;
  $('play').disabled=t.rows.length<2;
  for(const button of $('trace').querySelectorAll('button')) {
    button.setAttribute('aria-pressed',String(+button.value===r.year));
  }
  displayHistory();
  reference([t.s],title(t.s)+' · '+(showRegions?'all available regions':t.a+(t.b?' and '+t.b:''))+' · '+r.year);
  updateURL();
}
function writeSummary(t) {
  const {n,lead,count,left,right,ties}=t.stat;
  const summary=$('summary');
  const period=t.rows[0].year+(n>1?'–'+t.rows.at(-1).year:'');
  summary.replaceChildren(node('div',period+' · '+n+(t.b?' shared':'')+(n===1?' year':' years'),'overline'));
  if(t.b) {
    summary.append(node('p',lead===0?'Level':days(lead),'metric'));
    summary.append(node('p',lead===0 ? 'The median of yearly differences is zero.' :
      'Median lead for '+data.regions[lead>0?t.a:t.b]+'.'));
    const bar=node('div',undefined,'statbar');
    bar.setAttribute('aria-hidden','true');
    for (const [k,v] of [['left',left],['tie',ties],['right',right]]) {
      const piece=node('span',undefined,k);
      piece.style.width=100*v/n+'%'; bar.append(piece);
    }
    summary.append(bar,node('p',t.a+' earlier '+left+' · '+t.b+' earlier '+right+(ties?' · Tied '+ties:''),'scores'));
  } else {
    const dates=t.rows.map(i=>i.left[2]);
    summary.append(node('p',midpoint(Math.min(...dates)),'metric'),node('p','Earliest yearly median in '+data.regions[t.a]+'.'));
    if(n>1) summary.append(node('p','The latest was '+midpoint(Math.max(...dates))+'.'));
  }
  summary.append(node('small',number(count)+' reports in all. Each year counts equally. Sites and participation vary.'));
}
const why = {
  bloom:'Each plant’s first bloom as reported by an observer.',
  mid:'Dates observers recorded mid bloom.',
  leaf:'Dates observers noticed leaves opening.',
  ice:'Ice disappearance on different bodies of water.',
  frog:'All reported calls, including repeated visits to the same site.'
};
function compare(q) {
  goto('compare');
  current=select(data,q);
  const t=current, s=t.s;
  const kinds=Object.entries(labels).filter(([k])=>data.series.some(x=>x.kind===k));
  options('kind',kinds,s.kind);
  $('species').hidden=s.kind==='ice';
  options('name',data.series.filter(x=>x.kind===s.kind).map(x=>[x.name,x.name]),s.name);
  options('a',Object.keys(s.regions).map(k=>[k,data.regions[k]]),t.a);
  options('b',[...t.options.map(o=>[o.k,data.regions[o.k]]),
    ['solo','One region only']],t.b||'solo');
  $('coverage').textContent=why[s.kind]+' '+(t.options.length ?
    'Years need at least five reports per region. Compare only where years overlap.' :
    'No second region shares a year with five or more reports. Try another species or region.');
  const follow=$('plant-atlas'), destinations=plantLinks(plantNames,t);
  follow.replaceChildren();
  follow.hidden=!destinations.length;
  if (destinations.length) {
    follow.append(node('strong','Is '+destinations[0].species+' native here?'));
    for (const {province,href} of destinations) {
      const a=link(href,'Plant Atlas · '+data.regions[province]+' →');
      a.referrerPolicy='no-referrer';
      follow.append(a);
    }
  }
  $('yearTitle').textContent=title(s);
  options('year',t.rows.map(r=>[r.year,r.year]),t.rows[t.index].year);
  writeSummary(t);
  historyView(t);
  drawYear();
}
function historyView(t) {
  const years=$('trace');
  years.scrollTop=0;
  const dates=scale(t.rows.flatMap(r=>r.right?[r.left,r.right]:[r.left]));
  const head=node('div',undefined,'trackHeading');
  head.append(node('span','Year'),axis(dates),node('span',t.b?'Earlier':'Median'));
  years.replaceChildren(head);

  const annual=$('annual');
  const caption=node('caption',title(t.s)+' · Calendar day 1 = January 1, day 61 = March 1. N counts location and date combinations.');
  annual.replaceChildren(caption);
  const fields=region=>['N','Median','Day','25%','75%'].map(name=>region+' '+name);
  const th=node('tr');
  const names=['Year',...fields(t.a),...(t.b?[...fields(t.b),t.b+' − '+t.a+' days']:[])];
  names.forEach(n=>th.append(node('th',n)));
  const thead=node('thead');
  thead.append(th);
  const body=node('tbody');
  annual.append(thead,body);
  for(const r of t.rows) {
    const line=node('div',undefined,'timeline');
    line.append(dot(dates(r.left[2]),'dot left'));
    if (r.right) {
      const range=dot(dates(Math.min(r.left[2],r.right[2])),'connector');
      range.style.right='calc(100% - '+dates(Math.max(r.left[2],r.right[2]))+')';
      line.prepend(range);
      line.append(dot(dates(r.right[2]),'dot right'));
    }
    const button=node('button');
    button.value=r.year;
    const result=r.right ? (r.lead===0?'Tie':(r.lead>0?t.a:t.b)+' · '+days(r.lead)) : midpoint(r.left[2]);
    button.setAttribute('aria-label',r.year+', '+t.a+' '+midpoint(r.left[2])+(r.right?', '+t.b+' '+midpoint(r.right[2]):''));
    button.append(node('strong',r.year),line,node('span',result));
    years.append(button);
    const tr=node('tr');
    const cells=row=>[row[1],midpoint(row[2]),...row.slice(2)];
    for(const x of [r.year,...cells(r.left),...(r.right?[...cells(r.right),r.lead]:[])]) tr.append(node('td',x));
    body.append(tr);
  }
}
function displayHistory() {
  const t=current, selected=t.rows[t.index];
  $('trace').hidden=showRegions;
  $('country').hidden=!showRegions;
  $('annualBox').hidden=showRegions;
  $('export').hidden=showRegions;
  $('years').setAttribute('aria-pressed',String(!showRegions));
  $('canada').setAttribute('aria-pressed',String(showRegions));
  if(!showRegions) {
    $('historyHint').textContent='Choose a year to inspect it. '+(t.b?
      'Each line joins the two median dates in that year.':'Dots mark yearly medians.')+
      ' Years with too few reports are skipped.';
    const rail=$('trace'), active=rail.querySelector('button[aria-pressed=true]');
    const top=active.offsetTop-rail.scrollTop;
    if(top<44 || top+active.offsetHeight>rail.clientHeight) rail.scrollTop=active.offsetTop-rail.clientHeight/2;
    return;
  }
  const rows=regionsByDate(t.s,selected.year);
  $('historyHint').textContent=selected.year+' · '+title(t.s)+'. '+(rows.length===1?
    'Only one region has enough reports for this year.' :
    'Select a region to compare its median with '+data.regions[t.a]+' in this year.');
  const project=scale(rows.map(r=>r.row));
  const el=$('country');
  el.replaceChildren(axis(project));
  for(const {k,row} of rows) {
    const button=node(k===t.a?'div':'button',undefined,(k===t.a?'left':'right')+' regionRow');
    const info=node('div');
    info.append(node('strong',data.regions[k]+(k===t.a?' · reference':'')),node('span',midpoint(row[2])+' · '+row[1]+' reports'));
    button.append(info,band(row,project));
    if(k!==t.a) button.onclick=()=>openPair({kind:t.s.kind,name:t.s.name,a:t.a,b:k,year:selected.year});
    el.append(button);
  }
}
function calendarView(place, year) {
  goto('calendar');
  calendar=almanac(data,place,year);
  const c=calendar;
  options('place',c.all.map(p=>[p,data.regions[p]]),c.code);
  options('calYear',c.years.map(y=>[y,y]),c.year);
  const plot=$('season'), project=scale([],true);
  plot.replaceChildren(axis(project));
  for(const {s,row} of c.entries) {
    const button=node('button',undefined,s.kind);
    const info=node('div');
    info.append(node('strong',title(s)),node('span',midpoint(row[2])+' · '+row[1]+' reports →'));
    button.append(info,band(row,project));
    button.onclick=()=>openPair({kind:s.kind,name:s.name,a:c.code,year:c.year});
    plot.append(button);
  }
  reference(c.entries.map(i=>i.s),data.regions[c.code]+' · '+c.year);
  updateURL();
}
function openPair(q) {
  const s=data.series.find(o=>o.kind===q.kind && o.name===q.name);
  const compareWith=q.b || Object.keys(s.regions).find(k=>k!==q.a && s.regions[k].some(r=>r[0]===q.year));
  compare({...q,b:compareWith||'solo'});
  $('main').focus();
  $('main').scrollIntoView({block:'start'});
}
function ask(q={}) {
  goto('guess');
  question=quiz.find(o=>o.a===q.a&&o.b===q.b&&o.name===q.name&&o.kind===q.kind&&o.year===+q.year)
    || quiz[Math.floor(Math.random()*quiz.length)];
  const t=select(data,question), r=t.rows[t.index];
  $('prompt').textContent=title(t.s)+' in '+r.year+'. Which region had the earlier median report?';
  $('answer').replaceChildren();
  $('inspect').hidden=true;
  $('choices').replaceChildren(...[t.a,t.b].map(k=>{
    const button=node('button',data.regions[k]);
    button.onclick=()=>{
      for (const peer of $('choices').children) peer.disabled=true;
      const win=(k===t.a)===(r.lead>0);
      $('answer').replaceChildren(node('p',(win?'Correct. ':'')+leadSentence(t,r)),plot(t),
        node('p','Dots are median dates. Bands span the middle half. '+why[t.s.kind],'note'));
      $('inspect').hidden=false;
      $('another').focus({preventScroll:true});
    };
    return button;
  }));
  reference([t.s],title(t.s)+' · '+t.a+' and '+t.b+' · '+r.year);
  updateURL();
}
function stop() {
  clearInterval(timer); timer=null;
  $('play').textContent='Play';
}
function jump(year) {
  stop();
  current.index=current.rows.findIndex(r=>r.year===+year);
  drawYear();
}
function restore() {
  const q=query();
  if (!matchesReport(new URLSearchParams(location.hash.slice(1)),plantNames,data)) {
    goto('missing');
    $('missing-report').hidden=false;
    $('bottom').hidden=true;
    return;
  }
  $('bottom').hidden=false;
  showRegions=q.chart==='canada';
  if (q.view==='calendar') calendarView(q.place,q.year);
  else if (q.view==='guess') ask(q);
  else compare({...defaultPreset,...q});
}
function start() {
  $('loading').hidden=true;
  $('bottom').hidden=false;
  sourceNotes();
  quiz=challenges(data);
  $('views').onclick=e=>{
    const mode=e.target.dataset.view;
    if(!mode||mode===view) return;
    if(mode==='compare') {
      if(current) compare({...current.s,a:current.a,b:current.b||'solo',year:current.rows[current.index].year});
      else compare(defaultPreset);
    }
    if(mode==='calendar') calendarView(current?.a||calendar?.code||'NS', current?.rows[current.index]?.year||calendar?.year||2004);
    if(mode==='guess') ask();
  };
  $('kind').onchange=()=>compare(presets[$('kind').value] || {kind:$('kind').value});
  for(const id of ['a','b','name']) $(id).onchange=()=>compare({
    kind:$('kind').value, name:$('name').value, a:$('a').value, b:$('b').value, year:$('year').value
  });
  $('year').onchange=()=>jump($('year').value);
  $('prev').onclick=()=>jump(current.rows[current.index-1].year);
  $('next').onclick=()=>jump(current.rows[current.index+1].year);
  $('trace').onclick=e=>{
    const btn=e.target.closest('button');
    if(btn){jump(btn.value); $('year').focus({preventScroll:true}); $('compare').scrollIntoView();}
  };
  $('play').onclick=()=>{
    if(timer) return stop();
    $('play').textContent='Pause';
    const advance=()=>{
      current.index=(current.index+1)%current.rows.length;
      drawYear();
      if(current.index===current.rows.length-1) stop();
    };
    timer=setInterval(advance,1900);
    advance();
  };
  $('export').onclick=()=>{
    const source=data.sources.find(s=>s.name===agency[current.s.kind]);
    const text=csv(Array.from($('annual').rows,(r,i)=>[
      i ? title(current.s) : 'Event',...Array.from(r.cells,c=>c.textContent),
      i ? source.url : 'NatureWatch XML (2026-08-31)',i ? source.downloaded : 'Downloaded',
      i ? 'Leap calendar. Jan 1 = day 1' : 'Calendar'
    ]));
    const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));
    const a=link(url,'Save'); a.download='spring-clock-'+current.a+(current.b?'-'+current.b:'')+'.csv'; a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  $('years').onclick=()=>{showRegions=false; drawYear();};
  $('canada').onclick=()=>{showRegions=true; drawYear();};
  $('place').onchange=()=>calendarView($('place').value,+$('calYear').value);
  $('calYear').onchange=()=>calendarView($('place').value,+$('calYear').value);
  $('another').onclick=()=>{ask(); $('choices').firstChild.focus();};
  $('inspect').onclick=()=>openPair(question);
  $('reset').onclick=()=>{showRegions=false; compare(defaultPreset);};
  $('share').onclick=async ()=>{
    stop();
    try {
      await navigator.clipboard.writeText(location.href);
      $('share').textContent='Link copied';
      clearTimeout(shareTimer);
      shareTimer=setTimeout(()=>$('share').textContent='Copy link',2000);
    } catch {window.prompt('Copy the link to this selection',location.href);}
  };
  $('bottom').querySelector('a[href="#methods"]').onclick=e=>{
    e.preventDefault();
    $('methods').open=true;
    $('methods').scrollIntoView();
    $('methods').querySelector('summary').focus({preventScroll:true});
  };
  window.addEventListener('hashchange',restore);
  restore();
}
try {
  const response=await fetch('./data/seasons.json');
  if(!response.ok) throw new Error('Missing seasonal summary');
  data=await response.json();
  try {
    const names=await fetch('./data/plant-names.json');
    if (names.ok) plantNames=await names.json();
  } catch { /* A missing name file must not disable the historical charts. */ }
  start();
} catch(error) {
  $('loading').hidden=false;
  $('loading').textContent='The seasonal summary could not load. Reload this page or visit the source.';
  $('loading').append(' ',link('https://www.naturewatch.ca/download/','NatureWatch download page'));
  console.error(error);
}
