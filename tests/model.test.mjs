import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {select,presets,median,summary,day,almanac, challenges, csv} from '../web/model.mjs';
const data=JSON.parse(readFileSync(new URL('../web/data/seasons.json',import.meta.url)));

test('1998 first bloom uses matching years and both actual samples',()=>{
  const t=select(data,presets.bloom);
  assert.deepEqual(t.stat,{n:12,count:246,left:12,right:0,ties:0,lead:11.5});
  assert.equal(day(t.rows[0].left[2]),'May 24');
  assert.equal(t.rows[0].right[2],159);
  assert.equal(t.rows[0].lead,14);
  assert.equal(t.rows.at(-1).year,2016);
  assert.equal(select(data,{...presets.bloom,a:'NL',b:'NS'}).stat.lead,-11.5);
});
test('leap calendar and ties',()=>{
  assert.match(day(61),/Mar.*1/);
  const rows=[{year:2000,left:[2000,100,8],right:[2000,5,8],lead:0}];
  assert.equal(summary(rows).ties,1);
  assert.equal(median([5,1,4,2]),3);
});
test('single coverage and unsupported inputs',()=>{
  const single=select(data,{kind:'bloom',name:'Yarrow'});
  assert.equal(single.b,'');
  assert.equal(single.stat.lead,null);
  assert.equal(select(data,{kind:'frog',name:'alien',a:'constructor',b:'__proto__'}).s.name,'Spring Peeper');
  const match=select(data,{...presets.bloom,year:2013});
  assert.equal(match.rows[match.index].year,2015);
});
test('every region and event works beyond the starting examples',()=>{
  for (const s of data.series) {
    for (const a of Object.keys(s.regions)) {
      const t=select(data,{...s,a,b:'solo'});
      assert.equal(t.s,s);
      assert.equal(t.rows.length,s.regions[a].length);
      assert.equal(t.rows[0].year,s.regions[a][0][0]);
      const c=almanac(data,a,t.rows[0].year);
      assert.ok(c.entries.find(i=>i.s===s));
      assert.ok(c.entries.every((e,i)=>!i||e.row[2]>=c.entries[i-1].row[2]));
    }
  }
});
test('each quiz prompt uses a unique pair with a clear difference',()=>{
  const all=challenges(data);
  assert.ok(all.length>900);
  for(const q of all){
    const t=select(data,q);
    assert.equal(t.rows[t.index].year,q.year);
    assert.ok(Math.abs(t.rows[t.index].lead)>=4);
  }
});
test('CSV preserves accents and quoted names',()=>{
  assert.equal(csv([['Québec','Lilac, "Purple"'],[2010,8.5]]),'"Québec","Lilac, ""Purple"""\r\n"2010","8.5"\r\n');
});
