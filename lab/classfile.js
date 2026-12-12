import { fields, valid, YLE } from "./rules.js";
import { levels, types, part, official, validate, norm, findExam, setName } from "./model.js";
import { directory, resolver, lookup, details } from "./students.js";
export function parse(text) {
  const rows = [],
    sep = text.includes("\t") ? "\t" : ",";
  let row = [],
    cell = "",
    quoted = false;
  text = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n") + "\n";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (quoted || !cell) quoted = !quoted;
      else throw Error("引号格式有误，请检查表格");
    } else if (!quoted && (c === sep || c === "\n")) {
      row.push(cell.trim());
      cell = "";
      if (c === "\n") {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else cell += c;
  }
  if (quoted) throw Error("表格中有未闭合的引号");
  return rows;
}

const fail = (m) => {
  throw Error(m);
};
const missing = (s) => (["", "未录入", "未录", "未考核", "—", "-"].includes(s) ? "" : s);
const identity = (s) => ["姓名", "学生姓名", "name", "学号", "studentid", "id"].includes(norm(s));
const unique = (v) => [...new Set(v.filter(Boolean))];
export function readTable(raw) {
  const rows = typeof raw === "string" ? parse(raw) : raw;
  if (rows.length > 3000 || rows.some((r) => r.length > 100)) fail("请限制在 3000 行、100 列以内。");
  const at = rows.findIndex((r) => r.some(identity));
  if (at < 0) fail("未找到姓名或学号列，请选择成绩明细表。");
  const head = rows[at],
    title = rows
      .slice(0, at)
      .map((r) => r.join(" "))
      .join("\n");
  const body = [];
  for (const [i, r] of rows.entries()) {
    if (i <= at || !r.some(Boolean)) continue;
    if (
      r.filter(Boolean).length === 1 &&
      /^(分数保留|全库未|原导入|来源|https?:|范围|缺考者|满分按|核验|读写为|各部分|此表|盾牌值|未独立|注[：:]|说明[：:]|合计|平均|数据来源|历史记录|备注|本表|本次|当前|仅包含|考试时|原始记录)/.test(
        r[0],
      )
    )
      continue;
    if (r.slice(head.length).some(Boolean)) fail("第 " + (i + 1) + " 行有多余的列。");
    if (typeof raw === "string" && r.length !== head.length)
      fail("第 " + (i + 1) + " 行列数不匹配，请检查表头或使用 Excel 文件。");
    body.push({ n: i + 1, cells: head.map((_, j) => r[j] ?? "") });
  }
  if (!body.length) fail("表格中没有学生记录。");
  const col = (pattern) => head.findIndex((h) => pattern.test(norm(h)));
  function meta(re) {
    const i = col(re);
    if (i < 0) return "";
    const vals = unique(body.map((r) => r.cells[i]));
    if (new Set(vals.map(norm)).size > 1) fail(head[i] + " 不一致，请按场次、SET 和级别分开导入。");
    return vals[0] || "";
  }
  const levelText = meta(/^(考试级别|级别|level)$/);
  const level = levelText
    ? levels.find((l) => norm(l) === norm(levelText)) || levelText
    : levels.find((l) => new RegExp("\\b" + l + "\\b", "i").test(title));
  const set =
    meta(/^(考试时set|set)$/) ||
    title.match(/SET【([^】]+)】/)?.[1] ||
    title.match(/(?:^|\n)\s*(?:SET\s*)?([AB]\d{1,2})\b/i)?.[1];
  let date = meta(/^(考试日期|date)$/) || title.match(/\d{4}-\d\d-\d\d/)?.[0];
  if (/^\d{5}$/.test(date)) date = new Date((Number(date) - 25569) * 86400000).toISOString().slice(0, 10);
  date = date?.replace(/^(\d{4}-\d\d-\d\d)[T ]00:00:00$/, "$1");
  const caption = title.trim().split("\n")[0];
  const typeNames = ["Baseline","Midterm","End of semester","Mock exam","Official exam"];
  const type =
    meta(/^考试类型$/) ||
    types[typeNames.findIndex(t=>caption.split(" · ").includes(t))] ||
    types.find((t) => caption.includes(t)) ||
    (caption.includes("期中") ? "期中考试" : "");
  return { head, body, hint: { level, set, date, type }, at };
}
export function transfer(db, config, table, overwrite = false, extend = false) {
  const { head, body, hint } = table;
  for (const [key, label] of Object.entries({
    level: "级别",
    set: "SET",
    date: "考试日期",
    type: "考试类型",
  })) {
    if (hint[key] && norm(hint[key]) !== norm(config[key]))
      fail("表格中的" + label + "是 " + hint[key] + "，请核对导入场次。");
  }
  if (!config.set.trim() || !config.date || !levels.includes(config.level) || !types.includes(config.type))
    fail("请确认 SET、日期、类型与级别。");
  const original = findExam(db, config);
  const exam = original
    ? { ...original, roster: [...original.roster], scores: { ...original.scores } }
    : {
        ...config,
        set: setName(db, config.set),
        id: crypto.randomUUID(),
        kind: config.type === "正式考试" ? "official" : "practice",
        standard: !!config.standard && config.type !== "正式考试",
        speakingMax: 15,
        roster: [],
        scores: {},
        notes: {},
      };
  const fs = fields(exam),
    map = directory(db),
    people = { ...db.people },
    added = [],
    ignored = [],
    rubrics = new Map();
  const off = official(exam),
    yl = YLE(exam.level);
  if (
    !off &&
    head.some((h) => h === "考试时SET") &&
    head.includes("读写") &&
    !head.some((s) => s.includes("Part"))
  )
    fail("该表是单项总成绩，不能当作练习原始分。请先核实计分方式。");
  const columns = head.map((s, j) => {
    const k = norm(s);
    if (!k && body.every((r) => !r.cells[j])) return null;
    if (identity(s)) return ["学号", "studentid", "id"].includes(k) ? "学号" : "姓名";
    if (/^(出勤状态|缺考|考试状态|absent)$/.test(k)) return "缺考";
    if (/^(行政班|班级|class|当前行政班)$/.test(k)) return "行政班";
    if (
      /^(考试时行政班|当前set|考试时set|set|考试日期|date|年级.*|考试级别|级别|level|考试类型|成绩类型|试卷来源|序号)$/.test(
        k,
      )
    )
      return null;
    if (/^(读写合计|读写盾牌估算|合计|总分|备注|得分率|overall)/.test(k)) {
      ignored.push(s);
      return null;
    }
    const code = k.split("(")[0];
    if (!off && exam.level === "KET" && /^(w[12]_[012]|s_[0123])$/.test(code)) {
      const [id, i] = code.toUpperCase().split("_");
      if (!rubrics.has(id)) rubrics.set(id, []);
      const list = rubrics.get(id);
      if (list[i] != null) fail("重复的评分列 " + code);
      list[i] = j;
      return null;
    }
    const pair = k.match(/^(?:读写|reading&writing|r&w)?part(\d+)\/(\d+)$/);
    if (pair && yl && !off) {
      const f = fs.find((f) => f.id === "R" + pair[1]);
      if (!f || f.max !== Number(pair[2])) fail(s + " 的满分与 " + exam.level + " 不匹配。");
      return f.id;
    }
    const key = code.replace(/^reading&writing|^reading/,"阅读").replace(/^writing/,"写作")
      .replace(/^listening/,"听力").replace(/^speaking/,"口语").replace(/^useofenglish/,"语用")
      .replace(/^阅读/,yl?"读写":"阅读").replace(/^([rlu])_p/, "$1");
    const f = fs.find((f) =>
      [f.id, part(exam, f), f.label, part(exam, f).replace("Part ", "P")].some(
        (v) => norm(v).replace("·", "") === key.replace("·", ""),
      ),
    );
    if (f) {
      const max = s.match(/(?:满分|max)\s*(\d+)/i)?.[1];
      if (max && Number(max) !== f.max) fail(s + " 与本场满分不一致。");
      return f.id;
    }
    if (!off && ["听力", "listening"].includes(k) && body.every((r) => !missing(r.cells[j]))) return null;
    fail("无法识别「" + s + "」，请检查考试级别、计分方式或使用本场模板。");
  });
  const keys = columns.filter(Boolean).concat([...rubrics.keys()]);
  if (new Set(keys).size !== keys.length) fail("表头或评分项重复，请核对。");
  const parts = fs.filter((f) => keys.includes(f.id));
  if (!parts.length && !keys.includes("缺考")) fail("未找到本场的成绩列。");
  const ids = new Set(),
    changes = [];
  const resolve = extend && resolver(map, exam.set, exam.level);
  const roster = lookup(
    exam.roster.map((p) => ({ ...p, number: map.get(p.id).number, aliases: [map.get(p.id).name] })),
  );
  let skipped = 0;
  for (const { cells, n } of body) {
    const get = (k) => cells[columns.indexOf(k)] || "";
    const number = get("学号"),
      home = get("行政班"),
      name = get("姓名");
    const err = (m) => fail("第 " + n + " 行 " + (name || number) + "　" + m);
    if (!name && !number) err("缺少姓名和学号。");
    if ([name, number, home].includes("#公式")) err("请将公式粘贴为值。");
    const same = number ? [] : roster.named(name);
    let p = number ? roster.number(number) : same[0];
    if (!p && extend) {
      const current = resolve(name, number, home);
      const { id } = current;
      const newPerson = !map.has(id);
      people[id] = details(current);
      if (newPerson) map.set(id, current);
      p = roster.add({ ...current, aliases: [] });
      const member = { id, name: p.name };
      exam.roster.push(member);
      added.push({ ...member, number: p.number, home: p.home, newPerson });
    }
    if (!p || same.length > 1 || ids.has(p.id)) err("姓名或学号不匹配、重复或重名，请核对名单。");
    const cur = map.get(p.id);
    if (number && name && ![p.name, cur.name].some((x) => norm(x) === norm(name))) err("姓名与学号不匹配。");
    if (!number && home && cur.home && norm(home) !== norm(cur.home)) err("行政班不符，请用学号确认。");
    ids.add(p.id);
    const who = { id: p.id, name: p.name + (cur.number ? " · " + cur.number : "") };
    const status = norm(missing(get("缺考"))),
      absent = ["是", "1", "yes", "缺考"].includes(status);
    if (!absent && !["", "否", "0", "no", "已录入", "出勤", "正常", "到考", "已考"].includes(status))
      err("缺考标记无效。");
    const old = exam.scores[p.id],
      scores = { ...old?.scores };
    let edited = false;
    for (const f of parts) {
      const key = f.id,
        field = part(exam, f),
        cols = rubrics.get(key);
      let v = missing(get(key));
      if (cols) {
        const weights = key === "S" ? [2, 2, 2, 3] : [1, 1, 1];
        const vals = weights.map((_, i) => missing(cells[cols[i]] || ""));
        if (!vals.some(Boolean)) continue;
        if (
          vals.some(
            (x) => !/^\d+(\.\d+)?$/.test(x) || +x > 5 || !Number.isInteger(+x * (key === "S" ? 2 : 1)),
          )
        )
          err(field + " 分项未录齐或超出 0–5 分。");
        v = String(vals.reduce((sum, x, i) => sum + Number(x) * weights[i], 0));
      }
      if (!v) continue;
      if (v === "#公式") err(field + " 请将公式粘贴为值。");
      if (absent) err("已标缺考，不能同时有成绩。");
      if (!/^\d+(\.\d+)?$/.test(v) || !valid(f, +v))
        err(field + "应为 " + f.min + "–" + f.max + " 分，步长 " + f.step + "。");
      const before = scores[key],
        after = +v;
      if (before === after) continue;
      if (before != null && !overwrite) {
        skipped++;
        continue;
      }
      scores[key] = after;
      edited = true;
      changes.push({ ...who, key, field, before: before ?? "—", after });
    }
    if (absent !== !!old?.absent && (edited || status)) {
      if (old?.absent || Object.keys(scores).length) err("出勤有变化，请先在录分表中核实并保存。");
      changes.push({ ...who, field: "缺考", before: "—", after: "是" });
      edited = true;
    }
    if (edited) exam.scores[p.id] = { absent, scores };
  }
  const next = validate({
    ...db,
    people,
    exams: original ? db.exams.map((e) => (e.id === exam.id ? exam : e)) : [exam, ...db.exams],
  });
  return {
    exam,
    next,
    changes,
    skipped,
    added,
    ignored,
    fresh: !original,
    matched: ids.size,
    weighted: rubrics.size > 0,
  };
}
