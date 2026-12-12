import {language} from "./display.js";
import { YLE, RULES } from "./rules.js";
import { fmt, official, part, skillName, rate, title, short } from "./model.js";
import { esc, button, advice } from "./ui.js";
export function shields(n, color = "var(--accent)") {
  return `<span class="shields" aria-label="${n} 盾">${[1, 2, 3, 4, 5].map((i) => `<svg viewBox="0 0 22 24" width="21" height="24" fill="${n >= i ? color : "#e5e8f1"}" aria-hidden="true"><path d="M2 2h18v10q0 6-9 11Q2 18 2 12z"/><path d="M11 5v13q6-3 6-7V5" fill="#fff" opacity=".23"/></svg>`).join("")}</span>`;
}
const names = {
  Flyers: {
    R1: "词义匹配",
    R2: "对话补全",
    R3: "短文选词",
    R4: "选词填空",
    R5: "故事理解",
    R6: "单词填空",
    R7: "看图写故事",
  },
  Movers: { R1: "词义匹配", R2: "对话补全", R3: "短文选词", R4: "选词填空", R5: "故事理解", R6: "看图写句" },
  Starters: { R1: "图词判断", R2: "看图判断", R3: "单词拼写", R4: "短文选词", R5: "看图问答" },
  KET: {
    R1: "短消息理解",
    R2: "短文匹配",
    R3: "长文阅读",
    R4: "选词填空",
    R5: "单词填空",
    W1: "短文写作",
    W2: "看图写故事",
  },
  PET: {
    R1: "短消息理解",
    R2: "信息匹配",
    R3: "长文阅读",
    R4: "句子还原",
    R5: "选词填空",
    R6: "单词填空",
    W1: "邮件写作",
  },
  FCE: {
    R1: "选词填空",
    U2: "单词填空",
    U3: "构词填空",
    U4: "关键词改写",
    R5: "长文阅读",
    R6: "句子还原",
    R7: "信息匹配",
    W1: "议论文写作",
  },
};
function reportPart(e, f) {
  const task = names[e.level]?.[f.id];
  return part(e, f) + (task ? " · " + task : "");
}
const examNames = {
  Starters: "Pre A1 Starters",
  Movers: "A1 Movers",
  Flyers: "A2 Flyers",
  KET: "A2 Key",
  PET: "B1 Preliminary",
  FCE: "B2 First",
};
const cefr = { 100: "A1", 120: "A2", 140: "B1", 160: "B2", 180: "C1" };
const heading = (cn, en) => `<h3>${cn}<small>${en}</small></h3>`;
const value = (e, s) => (official(e) ? s.value : s.est);
const rawText = (s) => `${s.raw} / ${s.max} · ${fmt(s.value)}%`;

// One coordinate system keeps the marks, score ticks and CEFR boundaries aligned.
function scalePlot(e, done) {
  const base = { KET: 80, PET: 100, FCE: 120 }[e.level];
  const pos = (n) => ((n - base) * 100) / 70 + "%";
  const single = done.length === 1;
  const ticks = Array.from(
    { length: 8 },
    (_, i) => `<span style="left:${pos(base + i * 10)}">${base + i * 10}</span>`,
  ).join("");
  const zones = [0, 20, 40, 60]
    .map(
      (v) =>
        `<span style="left:${pos(base + v)};width:${pos(base + Math.min(20, 70 - v))}">${cefr[base + v] || "A1 以下"}</span>`,
    )
    .join("");
  const strip = `<svg viewBox="0 0 700 10" preserveAspectRatio="none" aria-hidden="true">
    <path fill="#d5e1e6" d="M0 0h199v10H0z"/><path fill="#b4d2d6" d="M201 0h198v10H201z"/>
    <path fill="#6fb2ab" d="M401 0h198v10H401z"/><path fill="#308580" d="M601 0h99v10H601z"/></svg>`;
  const rows = done
    .map((s) => {
      const n = value(e, s),
        low = s.limit?.startsWith("低于");
      const anchor = RULES[e.level].find((r) => r.id === s.id).anchors;
      const x = n ?? anchor.at(low ? 0 : -1)[1];
      const label = skillName(e, s.id),
        result = (s.limit ?? fmt(n)) + " Scale";
      const scoreLabel = s.limit ? (low ? "&lt;" : "&gt;") + x : fmt(n);
      return `<div class="lane">${single ? "" : `<div class="skillLabel">${label}${official(e) ? "" : `<small>${s.raw}/${s.max} · ${fmt(s.value)}%</small>`}</div>`}
      <div class="rail">${strip}<i class="pin ${s.limit ? "outside" : ""}" style="left:${pos(x)}" aria-label="${label} ${result}"></i></div>
      ${single ? "" : `<strong>${scoreLabel}</strong>`}</div>`;
    })
    .join("");
  return `<div class="scalePlot ${single ? "solo" : "many"}" role="figure" aria-label="Cambridge English Scale 与 CEFR 参考区间">
    <div class="scaleAxis">${ticks}</div>${rows}<div class="cefrBands">${zones}</div>
    </div>`;
}
function medals(e, done) {
  return `<div class="medals">${done
    .map((s) => {
      const n = value(e, s);
      return `<div><b>${skillName(e, s.id)}</b>${shields(n, "#176776")}<strong>${n} / 5</strong>${official(e) ? "" : `<small>${rawText(s)}</small>`}</div>`;
    })
    .join("")}</div>`;
}
function breakdown(e, p, recorded, single) {
  const raw = (f) => p.row.scores[f.id];
  if (single) {
    return `<div class="breakdown"><div class="tasksHead">${heading("分项表现", "Task results")}<span>原始分</span><span>得分率</span></div>${recorded
      .map((f) => {
        const pc = rate(e, f, raw(f));
        const task = names[e.level]?.[f.id];
        return `<div class="taskLine"><div>${short(f).replace(/^P/, "Part ")}${task ? `<span>${task}</span>` : ""}</div><div class="taskBar"><i style="width:${pc}%"></i></div><span>${raw(f)}/${f.max}</span><b>${fmt(pc)}%</b></div>`;
      })
      .join("")}</div>`;
  }
  return `<div class="taskList">${heading("分项表现", "Task results")}${[
    ...new Set(recorded.map((f) => f.skill)),
  ]
    .map(
      (k) =>
        `<div><b>${skillName(e, k)}</b>${recorded
          .filter((f) => f.skill === k)
          .map((f) => `<span>${short(f)} <strong>${raw(f)}/${f.max}</strong></span>`)
          .join("")}</div>`,
    )
    .join("")}</div>`;
}
function summaryMark(e, p, done) {
  const yl = YLE(e.level),
    off = official(e),
    total = off ? p.overall : p.estimatedOverall;
  if (p.complete && total != null)
    return [yl ? "总盾牌数" : "综合成绩", yl ? total + " / 15" : total + " Scale"];
  if (p.complete && !off) return ["各科平均得分率", fmt(p.overall) + "%"];
  if (done.length === 1 && !yl) {
    const s = done[0];
    return [skillName(e, s.id) + (off ? "成绩" : "换算分"), (s.limit ?? fmt(value(e, s))) + " Scale"];
  }
  return null;
}

