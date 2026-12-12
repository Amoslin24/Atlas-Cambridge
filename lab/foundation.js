import {ask, t} from "./display.js";
import { RULES, YLE } from "./rules.js";
import { validate, levels, types, norm, setName, findExam, today, skillName, snapshots } from "./model.js";
import { directory, details, lookup, matches } from "./students.js";
import { esc, opts, option, button } from "./ui.js";

const check = (ok, message) => {
  if (!ok) throw Error(message);
};
const columns = ["学号", "姓名", "行政班", "SET", "级别", "状态"];
const row = (p) => [p.number, p.name, p.home, p.set, p.level, p.inactive ? "离校" : "在班"];
const label = (p) => (p.inactive ? "离校" : p.set + " · " + p.level);
const sets = (index) => [...new Set([...index.values()].filter((p) => !p.inactive).map((p) => p.set))].sort();
const $ = (q) => document.querySelector("#modal " + q);
const all = (q) => Array.from(document.querySelectorAll("#modal " + q));
const done = (db, people, list) => ({ next: validate({ ...db, people }), list });
export function planRoster(db, rows, manual = false) {
  const index = directory(db),
    by = lookup(index.values()),
    people = { ...db.people },
    changes = [],
    seen = new Set();
  const [header, ...body] = rows.filter((r) => r.some((v) => String(v).trim()));
  check(header && body.length && body.length <= 3000, "请连同表头和学生信息一起导入。");
  const keys = header.map(
    (h) =>
      ({
        schoolid: "学号", status:"状态",
        studentid: "学号",
        name: "姓名",
        class: "行政班",
        set: "SET",
        当前set: "SET",
        level: "级别",
        考试级别: "级别",
        推荐级别: "级别",
        在班状态: "状态",
      })[norm(h)] || h,
  );
  check(manual || keys.includes("学号"), "批量更新须包含学号列。");
  check(
    keys.some((k) => ["SET", "级别", "状态", "行政班"].includes(k)) &&
      new Set(keys.filter((k) => columns.includes(k))).size ===
        keys.filter((k) => columns.includes(k)).length,
    "请检查表头是否缺少或重复。",
  );
  for (const [i, cells] of body.entries()) {
    const get = (k) => String(cells[keys.indexOf(k)] ?? "").trim();
    const number = get("学号"),
      name = get("姓名"),
      status = ({active:"在班",left:"离校"})[norm(get("状态"))] ?? get("状态"),
      at = "第 " + (i + 2) + " 行";
    check(!cells.includes("#公式"), at + " 请先将公式转换成值。");
    const old = manual ? index.get(cells.at(-1)) : by.number(number);
    check(manual ? old : number, at + " 缺少学号，请使用名单页手动编辑。");
    check(!number || !seen.has(norm(number)), at + " 学号重复。");
    seen.add(norm(number));
    check(!old || !name || norm(old.name) === norm(name), at + " 学号与姓名不一致，请核对。");
    check(old || !by.named(name).length, at + " 已有同名学生，请核对学号或先为原档案补学号。");
    check(["", "在班", "离校"].includes(status), at + " 状态只填写在班或离校。");
    const level = levels.find((l) => norm(l) === norm(get("级别"))) || (!get("级别") && old?.level);
    const set = get("SET") ? setName(db, get("SET")) : old?.set;
    check(level && set && (name || old), at + " 请核对姓名、SET 和级别。");
    check(old || status !== "离校", at + " 找不到要标记离校的档案。");
    const p = {
      name: old?.name || name,
      number: number || old?.number || "",
      home: get("行政班") || old?.home || "",
      set,
      level,
    };
    if (status ? status === "离校" : old?.inactive) p.inactive = true;
    if (old && JSON.stringify(row(old)) === JSON.stringify(row(p))) continue;
    const id = old?.id || crypto.randomUUID();
    people[id] = p;
    changes.push({ old, p });
  }
  return done(db, people, changes);
}
export function rosterManager({ db, exam, people, show, run, download, update }, initial = exam?.set) {
  const choices = sets(people),
    selected = choices.includes(initial) ? initial : "";
  show(
    `<h2>学生名单与 SET</h2><p>只更新当前档案。历史考试的名单、成绩和评语保留。</p>
 <div class="line flexTools"><select aria-label="当前 SET" id="rosterSet">${option("", "所有 SET", selected)}${opts(choices, selected)}${option("|", "已离校", selected)}</select>
 <input id="rosterFind" type="search" placeholder="姓名、学号或行政班" aria-label="查找学生"><small id="found"></small></div>
 <div class="scroll rosterTable"><table><thead><tr>${columns.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody></tbody></table></div>
 <button id="manual">预览调整</button>
 <details id="bulk" ${people.size ? "" : "open"}><summary>新增学生或批量导入名单</summary>
 <p>按学号匹配。仅更新表中的学生，离校须在状态列明确填写。Excel 读取首张可见表。</p>
 <div class="flexTools"><button id="rosterExport">下载名单模板</button><input type="file" aria-label="选择名单" id="rosterFile" accept=".xlsx,.csv,.tsv"></div>
 <textarea rows="4" aria-label="粘贴名单" placeholder="粘贴带表头的 Excel 数据">${columns.map(t).join("\t")}\n</textarea>
 <button id="rosterPreview">预览导入</button></details><div id="rosterDiff" aria-live="polite"></div>`,
    "admin",
  );
  const diff = $("#rosterDiff"),
    body = $("tbody"),
    draft = new Map();
  function draw() {
    const set = $("#rosterSet").value,
      q = $("#rosterFind").value.trim();
    const list = [...people.values()].filter(
      (p) => (set === "|" ? p.inactive : !p.inactive && (!set || p.set === set)) && (!q || matches(p, q)),
    );
    $("#found").textContent = list.length + " 人";
    body.innerHTML = list
      .map((p) => {
        const [no, name, home, group, level, status] = draft.get(p.id) || row(p);
        const field = (c, v, ro = false) =>
          `<input data-student-name="${esc(name)}" aria-label="${esc(name + " " + c)}" value="${esc(v)}" ${ro ? "readonly" : ""}>`;
        return `<tr data-person="${p.id}"><td>${field("学号", no, !!p.number)}</td><td translate="no">${esc(name)}</td><td>${field("行政班", home)}</td><td>${field("SET", group)}</td><td><select data-student-name="${esc(name)}" aria-label="${esc(name)} 级别">${opts(levels, level)}</select></td><td><select data-student-name="${esc(name)}" aria-label="${esc(name)} 状态">${opts(["在班", "离校"], status)}</select></td></tr>`;
      })
      .join("");
  }
  draw();
  $("#rosterSet").onchange = draw;
  $("#rosterFind").oninput = draw;
  body.oninput = (ev) => {
    const tr = ev.target.closest("tr"),
      id = tr.dataset.person;
    const [number, home, set, level, status] = Array.from(tr.querySelectorAll("input,select"), (el) =>
      el.value.trim(),
    );
    draft.set(id, [number, people.get(id).name, home, set, level, status, id]);
    diff.replaceChildren();
    $("#manual").textContent = "预览调整（" + draft.size + "）";
  };
  function preview(rows, manual) {
    diff.replaceChildren();
    check(manual || !draft.size, "请先保存上方名单修改，或关闭后重新打开。");
    const { list, next } = planRoster(db, rows, manual);
    if (!list.length) {
      diff.textContent = "没有需要更新的档案。";
      return;
    }
    diff.innerHTML = `<h3>${list.length} 人有变动 · 新增 ${list.filter((x) => !x.old).length} 人</h3><div class="review">${list
      .map(({ old, p }) => {
        const desc = (q) => [label(q), q.home, q.number].filter(Boolean).join(" · ");
        return `<div><span translate="no">${esc(p.name)}</span>　${old ? esc(desc(old)) : "新增"} → ${esc(desc(p))}</div>`;
      })
      .join("")}</div><button class="primary">确认更新名单</button>`;
    diff.querySelector("button").onclick = () =>
      run(() => update(next, exam?.id, undefined, "已更新 " + list.length + " 份档案，原考试保留"));
    diff.scrollIntoView({ block: "nearest" });
  }
  $("#manual").onclick = () => run(() => preview([columns, ...draft.values()], true));
  const area = $("textarea");
  area.oninput = () => diff.replaceChildren();
  $("#rosterPreview").onclick = () =>
    run(async () => preview((await import("./classfile.js")).parse(area.value), false));
  $("#rosterFile").onchange = (ev) =>
    run(async () => {
      diff.replaceChildren();
      const f = ev.target.files[0];
      if (!f) return;
      ev.target.value = "";
      check(f.size <= 4e6, "名单文件不能超过 4 MB。");
      const data = /\.xlsx$/i.test(f.name)
        ? (await import("./excel.js")).workbook(await f.arrayBuffer())[0]?.rows()
        : (await import("./classfile.js")).parse(await f.text());
      check(data, "没有可读取的名单。");
      if (area.isConnected) {
        area.value = data.map((r) => r.join("\t")).join("\n");
        preview(data, false);
      }
    });
  $("#rosterExport").onclick = () =>
    run(async () => {
      const { writeBook } = await import("./excel.js");
      const list = all("tbody tr").map((tr) => row(people.get(tr.dataset.person)));
      download(
        writeBook([columns.map(t), ...list.map(r=>[...r.slice(0,-1),t(r.at(-1))])]),
        "Merit-SET-" + today() + ".xlsx",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
    });
}

export function scopeBox(level, selected, optional = false) {
  return `<div class="scopeBox">${RULES[level].map((s) => `<label><input type="checkbox" name="scope" value="${s.id}" ${selected?.includes(s.id) || (!optional && !selected) ? "checked" : ""}> ${skillName({ level }, s.id)}</label>`).join("")}</div>`;
}
export function makeSitting(db, config, groups) {
  const people = { ...db.people },
    lookup = directory(db),
    seen = new Set();
  const set = setName(db, config.set),
    off = config.type === "正式考试";
  check(groups.length, "至少选择一个级别。");
  const exams = groups.map(({ level, ids, scope }) => {
    check(ids.length, level + " 未选择学生。");
    check(scope.length, level + " 请至少选一个测评科目。");
    check(!findExam(db, { ...config, set, level }), level + " 已有这场考试，请直接编辑原场次。");
    const roster = ids.map((id) => {
      const p = lookup.get(id);
      check(
        p && !p.inactive && norm(p.set) === norm(set) && !seen.has(id),
        "名单重复或当前分组已变化，请核对。",
      );
      check(
        !db.exams.some(
          (e) => e.date === config.date && e.type === config.type && e.roster.some((x) => x.id === id),
        ),
        "本场已有 " + p.name + " 的考试，请核对。",
      );
      seen.add(id);
      people[id] = details(p);
      return { id, name: p.name };
    });
    return {
      id: crypto.randomUUID(),
      date: config.date,
      set,
      type: config.type,
      kind: off ? "official" : "practice",
      level,
      scope,
      standard: !off && !YLE(level) && !!config.standard,
      speakingMax: 15,
      roster,
      scores: {},
      notes: {},
    };
  });
  return validate({ ...db, people, exams: [...exams, ...db.exams] });
}
export function sittingForm({ db, exam, people, show, run, update }) {
  const choices = sets(people);
  check(choices.length, "请先在学生名单中添加在班学生。");
  show(
    `<form id="sitting"><div class="line"><h2>新建考试</h2>${exam ? button("single", "自选学生建单级别考试", "link") : ""}</div>
 <div class="flexTools"><label>当前 SET<select translate="no" name="group">${opts(choices, exam?.set)}</select></label><label>考试日期<input required type="date" name="day" value="${today()}"></label>
 <label>考试类型<select name="category">${opts(types, "模拟考试")}</select></label></div>
 <div><h3>级别与测评范围</h3><small>按当前名单分组。只勾选本次测评的科目，未测科目不必补录。</small></div>
 <div id="combinations"></div>
 <details><summary id="enrolled"></summary><small>改动只用于这场考试。缺考的学生请保留在名单中，录分时再标记缺考。</small>
 <div class="scroll rosterTable" id="assign"></div></details>
 <label id="stdWrap"><input type="checkbox" name="standard"> KET 及以上采用标准练习卷</label>
 <div class="line"><small id="planned"></small><button class="primary">创建并录分</button></div></form>`,
    "admin",
  );
  const form = $("#sitting"),
    f = form.elements;
  let excluded, selection;
  function readGroups() {
    return all("#combinations fieldset")
      .filter((el) => el.querySelector("legend input").checked)
      .map((el) => ({
        level: el.dataset.level,
        ids: [...selection].filter(([, level]) => level === el.dataset.level).map(([id]) => id),
        scope: Array.from(el.querySelectorAll(".scopeBox input:checked"), (x) => x.value),
      }));
  }
  function describe() {
    const list = readGroups(),
      n = list.reduce((a, x) => a + x.ids.length, 0);
    $("#stdWrap").hidden = f.category.value === "正式考试" || !list.some((x) => !YLE(x.level));
    $("#planned").textContent =
      list.length +
      " 个级别 · " +
      n +
      " 人参加" +
      (n < selection.size ? " · 不参加 " + (selection.size - n) + " 人" : "");
    $("#enrolled").textContent = "核对本场名单及级别（" + selection.size + " 人）";
  }
  function grouped() {
    const previous = new Map(
      all("#combinations fieldset").map((el) => [
        el.dataset.level,
        Array.from(el.querySelectorAll(".scopeBox input:checked"), (x) => x.value),
      ]),
    );
    $("#combinations").innerHTML = levels
      .map((level) => {
        const n = [...selection.values()].filter((x) => x === level).length;
        if (!n) return "";
        return `<fieldset data-level="${level}"><legend><label><input type="checkbox" ${excluded.has(level) ? "" : "checked"}> ${level} · ${n} 人</label></legend>${scopeBox(level, previous.get(level))}</fieldset>`;
      })
      .join("");
    for (const el of all("#combinations fieldset")) el.disabled = excluded.has(el.dataset.level);
    describe();
  }
  function fill() {
    excluded = new Set();
    selection = new Map();
    $("#combinations").replaceChildren();
    const list = [...people.values()].filter((p) => !p.inactive && norm(p.set) === norm(f.group.value));
    $("#assign").innerHTML = list
      .map((p) => {
        selection.set(p.id, p.level);
        return `<label class="line"><span translate="no">${esc(p.name)} <small>${esc(p.number || p.home)}</small></span><select data-id="${p.id}">${opts([...levels, "不参加"], p.level)}</select></label>`;
      })
      .join("");
    grouped();
  }
  f.group.onchange = fill;
  f.category.onchange = describe;
  $("#assign").onchange = (e) => {
    selection.set(e.target.dataset.id, e.target.value);
    grouped();
  };
  $("#combinations").onchange = (e) => {
    const el = e.target.closest("fieldset");
    if (e.target.closest("legend")) {
      el.disabled = !e.target.checked;
      if (el.disabled) excluded.add(el.dataset.level);
      else excluded.delete(el.dataset.level);
    }
    describe();
  };
  fill();
  form.onsubmit = (ev) => {
    ev.preventDefault();
    run(() => {
      const groups = readGroups();
      const next = makeSitting(
        db,
        { date: f.day.value, type: f.category.value, set: f.group.value, standard: f.standard.checked },
        groups,
      );
      return update(
        next,
        next.exams[0].id,
        "entry",
        "已创建 " + groups.length + " 个级别，切换考试级别即可录分",
      );
    });
  };
}
function counts(db) {
  const exams = db.exams,
    rows = exams.flatMap((e) => Object.values(e.scores));
  return [
    directory(db).size,
    new Set(exams.map((e) => [e.set, e.date, e.type].join("|"))).size,
    rows.filter((r) => r.absent || Object.keys(r.scores).length).length,
    rows.reduce((n, r) => n + Object.keys(r.scores).length, 0),
    rows.filter((r) => r.absent).length,
  ];
}
const timestamp = (n) =>
  n ? new Date(n).toLocaleString("zh-CN", { hour12: false, timeZone: "Asia/Shanghai" }) : "上一次保存前";
export async function restoreScreen({ db, show, run, update }, file) {
  const empty = !db.exams.length && !directory(db).size;
  const list = file ? [{ db: file }] : await snapshots();
  check(list.length, "首次修改保存后生成恢复点。");
  show(
    `<h2>${file ? "恢复备份" : "恢复点"}</h2><p>${empty?"请核对人数和分数。确认后会导入到当前浏览器的「我的班级」。":"恢复会替换当前工作区，原数据会先保存为恢复点。浏览器内最多保留最近 10 个版本。"}</p>
 ${file ? "" : `<label>选择保存前的版本<select id="snapshot">${list.map((x, i) => option(String(i), timestamp(x.time) + " · " + (i + 1), "0")).join("")}</select></label>`}
 <div id="compareRestore"></div><button class="primary" id="recover">${empty?"确认导入":"确认恢复此版本"}</button>`,
    "admin",
  );
  const preview = () => {
    const next = validate(list[Number($("#snapshot")?.value || 0)].db),
      a = counts(db),
      b = counts(next);
    $("#compareRestore").innerHTML =
      `<table><thead><tr><th>内容</th><th>当前</th><th>恢复后</th></tr></thead><tbody>${["学生档案", "班级场次", "考试记录", "分项分数", "缺考人次"].map((v, i) => `<tr><th>${v}</th><td>${a[i]}</td><td>${b[i]}</td></tr>`).join("")}</tbody></table>`;
    const groups = new Map();
    for(const e of next.exams){
      if(!groups.has(e.set))groups.set(e.set,new Set());
      for(const p of e.roster)groups.get(e.set).add(p.id);
    }
    if(groups.size) {
      const sets=[...groups].sort(([a],[b])=>a.localeCompare(b)).map(([s,ids])=>esc(s)+" "+ids.size+" 人");
      $("#compareRestore").insertAdjacentHTML("beforeend", "<p>各 SET 历次考试去重人数<br>"+sets.join(" · ")+"</p>");
    }
    const rows = (store) =>
      new Map(
        store.exams.flatMap((e) =>
          Object.entries(e.scores).map(([id, r]) => [[e.id, id].join(":"), JSON.stringify(r)]),
        ),
      );
    const left = rows(db),
      right = rows(next),
      changed = [...new Set([...left.keys(), ...right.keys()])].filter(
        (k) => left.get(k) !== right.get(k),
      ).length;
    const aPeople = directory(db),
      bPeople = directory(next);
    const persons = [...new Set([...aPeople.keys(), ...bPeople.keys()])].filter((id) => {
      const l = aPeople.get(id),
        r = bPeople.get(id);
      return !l || !r || JSON.stringify(row(l)) !== JSON.stringify(row(r));
    }).length;
    $("#compareRestore").insertAdjacentHTML(
      "beforeend",
      `<p>涉及 ${persons} 份档案变动、${changed} 条成绩或出勤记录变动。</p>`,
    );
    $("#recover").onclick = () =>
      run(
        () =>
          (empty || ask("确认用所选版本替换当前工作区？")) &&
          update(next, next.exams[0]?.id, "group", "已恢复所选版本"),
      );
  };
  if ($("#snapshot")) $("#snapshot").onchange = preview;
  preview();
}
