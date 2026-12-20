import {setupTeaching,links,contextual} from "./teaching/navigation.js";
import { setupDisplay, controls, ask, t } from "./display.js";
import {
  brief,
  linkRecords,
  directory,
  withDirectory,
  currentGroup,
  editPerson,
  rosterFor,
  matches,
  picker,
} from "./students.js";
import { spoken, speechEnabled, speechBands, YLE, valid } from "./rules.js";
import {
  norm,
  setName,
  findExam,
  today,
  storageKey,
  journey,
  classroom,
  validate,
  example,
  save,
  levels,
  types,
  official,
  summary,
  dateSort,
  part,
  short,
  skillName,
  fmt,
  rate,
  title,
  unit,
} from "./model.js";
import {
  esc,
  option,
  opts,
  icon,
  button as btn,
  badge,
  bars,
  score,
  art,
  advice,
  groups,
  quality,
  practiceGroups,
  target,
} from "./ui.js";
import { overview, sitting } from "./overview.js";
let allLevels = false, returnExam;
let studentUI;
async function loadStudent() {
  if (!document.querySelector('link[href="report.css?v=merit3"]')) {
    const style = document.createElement("link");
    style.rel = "stylesheet";
    style.href = "report.css?v=merit3";
    document.head.append(style);
  }
  studentUI ??= await import("./profile.js");
}
const $ = (q) => document.querySelector(q),
  all = (q) => Array.from(document.querySelectorAll(q));
const app = $("#app"),
  modal = $("#modal"),
  params = new URLSearchParams(location.search);
const markLogo = `<svg viewBox="0 0 40 38" width="38" height="36" aria-hidden="true" fill="none"><path d="M2 5 17.9 13.5V34L2 26Z" fill="var(--accent)"/><path d="M38 5 22.1 13.5V34L38 26Z" fill="var(--bar)"/><path d="M9 1 20 7 31 1 31 5 20 11 9 5Z" fill="var(--gold)"/><path d="M8 23V15l4 2.2V25m16-3v-4l4-2v4" stroke="white" stroke-width="1.6" stroke-linecap="round" opacity=".92"/></svg>`;
const pages = { entry: "录成绩", group: "看班级", person: "看学生" };
const unique = (a) => [...new Set(a)];
const order = (a, b) => dateSort(a, b) || a.type.localeCompare(b.type);
let people,
  base,
  db,
  exam,
  stats,
  practiceList,
  focus,
  student,
  metric = "all",
  filter = false,
  dirty = false,
  timeout,
  query = "",
  sort = "",
  pending = false;
