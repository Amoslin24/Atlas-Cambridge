import { test } from "node:test";
import assert from "node:assert/strict";
import { directory, currentGroup, withDirectory } from "../students.js";
import { summary, validate, save, snapshots, storageKey } from "../model.js";
import { planRoster, makeSitting } from "../foundation.js";
import { overviewData, overview } from "../overview.js";
import { transfer, readTable } from "../classfile.js";

const head = ["学号", "姓名", "行政班", "SET", "级别", "状态"];
const fixture = () => {
  const rows = Array.from({ length: 24 }, (_, i) => [
    String(i + 1).padStart(4, "0"),
    "Student " + i,
    "401",
    "A2",
    i < 3 ? "Flyers" : i < 19 ? "KET" : "PET",
    "在班",
  ]);
  const { next } = planRoster({ version: 1, exams: [] }, [head, ...rows]);
  const people = [...directory(next).values()];
  const groups = ["Flyers", "KET", "PET"].map((level) => ({
    level,
    ids: people.filter((p) => p.level === level).map((p) => p.id),
    scope: ["R"],
  }));
  const config = { date: "2026-11-04", type: "期中考试", set: "A2" };
  const db = makeSitting(next, config, groups);
  for (const e of db.exams) {
    const fields = summary(e).fs;
    for (const [i, p] of e.roster.entries()) {
      const absent = e.level === "KET" && i < 3;
      e.scores[p.id] = {
        absent,
        scores: absent ? {} : Object.fromEntries(fields.map((f, j) => [f.id, j % 3])),
      };
    }
  }
  return { db: validate(db), next, config, groups };
};
test("A2: 24 at exam, 21 recorded, 3 absent, no invented enrolments or grades after SET changes", () => {
  const { db } = fixture(),
    before = JSON.stringify(db);
  const { next } = planRoster(db, [
    head,
    ["0001", "Student 0", "", "A1", "KET", ""],
    ["0024", "", "", "", "", "离校"],
    ["0100", "New", "402", "A2", "PET", ""],
  ]);
  assert.equal(JSON.stringify(db), before);
  assert.deepEqual(next.exams, db.exams);
  const people = directory(next);
  assert.equal(people.size, 25);
  assert.equal([...people.values()].filter((p) => p.set === "A2" && !p.inactive).length, 23);
  assert(
    !currentGroup(
      [...people.values()].find((p) => p.number === "0024"),
      "A2",
      "PET",
    ),
  );
  const data = overviewData(next.exams);
  assert.deepEqual([data.total, data.graded, data.pending, data.blank, data.absent], [24, 21, 0, 0, 3]);
  assert.deepEqual(
    data.sections.map((s) => s.fs.length),
    [7, 5, 6],
  );
  const html = overview(next.exams, people);
  assert.doesNotMatch(html, /New|本场无记录/);
  const learner = data.sections[2].students[0];
  assert.equal(learner.entryState, "已录齐");
  assert.equal(learner.estimatedOverall, null);
  assert.equal(learner.overall, null);
  assert(learner.skills[0].complete);
});
test("one selected scope protects zero, missing, absence and partially filled fields", () => {
  const { db } = fixture(),
    e = db.exams[2],
    [a, b] = e.roster;
  delete e.scores[a.id].scores.R1;
  delete e.scores[b.id];
  const s = summary(e);
  assert.deepEqual(
    s.students.slice(0, 3).map((p) => p.entryState),
    ["待补录", "未录分", "已录齐"],
  );
  assert.equal(overviewData(db.exams).pending, 1);
  assert.throws(() => validate({ ...db, exams: [{ ...e, scope: ["L"] }] }), /范围/);
  assert.throws(() => validate({ ...db, exams: [{ ...e, scope: [] }] }));
  assert.throws(() => transfer(db, e, readTable("姓名\tL1\n" + a.name + "\t1")), /范围/);
  const fill = transfer(db, e, readTable("姓名\tR1\n" + a.name + "\t0"));
  assert.equal(summary(fill.exam).students[0].entryState, "已录齐");
});
test("refuse mismatched names, duplicate IDs and accidental roster deletions", () => {
  const { db } = fixture();
  for (const rows of [
    [["0001", "Other", "", "A1"]],
    [
      ["0001", "", "", "B1"],
      ["0001", "", "", "B2"],
    ],
    [["0003", "", "", "", "", "不在"]],
    [["", "Learner", "", "A2", "KET"]],
  ]) {
    assert.throws(() => planRoster(db, [head, ...rows]));
  }
  assert.equal(
    planRoster(db, [
      ["学号", "SET"],
      ["0002", "A1"],
    ]).list.length,
    1,
  );
  assert.equal(directory(db).size, 24);
});
test("one sitting is atomic and never changes the recommended level when the exam level differs", () => {
  const { next, config, groups, db } = fixture();
  assert.throws(() => makeSitting(db, config, groups));
  assert.throws(() => makeSitting(next, config, [...groups, { ...groups[0], level: "Movers" }]));
  assert.throws(() => makeSitting(next, config, [...groups, { level: "Starters", ids: [], scope: [] }]));
  const other = makeSitting(next, config, [{ ...groups[0], level: "Movers" }]);
  assert.equal(directory(other).get(groups[0].ids[0]).level, "Flyers");
  assert.equal(next.exams.length, 0);
});
test("old backup and ten automatic recovery points survive save, restore and quota errors", async () => {
  const map = new Map(),
    { db } = fixture();
  globalThis.localStorage = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
  let base = await save(db, null);
  map.set(storageKey + "-previous", base);
  assert.deepEqual((await snapshots())[0].db, db);
  for (let i = 0; i < 12; i++) {
    const next = structuredClone(db),
      e = next.exams[0];
    e.notes[e.roster[0].id] = "反馈 " + i;
    base = await save(next, base);
  }
  const stack = await snapshots();
  assert.equal(stack.length, 10);
  assert.equal(Object.values(stack[9].db.exams[0].notes)[0], "反馈 1");
  const copy = new Map(map);
  localStorage.setItem = (k, v) => {
    if (k === storageKey) throw Error("quota");
    map.set(k, v);
  };
  await assert.rejects(save(db, base), /未保存/);
  assert.deepEqual(map, copy);
  localStorage.setItem = (k, v) => map.set(k, v);
  const restored = await save(stack[9].db, base);
  assert.deepEqual(JSON.parse(restored), stack[9].db);
  assert.deepEqual((await snapshots())[0].db, JSON.parse(base));
});

test("legacy students keep their initial SET even when exam dates are corrected", () => {
  const { db } = fixture(),
    e = db.exams[0];
  const old = { ...e, id: "old", date: "2026-10-12", set: "A4" };
  const legacy = { version: 1, exams: [old, e] },
    next = withDirectory(validate(legacy));
  assert.equal(legacy.people, undefined);
  const changed = validate({ ...next, exams: [{ ...old, date: "2026-12-08" }, e] });
  assert.equal(directory(changed).get(e.roster[0].id).set, "A2");
  assert.deepEqual(withDirectory(changed), changed);
});

test("mixed-level overview renders unrecorded students next to scored students", () => {
  const { db } = fixture(),
    e = db.exams[0];
  delete e.scores[e.roster[0].id];
  assert.match(overview(db.exams, directory(db)), /class="muted"[^>]*>未录分/);
  assert.equal(overviewData(db.exams).blank, 1);
});
