import { avg, comparable } from "./rules.js";
import { fmt, official, part, unit, dateSort, title, today as localDate } from "./model.js";
import { esc, option, target, below, advice } from "./ui.js";

// The original score is frozen when a classroom check is first saved.
export function followUps(exams, e, f, members) {
  const rows = exams
    .filter((x) => x.date > e.date && comparable(x, e))
    .map((x) => ({
      date: x.date,
      label: title(x) + " · " + x.set,
      scores: Object.fromEntries(
        members.map((p) => {
          const r = x.scores[p.id];
          return [p.id, [p.row.scores[f.id], r && !r.absent ? (r.scores[f.id] ?? null) : null]];
        }),
      ),
    }))
    .filter((x) => Object.values(x.scores).some((pair) => pair[1] != null));
  return rows.sort(dateSort);
}
export function paired(e, f, scores) {
  const all = Object.values(scores),
    pairs = all.filter(([, b]) => b != null);
  const points = (i) => avg(pairs.map((pair) => (official(e) ? pair[i] : (100 * pair[i]) / f.max)));
  return {
    n: pairs.length,
    missing: all.length - pairs.length,
    before: points(0),
    after: points(1),
    up: pairs.filter(([a, b]) => b > a).length,
    low: pairs.filter(([, b]) => below(e, f, b)).length,
  };
}
export function record(e, previous, check) {
  return { ...e, checks: [...(e.checks || []).filter((x) => x !== previous), check] };
}
const activities = {
  R: ["两人互讲另一题，各自指出支持答案的词句。", "独立做同题型新题，圈出帮助判断的词。"],
  L: ["两人核对听到的转折和改口，解释干扰项。", "换一段录音，独立作答后写出听到的依据。"],
  W: ["两人交换草稿，找出遗漏的信息。", "换题独立写一段，按要求逐项核对。"],
  S: ["两人轮换提问，各追问一次。", "换话题独立作答，录音后按相同标准复核。"],
  U: ["两人替换一个词，辨别词形和词性。", "独立完成新句，朗读检查句意。"],
};
function lesson(e, f) {
  const steps = activities[f.skill];
  if (f.skill === "R" && f.id === "R7" && e.level === "Flyers")
    return [
      "示范如何用一句话描述第一幅图。",
      "两人轮流说出后两幅图的动作和结果。",
      "换三幅图独立写故事，检查事件顺序。",
    ];
  if (f.skill === "R" && f.id === "R6" && e.level === "Movers")
    return [
      "指图示范完整句，圈出主语和动词。",
      "两人互问图中人物正在做什么。",
      "换图独立写句子，检查主语和动词。",
    ];
  if (f.skill === "R" && ["R4", "R6"].includes(f.id) && e.level === "Flyers")
    return [
      "遮住答案，示范如何从空格前后判断词性。",
      "同伴各选一空，说出线索和排除理由。",
      "换一段短文独立填空，再读整句检查。",
    ];
  if (f.id === "R5" && e.level === "Movers")
    return [
      "示范圈出题干关键词，回到故事找对应句。",
      "两人互相指出原句，解释该填哪些词。",
      "换一段故事独立补句，再读一遍检查意思。",
    ];
  return [advice(e, f), ...steps];
}
export function openPractice(ctx, partId, day) {
  const { exam: e, people, db, practiceList: list, show, run, changed, mark, reset, save } = ctx;
  const group = list.find((g) => g.f.id === partId) || list[0];
  const { f, members } = group,
    off = official(e);
  const saved = (e.checks || []).filter((x) => x.part === f.id).sort(dateSort);
  const later = followUps(db.exams, e, f, members);
  const choices = [...saved, ...later];
  const draft = { scores: Object.fromEntries(members.map((p) => [p.id, [p.row.scores[f.id], null]])) };
  const cutoff = target(e, f) + unit(e);
  const goal = off ? target(e, f) : Math.ceil((f.max * target(e, f)) / (100 * f.step)) * f.step;
  let current = choices.find((x) => x.date === day) || saved[0] || later[0] || draft;
  const canAdd = !off && members.length > 0;
  const $ = (q) => document.querySelector("#modal " + q);
  const legend = list
    .map((g) =>
      option(g.f.id, part(e, g.f) + " · " + (g.members.length ? g.members.length + " 人" : "已存复测"), f.id),
    )
    .join("");
  show(
    `<h2>分组练习</h2><small>${esc(e.set)} · ${e.level} · ${title(e)}</small>
 <div class="line choice"><select id="topic" aria-label="练习分项">${legend}</select><small>按低于 ${cutoff} 的人数排序</small></div>
 <details class="steps"><summary>下节课怎么练 · 10 分钟</summary>
 ${lesson(e, f)
   .map((t, i) => `<p><b>${[2, 3, 5][i]} 分钟</b>${t}</p>`)
   .join("")}
 <small>${off ? "正式成绩只与之后同级别的正式考试对比。" : `复测时换用难度相近的新题，保持相同题型和评分标准，满分 ${f.max} 分。`}</small></details>
 <div id="reviewBody"></div>`,
    "practice",
  );
  $("#topic").onchange = (ev) => {
    if (changed()) {
      ev.target.value = f.id;
      return;
    }
    reset();
    openPractice(ctx, ev.target.value);
  };
  function changeText(a, b) {
    if (b == null) return "未录";
    const diff = b - a;
    return (diff > 0 ? "+" : "") + diff + " · " + (below(e, f, b) ? "再练" : "达标");
  }
  const name = (p) =>
    esc(p.name) +
    (e.roster.some((other) => p.id !== other.id && p.name === other.name)
      ? " · " + esc(people.get(p.id)?.number || people.get(p.id)?.home || "")
      : "");
  const today = localDate();
  function draw(edit = false, filter = "all") {
    $(".error")?.remove();
    const check = current,
      stored = saved.includes(check),
      manual = check === draft || stored;
    const recordLabel = manual ? "复测" : "后测";
    const { n, up, low, missing, before, after } = paired(e, f, check.scores);
    const pupils = e.roster.filter((p) => Object.hasOwn(check.scores, p.id));
    const changedBase = stored && pupils.some((p) => check.scores[p.id][0] !== pRow(p));
    function pRow(p) {
      return e.scores[p.id]?.scores[f.id];
    }
    const selected = choices.indexOf(check);
    const change = `<select id="occasion" aria-label="对比记录">${choices.map((x, i) => option(String(i), x.label || x.date + " · 课堂复测", String(selected))).join("")}</select>`;
    const row = (p) => {
      const [a, b] = check.scores[p.id];
      const low = below(e, f, b);
      if ((filter === "low" && !low) || (filter === "missing" && b != null)) return "";
      if (!n && !edit)
        return `<div class="pupil"><span translate="no">${name(p)}</span><span>${a}</span><span>${off ? "" : fmt((100 * a) / f.max) + "%"}</span><span class="retry">还差 ${fmt(goal - a)}${unit(e) === " 盾" ? " 盾" : " 分"}</span></div>`;
      return `<div class="pupil"><span translate="no">${name(p)}</span><span>${a}</span>
   ${edit ? `<input type="number" aria-label="${name(p)} 复测分" inputmode="decimal" data-sid="${p.id}" value="${b ?? ""}" min="${f.min}" max="${f.max}" step="${f.step}" placeholder="—">` : `<b>${b ?? "—"}</b>`}
   <span class="${b == null ? "" : low ? "retry" : "met"}">${changeText(a, b)}</span></div>`;
    };
    const rows = pupils.map(row).join("");
    const header = `<div class="pupil headings"><span>学生</span><span>原分</span><span>${recordLabel}</span><span>变化 · 目标 ${goal}</span></div>`;
    if (edit) {
      $("#reviewBody").innerHTML =
        `<form id="retest"><div class="line"><label>复测日期<input name="day" type="date" min="${e.date}" max="${today}" value="${check.date || today}" required></label><small>满分 ${f.max} 分，未测留空<br>原考试分数保留</small></div>
   <div>${header}<div class="pupils">${rows}</div></div>
   <div class="line"><button type="button" id="cancelCheck">取消</button><button class="primary">保存复测</button></div></form>`;
      const form = $("#retest");
      form.oninput = (ev) => {
        mark();
        const input = ev.target,
          id = input.dataset.sid;
        if (!id) return;
        const cell = input.nextElementSibling,
          v = input.value === "" ? null : input.valueAsNumber;
        cell.textContent = input.validity.valid ? changeText(check.scores[id][0], v) : "请核对";
        cell.className = v == null ? "" : below(e, f, v) ? "retry" : "met";
      };
      form.onkeydown = (ev) => {
        if (ev.key !== "Enter" || !ev.target.dataset.sid) return;
        ev.preventDefault();
        const inputs = [...form.querySelectorAll("[data-sid]")];
        const next = inputs[inputs.indexOf(ev.target) + (ev.shiftKey ? -1 : 1)];
        if (next) {
          next.focus();
          next.select();
        }
      };
      $("#cancelCheck").onclick = () => {
        if (changed()) return;
        reset();
        current = choices[selected] || choices[0] || draft;
        draw();
      };
      form.onsubmit = (ev) => {
        ev.preventDefault();
        run(async () => {
          const date = form.elements.day.value;
          const scores = Object.fromEntries(
            [...form.querySelectorAll("[data-sid]")].map((input) => {
              const id = input.dataset.sid;
              return [id, [check.scores[id][0], input.value === "" ? null : input.valueAsNumber]];
            }),
          );
          await save(record(e, stored ? check : null, { date, part: f.id, scores }), f.id, date);
        });
      };
      return;
    }
    const tabs = [
      ["all", "全部", pupils.length],
      ["low", "仍需练习", low],
      ["missing", "未录", missing],
    ];
    const unitLabel = unit(e);
    $("#reviewBody").innerHTML =
      `<div class="line checkpoint">${choices.length ? change : `<b>练习名单 · ${members.length} 人</b>`}
  ${canAdd ? `<button class="primary" id="newCheck">${choices.length ? "新增复测" : "录入复测"}</button>` : ""}</div>
  ${
    n
      ? `<div class="outcome"><span>${n} 人前后都有分数 · ${up} 人提高</span><strong>${off ? "均分" : "平均得分率"}　${fmt(before)}${unitLabel} → ${fmt(after)}${unitLabel}</strong></div>
  <div class="line subsets">${tabs
    .filter((t) => t[2])
    .map(
      ([key, label, count]) =>
        `<button data-scope="${key}" aria-pressed="${filter === key}">${label} ${count}</button>`,
    )
    .join("")}</div>`
      : ""
  }
  ${changedBase ? "<small>原考试分数有修改，下表保留首次复测时的原分。</small>" : ""}
  ${n ? header : `<div class="pupil headings"><span>学生</span><span>原分</span><span>${off ? "" : "得分率"}</span><span>目标 ${goal}${unit(e) === " 盾" ? " 盾" : " 分"}</span></div>`}
  <div class="pupils">${rows}</div>
  <div class="line endCheck"><small>${off ? "仅比较同级别正式成绩。" : n ? "仅统计两次都有记录的学生。" : "空白和缺考已排除。"}</small>${stored ? '<button id="editCheck" class="link">编辑复测</button>' : ""}</div>`;
    if ($("#occasion"))
      $("#occasion").onchange = (ev) => {
        current = choices[ev.target.value];
        draw();
      };
    if ($("#newCheck"))
      $("#newCheck").onclick = () => {
        current = draft;
        draw(true);
      };
    if ($("#editCheck")) $("#editCheck").onclick = () => draw(true);
    for (const b of $("#reviewBody").querySelectorAll("[data-scope]"))
      b.onclick = () => draw(false, b.dataset.scope);
  }
  draw();
}
