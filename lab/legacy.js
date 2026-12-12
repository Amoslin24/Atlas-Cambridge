import { validate, types, levels, norm, findExam, dateSort } from "./model.js";
import { directory, lookup, details } from "./students.js";
import { esc, opts } from "./ui.js";

function check(ok, msg = "不支持这种备份格式，请选择原网站的完整 JSON 成绩备份。") {
  if (!ok) throw Error(msg);
}
const kinds = {
  "Official Exam": "正式考试",
  "Mid-Semester Test": "期中考试",
  Baseline: "基线测试",
  "End-Semester Test": "期末考试",
  "Mock Exam": "模拟考试",
};
const skills = {
  listening: "L",
  readingWriting: "R",
  reading: "R",
  writing: "W",
  speaking: "S",
  useOfEnglish: "U",
};
function workspaceScores(scores) {
  const out = {};
  for (const [key, v] of Object.entries(scores)) {
    if (v == null || key === "yle_paper_parts_2024") continue;
    const m = key.match(/^(r|l|u|w|y24_readingWriting|y24_listening)_p(\d+)$/);
    const id = m
      ? (m[1].startsWith("y24") ? (m[1] === "y24_listening" ? "L" : "R") : m[1].toUpperCase()) + m[2]
      : Object.hasOwn(skills, key) && skills[key];
    check(id && !Object.hasOwn(out, id), "发现未支持或重复的分项 " + key + "，未导入。");
    out[id] = v;
  }
  return out;
}
// Work on a detached copy. Any conflict blocks the complete batch, including profile changes.
export function mergeLegacy(db, file, fallback = "") {
  const cam = file?.format === "cambridge-local",
    data = cam ? file.data : file;
  const records = cam ? data?.attempts : data?.records;
  check(
    data &&
      !data.demo &&
      Array.isArray(data.students) &&
      Array.isArray(data.exams) &&
      Array.isArray(records) &&
      records.length,
  );
  const students = new Map(data.students.map((p) => [p.id, p])),
    exams = new Map(data.exams.map((e) => [e.id, e]));
  check(students.size === data.students.length && exams.size === data.exams.length, "旧档案中存在重复编号。");
  const rows = records
    .map((r) => {
      const e = cam ? r : exams.get(r.examId),
        p = students.get(r.studentId);
      check(
        e &&
          p &&
          ["official", "practice"].includes(e.kind) &&
          typeof e.date === "string" &&
          r.scores?.constructor === Object,
      );
      const level = cam ? { A2: "KET", B1: "PET", B2: "FCE" }[e.exam] || e.exam : e.level;
      const type = e.kind === "official" ? "正式考试" : kinds[e.assessmentType] || e.category || fallback;
      const rawSet = cam ? r.setAtExam : e.set;
      check(levels.includes(level) && rawSet && typeof rawSet === "string", "缺少考试级别或考试时 SET。");
      check(!type || types.includes(type), "未识别考试类型，请核实后再导入。");
      const set = rawSet.trim(),
        absent = cam ? r.status === "absent" : r.absent;
      check(
        cam ? ["recorded", "absent"].includes(r.status) : typeof absent === "boolean",
        "出勤状态不明确。",
      );
      const scores = cam ? workspaceScores(r.scores) : r.scores;
      check(
        absent ? !Object.keys(scores).length : Object.keys(scores).length,
        "有记录缺少分数或缺考标记与成绩冲突。",
      );
      return { p, date: e.date, level, kind: e.kind, type, set, standard: !!e.standard, scores, absent };
    })
    .sort(dateSort);
  if (rows.some((x) => !x.type)) return { needsType: true };
  const next = structuredClone(db),
    people = (next.people ??= {}),
    index = directory(next),
    by = lookup(index.values());
  const oldNumbers = new Set(),
    ids = new Map(),
    owners = new Set(),
    seen = new Set(),
    conflicts = [],
    sets = new Set(),
    dates = new Set();
  let added = 0,
    unchanged = 0,
    filled = 0,
    linked = 0,
    renamed = 0,
    absences = 0,
    fields = 0,
    aliases = 0;
  for (const r of rows) {
    const { p, date, level, kind, type, standard, absent, scores } = r;
    const name = p.name?.trim(),
      number = String((cam ? p.externalStudentId : p.schoolId) ?? "").trim(),
      home = String(p.className ?? "").trim(),
      current = (cam ? p.setName : p.set)?.trim();
    check(name && number && current, "旧档案缺少姓名、学号或 SET，请先核对。");
    let id = ids.get(p.id);
    if (!id) {
      check(!oldNumbers.has(norm(number)), "同一学号对应多个旧档案，请先核对。");
      oldNumbers.add(norm(number));
      let person = by.number(number);
      if (!person) {
        const matches = by.named(name).filter((x) => !x.number);
        if (matches.length) {
          check(
            matches.length === 1 &&
              home &&
              norm(matches[0].home) === norm(home) &&
              norm(matches[0].set) === norm(current),
            "姓名相同但学号、班级或 SET 不明确，请先核对档案。",
          );
          person = matches[0];
          people[person.id] = { ...details(person), number };
          linked++;
        }
      } else if (norm(person.name) !== norm(name)) renamed++;
      id = person?.id || crypto.randomUUID();
      check(!owners.has(id), "旧档案中有重复学号。");
      if (!person)
        people[id] = { name, number, home, set: current, level: levels.includes(p.level) ? p.level : level };
      owners.add(id);
      ids.set(p.id, id);
    }
    const tag = [id, date, type, level].join("|");
    check(!seen.has(tag), "备份内同一学生在本场有重复成绩。");
    seen.add(tag);
    let set = r.set;
    if (norm(set) === "set4" && norm(current) === "a4") {
      set = "A4";
      aliases++;
    }
    const target = { set, date, level, type, kind };
    let e = findExam(next, target);
    if (!e) {
      e = {
        ...target,
        standard,
        id: crypto.randomUUID(),
        speakingMax: 15,
        roster: [],
        scores: {},
        notes: {},
      };
      next.exams.push(e);
    }
    if (!e.roster.some((x) => x.id === id)) e.roster.push({ id, name });
    const old = e.scores[id],
      keys = Object.keys(scores);
    fields += keys.length;
    absences += Number(absent);
    dates.add(date);
    sets.add(set);
    if (
      old &&
      ((old.absent !== absent && (old.absent || Object.keys(old.scores).length)) ||
        keys.some((k) => old.scores[k] != null && old.scores[k] !== scores[k]))
    ) {
      conflicts.push([date, set, level, name].join(" · "));
      continue;
    }
    if (!old) added++;
    else if (keys.every((k) => old.scores[k] === scores[k]) && old.absent === absent) {
      unchanged++;
      continue;
    } else filled++;
    e.scores[id] = { absent, scores: { ...old?.scores, ...scores } };
  }
  const stats = {
    source: cam ? "Cambridge Score Workspace" : "旧版成绩系统",
    students: ids.size,
    records: rows.length,
    fields,
    absences,
    added,
    unchanged,
    filled,
    linked,
    renamed,
    aliases,
    sets: sets.size,
    dates: [...dates],
    conflicts,
  };
  return { ...stats, next: conflicts.length ? null : validate(next) };
}

