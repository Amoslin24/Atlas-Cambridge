import { validBands, RULES, YLE, fields, valid, round, avg, calculate } from "./rules.js";
export const levels = Object.keys(RULES);
export const types = ["基线测试", "期中考试", "期末考试", "模拟考试", "正式考试"];
export const official = (e) => e.kind === "official";
export const title = (e) => e.date + " · " + e.type;
export const skillName = (e, id) =>
  ({ R: YLE(e.level) ? "读写" : "阅读", W: "写作", U: "语用", L: "听力", S: "口语" })[id];
export const short = (f) =>
  f.partLabel?.replace("Part ", "P").replace(/Raw score|Weighted total/, "总分") || "成绩";
export const part = (e, f) =>
  skillName(e, f.skill) + (short(f).startsWith("P") ? " " + short(f).replace("P", "Part ") : "");
export const fmt = (n) => (n == null ? "—" : String(round(n)));
export const unit = (e) => (!official(e) ? "%" : YLE(e.level) ? " 盾" : "");
export const dateSort = (a, b) => b.date.localeCompare(a.date);
export const norm = (s) => s.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
export const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });
// Preserve the exact SET spelling of historical records. Never silently combine old duplicates.
export function setName(db, set) {
  const names = [...new Set(db.exams.map((e) => e.set).filter((s) => norm(s) === norm(set)))];
  return names.length === 1 ? names[0] : set.trim();
}
export function findExam(db, target) {
  const matches = db.exams.filter(
    (e) =>
      e.date === target.date &&
      e.type === target.type &&
      e.level === target.level &&
      norm(e.set) === norm(target.set),
  );
  if (matches.length < 2) return matches[0];
  const exact = matches.find((e) => e.set === target.set);
  if (!exact) throw Error("已有多个相似 SET，请按原场次填写完整名称。");
  return exact;
}
const key = (e) => [e.set, e.date, e.type, e.level].join("|");
export const result = (e, p) => calculate(e, e.scores[p.id]);
export const rate = (e, f, n) =>
  n == null ? null : official(e) && !YLE(e.level) ? (100 * (n - f.min)) / (f.max - f.min) : (n * 100) / f.max;
