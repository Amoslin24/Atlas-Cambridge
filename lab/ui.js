import { YLE } from "./rules.js";
import { fmt, unit, skillName, part, short, official, rate } from "./model.js";
export const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const icons = {
  history: "M4 5v5h5M4 10a8.5 8.5 0 1 1 1 7M12 7v5l3 2",
  edit: "M14 5l5 5M4 20l5-1L21 7a2 2 0 0 0-5-5L4 14z",
  entry: "M8 4H5a2 2 0 0 0-2 2v14a1 1 0 0 0 1 1h15a1 1 0 0 0 1-1v-6M10 15l4-1 8-9-3-3-9 9z",
  group: "M4 20v-7h4v7zm6 0V4h4v16zm6 0V9h4v11z",
  person: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 6 0 0 1 16 0v2",
  calendar: "M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M7 3v4m10-4v4M3 10h18",
  layers: "M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
  people: "M9 12a4 4 0 1 0 0-8 4 4 0 1 0 0 8M2 20c0-8 14-8 14 0M16 4q7 4 0 8m2 3q4 1 4 5",
  data: "M3 6a9 3 0 1 0 18 0 9 3 0 1 0-18 0M3 6v12a9 3 0 0 0 18 0V6M3 12a9 3 0 0 0 18 0",
  down: "M6 9l6 6 6-6",
  search: "M17 17l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0",
  plus: "M12 4v16M4 12h16",
  close: "M5 5l14 14M5 19L19 5",
  report: "M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h6",
  star: "M10 4q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9M19 2v6m-3-3h6",
  print: "M6 8V3h12v5M6 17H2V8h20v9h-4M6 14h12v7H6z",
  download: "M12 2v13m-5-5 5 5 5-5M3 16v5h18v-5",
};
export const icon = (k) =>
  `<svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="${icons[k]}"/></svg>`;
export const button = (a, t, c = "", ic = "") =>
  `<button type="button" data-act="${a}" class="${c}">${ic ? icon(ic) : ""}${t}</button>`;
export const option = (v, t, s) =>
  `<option value="${esc(v)}" ${s === v ? "selected" : ""}>${esc(t)}</option>`;
export const badge = (p, i) => `<span translate="no" class="avatar a${i % 5}">${esc([...p.name][0])}</span><span translate="no">${esc(p.name)}</span>`;
export const score = (e, n) => (n == null ? "—" : fmt(n) + unit(e));
export const groups = (fs) =>
  Array.from(new Set(fs.map((f) => f.skill)), (s) => fs.filter((f) => f.skill === s));
export const target = (e, f) =>
  !official(e) ? 60 : YLE(e.level) ? 3 : { KET: 120, PET: 153, FCE: 160 }[e.level];
