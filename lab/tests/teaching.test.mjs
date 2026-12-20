import {targetFor,readingPath} from '../teaching/navigation.js';
import lib from '../teaching/reading-content.js';
import {fields} from '../rules.js';
import assert from 'node:assert/strict';
let count=0
for(const [j,level] of lib.levels.entries()){
 for(const f of fields({level,kind:'practice'})){
  let target=targetFor(level,f.id)
  if(f.skill==='R'||f.skill==='U'){
   count++;
   const part=lib.parts[j][Number(f.id[1])-1]
   assert.equal(readingPath(target),'compare-'+part[2]+'-'+j+'-0')
  }else assert.equal(target,'')
 }
 for(const f of fields({level,kind:'official'}))assert.equal(targetFor(level,f.id),'')
}
assert.equal(count,18);assert.equal(targetFor('Flyers','R2'),'')
console.log('18 matched, no false part matches')