// A sitting can have a smaller entry scope without changing the Cambridge conversion rules.
export const scopedFields = (e) => fields(e).filter((f) => !e.scope || e.scope.includes(f.skill));
export function progressState(e, row, fs = scopedFields(e)) {
  if (row?.absent) return "缺考";
  const n = fs.filter((f) => row?.scores[f.id] != null).length;
  if (!n) return "未录分";
  if (n === fs.length) return "已录齐";
  return e.scope ? "待补录" : "已录分";
}
export function summary(e) {
  const students = e.roster.map((p) => ({ ...p, ...result(e, p), row: e.scores[p.id] }));
  const fs = scopedFields(e).map((f) => {
    const pts = students.flatMap((p) =>
      p.row?.absent || p.row?.scores[f.id] == null ? [] : [p.row.scores[f.id]],
    );
    return { ...f, value: official(e) ? avg(pts) : rate(e, f, avg(pts)), count: pts.length };
  });
  for (const p of students) p.entryState = progressState(e, p.row, fs);
  const active = fs.filter((f) => f.count);
  const single = active.length && active.every((f) => f.skill === active[0].skill) ? active[0].skill : null;
  const label = single ? skillName(e, single) : "综合";
  const value = (p) => (single ? p.skills.find((s) => s.id === single)?.value : p.overall);
  const values = students.map(value).filter((n) => n != null);
  const average = avg(values);
  return { students, fs, active, mean: single ? null : average, label, value, count: values.length, average };
}
// Workspace's logical exam identity and historical SET are independent of filenames.
// One immutable scoring shape per sitting, one row per student. No joins by name.
export function validate(db) {
  const ids = new Set(),
    keys = new Set(),
    attempts = new Set();
  const guard = (ok, msg = "备份内容不完整") => {
    if (!ok) throw Error(msg);
  };
  const label = (x) => typeof x === "string" && x.trim() && x.length <= 100;
  const id = (x) => label(x) && /^[a-zA-Z0-9-]+$/.test(x) && !Object.hasOwn(Object.prototype, x);
  guard(
    db.version === 1 && Array.isArray(db.exams) && (db.exams.length || Object.keys(db.people || {}).length),
  );
  for (const e of db.exams) {
    guard(
      id(e.id) &&
        !ids.has(e.id) &&
        levels.includes(e.level) &&
        types.includes(e.type) &&
        label(e.set) &&
        !e.set.includes("|"),
    );
    guard(
      /^\d{4}-\d\d-\d\d$/.test(e.date) && new Date(e.date).toISOString().slice(0, 10) === e.date,
      "请填写有效考试日期",
    );
    guard(
      e.kind === (e.type === "正式考试" ? "official" : "practice") &&
        typeof e.standard === "boolean" &&
        (!official(e) || !e.standard) &&
        e.speakingMax === 15,
    );
    guard(
      e.speechBands === undefined || (YLE(e.level) && !official(e) && validBands(e.speechBands)),
      "口语分界须从小到大填写，范围为 0.5 至 15，允许半分。",
    );
    guard(!keys.has(key(e)), "这个 SET 已有同日期、同类型、同级别的考试，请直接编辑原场次。");
    ids.add(e.id);
    keys.add(key(e));
    if (e.scope !== undefined)
      guard(
        Array.isArray(e.scope) &&
          e.scope.length &&
          new Set(e.scope).size === e.scope.length &&
          e.scope.every((k) => RULES[e.level].some((s) => s.id === k)),
        "请为每个级别选择有效的测评科目。",
      );
    const roster = new Set(),
      fs = scopedFields(e);
    guard(
      Array.isArray(e.roster) &&
        e.roster.length &&
        e.scores?.constructor === Object &&
        e.notes?.constructor === Object,
    );
    for (const p of e.roster) {
      guard(id(p.id) && label(p.name) && !roster.has(p.id), "名单中有重复学号或姓名为空");

      const k = [p.id, e.date, e.type, e.level].join("|");
      guard(!attempts.has(k), "同一学生不能在不同 SET 重复参加同场考试");
      attempts.add(k);
      roster.add(p.id);
    }
    for (const [sid, r] of Object.entries(e.scores)) {
      guard(roster.has(sid) && typeof r.absent === "boolean" && r.scores?.constructor === Object);
      guard(!r.absent || !Object.keys(r.scores).length, "缺考学生仍有分数");
      for (const [k, v] of Object.entries(r.scores)) {
        const f = fs.find((f) => f.id === k);
        guard(f || !e.scope, "存在测评范围外的分数，请先在编辑考试中保留或增加相应科目。");
        guard(f && v != null && valid(f, v), "成绩超出分值范围，或与本场计分方式不符");
      }
    }
    if (e.checks !== undefined) {
      guard(Array.isArray(e.checks) && !official(e), "课堂复测只能记录在练习卷中。");
      const seen = new Set();
      for (const c of e.checks) {
        const f = fs.find((x) => x.id === c?.part);
        guard(
          f &&
            typeof c.date === "string" &&
            /^\d{4}-\d\d-\d\d$/.test(c.date) &&
            new Date(c.date).toISOString().slice(0, 10) === c.date &&
            c.date >= e.date,
          "复测日期不能早于原考试，请核对日期和分项。",
        );
        const k = c.part + c.date;
        guard(!seen.has(k), "当天已有这项复测，请直接编辑已有记录。");
        seen.add(k);
        guard(c.scores?.constructor === Object, "复测名单无效。");
        for (const [sid, pair] of Object.entries(c.scores)) {
          guard(
            roster.has(sid) &&
              Array.isArray(pair) &&
              pair.length === 2 &&
              pair[0] != null &&
              pair.every((v) => valid(f, v)),
            "请检查复测名单和分值范围。",
          );
        }
        guard(
          Object.values(c.scores).some((pair) => pair[1] != null),
          "请录入至少一位学生的复测分。",
        );
      }
    }
    for (const [sid, n] of Object.entries(e.notes))
      guard(roster.has(sid) && typeof n === "string" && n.length <= 3000);
  }
  if (db.people !== undefined) {
    guard(db.people?.constructor === Object);
    const numbers = new Set();
    for (const [sid, p] of Object.entries(db.people)) {
      guard(
        id(sid) &&
          p?.constructor === Object &&
          Object.keys(p).every((k) => ["name", "number", "home", "set", "level", "inactive"].includes(k)) &&
          (p.inactive === undefined || typeof p.inactive === "boolean") &&
          label(p.name) &&
          label(p.set) &&
          !p.set.includes("|") &&
          levels.includes(p.level) &&
          [p.number, p.home].every((v) => typeof v === "string" && v.length <= 40),
        "档案内容无效，请检查姓名、SET 和学号。",
      );
      if (p.number) {
        const no = norm(p.number);
        guard(no && !numbers.has(no), "该学号已被其他档案使用，请核对。");
        numbers.add(no);
      }
    }
  }
  return db;
}
const params = new URLSearchParams(typeof location === "undefined" ? "" : location.search);
export const classroom = params.get("space") === "class";
export const example = classroom ? null : params.get("example");
export const journey = example === "journey";
export const storageKey = classroom
  ? "atlas-lab-class"
  : ["journey", "reading", "import", "practice"].includes(example)
    ? "atlas-lab-" + example
    : "atlas-lab-1";
const historyKey = storageKey + "-history",
  previousKey = storageKey + "-previous";
// Compress older snapshots together, keeping the immediate undo copy readable by earlier releases.
function pack(stack, zip) {
  const bytes = zip.zipSync({ history: zip.strToU8(JSON.stringify(stack)) }, { level: 3 });
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}
function readStack(zip) {
  const old = localStorage.getItem(previousKey),
    data = localStorage.getItem(historyKey);
  const stack = data
    ? JSON.parse(zip.strFromU8(zip.unzipSync(Uint8Array.from(atob(data), (x) => x.charCodeAt(0))).history))
    : [];
  if (old && (!stack.length || JSON.stringify(stack[0].db) !== old))
    stack.unshift({ time: null, db: JSON.parse(old) });
  return stack.slice(0, 10);
}
export async function snapshots() {
  return readStack(await import("./zip.js"));
}
export async function save(next, base) {
  const zip = base ? await import("./zip.js") : null;
  const write = async () => {
    if (localStorage.getItem(storageKey) !== base)
      throw Error("另一个页面已更新成绩。请保留当前内容，刷新后核对。");
    const content = JSON.stringify(validate(next));
    if (content === base) return base;
    const changes = [];
    const put = (key, value) => {
      const old = localStorage.getItem(key);
      localStorage.setItem(key, value);
      changes.push([key, old]);
    };
    try {
      if (base) {
        const stack = readStack(zip);
        put(historyKey, pack([{ time: Date.now(), db: JSON.parse(base) }, ...stack.slice(0, 9)], zip));
        put(previousKey, base);
      }
      put(storageKey, content);
    } catch (err) {
      for (const [key, old] of changes.reverse()) {
        if (old === null) localStorage.removeItem(key);
        else localStorage.setItem(key, old);
      }
      throw Error("本次未保存，原数据仍在。请先下载备份并检查浏览器可用空间。");
    }
    return content;
  };
  return navigator.locks ? navigator.locks.request(storageKey, write) : write();
}