export const below = (e, f, n) => n != null && (official(e) ? n : rate(e, f, n)) < target(e, f);
// Prioritise topics that can help the most students; break ties by the class average.
export function practiceGroups(e, stats) {
  return stats.fs
    .map((f) => ({
      f,
      members: stats.students.filter((p) => !p.row?.absent && below(e, f, p.row?.scores[f.id])),
    }))
    .filter((g) => g.members.length || e.checks?.some((c) => c.part === g.f.id))
    .sort((a, b) => b.members.length - a.members.length || a.f.value - b.f.value);
}
export function quality(e, f, n) {
  if (n == null) return "blank";
  if (below(e, f, n)) return "weak";
  const v = rate(e, f, n);
  return v >= 90 ? "high" : v >= 75 ? "good" : "mid";
}
export function advice(e, f) {
  const task = {
    Flyers: {
      R4: "先通读短文，判断空格需要哪类词，再用前后句排除干扰项。",
      R6: "先通读短文，再看空格前后的词。填好后读完整句，检查语法和拼写。",
      R7: "看图说出人物、动作和结果，再用连接词把三幅图串成故事。",
    },
    Movers: {
      R5: "先圈出句子里的关键词，在故事中找到对应的句子。填好后检查意思是否一致。",
      R6: "先描述图片中谁在做什么，再写完整句子，检查主语和动词。",
    },
    Starters: { R4: "先判断缺的是人、物还是动作，再选词填空并检查拼写。" },
    KET: {
      R1: "先圈出通知中的时间、地点和要求，再用自己的话说出读者要做什么。",
      R2: "把每个问题中的条件画出来，逐篇找证据，排除只符合部分条件的文章。",
      R3: "先定位题干对应的段落，再划出支持答案的原句，说一说选项怎样换了一种表达。",
      R4: "先读完整段，标出空格前后的搭配，再比较选项。",
      R5: "遮住答案重做错题。先判断缺的是介词、代词还是助动词，填入一个词后再通读整句。",
    },
    PET: {
      R1: "用一句话概括短消息的目的，再对照选项中的人物、时间和要求。",
      R2: "给每个人列出两到三个必要条件，逐项核对介绍中的证据。",
      R3: "选两道错题，找出原文依据，用自己的话解释正确选项和干扰项的区别。",
      R4: "先概括段落主旨，再用代词、连接词和同义表达验证衔接。",
      R5: "把正确选项和前后的词一起记成短语，第二天遮住选项再填一次。",
      R6: "先读空格前后两句，判断缺少的语法成分。每空只填一词，完成后通读检查。",
    },
  };
  return (
    task[e.level]?.[f.id] ||
    {
      R: "圈出题干关键词，回到原文划出对应证据，再解释选择的理由。",
      L: "先预测答案类型，听时标出转折和否定，第二遍核对最终答案。",
      S: "先用完整句回答问题，再补充一个理由或例子，录音后复述一次。",
      W: "先圈出题目要求，逐项写出要点，再检查时态、拼写和标点。",
      U: "判断空格所需词性，检查固定搭配，再代回原句验证。",
    }[f.skill]
  );
}
export function bars(e, fs, focus) {
  const top = official(e) ? fs[0].max : 100;
  const low = official(e) && !YLE(e.level) ? fs[0].min : 0;
  const intervals = official(e) && YLE(e.level) ? 5 : 4;
  const legend = Array.from(
    { length: intervals + 1 },
    (_, i) => fmt(top - ((top - low) * i) / intervals) + (official(e) ? "" : "%"),
  );
  return `<div class="scroll"><div class="plot" style="min-width:${fs.length * 40 + 12}px">
 ${legend.map((v, i) => `<div class="tick" style="top:${(i * 100) / intervals}%"><span>${v}</span></div>`).join("")}
 ${groups(fs)
   .map(
     (group) =>
       `<div class="series" data-skill="${group[0].skill}" style="flex:${group.length}">${group.map((f) => `<button data-risk="${f.value != null && f.value < target(e,f)}" class="col ${f === focus ? "focus" : ""}" data-act="part:${f.id}" title="${part(e, f)} · ${score(e, f.value)} · ${f.count} 人"><span class="bar" style="height:${Math.max(0, official(e) ? rate(e, f, f.value) : f.value)}%"><b>${fmt(f.value)}</b></span><span class="x">${short(f)}</span></button>`).join("")}<span class="seriesName" title="${skillName(e,group[0].skill)}">${skillName(e, group[0].skill)}</span></div>`,
   )
   .join("")}</div></div>`;
}
export const art = `<svg class="art" aria-hidden="true" viewBox="0 0 132 102" fill="none">
<path d="M87 9c31 10 47 46 23 72-24 28-87 18-97-14C1 30 53-1 87 9" fill="var(--lav)"/>
<g stroke="var(--deep)" stroke-width="2" stroke-linejoin="round"><path d="M9 44l37-9 52 25-43 28L9 64z" fill="var(--bar)"/><path d="M10 56l35-13 52 22-42 19-45-23z" fill="white"/>
<path d="M8 39l38-12 52 25-41 24L8 53z" fill="var(--bar)"/><path d="M57 76l-1 12M11 52v-8l32-10 14 6 39 4v8L57 71z" fill="var(--hover)"/>
<path d="M10 43q18-16 39-4 14-15 44-15l4 21q-22 1-40 22Q37 48 10 43Z" fill="white"/><path d="M49 39l8 28M18 42l22 8m-14-12 15 6m21 5 16-10m-15 16 18-11" stroke="#918fd6"/>
<path d="M78 68l5-15 30-38q5-4 11 7L94 61z" fill="#ffc670"/><path d="M78 68l5-15 11 8z" fill="white"/><path d="M78 68l2-6 5 3z" fill="var(--deep)"/><path d="M108 22l11 8M87 56l25-31"/></g>
<path fill="var(--accent)" d="M37 4q2 11 11 12-9 2-11 12-1-10-11-12 10-1 11-12M111 67q1 8 9 9-8 1-9 9-1-8-9-9 8-1 9-9"/></svg>`;

export const opts = (a, k) => a.map((v) => option(v, v, k)).join("");