export function legacyDialog(context) {
  const {db,exam,show,run,update}=context;
  show(
    `<h2>导入或恢复备份</h2><p>选择实验站、Merit 或旧站导出的 JSON。会先预览，再由你确认。</p>
 <input type="file" accept=".json,application/json" aria-label="选择 JSON 备份" id="oldFile">
 <details><summary>粘贴 JSON</summary><textarea rows="3" aria-label="备份内容"></textarea><button id="readOld">预览成绩</button></details>
 <label hidden id="fallback">原备份未注明类型，请确认所有练习卷属于同一类型<select><option value="">选择考试类型</option>${opts(types.slice(0, -1), "")}</select></label>
 <div id="oldPlan" aria-live="polite"></div>`,
    "batch",
  );
  const $ = (q) => document.querySelector("#modal " + q),
    box = $("#oldPlan"),
    picker = $("#oldFile"),
    area = $("textarea"),
    label = $("#fallback"),
    type = $("select");
  let file,
    seq = 0;
  function clear() {
    box.replaceChildren();
    $(".error")?.remove();
  }
  function reset() {
    seq++;
    clear();
    file = null;
    label.hidden = true;
    type.value = "";
  }
  async function preview() {
    clear();
    if (file?.demo || file?.data?.demo) throw Error("这是演示数据。请在实验站的「我的班级」下载备份。");
    if (file?.version === 1 && Array.isArray(file.exams) && !Array.isArray(file.records)) {
      const next=validate(file);
      if(next.exams.some(e=>/^exam\d{3}$/.test(e.id)&&e.roster.some(p=>/^s\d{2}-\d+$/.test(p.id))))
        throw Error("这份备份含演示班级。请从实验站的「我的班级」导出真实成绩。");
      const checkSeq=seq;
      const { restoreScreen } = await import("./foundation.js?v=2");
      if (box.isConnected && seq === checkSeq) await restoreScreen(context,next);
      return;
    }
    const t = mergeLegacy(db, file, type.value);
    area.closest("details").open = false;
    if (t.needsType) {
      label.hidden = false;
      return;
    }
    const { next, added, unchanged, filled, conflicts, linked } = t;
    box.innerHTML = `<h3>${t.source} · ${t.students} 人 · ${t.records} 条记录</h3>
  <small>${esc(t.dates.join("、"))}<br>${t.fields} 个分数 · 缺考 ${t.absences} 人次</small>
  <p>新增 ${added} 条 · 补录 ${filled} 条 · 重复 ${unchanged} 条 · 冲突 ${conflicts.length} 条</p>
  ${linked ? `<small>姓名、行政班与 SET 一致，补齐 ${linked} 个学号。</small>` : ""}
  ${t.renamed ? `<small>${t.renamed} 个学号对应的姓名有差异，保留已有档案姓名。</small>` : ""}
  ${t.aliases ? "<small>当前 A4 的 SET4 记录按 A4 识别。</small>" : ""}`;
    if (!next) {
      box.innerHTML += `<p>请先核对冲突，未写入任何数据。</p>${conflicts
        .slice(0, 8)
        .map((x) => esc(x))
        .join("<br>")}`;
      return;
    }
    if (!added && !filled && !linked) {
      box.innerHTML += "<p>没有需要保存的变更。</p>";
      return;
    }
    box.innerHTML += "<small>仅导入有考试记录的学生。未填备考级别时沿用最近一次考试级别。</small>";
    box.innerHTML += '<button id="mergeOld" class="primary">确认导入成绩</button>';
    $("#mergeOld").onclick = () =>
      run(() => update(next, exam?.id ?? next.exams[0].id, "group", "已导入旧站成绩，原分保留"));
  }
  function read(text) {
    try {
      file = JSON.parse(text.replace(/^\uFEFF/, ""));
    } catch {
      throw Error("请提供完整的 JSON 备份。");
    }
    return preview();
  }
  area.oninput = () => {
    reset();
    picker.value = "";
  };
  $("#readOld").onclick = () =>
    run(() => {
      reset();
      return read(area.value);
    });
  picker.onchange = () =>
    run(async () => {
      reset();
      area.value = "";
      const current = seq,
        f = picker.files[0];
      if (!f) return;
      const text = await f.text();
      if (current === seq && box.isConnected) return read(text);
    });
  type.onchange = () => run(preview);
}
