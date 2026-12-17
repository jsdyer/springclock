import test from 'node:test';
import assert from 'node:assert/strict';
import {plantLinks,matchesReport} from '../web/plants.mjs';

const mapping={Maple:['1','Acer rubrum']};
const s={kind:'bloom',name:'Maple',regions:{NS:[[2012,6]],NL:[[2009,7]]}};
test('Only named single-species observations carry region, ID and name',()=>{
  const links=plantLinks(mapping,{s,a:'NS',b:'NL'});
  assert.deepEqual(links.map(x=>x.province),['NS','NL']);
  assert.equal(links[0].href,'/plantatlas/?taxon=1&species=Acer+rubrum&province=NS#native');
  assert.deepEqual(plantLinks(mapping,{s:{...s,kind:'frog'},a:'NS'}),[]);
  assert.deepEqual(plantLinks(mapping,{s:{...s,name:'All maples'},a:'NS'}),[]);
});
test('Removed reports, other species and duplicated dates cannot silently fall back',()=>{
  const parse=str=>matchesReport(new URLSearchParams(str),mapping,{series:[s]});
  const query='kind=bloom&name=Maple&a=NS&b=solo&year=2012&taxon=1&species=Acer+rubrum';
  assert.equal(parse(query),true);
  for (const q of [query.replace('2012','2011'),query.replace('NS','NL'),query.replace('rubrum','negundo'),query+'&year=2012']) assert.equal(parse(q),false);
});