let page = Object.hasOwn(pages, params.get("view")) ? params.get("view") : "group";
function toast(s) {
  const el = $("#toast");
  el.hidden = false;
  el.textContent = s;
  clearTimeout(timeout);
  timeout = setTimeout(() => (el.hidden = true), 3600);
}
function show(body, cls = "") {
  modal.onchange = null;
  modal.className = cls;
  modal.innerHTML = `<button type="button" aria-label="关闭" class="exit" data-act="close">${icon("close")}</button>${body}`;
  modal.showModal();
}
function changed() {
  return dirty && !ask("尚有未保存的内容，确定放弃这些修改吗？");
}
function close() {
  if ($("#feedback") || $("#retest")) {
    if (changed()) return;
    dirty = false;
  }
  modal.close();
  modal.innerHTML = "";
}
modal.oncancel = (ev) => {
  ev.preventDefault();
  close();
};
window.onbeforeunload = (ev) => {
  if (dirty) {
    ev.preventDefault();
    ev.returnValue = true;
  }
};
function choose(e, preferred = student?.id) {
  allLevels = false;
  returnExam = null;
  exam = e;
  stats = summary(e);
  student = stats.students.find((s) => s.id === preferred) || stats.students[0];
  practiceList = practiceGroups(e, stats);
  focus =
    practiceList.find((g) => g.members.length)?.f ||
    stats.fs.filter((f) => f.value != null).sort((a, b) => a.value - b.value)[0] ||
    stats.fs[0];
  metric = "all";
  query = "";
  filter = false;
  sort = "";
  dirty = false;
}
const foundationContext=()=>({db,exam,people,show,run,download,update});
function backupInfo(){
 const time=Number(localStorage.getItem(storageKey+"-backupAt"));
 return time?"上次下载备份 "+new Date(time).toLocaleString("zh-CN",{timeZone:"Asia/Shanghai",hour12:false}):"尚未记录备份下载时间";
}
function reminder(){
 const t=Number(localStorage.getItem(storageKey+"-backupAt"));
 return classroom && Date.now()-t>7*86400000 ? " · 建议下载备份":"";
}
function start() {
  if (!db.exams.length) {
    people = directory(db); exam=undefined;student=undefined;
    app.innerHTML = `<header><div class="wrap introTop"><div class="brand">${markLogo}Merit<span>我的班级</span></div><div class="tools">${controls}</div></div><nav class="emptyTeach">${links}</nav></header>
 <main class="welcome"><section><svg class="paperIcon" viewBox="0 0 140 104" aria-hidden="true" fill="none"><path d="M20 73 99 61l30 16-76 17Z" fill="var(--lav)"/><g transform="rotate(-12 60 50)"><rect x="34" y="15" width="62" height="75" rx="5" fill="var(--lav)" stroke="var(--bar)" stroke-width="1.8"/></g><g transform="rotate(7 75 48)"><rect x="46" y="9" width="61" height="78" rx="5" fill="white" stroke="var(--accent)" stroke-width="2"/><path d="M56 22h23m-23 6h37M56 68h41M56 76h28" stroke="var(--bar)" stroke-width="2" stroke-linecap="round"/><path d="M60 59V46m20 13V39m10 20V34" stroke="var(--accent)" stroke-width="7"/><path d="M70 59V50" stroke="var(--gold)" stroke-width="7"/></g><path d="m26 21 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" fill="var(--gold)"/></svg><h1>${people.size?"已建立 "+people.size+" 份档案":"导入第一场考试"}</h1>
 <p>实验站和旧站的 JSON 备份都能直接导入。</p>
 <div class="stack">${btn("rosters","学生名单与 SET","","people")}${people.size?btn("new","新建考试","primary")+btn("data","数据管理"):""}${btn("batch", "导入 Excel 或 CSV", "primary", "plus")}${btn("batch", "选择级别并下载 Excel 模板", "link", "download")}${classroom ? btn("legacy", "导入或恢复备份 · JSON","","history") : btn("restore", "恢复 Merit 备份")}</div>
 <input type="file" id="file" accept=".json" hidden>
 <small>数据只保存在当前浏览器，与演示数据分开。</small>
 </section><a href="./">查看演示班级</a></main>`;
    if (params.has("batch")&&!base) run(() => batch());
    return;
  }

  people = directory(db);
  const sorted = db.exams.slice().sort(order);
  const requestedSet = params.has("set") ? setName(db, params.get("set")) : null;
  const level = params.get("level");
  const candidates = sorted.filter((e) => (!requestedSet || e.set === requestedSet) &&
    (!params.has("date") || e.date === params.get("date")) &&
    (!params.has("type") || e.type === params.get("type")));
  choose(candidates.find((e) => e.level === level) || candidates[0] ||
    sorted.find((e) => e.set === requestedSet) || sorted[0]);
  allLevels = page === "group" && (!level || level === "all") && !params.has("practice") &&
    sitting(db, exam).length > 1;
  render();
  if (requestedSet && requestedSet!==exam.set) toast("这份数据里没有 "+requestedSet+" 的考试，请检查备份来源。");
  if (page === "group" && params.has("practice") && practiceList.length) run(() => practice());
  if (page === "person" && params.has("history")) historyDialog();
  if (page === "entry" && params.has("batch")) run(() => batch(example === "import"));
  if (page === "person" && params.has("report") && student.row && !student.row.absent) report();
}
async function update(next, id = exam?.id, after = page, msg = "已保存到本机") {
  if (pending) return;
  pending = true;
  try {
    next = withDirectory(next);
    base = await save(next, base);
    db = next;
    people = directory(db);
    dirty = false;
    if (modal.open) close();
    page = after;
    if(!db.exams.length){start();toast(msg);return}
    const wasAll=allLevels&&page==="group"&&id===exam?.id;
    choose(db.exams.find((e) => e.id === id) || db.exams.slice().sort(order)[0]);
    allLevels=wasAll&&sitting(db,exam).length>1;
    render();
    toast(msg);
  } finally {
    pending = false;
  }
}
const replace = (e, go = page) =>
  update({ ...db, exams: db.exams.map((x) => (x.id === e.id ? e : x)) }, e.id, go);
const select = (id, label, ic, options) =>
  `<label class="select">${icon(ic)}<select id="${id}" aria-label="${label}">${options}</select>${icon("down")}</label>`;
