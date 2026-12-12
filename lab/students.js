import { YLE } from "./rules.js";
import { fmt, norm, skillName } from "./model.js";
import { button, icon, score } from "./ui.js";

export const currentGroup = (p, set, level) => !p.inactive && norm(p.set) === norm(set) && p.level === level;
// Roster entries are historical snapshots. Only explicit changes override the latest recorded group.
export function directory(db) {
  const index = new Map();
  for (const e of db.exams.slice().sort((a, b) => b.date.localeCompare(a.date))) {
    for (const { id, name } of e.roster) {
      if (!index.has(id))
        index.set(id, {
          id,
          latest: e.id,
          name,
          set: e.set,
          level: e.level,
          number: "",
          home: "",
          ...db.people?.[id],
          exams: [],
          aliases: new Set(),
        });
      const p = index.get(id);
      p.exams.push(e);
      p.aliases.add(name);
    }
  }
  for (const [id, info] of Object.entries(db.people || {})) {
    if (!index.has(id)) index.set(id, { ...info, id, exams: [], aliases: new Set() });
  }
  return index;
}
export const matches = (p, q) =>
  [p.name, p.number, p.home, ...p.aliases].some((v) => norm(v).includes(norm(q)));
export function editPerson(db, id, info) {
  const { name, set, level, number, home } = info;
  return {
    ...db,
    people: {
      ...db.people,
      [id]: {
        ...db.people?.[id],
        name: name.trim(),
        number: number.trim(),
        home: home.trim(),
        set: set.trim(),
        level,
      },
    },
  };
}
// Index aliases once per import. Historical and current names may identify the same student.
export function lookup(students) {
  const names = new Map(),
    numbers = new Map();
  function add(p) {
    if (p.number) numbers.set(norm(p.number), p);
    for (const key of new Set([p.name, ...p.aliases].map(norm))) {
      if (!names.has(key)) names.set(key, []);
      names.get(key).push(p);
    }
    return p;
  }
  for (const p of students) add(p);
  return { add, number: (n) => numbers.get(norm(n)), named: (n) => names.get(norm(n)) || [] };
}
export const details = ({ name, number, home, set, level, inactive }) => ({
  name,
  number,
  home,
  set,
  level,
  ...(inactive ? { inactive: true } : {}),
});
// Seed only missing legacy profiles before a historical edit can reorder exams.
export function withDirectory(db) {
  const people = { ...db.people };
  for (const [id, p] of directory(db)) {
    if (!Object.hasOwn(people, id)) people[id] = details(p);
  }
  return { ...db, people };
}
export function resolver(index, set, level) {
  const all = lookup(index.values());
  return (name, number, home = "") => {
    const existing = number && all.number(number);
    if (existing) {
      if (name && norm(existing.name) !== norm(name)) throw Error(name + " 的姓名与已有学号不符，请核对。");
      return existing;
    }
    if (!name || /[\t\r\n]/.test(name + number)) throw Error("请填写有效的姓名和学号。");
    const same = all.named(name);
    if (same.length && (!number || same.some((p) => !p.number))) {
      const [p] = same;
      if (!number && same.length === 1 && currentGroup(p, set, level) && norm(p.name) === norm(name))
        return p;
      throw Error(name + " 已有同名档案，请搜索后勾选本人，或先补齐学号。");
    }
    return all.add({ id: crypto.randomUUID(), name, number, home, set, level, aliases: [] });
  };
}
export function rosterFor(index, selected, raw, set, level) {
  const roster = [],
    people = {},
    resolve = resolver(index, set, level),
    numbers = new Map();
  const add = (p) => {
    if (!p || Object.hasOwn(people, p.id)) throw Error("名单中有重复或找不到的档案，请检查勾选和粘贴内容。");
    const key = norm(p.name);
    if (numbers.has(key) && (!numbers.get(key) || !p.number)) throw Error("同名学生请先分别补齐学号。");
    numbers.set(key, p.number);
    people[p.id] = details(p);
    roster.push({ id: p.id, name: p.name });
  };
  for (const id of selected) add(index.get(id));
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const [name, number = "", extra] = line.split("\t").map((s) => s.trim());
    if (!name || extra !== undefined) throw Error("请每行粘贴姓名，可在第二列加学号。");
    add(resolve(name, number));
  }
  if (!roster.length) throw Error("请至少选择或添加一位学生。");
  return { roster, people };
}
export function brief(e, c) {
  const done = c.skills.filter((s) => s.complete);
  if (done.length === 1) {
    const s = done[0];
    const label = skillName(e, s.id) + " ";
    if (!YLE(e.level))
      return label + (s.limit ?? (s.est != null ? "约 " + fmt(s.est) : fmt(s.value))) + " Scale";
    return label + score(e, s.value) + (s.est != null ? " · 约 " + s.est + " 盾" : "");
  }
  if (done.length) return done.length + " 科有成绩";
  return c.status === "Partial" ? "已录部分题目" : "未录分";
}
// Selection uses ids, even when two students have identical names.
export const picker = `<fieldset class="picker"><legend>本次学生名单</legend>
 <label class="search">${icon("search")}<input type="search" id="pick" aria-label="搜索全部档案" placeholder="跨 SET 搜索姓名或学号"></label>
 <div class="choices"></div><div class="line"><small id="picked"></small>${button("unpick", "取消全选", "link")}</div>
 <label>新增或粘贴名单<textarea name="roster" rows="2" placeholder="每行一个姓名，第二列可填学号。粘贴完整名单前请先取消全选。"></textarea></label></fieldset>`;

// Manual reconciliation is the only operation that changes an existing identity.
// Preserve snapshots, raw grades, comments and exam ids, and reject collisions.
export function linkRecords(db, keep, other) {
  if (!keep || !other || keep.id === other.id) throw Error("请选择另一份档案。");
  if (keep.number && other.number && norm(keep.number) !== norm(other.number))
    throw Error("两份档案的学号不同，无法关联。");
  const people = { ...db.people };
  delete people[other.id];
  const rekey = (map) => {
    if (!Object.hasOwn(map, other.id)) return map;
    if (Object.hasOwn(map, keep.id)) throw Error("两份档案有重叠记录，已停止。");
    const next = { ...map, [keep.id]: map[other.id] };
    delete next[other.id];
    return next;
  };
  const exams = db.exams.map((e) => {
    if (!e.roster.some((p) => p.id === other.id)) return e;
    if (e.roster.some((p) => p.id === keep.id)) throw Error("两位学生在同一张成绩表中，不能关联。");
    return {
      ...e,
      roster: e.roster.map((p) => (p.id === other.id ? { ...p, id: keep.id } : p)),
      scores: rekey(e.scores),
      notes: rekey(e.notes),
      ...(e.checks ? { checks: e.checks.map((c) => ({ ...c, scores: rekey(c.scores) })) } : {}),
    };
  });
  return editPerson({ ...db, people, exams }, keep.id, {
    ...keep,
    number: keep.number || other.number,
    home: keep.home || other.home,
  });
}
