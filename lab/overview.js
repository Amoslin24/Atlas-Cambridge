import { levels, summary, fmt, official, skillName, part, rate, short } from "./model.js";
import { avg, YLE } from "./rules.js";
import { esc, button, badge, score, groups, target } from "./ui.js";

const graded = (p) => p.complete || p.status === "Partial";
export const sitting = (db, e) => db.exams.filter(
  (x) => x.set === e.set && x.date === e.date && x.type === e.type,
).sort((a, b) => levels.indexOf(a.level) - levels.indexOf(b.level));

// Only the saved sitting determines the historical headcount.
export function overviewData(exams) {
  const status = new Map(), pending = new Set();
  const sections = exams.map(e=>{
    const s=summary(e);
    for(const p of s.students){
      const rank = graded(p) ? 3 : p.row?.absent ? 2 : 1;
      status.set(p.id, Math.max(rank,status.get(p.id)||0));
      if(p.entryState==="待补录")pending.add(p.id);
    }
    return {e,...s};
  });
  const count=rank=>[...status.values()].filter(v=>v===rank).length;
  return {sections,total:status.size,graded:count(3),absent:count(2),blank:count(1),pending:pending.size,
    repeated:sections.reduce((n,s)=>n+s.students.length,0)-status.size};
}

function chart(e, active, low) {
  return groups(active).map((fs) => {
    const name = skillName(e, fs[0].skill);
    return `<div class="cluster" data-skill="${fs[0].skill}" style="flex:${fs.length}">${fs.map((f) => {
      const height = official(e) ? rate(e, f, f.value) : f.value;
      const label = `${e.level} ${part(e, f)} · ${score(e, f.value)} · ${f.count} 人`;
      return `<button data-risk="${f.value < target(e,f)}" class="stem${low === f ? " lowest" : ""}" data-act="detail:${e.id}:${f.id}"
        aria-label="${label}" title="${label}"><i style="height:${height}%"></i>
        <span>${short(f).startsWith("P") ? short(f) : ""}</span></button>`;
    }).join("")}<small title="${name}">${name}</small></div>`;
  }).join("");
}
function card({e, students, active, label, count, average}) {
  const low = active.reduce((a,b) => !a || b.value < a.value ? b : a, null);
  const n = students.filter(graded).length;
  const detail = "detail:" + e.id;
  const estimates = !official(e) && YLE(e.level) ? students.map((p) =>
    label === "综合" ? p.estimatedOverall : p.skills.find((s) => s.id === active[0]?.skill)?.est
  ).filter((v) => v != null) : [];
  const shields = estimates.length && estimates.length === count
    ? `<small> · 估算 ${fmt(avg(estimates))} 盾</small>` : "";
  return `<section class="levelCard"><div class="line"><h2>${button(detail, e.level, "plain")} <small>${n} 人有成绩</small></h2>
    ${button(detail,"查看分析","link")}</div>
    ${low ? `<div class="levelMean">${count ? `<b>${score(e, average)}</b> ${label}${official(e) ? "平均" : "平均得分率"}${shields}${count !== n ? "（" + count + " 人）" : ""}` : "已录分项平均成绩"}</div>
    <div class="miniPlot">${chart(e, active, low)}</div>
    <div class="lowNote" data-risk="${low.value < target(e,low)}">${active.length > 1 ? "最低" : "已录"} · ${part(e,low)} <b>${score(e, low.value)}</b></div>` : '<p class="muted">本场暂无成绩</p>'}
    </section>`;
}
function mark(e, value, estimate) {
  if (value == null) return "—";
  if (official(e) || estimate == null) return score(e, value);
  return fmt(estimate) + (YLE(e.level) ? " 盾" : "");
}
function roster({sections, repeated}, people) {
  const columns = ["读写","阅读","语用","写作","听力","口语"].filter((c) =>
    sections.some(({e,active}) => active.some((f) => skillName(e, f.skill) === c)));
  const showTotal = sections.some((s) => s.students.some((p) => p.complete));
  const span = columns.length + Number(showTotal) || 1;
  const aliases = new Map();
  for (const {students} of sections) for (const {id} of students) {
    const {name} = people.get(id);
    if (!aliases.has(name)) aliases.set(name, new Set());
    aliases.get(name).add(id);
  }
  let index = 0;
  function name(p,e) {
    const person = people.get(p.id);
    const extra = aliases.get(person.name)?.size > 1 && person.number ? " · " + esc(person.number) : "";
    return `<th scope="row">${button("member:" + e.id + ":" + p.id, badge(person,index++) + extra, "plain name")}</th>`;
  }
  const rows = sections.map(({e,students}) => students.map((p) => {
    const cells = columns.map((c) => {
      const s = p.skills.find((x) => skillName(e,x.id) === c);
      const partial = s && !s.complete && Object.keys(p.row?.scores || {}).some((k) => k.startsWith(s.id));
      return `<td>${e.scope&&!e.scope.includes(s?.id)?"未测":partial ? "部分已录" : s?.limit ?? mark(e,s?.value,s?.est)}</td>`;
    }).join("");
    return `<tr>${name(p,e)}<td>${e.level}${p.entryState==="待补录"?" · 待补录":""}</td>${graded(p) ? cells +
      (showTotal ? `<td>${mark(e,p.overall,p.estimatedOverall)}</td>` : "") :
      `<td colspan="${span}" class="muted">${p.row?.absent ? "缺考" : "未录分"}</td>`}</tr>`;
  }).join("")).join("");
  return `<section class="classList"><div class="line"><h2>本场成绩</h2>
    <small>${official(sections[0].e) ? "正式成绩" : "练习成绩按科目估算盾牌或量表分，% 表示得分率"} · 按级别排列</small></div>
    ${repeated ? "<small>参加多个级别的学生分行显示，班级人数按人去重。</small>" : ""}
    <div class="scroll grid"><table><thead><tr><th>学生</th><th>级别</th>
    ${columns.map((c) => "<th>" + c + "</th>").join("")}${showTotal ? "<th>综合</th>" : columns.length ? "" : "<th>状态</th>"}</tr></thead>
    <tbody>${rows}</tbody></table></div></section>`;
}

export function overview(exams, people) {
  const data = overviewData(exams, people);
  const { total, graded, blank, absent, pending, sections } = data;
  const counts = [["本场名单",total],["有成绩",graded],["其中待补录",pending],["缺考",absent],["未录分",blank]];
  return `<div class="classCounts">${counts.map(([k,v],i) => `<div>${i===1?`<i class="coverage" aria-hidden="true" style="--done:${total?100*graded/total:0}%"></i>`:""}<span>${k}</span><b>${v}</b></div>`).join("")}</div>
    <div class="levelCards" style="--levels:${Math.min(3,sections.length)}">${sections.map(card).join("")}</div>
    ${roster(data,people)}`;
}