function filters() {
  const list = db.exams.filter((e) => e.set === exam.set).sort(order);
  const sets = unique(db.exams.map((e) => e.set)).sort((a,b)=>a.localeCompare(b));
  const ls = unique(list.filter((e) => title(e) === title(exam)).map((e) => e.level));
  const multi = page === "group" && ls.length > 1;
  const levelsMenu = (multi ? option("all", "全部级别", allLevels ? "all" : "") : "") +
    opts(ls, allLevels && multi ? "" : exam.level);
  return `<div class="filters${multi && allLevels ? " combined" : ""}">${select("set", "SET", "people", sets.map((s) => option(s, "SET " + s, exam.set)).join(""))}
 ${select("date", "考试场次", "calendar", opts(unique(list.map(title)), title(exam)))}
 ${select("level", "考试级别", "layers", levelsMenu)}
 ${multi && allLevels ? "" : `<button class="square" title="编辑考试" aria-label="编辑考试" data-act="edit">${icon("edit")}</button>`}</div>`;
}
async function sample() {
  return (await import("./demo.js")).sample(
    example === "reading" || example === "practice",
    example === "practice",
  );
}
function report() {
  if (!Object.keys(student.row?.scores || {}).length) return;
  show(studentUI.profile(exam, student, stats, db.exams, metric, true), "report");
}
function render() {
  const p = page === "group",
    combined = p && allLevels,
    riskLimits = p ? unique((combined ? sitting(db,exam) : [exam]).map(e=>target(e) + unit(e))) : [],
    legend = riskLimits.length === 1 ? "分项均分低于 " + riskLimits[0] : "分项均分低于各级别目标",
    n = stats.students.filter((x) => x.status === "Partial" || x.complete).length,
    abs = stats.students.filter((x) => x.row?.absent).length;
  app.innerHTML = `<header><div class="top wrap"><div class="brand">${markLogo}Merit<span>${classroom ? "我的班级" : example === "practice" ? "复测示例" : journey ? "跨学期示例" : example === "reading" ? "读写示例" : "演示班级"}</span></div>
 <nav>${Object.entries(pages)
   .map(([k, v]) => btn("nav:" + k, v, page === k ? "active" : "", k))
   .join("")}${links}</nav>
 <div class="tools">${controls}${btn("data", (classroom ? "数据管理" : "演示数据") + icon("down"), "plain", "data")}</div></div></header>
 <main class="wrap"><div class="heading"><div class="title"><h1>${combined ? "班级总览" : p ? "班级分析" : page === "entry" ? "成绩录入" : "学生档案"}</h1>
 ${combined ? `<small>${sitting(db,exam).length} 个级别</small>` : p ? `<small>${n} 人有成绩 · ${abs} 人缺考${stats.students.length - n - abs ? " · " + (stats.students.length - n - abs) + " 人未录分" : ""}</small>` : ""}${p ? `<small class="riskKey">${legend}</small>` : ""}</div>${filters()}</div>
 ${combined ? overview(sitting(db, exam), people) : p ? groupView() : page === "entry" ? entry() : person()}
 <footer>${journey ? '独立示例，修改仅保留在此示例中。 <a href="./">返回实验版</a>' : "Merit · 剑桥成绩工作台　数据仅保存在当前浏览器" + reminder()}</footer></main>`;
}
function groupView() {
  const { students, active: fs, average, label, count } = stats;
  if (!fs.length)
    return `<section class="empty"><p>本场暂无成绩</p>${practiceList.length ? btn("practice", "查看已存复测") : ""}${btn("nav:entry", "录成绩", "primary", "entry")}</section>`;
  const skills = groups(fs)
    .map((g) => skillName(exam, g[0].skill))
    .join("、");
  const off = official(exam);
  const need = practiceList.find((g) => g.f === focus)?.members || [];
  const min = practiceList[0]?.f === focus;
  return `<div class="overview">
 <section class="chart"><div class="line"><h2>${fs.length === stats.fs.length || skills.length > 6 ? "" : skills + " · "}${off ? "分项平均成绩" : "分项得分率"}</h2>${count ? `<span class="muted">${label}平均（${count} 人） <b>${score(exam, average)}</b></span>` : ""}</div>
 ${bars(exam, fs, focus)}</section>
 <aside class="insight">${art}<div class="tag">${icon("star")}${min && need.length ? "优先练习" : "分项练习"}</div>
 <h2>${part(exam, focus)}</h2><p class="note">${focus.count ? `班均 <b>${score(exam, focus.value)}</b>　${focus.count} 人中 ${need.length} 人低于 ${target(exam, focus)}${unit(exam)}` : "本项暂无成绩"}</p>
 <p>${advice(exam, focus)}</p>
 <div class="lessonActions">${contextual(exam.level,focus)}${practiceList.length ? btn("practice", !need.length ? "查看练习分组" : off ? "分组练习与对比" : "分组练习与复测", "light", "people") : ""}${need.length ? btn("filter", filter ? "全部学生" : `查看 ${need.length} 人名单`, "link") : ""}</div></aside></div>
 <section class="heat"><div class="line"><h2>${filter ? part(exam, focus) + " 练习名单" : "成绩热力图"}</h2>
 <div class="legend">${off ? "低分" : "低得分率"}<span class="swatch">${["weak", "mid", "good", "high"].map((c) => `<i class="${c}"></i>`).join("")}</span>${off ? "高分" : "高得分率"}</div></div>
 ${table(filter ? need : students, false)}
 <small>${off ? "分项为正式成绩" : "分项显示得分率（%）" + (label === "综合" && count ? "，综合为各科得分率的平均值" : "")}。空白和缺考不计入平均。</small></section>`;
}
function table(rows, edit) {
  const fs = edit ? stats.fs : stats.active,
    total = edit || stats.count > 0,
    off = official(exam);
  const val = (s, id) => (id === "all" ? stats.value(s) : s.row?.scores[id]);
  if (sort && !edit)
    rows = rows.slice().sort((a, b) => (val(a, sort) ?? Infinity) - (val(b, sort) ?? Infinity));
  const head = groups(fs)
    .map((g) => `<th colspan="${g.length}" class="split">${skillName(exam, g[0].skill)}</th>`)
    .join("");
  const cell = (p, f) => {
    const n = p.row?.scores[f.id],
      c = quality(exam, f, n);
    const voice = f.skill === "S" && speechEnabled(exam);
    const shield = voice ? spoken(exam, n) : null;
    if (edit) {
      const field = `<input type="number" inputmode="decimal" data-student-name="${esc(p.name)}" aria-label="${esc(p.name)} ${part(exam, f)}" min="${f.min}" max="${f.max}" step="${f.step}" value="${n ?? ""}" data-field="${f.id}" ${p.row?.absent ? "disabled" : ""}>`;
      return voice
        ? `<div class="voice">${field}<output aria-label="口语估算盾牌">${shield == null ? "—" : shield + "盾"}</output></div>`
        : field;
    }
    return `<button data-act="student:${p.id}" data-student-name="${esc(p.name)}" title="${esc(p.name)} · ${part(exam, f)} · ${n == null ? "未录入" : off ? score(exam, n) : n + "/" + f.max}${shield == null ? "" : " · 课堂估算 " + shield + " 盾"}" class="tile ${c}">${n == null ? "—" : off ? n : fmt(rate(exam, f, n))}</button>`;
  };
  return `<div class="scroll grid"><table class="${edit ? "entry" : "matrix"}"><thead><tr><th rowspan="2">学生姓名</th>${head}${total ? `<th rowspan="2">${edit ? "缺考" : btn("sort:all", (stats.label === "综合" ? "综合" : stats.label + (off ? "成绩" : "得分率")) + (sort === "all" ? " ↑" : ""), "plain")}</th>` : ""}</tr><tr>
 ${fs.map((f) => `<th>${edit ? short(f) + `<small>/ ${f.max}</small>` : btn("sort:" + f.id, short(f) + (sort === f.id ? " ↑" : ""), f === focus ? "em plain" : "plain")}</th>`).join("")}</tr></thead>
 <tbody>${rows.map((p, i) => `<tr data-sid="${p.id}"><th>${edit ? `<span translate="no">${esc(p.name)}</span>`+`<small class="rowState">${p.entryState}</small>` : btn("student:" + p.id, badge(p, i), "plain name")}${duplicate(p, stats.students) ? "<small>" + esc(people.get(p.id).number || people.get(p.id).home) + "</small>" : ""}</th>${fs.map((f) => `<td>${cell(p, f)}</td>`).join("")}${total ? `<td>${edit ? `<input type="checkbox" data-student-name="${esc(p.name)}" aria-label="${esc(p.name)}缺考" ${p.row?.absent ? "checked" : ""}>` : p.row?.absent ? "缺考" : score(exam, stats.value(p))}</td>` : ""}</tr>`).join("")}</tbody></table></div>${rows.length ? "" : '<p class="empty">本项暂无需要额外练习的学生</p>'}`;
}
function entry() {
  return `<section><div class="line actions"><div><h2>${exam.level} · ${official(exam) ? (YLE(exam.level) ? "正式盾牌" : "正式 Scale 成绩") : YLE(exam.level) ? "练习卷" : exam.standard ? "标准练习卷" : "普通练习卷"}</h2><small>${official(exam) ? "按正式成绩单录入。" : "输入各 Part 原始分。"}${speechEnabled(exam) ? "每科录齐即估算盾牌，口语分界可在编辑考试中调整。" : "可从 Excel 粘贴连续分数。"}</small></div>
 <div>${btn("new", "新建考试", "", "plus")}${btn("batch", "批量导入")}${btn("export", "导出 CSV", "", "download")}${btn("save", "保存成绩", "primary")}</div></div>
 <p class="scopeInfo">${exam.scope?"本场测评 · "+exam.scope.map(k=>skillName(exam,k)).join("、")+"　已录齐 "+stats.students.filter(p=>p.entryState==="已录齐").length+" 人 · 待补录 "+stats.students.filter(p=>p.entryState==="待补录").length+" 人":"未指定范围 · 只统计已录成绩"}　${btn("edit","设置测评范围","link")}</p>
 ${table(stats.students, true)}<div class="line">${btn("add", "添加学生", "link", "plus")}<small id="state">已保存</small></div></section>`;
}
function namesList() {
  if (query.trim()) {
    return [...people.values()]
      .filter((p) => matches(p, query))
      .map(
        (p, i) =>
          `<button data-act="openPerson:${p.id}" class="name ${student.id === p.id ? "chosen" : ""}">${badge(p, i)}<small translate="no">${esc(p.set)} · ${p.level}${p.number ? "<br>" + esc(p.number) : ""}</small></button>`,
      )
      .join("");
  }
  return stats.students
    .map((p, i) => {
      const current = people.get(p.id);
      const label = p.row?.absent
        ? "缺考"
        : !p.complete
          ? brief(exam, p)
          : p.estimatedOverall != null
            ? "约 " + p.estimatedOverall + (YLE(exam.level) ? " 盾" : " Scale")
            : score(exam, p.overall);
      return `<button data-act="student:${p.id}" class="name ${student.id === p.id ? "chosen" : ""}">${badge(current, i)}<small>${label}${duplicate(p, stats.students) ? "<br>" + esc(current.number || current.home) : ""}</small></button>`;
    })
    .join("");
}
function duplicate(p, roster) {
  return roster.some((x) => x.id !== p.id && norm(x.name) === norm(p.name));
}
function studentPanel() {
  return studentUI.profile(exam, student, stats, db.exams, metric, false, people.get(student.id));
}
function person() {
  return `<div class="student"><section class="roster"><h2>学生名单 <small id="scope">${rosterLabel()}</small></h2>
 <label class="search">${icon("search")}<input type="search" id="find" value="${esc(query)}" placeholder="全校姓名 / 学号 / 行政班" aria-label="搜索学生"></label>
 <div class="names">${namesList()}</div><small id="no" hidden>未找到学生</small></section>
 <section id="profile">${studentPanel()}</section></div>`;
}
function rosterLabel() {
  return query.trim()
    ? "全部档案"
    : stats.students.length + " 人" + (speechEnabled(exam) && stats.mean != null ? " · 估算" : "");
}
function search() {
  $("#scope").textContent = rosterLabel();
  $(".names").innerHTML = namesList();
  $("#no").hidden = !!$(".names button");
}
function historyDialog(term = "") {
  const person = people.get(student.id);
  show(studentUI.timeline(person, exam, term) + btn("linkOld", "关联旧档案", "link"), "history");
  $("#semester").onchange = (ev) => historyDialog(ev.target.value);
}
function reconcile() {
  const keep = people.get(student.id);
  show(studentUI.findOld(keep, people), "history");
  const form = $("#linkForm");
  let proposal = null;
  $("#source").onchange = (ev) =>
    run(() => {
      modal.querySelector(".error")?.remove();
      const p = people.get(ev.target.value),
        box = $("#checkLink");
      proposal = null;
      box.innerHTML = "";
      if (!p) return;
      proposal = validate(linkRecords(db, keep, p));
      box.innerHTML = `<small>将关联以下 ${p.exams.length} 场考试，分数和考试时的分组都保留。</small>
  <div class="review">${p.exams.map((e) => `<div>${title(e)}　${esc(e.set)} · ${e.level}</div>`).join("")}</div>
  <label><input type="checkbox" required> 我已核对两份档案属于同一位学生</label>
  <button class="primary">确认关联</button>`;
    });
  form.onsubmit = (ev) => {
    ev.preventDefault();
    if (proposal) run(() => update(proposal, exam.id, "person", "旧成绩已关联，可在右上角恢复上次保存"));
  };
}
function changeStudent() {
  const person = people.get(student.id);
  show(studentUI.profileForm(person, levels));
  $("#personEdit").onsubmit = (ev) => {
    ev.preventDefault();
    const data = Object.fromEntries(new FormData(ev.target));
    run(() => update(editPerson(db, student.id, data), exam.id, "person", "已更新档案，原考试记录保持不变"));
  };
}
function bindPicker(fresh) {
  const form = $("form#exam") || $("#addPeople");
  const { set, level } = form.elements;
  const chosen = new Set();
  const existing = new Set(fresh ? [] : exam.roster.map((p) => p.id));
  const available = [...people.values()].filter((p) => !existing.has(p.id));
  const inGroup = (p) => currentGroup(p, set?.value ?? exam.set, level?.value ?? exam.level);
  const count = () => ($("#picked").textContent = "已选 " + chosen.size + " 人");
  const draw = () => {
    const q = $("#pick").value.trim();
    const rows = available.filter((p) => (q ? matches(p, q) : inGroup(p) || chosen.has(p.id)));
    $(".choices").innerHTML =
      rows
        .map(
          (p) =>
            `<label translate="no"><input type="checkbox" value="${p.id}" ${chosen.has(p.id) ? "checked" : ""}> ${esc(p.name)} <small>${esc([p.number, p.home, p.set, p.level].filter(Boolean).join(" · "))}</small></label>`,
        )
        .join("") || `<small>${q ? "没有匹配的学生" : "可搜索其他分组的学生或在下方新增"}</small>`;
    count();
  };
  $(".choices").onchange = (ev) => {
    const el = ev.target;
    if (el.checked) chosen.add(el.value);
    else chosen.delete(el.value);
    count();
  };
  $("#pick").oninput = draw;
  $("[data-act=unpick]").onclick = () => {
    chosen.clear();
    draw();
  };
  function refresh() {
    chosen.clear();
    $("#pick").value = "";
    if (fresh) for (const p of available) if (inGroup(p)) chosen.add(p.id);
    draw();
  }
  if (fresh) {
    set.oninput = refresh;
    level.onchange = refresh;
  }
  refresh();
  return () =>
    rosterFor(
      people,
      chosen,
      form.elements.roster.value,
      set ? setName(db, set.value) : exam.set,
      level?.value ?? exam.level,
    );
}
function addPeople() {
  show(
    `<form id="addPeople"><h2>添加学生</h2><small>仅加入 ${esc(exam.set)} · ${exam.level} 本场考试，当前分组不变。</small>${picker}<button class="primary">${dirty ? "加入本场并保存成绩" : "加入本场"}</button></form>`,
  );
  const read = bindPicker(false);
  $("#addPeople").onsubmit = (ev) => {
    ev.preventDefault();
    run(() => {
      const added = read();
      const current = collect();
      if (!current) return;
      const next = { ...current, roster: [...exam.roster, ...added.roster] };
      return update({
        ...db,
        people: { ...db.people, ...added.people },
        exams: db.exams.map((e) => (e.id === exam.id ? next : e)),
      });
    });
  };
}
async function setup(fresh) {
  const {scopeBox}=await import("./foundation.js");
  show(`<form id="exam"><h2>${fresh ? "新建考试" : "编辑考试"}</h2>
 <label>考试日期<input type="date" required name="date" value="${fresh ? today() : exam.date}"></label>
 <label>考试类型<select name="type">${opts(
   types.filter((x) => fresh || (x === "正式考试") === official(exam)),
   fresh ? "模拟考试" : exam.type,
 )}</select></label>
 ${
   fresh
     ? `<label>考试级别<select name="level">${opts(levels, exam.level)}</select></label><label>SET<input name="set" required maxlength="30" value="${esc(exam.set)}"></label>
 ${picker}`
     : `<p>仅修改 ${esc(exam.set)} · ${exam.level} 本场 ${exam.roster.length} 位学生的考试信息。原始分与正式成绩需分场记录。</p>`
 }
 <fieldset><legend>本场测评范围</legend><div id="scopePick">${scopeBox(exam.level, fresh?undefined:exam.scope,!fresh)}</div>${!fresh&&!exam.scope?"<small>旧考试未指定范围。留空维持原状，勾选后仅显示所选科目。</small>":""}</fieldset>
 <label id="standard" ${!fresh && official(exam) ? "hidden" : ""}><input type="checkbox" name="standard" ${!fresh && exam.standard ? "checked" : ""}> 标准练习卷（与普通练习卷分开比较趋势）</label>
 <details id="bands"><summary>口语盾牌 · 课堂估算规则</summary>
 <small>按 15 分制填写各档最低分，低于 2 盾分界记 1 盾。默认按三项平均分四舍五入，非剑桥官方分界。</small>
 <div class="bands">${speechBands(fresh ? {} : exam)
   .map(
     (v, i) =>
       `<label>${i + 2} 盾<input name="b${i}" type="number" step="0.5" min="0.5" max="15" value="${v}"></label>`,
   )
   .join("")}</div></details>
 <button class="primary">${fresh ? "创建并录分" : dirty ? "保存修改和成绩" : "保存修改"}</button></form>`);
  const read = fresh ? bindPicker(true) : null;
  const sync = () => {
    const f = $("#exam").elements;
    const off = f.type.value === "正式考试";
    const visible = !off && YLE(f.level?.value ?? exam.level);
    $("#standard").hidden = off || visible;
    $("#bands").hidden = !visible;
    all("#bands input").forEach((el) => (el.disabled = !visible));
  };
  $("#exam").onchange = ev=>{
    if(ev.target.name==="level")$("#scopePick").innerHTML=scopeBox(ev.target.value);
    sync()
  };
  sync();
  $("#exam").onsubmit = (ev) => {
    ev.preventDefault();
    run(() => {
      const x = Object.fromEntries(new FormData(ev.target)),
        off = x.type === "正式考试";
      const meta = {
        date: x.date,
        type: x.type,
        kind: off ? "official" : "practice",
        standard: !off && (YLE(x.level ?? exam.level) ? !fresh && exam.standard : !!x.standard),
      };
      const scope=new FormData(ev.target).getAll("scope");
      if(scope.length)meta.scope=scope;
      else if(fresh||exam.scope)throw Error("请选择本场测评科目。");
      if (!$("#bands").hidden) {
        const values = Array.from({ length: 4 }, (_, i) => Number(x["b" + i]));
        if (values.some((v, i) => v !== speechBands({})[i]) || (!fresh && exam.speechBands))
          meta.speechBands = values;
      }
      const target = {
        ...meta,
        set: fresh ? setName(db, x.set) : exam.set,
        level: fresh ? x.level : exam.level,
      };
      const existing = findExam(db, target);
      if (existing && (fresh || existing.id !== exam.id)) throw Error("本场考试已存在，请直接编辑原场次。");
      if (!fresh) {
        const current = collect();
        if (current) return replace({ ...current, ...meta });
        return;
      }
      if (changed()) return;
      const added = read();
      const roster = added.roster;
      const e = {
        ...target,
        id: crypto.randomUUID(),
        speakingMax: 15,
        roster,
        scores: {},
        notes: {},
      };
      return update(
        { ...db, people: { ...db.people, ...added.people }, exams: [e, ...db.exams] },
        e.id,
        "entry",
      );
    });
  };
}
function data() {
  const totals = db.exams.reduce(
    (t, e) => {
      for (const r of Object.values(e.scores)) {
        const n = Object.keys(r.scores).length;
        if (n || r.absent) t.records++;
        t.fields += n;
        if (r.absent) t.absent++;
      }
      return t;
    },
    { records: 0, fields: 0, absent: 0 },
  );
  show(`<h2>${classroom ? "我的班级" : "演示数据"}</h2><p>${people.size} 名学生 · ${totals.records} 条考试记录<br>${totals.fields} 个分数 · 缺考 ${totals.absent} 人次</p><p>数据仅保存在当前浏览器，请定期下载备份。<br>${classroom ? '<a href="./">查看演示班级</a>' : '<a href="?space=class">进入我的班级</a>'}</p>
 <p><small id="backupTime">${backupInfo()}${reminder()}</small></p>
 <div class="stack">${btn("rosters","学生名单与 SET","","people")}${btn("new","按 SET 新建考试","","plus")}${btn("backup", "下载数据备份", "", "download")}${classroom ? btn("legacy", "导入或恢复备份 · JSON","","history") : btn("restore", "恢复 Merit 备份")}${localStorage.getItem(storageKey + "-previous") ? btn("historyRestore","查看恢复点") : ""}${classroom ? "" : btn("reset", "重置演示数据", "link")}</div><input type="file" id="file" accept=".json" hidden>`);
}
function download(content, name, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function csv() {
  const quote = (x) =>
    '"' +
    String(x ?? "")
      .replace(/^[=+@-]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  download(
    "\uFEFF" +
      [
        ["姓名", "学号", ...stats.fs.map((f) => part(exam, f)), "缺考"].map(t),
        ...stats.students.map((p) => [
          p.name,
          people.get(p.id).number,
          ...stats.fs.map((f) => p.row?.scores[f.id]),
          p.row?.absent ? t("是") : "",
        ]),
      ]
        .map((line) => line.map(quote).join(","))
        .join("\r\n"),
    exam.set + "-" + exam.level + "-" + exam.date + ".csv",
    "text/csv",
  );
}
async function practice(id = focus.id, date) {
  const current = exam;
  const { openPractice } = await import("./practice.js");
  if (exam !== current || page !== "group" || modal.open || !practiceList.length) return;
  openPractice(
    {
      db,
      exam,
      people,
      practiceList,
      show,
      run,
      mark,
      changed,
      reset: () => (dirty = false),
      save: async (next, partId, day) => {
        await replace(next, "group");
        focus = stats.fs.find((f) => f.id === partId && f.count) || focus;
        render();
        await practice(partId, day);
      },
    },
    id,
    date,
  );
}
async function batch(example = false) {
  const current = exam;
  const { batch: openBatch } = await import("./batch.js");
  if (exam !== current || dirty || modal.open || (page !== "entry" && exam)) return;
  openBatch({ db, exam, people, show, run, download, update, example });
}
function refreshVoice(el) {
  const output = el.closest(".voice")?.querySelector("output");
  if (!output) return;
  const v = el.disabled ? null : spoken(exam, el.valueAsNumber);
  output.textContent = v == null ? "—" : v + "盾";
}
function mark() {
  dirty = true;
  if(page==="entry"&&!modal.open){
    for(const tr of all("tr[data-sid]")){
      const state=tr.querySelector(".rowState");
      if(!state)continue;
      const cells=[...tr.querySelectorAll("[data-field]")];
      const count=cells.filter(c=>c.value!=="").length;
      state.textContent=tr.querySelector("[type=checkbox]").checked?"缺考":!count?"未录分":count===cells.length?"已录齐":exam.scope?"待补录":"已录分";
    }
  }
  if ($("#state")) $("#state").textContent = "尚未保存";
}
function collect() {
  if (!dirty) return exam;
  const scores = { ...exam.scores };
  let review = false;
  for (const row of all("tr[data-sid]")) {
    const id = row.dataset.sid,
      old = scores[id],
      absent = row.querySelector("[type=checkbox]").checked;
    const values = {};
    if (!absent)
      for (const el of row.querySelectorAll("[data-field]")) {
        if (!el.checkValidity()) {
          if (modal.open) throw Error(el.getAttribute("aria-label") + " 分数无效，请关闭窗口后核对。");
          el.reportValidity();
          return;
        }
        if (el.value !== "") values[el.dataset.field] = el.valueAsNumber;
      }
    if (absent === !!old?.absent && stats.fs.every((f) => values[f.id] === old?.scores[f.id])) continue;
    if (exam.notes[id]) review = true;
    if (absent || Object.keys(values).length) scores[id] = { absent, scores: values };
    else delete scores[id];
  }
  if (review && !ask("已修改有教师反馈的成绩。确定保留原评语并保存分数吗？请在报告中核对评语。")) return;
  return { ...exam, scores };
}
async function run(fn) {
  try {
    await fn();
  } catch (err) {
    toast(err.message);
    if (modal.open) {
      modal.querySelector(".error")?.remove();
      let m = document.createElement("p");
      m.className = "error";
      m.textContent = err.message;
      modal.append(m);
    }
  }
}
document.addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-act]");
  if (!b || pending) return;
  const [act, id, key] = b.dataset.act.split(":");
  run(async () => {
    if (act === "nav" && page === id) return;
    if (!studentUI && (act === "student" || act === "member" || (act === "nav" && id === "person"))) {
      const source = exam;
      await loadStudent();
      if (!b.isConnected || source !== exam || modal.open || pending) return;
    }
    switch (act) {
      case "nav":
        if (changed()) return;
        dirty = false;
        if (id === "group" && returnExam) {
          choose(returnExam);
          allLevels = true;
        }
        page = id;
        filter = false;
        query = "";
        render();
        break;
      case "member":
      case "detail": {
        const origin = exam;
        choose(db.exams.find((e) => e.id === id), act === "member" ? key : undefined);
        if (act === "member") {
          page = "person";
          returnExam = origin;
        } else if (key) focus = stats.fs.find((f) => f.id === key);
        render();
        window.scrollTo(0, 0);
        if (page === "person" && innerWidth < 751) $("#profile").scrollIntoView();
        break;
      }
      case "part":
        focus = stats.fs.find((f) => f.id === id);
        filter = false;
        render();
        break;
      case "sort":
        sort = sort === id ? "" : id;
        render();
        break;
      case "practice":
        await practice();
        break;
      case "filter":
        filter = !filter;
        render();
        $(".heat").scrollIntoView({ block: "nearest" });
        break;
      case "openPerson": {
        const p = people.get(id);
        if(!p.latest){
          const {rosterManager}=await import("./foundation.js");
          rosterManager(foundationContext(),p.set);
          $("#rosterFind").value=p.number||p.name;
          $("#rosterFind").oninput();
          return;
        }
        choose(
          db.exams.find((e) => e.id === p.latest),
          id,
        );
        render();
        if (innerWidth < 751) $("#profile").scrollIntoView();
        break;
      }
      case "history":
        historyDialog();
        break;
      case "linkOld":
        reconcile();
        break;
      case "personEdit":
        changeStudent();
        break;
      case "past": {
        const e = people.get(student.id).exams.find((e) => e.id === id);
        close();
        choose(e, student.id);
        render();
        if (innerWidth < 751) $("#profile").scrollIntoView();
        break;
      }
      case "student": {
        const same = page === "person",
          pos = $(".names")?.scrollTop || 0;
        student = stats.students.find((p) => p.id === id);
        metric = "all";
        page = "person";
        render();
        $(".names").scrollTop = pos;
        if (!same) window.scrollTo(0, 0);
        if (innerWidth < 751) $("#profile").scrollIntoView();
        break;
      }
      case "edit":
      case "single":
        await setup(act==="single");
        break;
      case "new":
      case "historyRestore":
      case "rosters":{
        if(dirty)throw Error("请先保存当前修改。");
        const mod=await import("./foundation.js");
        if(!b.isConnected)return;
        if(act==="new")mod.sittingForm(foundationContext());
        else if(act==="rosters")mod.rosterManager(foundationContext());
        else await mod.restoreScreen(foundationContext());
        break;
      }

      case "close":
        close();
        break;
      case "save": {
        const current = collect();
        if (current) await replace(current, "group");
        break;
      }
      case "add":
        addPeople();
        break;
      case "batch":
        if (dirty) throw Error("请先保存当前修改，再批量导入。");
        await batch();
        break;
      case "export":
        if (dirty) throw Error("请先保存修改，再导出。");
        csv();
        break;
      case "report":
        report();
        break;
      case "print":
        if ($("#feedback")) $("#printed").textContent = $("#feedback").value;
        window.print();
        break;
      case "saveNote":
        await replace({ ...exam, notes: { ...exam.notes, [student.id]: $("#feedback").value } });
        break;
      case "data":
        if(dirty)throw Error("请先保存当前修改。");
        data();
        break;
      case "backup":
        if (dirty) throw Error("请先保存成绩，再下载备份。");
        download(JSON.stringify(classroom ? db : {...db,demo:true}), (classroom?"Merit-Backup-":"Merit-Demo-")+today()+".json", "application/json");
        localStorage.setItem(storageKey+"-backupAt",String(Date.now()));
        if($("#backupTime"))$("#backupTime").textContent=backupInfo();
        if($("main footer")&&classroom)$("main footer").textContent="Merit · 剑桥成绩工作台　数据仅保存在当前浏览器";
        break;
      case "legacy": {
        if (!classroom || dirty) throw Error("请先保存当前成绩。");
        const { legacyDialog } = await import("./legacy.js");
        if (b.isConnected) legacyDialog(foundationContext());
        break;
      }
      case "restore":
        $("#file").click();
        break;
      case "reset":
        if (!classroom && ask("确认恢复演示数据？"))await update(await sample(),exam.id,"group");
        break;
    }
  });
});
document.onchange = (ev) =>
  run(async () => {
    const el = ev.target,
      k = el.id;

    if (k === "file" && el.files.length) {
      const file = el.files[0];
      el.value = "";
      const next = validate(JSON.parse(await file.text()));
      const {restoreScreen}=await import("./foundation.js");
      if(el.isConnected)await restoreScreen(foundationContext(),next);
    }
    if (k === "metric") {
      metric = el.value;
      $("#profile").innerHTML = studentPanel();
    }
    if (["set", "level", "date"].includes(k)) {
      if (changed()) {
        el.value = k === "date" ? title(exam) : exam[k];
        return;
      }
      if (k === "level" && el.value === "all") {
        allLevels = true;
        render();
        return;
      }
      const list = db.exams
        .filter((e) =>
          k === "set"
            ? e.set === el.value
            : e.set === exam.set &&
              title(e) === (k === "date" ? el.value : title(exam)) &&
              (k !== "level" || e.level === el.value),
        )
        .sort(order);
      choose(
        list.find((e) => title(e) === title(exam) && e.level === exam.level) ||
          list.find((e) => e.level === exam.level && (k !== "set" || title(e) === title(list[0]))) ||
          list[0],
      );
      allLevels = page === "group" && k !== "level" && sitting(db, exam).length > 1;
      render();
    }
    if (el.matches("td [type=checkbox]")) {
      const inputs = Array.from(el.closest("tr").querySelectorAll("[data-field]"));
      if (
        el.checked &&
        inputs.some((x) => x.value) &&
        !ask("保存后将清除这位学生本场成绩，确认缺考吗？")
      ) {
        el.checked = false;
        return;
      }
      inputs.forEach((x) => {
        x.disabled = el.checked;
        refreshVoice(x);
      });
      mark();
    }
  });