export function statement(e, p, { recorded, done, best, weak, progress }) {
  const yl = YLE(e.level),
    off = official(e),
    mark = summaryMark(e, p, done);
  const only = new Set(recorded.map((f) => f.skill)).size === 1;
  const one = done.length === 1 && only;
  const note = off
    ? "正式成绩"
    : !done.length
      ? "仅列出已录入的分项"
      : (yl ? "盾牌" : "Scale") + " 为课堂估算" + (done.some((s) => s.limit) ? "，超出范围仅显示上下限" : "");
  const header = `<header class="paperHead"><div class="imprint"><svg viewBox="0 0 42 40" aria-hidden="true"><path d="M2 6 19 12V36L2 29Z" fill="#17375b"/><path d="M22 12 39 6V29L22 36Z" fill="#336788"/><path d="M10 1 27 7 21 10 10 6Z" fill="#b28b43"/><path d="M8 14 14 16M8 20 14 22" stroke="#fff" stroke-width="2"/></svg>Merit</div>
    <div>英语学习报告<small>English Progress Report</small></div></header>
    <div class="identity">
    <div><h2 translate="no">${esc(p.name)}</h2><small translate="no">SET ${esc(e.set)}</small></div>
    <div><b>${examNames[e.level]}${only ? " · " + skillName(e, best.skill) : ""}</b><small>${title(e)}</small></div>
    </div>`;
  const details = !off && (!one || recorded.length > 1) ? breakdown(e, p, recorded, only) : "";
  const solo = !yl && done.length === 1;
  const stats =
    solo && !off
      ? `<div class="fact"><small>原始分</small><b>${done[0].raw} / ${done[0].max}</b></div>
    <div class="fact"><small>得分率</small><b>${fmt(done[0].value)}%</b></div>`
      : "";
  const headline = mark
    ? `<div class="lead"><small>${mark[0]}</small><strong>${mark[1]}</strong></div>`
    : heading(yl ? "盾牌成绩" : "单科成绩", yl ? "Shields" : "Skills");
  const results = done.length
    ? `<div class="results ${yl ? "young" : ""}">
    <div class="headline ${stats ? "trio" : ""}">${headline}${stats}${!stats ? `<small class="method">${note}</small>` : ""}</div>
    ${yl ? medals(e, done) : scalePlot(e, done)}
    ${stats ? `<div class="method">${note} · CEFR 参考区间</div>` : ""}</div>`
    : `<div class="method">${note}</div>`;
  const raw = (f) => p.row.scores[f.id];
  const detail = (f) => `<b>${reportPart(e, f)}</b>`;
  const varied = rate(e, best, raw(best)) > rate(e, weak, raw(weak));
  const findings = varied
    ? `<div class="takeaways"><div>${heading("表现较好", "Strengths")}${detail(best)}</div><div>${heading("建议巩固", "Focus")}${detail(weak)}</div></div>`
    : "";
  const task = names[e.level]?.[weak.id];
  const target = task || part(e, weak);
  const hint =
    varied || recorded.length === 1
      ? rate(e, weak, raw(weak)) < 100
        ? "下次练习可以从“" + target + "”开始。" + advice(e, weak)
        : ""
      : "";
  const message = esc(e.notes[p.id] ?? hint);
  return `<div class="paperTools">${language}${button("print", "打印 / PDF", "primary", "print")}</div>
  <article class="paper">${header}
  ${results}${details}
  ${findings}${progress}
  <div class="teacher"><div class="line">${heading("教师反馈与练习建议", "Next steps")}${button("saveNote", "保存反馈", "link")}</div>
    <textarea aria-label="教师反馈" id="feedback" ${e.notes[p.id]==null?"data-suggestion":""} placeholder="写下本次表现和下一步练习建议" maxlength="3000" rows="2">${message}</textarea><p id="printed">${message}</p></div>
  <footer class="paperFoot"><span>Merit　/　${e.level}</span>${e.date}</footer></article>`;
}
