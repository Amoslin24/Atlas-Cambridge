import {t} from "./display.js";
import { readTable, transfer } from "./classfile.js";
import { YLE } from "./rules.js";
import { scopedFields, levels, types, part, classroom, title, findExam, today } from "./model.js";
import { esc, option, opts, button as btn, icon } from "./ui.js";

export function batch({ db, exam, people, show, run, download, update, example = false }) {
  const target = exam || { level: "Flyers", type: "期中考试", set: "", date: today() };
  show(
    `<h2>批量导入</h2>${classroom ? "" : `<p>${esc(exam.set)} · ${exam.level} · ${title(exam)}　<a href="?space=class">导入自己的班级</a></p>`}
 <div class="filebar">${btn("upload", "选择 Excel 或 CSV", "", "plus")}${btn("template", "下载 Excel 模板", "", "download")}
 <input hidden id="book" type="file" accept=".xlsx,.csv,.tsv"></div>
 <div id="pickedFile" hidden><b></b><select aria-label="工作表"></select></div>
 <details id="paste"><summary>从 Excel 粘贴</summary><textarea rows="4" aria-label="粘贴成绩" placeholder="请连同表头一起粘贴，支持只补录某几项。"></textarea>${btn("preview", "预览变更")}</details>
 ${
   classroom
     ? `<form id="destination"><small>下载模板前先选好 SET、级别、日期和考试类型。每张表只填一个级别。</small><div class="pair"><label>SET<input name="set" value="${esc(target.set)}" maxlength="30" required placeholder="如 A4"></label><label>考试级别<select name="level">${opts(levels, target.level)}</select></label></div>
 <div class="pair"><label>考试日期<input name="date" type="date" required value="${target.date}"></label><label>考试类型<select name="type">${opts(types, target.type)}</select></label></div>
 <label id="testKind"><input type="checkbox" name="standard"> 标准练习卷（与普通练习卷分开比较趋势）</label></form>`
     : ""
 }
 <small>每人一行，学号请保留前导零。缺考填「是」并留空分数。</small>
 <div class="line importMode"><select id="mode" aria-label="导入方式"><option value="fill">合并 · 只补空白</option><option value="replace">覆盖 · 更新已有分数</option></select><small>空白保留原分，0 分照录</small></div>
 <div id="changes" aria-live="polite"></div>`,
    "batch",
  );
  const modal = document.querySelector("#modal"),
    $ = (q) => modal.querySelector(q);
  const form = $("#destination"),
    panel = $("#changes"),
    file = $("#book"),
    paste = $("#paste"),
    sheet = $("#pickedFile select"),
    picked = $("#pickedFile"),
    mode = $("#mode");
  const input = (k) => form.elements[k];
  const config = () =>
    form
      ? {
          set: input("set").value.trim(),
          date: input("date").value,
          level: input("level").value,
          type: input("type").value,
          standard: !YLE(input("level").value) && input("standard").checked,
        }
      : exam;
  let table,
    sheets,
    loadId = 0;
  const clear = () => {
    panel.innerHTML = "";
    $(".error")?.remove();
  };
  function preview() {
    clear();
    const dest = config();
    const existing = findExam(db, dest);
    if (form) $("#testKind").hidden = dest.type === "正式考试" || YLE(dest.level) || !!existing;
    if (!table) return;
    if (!dest.set || !dest.date) {
      panel.textContent = "请填写 SET 和考试日期。";
      return;
    }
    const plan = transfer(db, dest, table, mode.value === "replace", classroom);
    const { exam: e, next, changes, skipped, added, ignored, matched, fresh, weighted } = plan;
    const edits = changes.filter((c) => c.before !== "—").length;
    const abs = changes.filter((c) => !c.key).length;
    const confirmNew = added.length && !fresh;
    const review = changes.some((c) => e.notes[c.id]);
    const desc = [
      (fresh ? "新建" : "更新") + " " + e.level + " · " + matched + " 人",
      added.length ? "加入名单 " + added.length + " 人" : "",
      "补分 " + (changes.length - edits - abs) + " 项",
      edits ? "改分 " + edits + " 项" : "",
      abs ? "缺考 " + abs + " 人" : "",
    ].filter(Boolean);
    panel.innerHTML = `<h3>${desc.join("　")}</h3>
 ${skipped ? `<p>已保留 ${skipped} 个不同的原分。要更新这些分数，请选「覆盖」。</p>` : ""}
 ${ignored.length ? `<small>不导入${esc(ignored.join("、"))}。</small>` : ""}
 ${weighted ? "<small>写作按各题合计，口语按 2、2、2、3 加权。</small>" : ""}
 ${added.length ? `<details ${confirmNew ? "open" : ""}><summary>核对名单 · 新档案 ${added.filter((p) => p.newPerson).length} 人</summary><div class="review">${added.map((p) => `<div><span translate="no">${esc([p.name, p.number, p.home].filter(Boolean).join(" · "))}</span>　${p.newPerson ? "新档案" : "已有档案"}</div>`).join("")}</div></details>` : ""}
 ${changes.length ? `<div class="scroll"><table><thead><tr><th>学生</th><th>项目</th><th>原值</th><th>新值</th></tr></thead><tbody>${changes.map((c) => `<tr><td translate="no">${esc(c.name)}</td><td>${c.field}</td><td>${c.before}</td><td>${c.after}</td></tr>`).join("")}</tbody></table></div>` : ""}
 ${confirmNew ? `<p><label><input type="checkbox" id="verified"> 确认将以上 ${added.length} 人加入已有名单</label></p>` : ""}
 ${review ? "<p>已有教师评语会保留，请在保存后复核。</p>" : ""}
 ${changes.length || added.length ? `<button type="button" id="apply" class="primary">${fresh ? "创建考试并保存" : "确认保存"}</button>` : "<p>没有需要保存的变更。</p>"}`;
    if (confirmNew) {
      $("#apply").disabled = true;
      $("#verified").onchange = (ev) => ($("#apply").disabled = !ev.target.checked);
    }
    if ($("#apply")) $("#apply").onclick = () => run(() => update(next, e.id, "group", "已保存到当前浏览器"));
  }
  const load = (rows) => {
    table = null;
    clear();
    table = readTable(rows);
    paste.open = false;
    if (form) {
      for (const [key, value] of Object.entries(table.hint)) if (value) input(key).value = value;
      input("standard").checked = false;
    }
    mode.value = "fill";
    preview();
  };
  function pick(list, name) {
    sheets = list;
    if (!list.length) throw Error("工作簿没有可见的工作表。");
    paste.open = false;
    $("textarea").value = "";
    picked.hidden = false;
    $("#pickedFile b").textContent = name;
    sheet.innerHTML = list.map((s, i) => option(String(i), s.name, "0")).join("");
    sheet.hidden = list.length < 2;
    load(list[0].rows());
  }
  if (form) {
    form.onsubmit = (ev) => ev.preventDefault();
    form.oninput = () => {
      mode.value = "fill";
      run(preview);
    };
    preview();
  }
  sheet.onchange = () =>
    run(() => {
      table = null;
      clear();
      load(sheets[sheet.value].rows());
    });
  mode.onchange = () => run(preview);
  $('[data-act="upload"]').onclick = () => file.click();
  $('[data-act="template"]').onclick = () =>
    run(async () => {
      const dest = config(),
        e = { ...dest, speakingMax: 15, kind: dest.type === "正式考试" ? "official" : "practice" };
      if (form && !form.reportValidity()) return;
      const fs = scopedFields(findExam(db,e)||e);
      const list = findExam(db, e)?.roster || [];
      const rows = [
        ["姓名", "学号", "行政班", ...fs.map((f) => part(e, f) + "（满分 " + f.max + "）"), "缺考"].map(t),
        ...list.map((p) => [p.name, people.get(p.id).number, people.get(p.id).home]),
      ];
      if (!list.length) for (let i = 0; i < 30; i++) rows.push(["", ""]);
      const { writeBook } = await import("./excel.js");
      const caption = [e.set ? "SET【" + e.set + "】" : "", e.level, t(e.type), e.date]
        .filter(Boolean)
        .join(" · ");
      download(
        writeBook(rows, caption),
        (e.set || "Merit") +
          "-" +
          e.level +
          "-" +
          t(e.kind === "practice" ? "原始分" : "正式成绩") +
          "-"+t("模板")+".xlsx",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
    });
  $("textarea").oninput = () => {
    loadId++;
    table = null;
    clear();
    picked.hidden = true;
  };
  $('[data-act="preview"]').onclick = () =>
    run(() => {
      loadId++;
      picked.hidden = true;
      load($("textarea").value);
    });
  file.onchange = () =>
    run(async () => {
      const f = file.files[0];
      if (!f) return;
      file.value = "";
      const id = ++loadId;
      table = null;
      clear();
      picked.hidden = true;
      if (f.size > 4e6) throw Error("文件超过 4 MB，请只保留本场成绩。");
      if (!/\.(xlsx|csv|tsv)$/i.test(f.name)) throw Error("请另存为 .xlsx 或 CSV。");
      const list = /\.xlsx$/i.test(f.name)
        ? (await import("./excel.js")).workbook(await f.arrayBuffer())
        : [
            {
              name: "成绩",
              text: await f.text(),
              rows() {
                return this.text;
              },
            },
          ];
      if (id === loadId && panel.isConnected) pick(list, f.name);
    });
  if (example)
    run(async () => {
      const { writeBook, workbook } = await import("./excel.js");
      if (!panel.isConnected || loadId) return;
      const data = [
        ["姓名", "读写 Part 1", "口语"],
        ["Mia", 9, 11.5],
        ["Leo", 0, 12],
        ["Olivia", "", "13"],
      ];
      pick(workbook(writeBook(data)), "Flyers 补录示例.xlsx");
      mode.value = "replace";
      preview();
    });
}