document.oninput = (ev) => {
  const el = ev.target;
  if (el.id === "feedback") $("#printed").textContent = el.value;
  if (el.matches("#feedback,[data-field]")) {
    mark();
    refreshVoice(el);
  }
  if (el.id === "find") {
    query = el.value;
    search();
  }
};
document.onpaste = (ev) => {
  const el = ev.target;
  if (!el.dataset.field) return;
  const data = ev.clipboardData.getData("text/plain").replace(/\r/g, "").replace(/\n$/, "");
  if (!/[\n\t]/.test(data)) return;
  ev.preventDefault();
  const rows = all("tr[data-sid]"),
    r = rows.indexOf(el.closest("tr")),
    c = stats.fs.findIndex((f) => f.id === el.dataset.field);
  run(() => {
    const edits = [];
    data.split("\n").forEach((line, i) =>
      line.split("\t").forEach((str, j) => {
        if (!str.trim()) return;
        const f = stats.fs[c + j],
          input = rows[r + i]?.querySelectorAll("[data-field]")[c + j];
        if (!input || input.disabled || !valid(f, Number(str)))
          throw Error(
            "第 " + (i + 1) + " 行第 " + (j + 1) + " 列无效，请核对分值、缺考或粘贴范围。未作修改。",
          );
        edits.push([input, Number(str)]);
      }),
    );
    if (
      edits.some(([i, v]) => i.value !== "" && +i.value !== v) &&
      !ask("覆盖选中范围的已有成绩？空白单元格会保留原分。")
    )
      return;
    edits.forEach(([i, v]) => {
      i.value = v;
      refreshVoice(i);
    });
    mark();
  });
};
document.onkeydown = (ev) => {
  if (ev.target.dataset.field && ev.key === "Enter") {
    ev.preventDefault();
    const inputs = all('input[data-field="' + ev.target.dataset.field + '"]:enabled');
    const next = inputs[inputs.indexOf(ev.target) + (ev.shiftKey ? -1 : 1)];
    next?.focus();
    next?.select();
  }
};
try {
  await setupDisplay();
  base = localStorage.getItem(storageKey);
  db = base ? validate(JSON.parse(base)) : classroom ? { version: 1, exams: [] } : await sample();
  db = withDirectory(db);
  if (!base && !classroom) {
    base = JSON.stringify(db);
    localStorage.setItem(storageKey, base);
  }
  if (page === "person" && db.exams.length) await loadStudent();
  start();
  if (classroom && location.hash.startsWith("#receive="))
    await run(async()=> (await import("./receive.js")).receive({...foundationContext(),base}));
} catch (err) {
  app.textContent = "无法打开本机实验数据，原记录已保留。" + err.message;
}

setupTeaching(app);
