import { test } from "node:test";
import assert from "node:assert/strict";
import { sample } from "../demo.js";
import { directory } from "../students.js";
import { overviewData, sitting, overview } from "../overview.js";
import { validate, summary } from "../model.js";

function fixture() {
  const exams = sample().exams.filter(e => e.set==="B1" && e.date==="2026-12-08" && e.level!=="FCE");
  const [pet,ket] = exams;
  pet.roster = pet.roster.concat(ket.roster.slice(0,2)).slice(0,16);
  pet.scores[pet.roster[13].id] = {absent:false,scores:{R1:0}};
  ket.roster = ket.roster.slice(2);
  ket.scores = {};
  for (const p of ket.roster) ket.scores[p.id] = {absent:false,scores:{R1:0}};
  ket.roster.push({name:"Mia",id:"extra"});
  ket.scores.extra = {absent:false,scores:{R1:0}};
  for(const e of exams) {e.set="A1";e.type="期中考试";e.date="2026-11-02";}
  const prior = {...ket,id:"old",date:"2026-05-20",roster:[{id:"older",name:"A & B"}],scores:{}};
  return validate({version:1,exams:[...exams,prior]});
}
test("A1 counts 23 distinct sitting students and does not infer absence from the prior roster",()=>{
  const data=fixture(), people=directory(data), list=sitting(data,data.exams[0]);
  const x=overviewData(list,people);
  assert.deepEqual([x.total,x.graded,x.blank,x.absent,x.pending],[23,21,2,0,0]);
  for(const p of data.exams[0].roster.slice(-2)) data.exams[0].scores[p.id]={absent:false,scores:{R1:0}};
  const y=overviewData(list,people);
  assert.deepEqual([y.total,y.graded,y.blank,y.absent,y.pending],[23,23,0,0,0]);
  assert.deepEqual(y.sections.map(s=>[s.e.level,s.students.length]),[["KET",7],["PET",16]]);
  assert.doesNotMatch(overview(list,people),/A &amp; B/);
  assert.equal(y.sections[0].active[0].value,0);
});
test("Same name, different person and same student, two attempts",()=>{
  const data=fixture(), [pet,ket]=data.exams;
  ket.roster[0].name=pet.roster[0].name;
  ket.roster.push(pet.roster[0]);
  ket.scores[pet.roster[0].id]={absent:true,scores:{}};
  ket.scores.extra={absent:true,scores:{}};
  const x=overviewData(sitting(data,pet),directory(validate(data)));
  assert.deepEqual([x.total,x.repeated,x.absent,x.graded],[23,1,1,20]);
});
test("Exclude new students, other SETs, date and type from the snapshot",()=>{
  const data=fixture(), [pet,,old]=data.exams;
  data.exams.push({...old,date:"2026-12-20",id:"newer",roster:[{id:"new",name:"New"}]},
    {...old,id:"other",date:pet.date,type:"模拟考试",roster:[{id:"older",name:"A & B"}],set:"B1"});
  const list=sitting(data,pet);
  assert.equal(list.length,2);
  assert.equal(overviewData(list,directory(validate(data))).total,23);
});
test("Do not mix scores, and preserve official units, estimates and partial results",()=>{
  const data=sample(), before=JSON.stringify(data), people=directory(data);
  for(const e of data.exams) {
    const list=sitting(data,e), html=overview(list,people);
    assert.doesNotMatch(html,/NaN|Infinity|undefined|<script/);
    const x=overviewData(list,people).sections.find(s=>s.e.id===e.id);
    assert.equal(x.average,summary(e).average);
    assert.match(html,new RegExp("member:"+e.id+":"+e.roster[0].id));
    if (e.set==="A4") assert.match(html,/ 盾/);
    if (e.set==="B1") assert.doesNotMatch(html,/ 盾/);
  }
  assert.equal(JSON.stringify(data),before);
  const partial=sample(true), html=overview(sitting(partial,partial.exams.at(-1)),directory(partial));
  assert.match(html,/读写平均得分率/);
  assert.doesNotMatch(html,/听力|口语|<th>综合/);
});
test("Empty sitting still has navigable student profiles and truthful status",()=>{
  const data=fixture();
  for (const e of data.exams) e.scores={};
  const html=overview(sitting(data,data.exams[0]),directory(data));
  assert.match(html,/本场暂无成绩/);
  assert.match(html,/未录分/);
  assert.equal((html.match(/data-act="member:/g)||[]).length,23);
});
