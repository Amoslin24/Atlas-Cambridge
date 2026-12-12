import { brief } from "./students.js";
import { YLE, avg, comparable, calculate } from "./rules.js";
import { norm, fmt, official, result, part, skillName, rate, title, dateSort, short } from "./model.js";
import { esc, score, button, option } from "./ui.js";
import { statement, shields } from "./report.js";
function radar(e, p, students, fs) {
  const n = p.skills.length;
  const mark = (i, r) => [
    159 + Math.sin((i * 2 * Math.PI) / n) * r,
    115 - Math.cos((i * 2 * Math.PI) / n) * r,
  ];
  const points = (vals) => vals.map((v, i) => mark(i, v * 0.86).join(",")).join(" ");
  const grid = [25, 50, 75, 100]
    .map((k) => `<polygon points="${points(Array(n).fill(k))}" fill="none" stroke="var(--line)"/>`)
    .join("");
  const coords = (i, s) => (official(e) ? rate(e, fs[i], s.value) : s.value);
  const mean = p.skills.map((s, i) =>
    avg(students.filter((a) => a.skills[i]?.complete).map((a) => coords(i, a.skills[i]))),
  );
  const my = p.skills.map((s, i) => coords(i, s));
  return `<svg class="radar" viewBox="-20 0 358 235" role="img" aria-label="学生与班级各技能对比">${grid}${my
    .map((_, i) => {
      const [x, y] = mark(i, 101);
      return `<path d="M159 115L${mark(i, 86)}" stroke="var(--line)"/><text x="${159+(x-159)*1.15}" y="${y + 6}" text-anchor="middle">${skillName(e, p.skills[i].id)}</text>`;
    })
    .join("")}
 <polygon points="${points(mean)}" fill="var(--ref)" fill-opacity=".06" stroke="var(--ref)" stroke-width="2" stroke-dasharray="5 3"/>
 <polygon points="${points(my)}" fill="var(--bar)" fill-opacity=".24" stroke="var(--accent)" stroke-width="2.5"/>
 ${my
   .map((v, i) => {
     const [x, y] = mark(i, v * 0.86);
     return `<circle cx="${x}" cy="${y}" r="4" fill="var(--accent)"/>`;
   })
   .join("")}</svg>`;
}
// Each series uses a single complete skill, a single part, or a complete overall.
export function seriesFor(e, p, exams, metric) {
  return exams
    .filter((x) => x.scores[p.id] && (x.date < e.date || x.id === e.id) && comparable(e, x))
    .map((x) => ({ date: x.date, v: metric.get(result(x, p), x.scores[p.id]) }))
    .filter((x) => x.v != null)
    .sort((a, b) => dateSort(b, a))
    .slice(-6);
}
function trend(e, series) {
  const mx = Math.max(...series.map((s) => s.v)),
    mn = Math.min(...series.map((s) => s.v));
  const spread = Math.max(mx - mn, official(e) ? (YLE(e.level) ? 3 : 15) : 20);
  const points = series.map(({ v }, i) => [
    48 + (i * 380) / Math.max(1, series.length - 1),
    93 - ((v - (mx + mn) / 2) * 82) / spread,
  ]);
  return `<svg class="trend" viewBox="0 0 478 184" role="img" aria-label="同级别同计分方式的历次成绩">
 ${[52, 93, 134].map((y) => `<path d="M24 ${y}h430" stroke="var(--line)" stroke-dasharray="5 4"/>`).join("")}
 <polyline fill="none" stroke="var(--accent)" stroke-width="3" points="${points.join(" ")}"/>
 ${points.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="5" fill="#fff" stroke="var(--accent)" stroke-width="3"/><text x="${x}" y="${y - 16}" text-anchor="middle">${score(e, series[i].v)}</text><text x="${x}" y="170" text-anchor="middle">${series[i].date.slice(2)}</text>`).join("")}</svg>`;
}
function comparison(e, p, rows) {
  const one = rows.every((f) => f.skill === rows[0].skill) && p.skills.some((s) => s.complete);
  return `<div class="compare"><div class="compareKey"><span>分项</span><span>个人</span><span>班均</span></div>${rows
    .map((f) => {
      const n = p.row.scores[f.id],
        v = rate(e, f, n),
        ref = official(e) ? rate(e, f, f.value) : f.value;
      return `<div class="compareRow"><span>${one && short(f).startsWith("P") ? "Part " + short(f).slice(1) : part(e, f)}</span><span class="track"><i style="width:${v}%"></i><em style="left:${ref}%"></em></span><b>${official(e) ? score(e, n) : fmt(v) + "%"}</b><span title="${f.count} 人">${score(e, f.value)}</span></div>`;
    })
    .join("")}</div>`;
}
export function profile(e, p, { fs, students }, exams, metric, report = false, current = null) {
  const yl = YLE(e.level),
    off = official(e);
  const recorded = fs.filter((f) => p.row?.scores[f.id] != null);
  const strong = recorded
    .slice()
    .sort((a, b) => rate(e, b, p.row.scores[b.id]) - rate(e, a, p.row.scores[a.id]));
  const best = strong[0],
    weak = strong.at(-1);

  const changed = current && (current.set !== e.set || current.level !== e.level);
  const heading = report
    ? ""
    : `<div class="line"><div><h2><span translate="no">${esc(current?.name ?? p.name)}</span> <small>${esc(e.set)} · ${e.level}</small></h2><small>${title(e)}${changed ? "　当前 " + esc(current.set) + " · " + current.level : ""}</small></div>
 <div class="personBtns">${button("personEdit", "编辑档案", "link")}${button("history", "历次考试", "", "calendar")}${best ? button("report", "家长报告", "primary", "report") : ""}</div></div>`;
  if (!best) return heading + `<p class="empty">${p.row?.absent ? "本场缺考" : "还没有录入成绩"}</p>`;
  const done = p.skills.filter((s) => s.complete);
  const options = done.map((s) => ({
    id: s.id,
    label: skillName(e, s.id),
    get: (c) => c.skills.find((x) => x.id === s.id)?.value,
  }));
  if (p.complete) options.unshift({ id: "all", label: off ? "综合成绩" : "各科平均", get: (c) => c.overall });
  if (!done.length)
    for (const f of recorded)
      options.push({ id: f.id, label: part(e, f), get: (_, r) => rate(e, f, r.scores[f.id]) });
  const selected = options.find((x) => x.id === metric) || options[0];
  const series = seriesFor(e, p, exams, selected);
  const prev = series.at(-2),
    diff = prev ? series.at(-1).v - prev.v : 0;
  const delta = prev
    ? `较 ${prev.date} ${fmt(Math.abs(diff)) === "0" ? "持平" : (diff > 0 ? "提高 " : "下降 ") + fmt(Math.abs(diff)) + (off ? (yl ? " 盾" : " 分") : " 个百分点")}`
    : "";
  const progress =
    series.length < 2 && (report || options.length < 2)
      ? ""
      : `<div class="rule progress"><div class="line"><h3>${selected.label}${off ? "" : "得分率"}趋势</h3>${report || options.length < 2 ? "" : `<select id="metric" aria-label="趋势科目">${options.map((x) => option(x.id, x.label, selected.id)).join("")}</select>`}</div>${prev ? `<small>${delta}${report ? "" : " · 同级别同计分方式"}</small><div class="plotWrap">${trend(e, series)}</div>` : "<small>本项首次记录。</small>"}</div>`;
  if (report) return statement(e, p, { recorded, done, best, weak, progress });
  const showShields = yl && (off || p.estimatedOverall != null);
  const scale = p.estimatedOverall ?? p.overall;
  const scope = off
    ? yl
      ? "总盾牌数"
      : "Overall Scale"
    : showShields
      ? "课堂估算 · 总盾牌"
      : p.estimatedOverall != null
        ? "综合估算 · Scale"
        : "各科平均得分率";
  const totals = p.complete
    ? `<div class="line"><span>${scope}</span><strong>${showShields ? scale + " / 15" : (p.estimatedOverall ?? score(e, scale))}</strong></div>`
    : "";
  const single = done.length === 1 && !p.complete ? done[0] : null;
  const note = off
    ? yl
      ? "正式成绩 · 每项满分 5 盾"
      : "正式成绩 · Cambridge English Scale"
    : !done.length
      ? "录齐本科分项后显示换算结果。"
      : yl
        ? "盾牌为课堂估算。"
        : "Scale 为课堂估算。" + (done.some((s) => s.limit) ? "超出参考区间时仅显示范围。" : "");
  const skills = single
    ? ""
    : done
        .map((s) => {
          const n = off ? s.value : s.est;
          const main = yl ? shields(n) + n + " / 5" : (s.limit ?? fmt(n)) + " Scale";
          const raw = off ? "" : `<small>${s.raw} / ${s.max} · ${score(e, s.value)}</small>`;
          return `<div class="skill"><div>${skillName(e, s.id)}${raw}</div><b>${main}</b></div>`;
        })
        .join("");
  const parts = `<div class="parts">${recorded.map((f) => `<span>${part(e, f)} <b>${off ? score(e, p.row.scores[f.id]) : p.row.scores[f.id] + "/" + f.max}</b></span>`).join("")}</div>`;
  const top = single ? singleScore(e, single, students) : totals;
  const chart = p.complete
    ? radar(e, p, students, fs) + `<div class="legend"><i></i>个人<i></i>班级平均</div>`
    : comparison(e, p, recorded);
  const checks = (e.checks || []).filter((c) => c.scores[p.id]).sort(dateSort);
  const log = checks.length
    ? `<details class="rule"><summary>课堂复测 · ${checks.length} 次</summary>${checks
        .map((c) => {
          const f = fs.find((x) => x.id === c.part),
            [before, after] = c.scores[p.id];
          return `<div class="skill"><span>${part(e, f)} <small>${c.date} · 满分 ${f.max}</small></span><b>${before} → ${after ?? "未录"}</b></div>`;
        })
        .join("")}</details>`
    : "";
  return `${heading}<div class="metrics"><div>${top}${done.length ? skills : "<h3>已录分项</h3>" + parts}<small>${note}</small></div>
 <div>${chart}</div></div>${progress}${log}
 ${done.length ? `<div class="rule"><h3>分项成绩</h3>${parts}</div>` : ""}`;
}
function singleScore(e, s, students) {
  const off = official(e),
    yl = YLE(e.level),
    n = off ? s.value : s.est;
  const group = students.map((x) => x.skills.find((a) => a.id === s.id)?.value).filter((v) => v != null);
  const label = skillName(e, s.id),
    number = yl ? shields(n) + n + " / 5" : (s.limit ?? fmt(n)) + " Scale";
  return `<div class="focusScore"><div><span>${label}${off ? "成绩" : "换算分"}</span><strong>${number}</strong></div>
 <div class="scoreFacts">${off ? "" : `<div>原始分<b>${s.raw} / ${s.max}</b></div><div>得分率<b>${score(e, s.value)}</b></div>`}
 ${group.length > 1 ? `<div>同级班均<small>（${group.length}人）</small><b>${score(e, avg(group))}${off && !yl ? " Scale" : ""}</b></div>` : ""}</div></div>`;
}
export function semester(date) {
  const y = Number(date.slice(0, 4)),
    m = Number(date.slice(5, 7)),
    start = m >= 9 ? y : y - 1;
  return start + "–" + (start + 1) + " 学年 · 第" + (m >= 9 || m === 1 ? "一" : "二") + "学期";
}

export function resultText(e, id) {
  const r = e.scores[id];
  if (r?.absent) return "缺考";
  const c = calculate(e, r);
  if (!c.complete) return brief(e, c);
  const est = c.estimatedOverall;
  if (est != null) return "估算 " + est + (YLE(e.level) ? " 盾" : " Scale");
  if (e.kind !== "official") return score(e, c.overall) + "<small>各科平均得分率</small>";
  return score(e, c.overall) + (YLE(e.level) ? "" : " Scale");
}
export function timeline(p, exam, filter = "") {
  const terms = [...new Set(p.exams.map((e) => semester(e.date)))];
  return `<div class="recordTop"><h2 translate="no">${esc(p.name)}</h2>${button("personEdit", "编辑档案", "link", "edit")}</div>
 <small>${esc([p.number && "学号 " + p.number, p.home && "行政班 " + p.home, "当前 " + p.set + " · " + p.level].filter(Boolean).join("　"))}</small>
 <div class="recordFilter"><b>历次考试</b><select aria-label="筛选学期" id="semester">${option("", "全部学期", filter)}${terms.map((t) => option(t, t, filter)).join("")}</select></div>
 ${terms
   .filter((t) => !filter || t === filter)
   .map(
     (t) =>
       `<h3 class="term">${t}</h3>${p.exams
         .filter((e) => semester(e.date) === t)
         .map(
           (e) => `<button class="past ${exam.id === e.id ? "chosen" : ""}" data-act="past:${e.id}">
 <span>${e.date}<small>${e.type}</small></span><span>${e.level}<small>${esc(e.set)}</small></span><strong>${resultText(e, p.id)}</strong></button>`,
         )
         .join("")}`,
   )
   .join("")}
 <small>选择一场查看当时的成绩。不同级别与计分方式分别显示。</small>`;
}
export function profileForm(p, levels) {
  return `<form id="personEdit"><h2>编辑档案</h2>
 <label>学生姓名<input name="name" maxlength="100" required value="${esc(p.name)}"></label>
 <div class="pair"><label>学号<input name="number" maxlength="40" placeholder="可选" value="${esc(p.number)}"></label>
 <label>行政班<input name="home" maxlength="40" placeholder="可选" value="${esc(p.home)}"></label></div>
 <div class="pair"><label>当前 SET<input name="set" maxlength="30" required value="${esc(p.set)}"></label>
 <label>备考级别<select name="level">${levels.map((l) => option(l, l, p.level)).join("")}</select></label></div>
 <small>修改后用于新考试的名单。已建场次保留当时的姓名、SET 和级别。</small>
 <button class="primary">保存档案</button></form>`;
}

export function findOld(keep, index) {
  const others = [...index.values()]
    .filter((p) => p.id !== keep.id)
    .sort((a, b) => Number(norm(b.name) === norm(keep.name)) - Number(norm(a.name) === norm(keep.name)));
  return `<h2>关联旧档案</h2><p>保留 ${esc(keep.name)} 当前的 ${esc(keep.set)} · ${keep.level} 分组，将所选档案的考试记录和评语放到一起。</p>
 <form id="linkForm"><label>选择同一位学生的旧档案<select id="source" required>${option("", "选择档案", "")}${others.map((p) => option(p.id, [p.name, p.number, p.home, p.set, p.level, p.exams.length + " 场"].filter(Boolean).join(" · "))).join("")}</select></label><div id="checkLink"></div></form>`;
}
