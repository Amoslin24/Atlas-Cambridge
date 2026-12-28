import assert from 'node:assert/strict';
import { test } from 'node:test';
import grammar from '../teaching/grammar-content.js';
import { grammarView, attachGrammar } from '../teaching/grammar.js';
import { links, readingPath } from '../teaching/navigation.js';
import { english } from '../english.js';
const { list, routes } = grammar;
const byKey = new Map(list.map(item=>[item.k,item]));

test('all seven bands, teaching paths and both directions of the graph resolve',()=>{
  assert.equal(list.length,325);
  assert.equal(byKey.size,list.length);
  assert.equal(new Set(list.map(o=>o.id)).size,list.length);
  assert.equal(new Set(list.map(o=>o.a)).size,7);
  assert.equal(new Set(list.map(o=>o.s)).size,8);
  assert.equal(new Set(list.map(o=>o.m)).size,6);
  const seen=new Set();
  function visit(item,stack=new Set()){
    if(seen.has(item))return;
    assert.ok(!stack.has(item));
    stack.add(item);
    for(const k of item.p) {
      const prior=byKey.get(k);
      assert.ok(prior.a<=item.a && prior.n.includes(item.k));
      visit(prior,stack);
    }
    stack.delete(item);
    seen.add(item);
  }
  let count=0;
  for(const item of list){
    visit(item);
    for (const k of item.n) assert.ok(byKey.get(k).p.includes(item.k));
    for (const k of item.r) assert.ok(byKey.get(k).r.includes(item.k));
    if(item.more) assert.ok(byKey.get(item.more).a>item.a);
    assert.ok(item.g && item.q && item.x && item.r.length);
    count+=item.p.length+item.r.length/2+Number(!!item.more);
    assert.deepEqual(grammarView('#grammar/'+item.id),[0,item.k,-1]);
  }
  assert.equal(count,945);
  assert.equal(routes.length,15);
  routes.forEach((path,i)=>{
    assert.ok(path.p.every(k=>byKey.has(k)));
    assert.deepEqual(grammarView('#grammar/path-'+(i+1)),[2,null,i]);
  });
  assert.deepEqual(grammarView('#grammar/path-99'),[0,'A12',-1]);
  assert.match(links,/data-grammar="A1-12"/);
  assert.equal(english('语法图谱'),'Grammar');
  assert.equal(readingPath('PET-R4'),'compare-4-1-0');
});

test('all lesson entries render, including filters, prior steps and the link to reading',()=>{
  const els={},events={};
  const el=id=>els[id]??={value:'',classList:{toggle(){}},querySelector(){return null},focus(){},scrollIntoView(){}};
  const root={getElementById:el,addEventListener:(type,fn)=>{events[type]=fn},querySelector:()=>null};
  const click=dataset=>events.click({target:{closest:()=>({dataset,closest(){return null}})}});
  globalThis.location={hash:'#grammar/A1-12'};
  globalThis.history={state:null,pushState(s,_,url){location.hash=url;this.state=s}};
  globalThis.window={scrollTo(){},addEventListener(){}};
  globalThis.ResizeObserver=class {observe(){}};
  globalThis.requestAnimationFrame=()=>{};
  let destination;
  const view=attachGrammar(root,url=>destination=url);
  for(const item of list){
    location.hash='#grammar/'+item.id;
    view.readurl();
    const markup=el('page').innerHTML;
    for (const detail of [item.id,item.t,item.g,item.q,item.x]) assert.ok(markup.includes(detail));
    assert.doesNotMatch(markup,/undefined|NaN|\[object Object\]/);
    click({do:'more'});
    for(const key of [...item.p,...item.n,...item.r]) assert.ok(el('page').innerHTML.includes('data-go="'+key+'"'));
  }
  el('query').value='Did she went?';
  el('query').oninput();
  assert.match(el('result').innerHTML,/data-go="A12"/);
  click({go:'A12'});
  assert.equal(location.hash,'#grammar/A1-12');
  click({do:'trail'});
  assert.match(el('page').innerHTML,/从基础到当前目标/);
  click({nav:'1'});
  assert.match(el('page').innerHTML,/945 条关系/);
  click({cell:'6,3'});
  assert.match(location.hash,/#grammar\/C2-/);
  click({route:'4'});
  assert.equal(location.hash,'#grammar/path-5');
  click({do:'reading'});
  assert.equal(destination,'#reading/compare-4-1-0');
  click({nav:'3'});
  assert.match(el('page').innerHTML,/82 个条目/);
});
