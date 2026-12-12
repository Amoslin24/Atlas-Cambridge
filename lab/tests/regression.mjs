import { readTable, transfer } from "../classfile.js";
import { sample } from "../demo.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { summary, save, validate, storageKey, levels, fmt } from "../model.js";
import { comparable, calculate } from "../rules.js";
import { bars } from "../ui.js";
import { profile } from "../profile.js";
const db = sample(),
  fly = db.exams[4],
  first = fly.roster[0],
  row = fly.scores[first.id];
for (const level of levels)
  test(level + " practice and official results", () => {
    for (const e of db.exams.filter((x) => x.level === level)) {
      const stats = summary(e);
      assert(stats.students[0].complete);
      assert(!profile(e, stats.students[0], stats, db.exams, "all").match(/NaN|undefined|Infinity/));
      const heights = Array.from(bars(e, stats.fs, stats.fs[0]).matchAll(/height:([\d.]+)%/g), (m) =>
        Number(m[1]),
      );
      assert.equal(heights.length, stats.fs.length);
      assert(heights.every((x) => x >= 0 && x <= 100));
      if (e.kind === "practice")
        assert.deepEqual(
          heights,
          stats.fs.map((f) => f.value),
        );
    }
  });
test("one decimal display and overall Scale", () => {
  const p = summary(db.exams[19]).students[0];
  assert.equal(p.estimatedOverall, 126);
  assert.deepEqual(
    p.skills.map((s) => fmt(s.est)),
    ["117.1", "127.5", "126.7", "130.7"],
  );
});
test("complete YLE skills use classroom estimates on both practice formats", () => {
  assert.deepEqual(
    calculate(fly, row).skills.map((s) => s.est),
    [3, 3, 3],
  );
  assert.deepEqual(
    calculate({ ...fly, standard: false }, row).skills.map((s) => s.est),
    [3, 3, 3],
  );
  assert.equal(summary(db.exams[0]).students[0].overall, 12);
});
test("blank, absent and zero remain distinct", () => {
  const e = {
    ...fly,
    scores: {
      [first.id]: { scores: { R1: 0 }, absent: false },
      [fly.roster[1].id]: { absent: true, scores: {} },
    },
  };
  const a = summary(e);
  assert.equal(a.fs[0].value, 0);
  assert.equal(a.fs[1].value, null);
  assert.equal(a.fs[0].count, 1);
  assert.equal(a.students[0].overall, null);
  assert.equal(a.mean, null);
});
test("exclude incompatible history", () => {
  for (const e of [db.exams[0], db.exams[9], { ...fly, standard: false }]) assert(!comparable(e, fly));
  assert(comparable(db.exams[3], fly));
});
for (const [label, change] of Object.entries({
  "same sitting": (e) => (e.id = "copy"),
  "cross SET duplication": (e) => {
    e.id = "copy";
    e.set = "A3";
  },
  "wrong shape": (e) => (e.scores[first.id].scores.X = 5),
  "over max": (e) => (e.scores[first.id].scores.R1 = 11),
  "wrong step": (e) => (e.scores[first.id].scores.R1 = 1.3),
  "absent with scores": (e) => (e.scores[first.id].absent = true),
  "incompatible mode": (e) => (e.kind = "official"),
  "duplicate student": (e) => e.roster.push(first),
}))
  test("reject " + label, () => {
    const e = structuredClone(fly);
    change(e);
    assert.throws(() => validate({ version: 1, exams: e.id === "copy" ? [fly, e] : [e] }));
  });
test("stale writes blocked and previous data intact", async () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const saved = await save(db, null);
  await assert.rejects(save(db, null));
  const next = await save({ version: 1, exams: [fly] }, saved);
  assert.equal(store.get(storageKey + "-previous"), saved);
  assert.equal(store.get(storageKey), next);
});
const planImport = (exam, text, overwrite = false, people = {}) =>
  transfer({ version: 1, exams: [exam], people }, exam, readTable(text), overwrite);
import { spoken, validBands } from "../rules.js";
for (const level of ["Starters", "Movers", "Flyers"])
  test(level + " speaking and total shields", () => {
    const e = db.exams.find((x) => x.level === level && x.date === fly.date);
    assert.deepEqual(
      [0, 4, 4.5, 7, 7.5, 9, 10.5, 13, 13.5, 15].map((n) => spoken(e, n)),
      [1, 1, 2, 2, 3, 3, 4, 4, 5, 5],
    );
    for (const n of [null, "", undefined, NaN, -1, 5.6, 16]) assert.equal(spoken(e, n), null);
    const p = summary(e).students[0],
      t = p.skills.reduce((a, s) => a + s.est, 0);
    assert.equal(p.estimatedOverall, t);
    for (const report of [true, false]) {
      const html = profile(e, p, summary(e), db.exams, "all", report);
      assert.equal(html.match(/class="shields"/g).length, 3);
      assert(html.includes(t + " / 15"));
    }
    const partial = structuredClone(e.scores[p.id]);
    delete partial.scores.S;
    assert.equal(calculate(e, partial).estimatedOverall, null);
    assert.equal(calculate(e, partial).skills.at(-1).est, null);
  });
test("custom boundaries stay in this exam", () => {
  const mod = { ...fly, speechBands: [3, 6, 9, 12] };
  assert.equal(spoken(mod, 9), 4);
  assert.equal(spoken(fly, 9), 3);
  assert.equal(spoken(db.exams[0], 4), null);
  assert.equal(spoken({ ...mod, standard: false }, 9), 4);
  assert.equal(calculate(mod, row).estimatedOverall, 10);
  for (const a of [
    [0, 7, 10, 12],
    [6, 6, 7, 8],
    [1, 2, 3],
    [3, 4, 5, 16],
    [1, 2, 3, 4.3],
  ])
    assert(!validBands(a));
  assert.throws(() => validate({ version: 1, exams: [{ ...mod, speechBands: [12, 3, 4, 5] }] }));
});
test("batch matches names not positions, fills blanks and preserves zeros", () => {
  const text = "姓名\t口语\t读写 Part 1\nLeo\t13.5\t\nMia\t0\t8";
  const plan = planImport(fly, text);
  assert.equal(plan.changes.length, 0);
  assert.equal(plan.skipped, 2);
  const changes = planImport(fly, text, true).changes;
  assert.deepEqual(
    changes.map((c) => [c.id, c.after]),
    [
      [fly.roster[1].id, 13.5],
      [first.id, 0],
    ],
  );
  assert.equal(row.scores.S, 9);
  const csv = '\uFEFF"口语","姓名"\r\n"11.5","Mia"\r\n';
  assert.equal(planImport({ ...fly, scores: {} }, csv).changes[0].after, 11.5);
});
for (const [label, text] of Object.entries({
  "repeated name": "姓名,口语\nMia,9\nmia,12",
  unknown: "姓名,口语\nMissing,10",
  "over max": "姓名,口语\nMia,10\nLeo,16",
  absence: "姓名,口语\nOscar,12",
  "invalid field": "姓名,口语,口语\nMia,9,9",
  "bad step": "姓名,口语\nMia,9.8",
  "mixed attendance": "姓名,口语,缺考\nMia,9,是",
}))
  test("reject entire import on " + label, () => assert.throws(() => planImport(fly, text, true)));
import { directory, editPerson, rosterFor, currentGroup, linkRecords, matches } from "../students.js";
const index = directory(db),
  person = index.get("s10-0"),
  old = index.get("s00-0");
test("semester boundaries are local calendar dates", () => {
  assert.equal(semester("2027-01-31"), semester("2026-09-01"));
  assert.equal(semester("2027-02-01"), semester("2027-08-31"));
  assert.notEqual(semester("2026-08-31"), semester("2026-09-01"));
});
test("older workspaces keep separate identities and notes without a registry", () => {
  const legacy = { version: 1, exams: db.exams.slice(0, 45) };
  const before = JSON.stringify(legacy);
  const map = directory(validate(legacy));
  assert.equal(map.size, 84);
  assert.equal(map.get(first.id).exams.length, 5);
  assert.equal(JSON.stringify(legacy), before);
});
test("history spans levels without averaging units", () => {
  const current = person.exams[0];
  const html = timeline(person, current);
  assert.match(html, /A4/);
  assert.match(html, /KET/);
  assert.match(html, /Flyers/);
  assert.match(html, /126 Scale/);
  assert.match(html, /12 盾/);
  assert.match(html, /81[.]8%<small>各科平均得分率/);
  assert.equal(person.exams.length, 7);
  const past = timeline(person, current, semester("2026-04-22"));
  assert(!past.includes("2026-12-08"));
  assert(past.includes("2026-04-22"));
  assert(!comparable(current, person.exams.at(-1)));
});
test("transfer changes defaults, not the exam roster or the original record", () => {
  const before = JSON.stringify(db.exams);
  const next = validate(
    editPerson(db, person.id, { ...person, set: "B2", level: "PET", home: "408", name: "Noah Zhang" }),
  );
  const changed = directory(JSON.parse(JSON.stringify(next))).get(person.id);
  assert(matches(changed, "Y4-001"));
  assert(matches(changed, "408"));
  assert(matches(changed, "Zhang"));
  assert(currentGroup(changed, "B2", "PET"));
  assert(!currentGroup(changed, "A2", "KET"));
  assert.equal(JSON.stringify(next.exams), before);
  const r = rosterFor(directory(next), [changed.id], "", "B2", "PET");
  assert.equal(r.roster[0].id, person.id);
  assert.equal(r.roster[0].name, "Noah Zhang");
});
test("school number and name checks avoid duplicate students", () => {
  assert.throws(() => validate(editPerson(db, old.id, { ...old, number: "y4-001" })));
  assert.throws(() => rosterFor(index, [], "Noah", "B1", "KET"));
  assert.throws(() => rosterFor(index, [], "Wrong\tY4-001", "A2", "KET"));
  assert.equal(rosterFor(index, [], "Noah\tY4-001", "B2", "PET").roster[0].id, person.id);
  assert.throws(() => rosterFor(index, [person.id], "Noah\tY4-001", "A2", "KET"));
  assert.throws(() => rosterFor(index, [], "Test1\t006\nTest2\t006", "A2", "KET"));
});
test("same name with distinct school numbers is importable only by explicit identity", () => {
  const added = rosterFor(index, [], "Teststudent\t005\nTeststudent\t006", "A4", "Flyers");
  const e = { ...fly, roster: added.roster, scores: {} };
  const map = added.people;
  assert.throws(() => planImport(e, "姓名,口语\nTeststudent,12", false, map));
  assert.equal(planImport(e, "学号,口语\n006,12", false, map).changes[0].id, e.roster[1].id);
  assert.throws(() => planImport(e, "姓名,学号,口语\nOther,006,12", false, map));
});
test("manual archive link preserves exam ids, grade values, feedback and rollback source", () => {
  const origin = {
    ...fly,
    id: "earlier",
    date: "2025-08-30",
    roster: [{ id: "former", name: "Former" }],
    scores: { former: row },
    notes: { former: "note" },
  };
  const source = { ...db, exams: [...db.exams, origin] },
    before = JSON.stringify(source);
  const next = validate(linkRecords(source, person, directory(source).get("former")));
  assert.equal(JSON.stringify(source), before);
  assert.equal(next.exams.at(-1).id, "earlier");
  assert.deepEqual(next.exams.at(-1).scores[person.id], row);
  assert.equal(next.exams.at(-1).notes[person.id], "note");
  assert.equal(next.exams.at(-1).roster[0].name, "Former");
  assert.equal(directory(next).get(person.id).exams.length, 8);
  assert(!directory(next).has("former"));
});
test("reject link with two different numbers or overlapping exam rows", () => {
  assert.throws(() => linkRecords(db, person, index.get("s10-1")), /学号/);
  assert.throws(() => linkRecords(db, old, index.get("s00-1")), /同一张/);
  assert.throws(() => validate(linkRecords(db, person, index.get("s21-0"))), /其他|同一学生/);
});

import { fields } from "../rules.js";
import { part } from "../model.js";
const blank = { version: 1, exams: [] },
  config = { set: "A4", date: "2026-11-03", level: "Flyers", type: "期中考试", standard: false };
const startImport = (txt, cfg = config) => transfer(blank, cfg, readTable(txt), false, true);
const school =
  "A4 期中成绩 · Flyers\n考试日期 2026-11-03\n姓名\t学号\t行政班\tPart 1 / 10\t读写合计 / 48\t听力\t口语\t考试状态\nDemo\t001\t401\t0\t10\t未录入\t未录入\t已录入\nAway\t002\t402\t\t\t\t\t缺考";
test("school report with a title and missing skills, zero and absence", () => {
  const t = readTable(school);
  assert.deepEqual(t.hint, { date: config.date, set: config.set, level: config.level, type: config.type });
  const { exam, next, changes } = startImport(school);
  const id = exam.roster[0].id;
  assert.equal(next.people[id].number, "001");
  assert.equal(next.people[id].home, "401");
  assert.equal(changes.length, 2);
  assert.equal(exam.scores[exam.roster[1].id].absent, true);
  assert.deepEqual(exam.scores[id].scores, { R1: 0 });
  assert.equal(calculate(exam, exam.scores[id]).overall, null);
  assert.equal(transfer(next, config, t, false, true).changes.length, 0);
});
test("import can append an exam, update existing scores and preserve blank cells and notes", () => {
  const { exam, next } = startImport(school),
    id = exam.roster[0].id;
  exam.notes[id] = "Note";
  const patch = readTable("学号,R1,口语\n001,3,10.5");
  const merged = transfer(next, config, patch, false, true);
  assert.equal(merged.skipped, 1);
  assert.deepEqual(merged.exam.scores[id].scores, { R1: 0, S: 10.5 });
  const changed = transfer(merged.next, config, readTable("姓名,R1,口语\nDemo,3,"), true, true);
  assert.equal(changed.next.exams.length, 1);
  assert.deepEqual(changed.exam.scores[id].scores, { R1: 3, S: 10.5 });
  assert.equal(changed.exam.notes[id], "Note");
  assert.equal(exam.scores[id].scores.R1, 0);
  const another = transfer(
    next,
    { ...config, date: "2026-12-01" },
    readTable("姓名,学号,R1\nDemo,001,1"),
    false,
    true,
  );
  assert.equal(another.next.exams.length, 2);
  assert.equal(another.exam.roster[0].id, id);
});
test("invalid school sheets cannot create a partial import", () => {
  for (const s of [
    "姓名,口语\nA,0\nB,16",
    "姓名,学号,R1\nA,001,2\nB,001,3",
    "姓名,Part 1 / 5\nA,1",
    "姓名,口语\nA,#公式",
    "姓名,R1,口语\nA,1",
    "姓名,考试日期,口语\nA,2026-03-01,2",
    "姓名,SET,R1\nA,A4,1\nB,B1,1",
    "姓名,缺考,R1\nA,是,0",
    "姓名,读写合计 / 48\nA,30",
  ])
    assert.throws(() => startImport(s));
  assert.equal(blank.exams.length, 0);
});
test("KET rubric scores aggregate only if each criterion is available", () => {
  const ket = { ...config, level: "KET" };
  const header = "姓名,r_p1,w1_0,w1_1,w1_2,s_0,s_1,s_2,s_3\n";
  const x = startImport(header + "A,3,3,4,5,4,4.5,3,3.5", ket);
  assert.deepEqual(x.exam.scores[x.exam.roster[0].id].scores, { R1: 3, W1: 12, S: 33.5 });
  assert.throws(() => startImport(header + "A,3,3,4,,4,4.5,3,3.5", ket));
});
for (const level of levels)
  for (const type of ["期中考试", "正式考试"])
    test(level + " " + type + " template maps every column", () => {
      const cfg = {
        ...config,
        level,
        type,
        kind: type === "正式考试" ? "official" : "practice",
        speakingMax: 15,
      };
      const fs = fields(cfg);
      const t = [
        ["SET【A4】 · " + level + " · " + type + " · 2026-11-03"],
        ["姓名", "学号", "行政班", ...fs.map((f) => part(cfg, f)), "缺考"],
        ["Test", "0001", "401", ...fs.map((f) => String(f.max))],
      ];
      const x = startImport(t, cfg);
      assert.equal(x.changes.length, fs.length);
      assert.equal(calculate(x.exam, x.exam.scores[x.exam.roster[0].id]).complete, true);
    });

import { resultText, timeline, semester } from "../profile.js";
const reading = sample(true),
  mid = reading.exams.find((e) => e.level === "Flyers" && e.date === "2026-11-03");
test("reading average uses complete skills and real zeros only", () => {
  const e = structuredClone(mid);
  e.scores[e.roster[1].id] = { scores: { R1: 0 }, absent: false };
  const a = summary(e);
  assert.equal(a.count, 12);
  assert.equal(a.label, "读写");
  assert.equal(a.active.length, 7);
  assert.equal(a.fs[0].count, 13);
  assert.equal(a.fs[1].count, 12);
  assert.equal(a.mean, null);
  assert.equal(a.value(a.students[0]), 75);
  assert.equal(a.value(a.students[1]), null);
  const points = a.students
    .slice(0, 13)
    .filter((_, i) => i !== 1)
    .map((s) => Object.values(s.row.scores).reduce((n, v) => n + v, 0));
  assert.equal(fmt(a.average), fmt((points.reduce((n, v) => n + v, 0) * 100) / (48 * 12)));
  assert.equal(resultText(e, e.roster[0].id), "读写 75% · 约 4 盾");
});
test("blank, absent and incomplete individuals never get an overall or skill estimate", () => {
  const a = summary({ ...mid, scores: { [first.id]: { absent: false, scores: { R1: 0 } } } });
  assert.equal(a.average, null);
  assert.equal(a.active.length, 1);
  const html = profile(
    { ...mid, scores: { [first.id]: { absent: false, scores: { R1: 0 } } } },
    a.students[0],
    a,
    [],
    "all",
    true,
  );
  assert.match(html, /0\/10/);
  assert.doesNotMatch(html, /class="shields"|总盾|未录齐|NaN|Infinity|undefined/);
  const b = summary(mid);
  assert.match(profile(mid, b.students.at(-1), b, reading.exams, "all"), /本场缺考/);
  assert.match(profile(mid, a.students[1], a, [], "all"), /还没有录入成绩/);
});
test("reading-only profile and report show seven parts and compatible growth", () => {
  const a = summary(mid),
    p = a.students[0];
  for (const report of [false, true]) {
    const html = profile(
      mid,
      p,
      a,
      [
        ...reading.exams,
        { ...mid, id: "later", date: "2027-01-01" },
        { ...mid, id: "other", date: "2026-10-14", standard: false },
      ],
      "all",
      report,
    );
    assert.match(html, /36 \/ 48/);
    assert.match(html, /4 \/ 5/);
    assert.match(html, /64.6%/);
    assert.match(html, /读写得分率趋势/);
    assert.equal(html.match(report ? /class="taskLine"/g : /class="compareRow"/g).length, 7);
    if (report) assert.doesNotMatch(html, /班均|班级平均/);
    else assert.match(html, /班均/);
    assert.equal(html.match(/<circle/g).length, 3);
    assert.doesNotMatch(html, /听力|口语|未录齐|总盾|NaN|Infinity|undefined/);
  }
  const plain = { ...mid, standard: false },
    b = summary(plain);
  const plainHtml = profile(plain, b.students[0], b, [plain], "all", true);
  assert.doesNotMatch(plainHtml, /class="trend"|总盾|录齐/);
  assert.match(plainHtml, /class="shields"/);
  assert.match(plainHtml, /课堂估算/);
  assert.match(plainHtml, /75%/);
});
test("official partial results retain their unit and never become an estimated total", () => {
  const e = { ...db.exams[0], scores: { [first.id]: { scores: { R: 4 }, absent: false } } };
  const a = summary(e);
  assert.equal(a.mean, null);
  assert.equal(a.average, 4);
  const html = profile(e, a.students[0], a, [e], "all", true);
  assert.match(html, /4 盾/);
  assert.doesNotMatch(html, /估算|总盾牌|得分率/);
});
test("mixed skill coverage never combines different student populations", () => {
  const e = structuredClone(mid);
  e.scores[e.roster[0].id].scores.S = 9;
  const a = summary(e);
  assert.equal(a.count, 0);
  assert.equal(a.mean, null);
  assert.equal(a.average, null);
  assert.equal(a.active.length, 8);
  assert.equal(a.active.at(-1).count, 1);
  const html = profile(e, a.students[0], a, [e], "all", false);
  assert.match(html, /读写/);
  assert.match(html, /口语/);
  assert.doesNotMatch(html, /听力|总盾牌/);
});

import { practiceGroups } from "../ui.js";
import { followUps, paired, record } from "../practice.js";
const example15 = sample(true, true);
const baseline15 = example15.exams.find((e) => e.checks);
const group15 = practiceGroups(baseline15, summary(baseline15))[0];
const check15 = baseline15.checks[0];
test("practice priority is based on headcount, then mean; a boundary score is excluded", () => {
  const e = structuredClone(mid);
  for (const [i, p] of e.roster.entries())
    e.scores[p.id] = {
      scores: i === 0 ? { R1: 0, R2: 2, R4: 4 } : i === 1 ? { R1: 6, R2: 2, R4: 3 } : {},
      absent: i === 2,
    };
  const list = practiceGroups(e, summary(e));
  assert.deepEqual(
    list.map((g) => g.f.id),
    ["R4", "R2", "R1"],
  );
  assert.equal(list[2].members.length, 1);
  assert.equal(list[2].members[0].id, e.roster[0].id);
});
test("paired result keeps raw zero and excludes missing follow-ups from both means", () => {
  assert.deepEqual(paired(mid, group15.f, { student1: [4, 0], student2: [0, 6], student3: [3, null] }), {
    n: 2,
    missing: 1,
    before: 20,
    after: 30,
    up: 1,
    low: 1,
  });
  const a = paired(baseline15, group15.f, check15.scores);
  assert.equal(group15.members.length, 11);
  assert.deepEqual([a.n, a.up, a.low, a.missing, fmt(a.before), fmt(a.after)], [9, 7, 3, 2, "37.8", "56.7"]);
});
test("saving multiple checks and correcting one leaves original scores and the earlier check unchanged", () => {
  const e = record(baseline15, null, { ...check15, date: "2026-11-11" });
  const next = record(e, e.checks[1], { ...check15, date: "2026-11-12" });
  assert.equal(next.checks.length, 2);
  assert.equal(next.checks[0], check15);
  assert.equal(e.checks[1].date, "2026-11-11");
  assert.equal(next.scores, baseline15.scores);
  const cloned = validate(JSON.parse(JSON.stringify({ version: 1, exams: [next] })));
  assert.deepEqual(cloned.exams[0].checks, next.checks);
});
test("history pairs only the same ids with a compatible later paper after a SET move", () => {
  const [a, b] = group15.members;
  const other = {
    ...mid,
    date: "2026-12-03",
    set: "B1",
    scores: {
      [a.id]: { absent: false, scores: { R4: 0 } },
      [b.id]: { absent: true, scores: {} },
      unrelated: { absent: false, scores: { R4: 10 } },
    },
  };
  const list = followUps(
    [
      mid,
      other,
      { ...other, standard: false },
      { ...other, level: "Movers" },
      { ...other, date: "2026-10-01" },
      { ...other, scores: {} },
    ],
    mid,
    group15.f,
    group15.members,
  );
  assert.equal(list.length, 1);
  assert.equal(list[0].scores[a.id][1], 0);
  assert.equal(list[0].scores[b.id][1], null);
  assert.equal(paired(mid, group15.f, list[0].scores).n, 1);
});
test("official score comparison retains shields and cannot be edited as classroom data", () => {
  const e = db.exams[0],
    f = fields(e)[0];
  const x = paired(e, f, { a: [1, 3], b: [2, 4] });
  assert.equal(x.before, 1.5);
  assert.equal(x.after, 3.5);
  assert.equal(x.low, 0);
  assert.throws(() => validate({ version: 1, exams: [{ ...e, checks: [check15] }] }));
});
test("invalid saved checks are rejected without altering the source", () => {
  for (const patch of [
    { date: "2025-11-11" },
    { date: "2026-11-31" },
    { part: "other" },
    { scores: { unknown: [1, 3] } },
    { scores: { [first.id]: [null, 3] } },
    { scores: { [first.id]: [0, 11] } },
    { scores: { [first.id]: [1, 1.5] } },
    { scores: { [first.id]: [0, null] } },
  ]) {
    assert.throws(() => validate({ version: 1, exams: [{ ...mid, checks: [{ ...check15, ...patch }] }] }));
  }
  assert.throws(() => validate({ version: 1, exams: [{ ...mid, checks: [check15, check15] }] }));
});
test("checking a student profile does not add classroom results to the parent report", () => {
  const stats = summary(baseline15),
    p = group15.members[0];
  assert.match(profile(baseline15, p, stats, example15.exams, "all"), /课堂复测 · 1 次/);
  assert.doesNotMatch(profile(baseline15, p, stats, example15.exams, "all", true), /课堂复测/);
});
test("linking an old student identity carries the practice score snapshot", () => {
  const e = {
    ...mid,
    roster: [{ name: "Former", id: "former" }],
    scores: { former: { absent: false, scores: { R4: 1 } } },
    checks: [{ ...check15, scores: { former: [1, 3] } }],
  };
  const x = { version: 1, exams: [e, { ...mid, id: "newId", date: "2026-12-11" }] };
  const map = directory(x);
  const next = validate(linkRecords(x, map.get(first.id), map.get("former")));
  assert.deepEqual(next.exams[0].checks[0].scores, { [first.id]: [1, 3] });
  assert.deepEqual(e.checks[0].scores, { former: [1, 3] });
});

import { findExam, setName } from "../model.js";
test("saving the same workspace does not erase the undo point", async () => {
  const store = new Map(),
    writes = [];
  globalThis.localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => {
      writes.push(k);
      store.set(k, v);
    },
  };
  const a = await save(db, null),
    b = await save(reading, a);
  writes.length = 0;
  assert.equal(await save(JSON.parse(b), b), b);
  assert.deepEqual(writes, []);
  assert.equal(store.get(storageKey + "-previous"), a);
  await assert.rejects(save(db, a));
});
test("same SET spelling across manual entry, template lookup and repeat import", () => {
  const { next, exam } = startImport(school);
  const cfg = { ...config, set: " ａ ４ " };
  assert.equal(setName(next, cfg.set), "A4");
  assert.equal(findExam(next, cfg), exam);
  const plan = transfer(next, cfg, readTable(school), false, true);
  assert.equal(plan.fresh, false);
  assert.equal(plan.changes.length, 0);
  assert.equal(plan.next.exams.length, 1);
  const future = transfer(
    next,
    { ...cfg, date: "2026-12-05" },
    readTable("姓名,学号,R1\nDemo,001,1"),
    false,
    true,
  );
  assert.equal(future.exam.set, "A4");
  assert.equal(future.exam.roster[0].id, exam.roster[0].id);
});
test("legacy collisions have separate ids and require exact SET spelling", () => {
  const a = startImport("姓名,R1\nDemo,4").exam,
    b = startImport("姓名,R1\nOther,0", { ...config, set: "a4" }).exam;
  const legacy = validate({ version: 1, exams: [a, b] });
  assert.equal(findExam(legacy, config).id, a.id);
  assert.equal(findExam(legacy, b).id, b.id);
  assert.throws(() => findExam(legacy, { ...config, set: "Ａ４" }));
});
test("mixed SET width and case in a single table preserve original data", () => {
  const table = readTable("姓名,SET,级别,R1\nStudent,A4,Flyers,3\nOther,ａ４,flyers,0");
  assert.equal(table.hint.level, "Flyers");
  assert.equal(transfer(blank, config, table, false, true).matched, 2);
});
test("homonym preview shows the actual school number and never resolves a conflict by row order", () => {
  const { next, exam } = startImport("姓名,学号,R1\nTest,005,1\nTest,006,0");
  const before = JSON.stringify(next);
  const plan = transfer(next, config, readTable("姓名,学号,R1\nTest,006,9\nTest,005,5"), true, true);
  assert.deepEqual(
    plan.changes.map((c) => c.name),
    ["Test · 006", "Test · 005"],
  );
  assert.equal(plan.exam.scores[exam.roster[1].id].scores.R1, 9);
  for (const text of ["姓名,R1\nTest,9", "姓名,学号,R1\nOther,005,9", "学号,R1\n005,4\n００５,6"])
    assert.throws(() => transfer(next, config, readTable(text), true, true));
  assert.equal(JSON.stringify(next), before);
});
test("blank rows, zeroes and attendance corrections keep distinct meanings", () => {
  const { next, exam } = startImport(school);
  const repeat = (text) => transfer(next, config, readTable("学号,缺考,R1\n" + text), true, true);
  assert.equal(repeat("002,,\n001,正常,0").changes.length, 0);
  for (const line of ["002,否,", "002,,0", "001,是,", "001,未知,", "001,是,0"])
    assert.throws(() => repeat(line));
  assert.equal(exam.scores[exam.roster[0].id].scores.R1, 0);
});
test("both historical and current names identify the same student within a sitting", () => {
  const { next, exam } = startImport(school);
  const id = exam.roster[0].id,
    renamed = editPerson(next, id, { ...next.people[id], name: "Current" });
  for (const label of ["Demo", "Current"]) {
    const plan = transfer(renamed, config, readTable("姓名,学号,R1\n" + label + ",001,5"), true, true);
    assert.equal(plan.changes[0].id, id);
    assert.equal(plan.exam.roster[0].name, "Demo");
  }
});

import { mergeLegacy } from "../legacy.js";
const oldAtlas = {
  students: [{ id: "o", name: "Demo", set: "A4", className: "401", schoolId: "0001" }],
  exams: [
    {
      id: "e",
      date: config.date,
      level: "Flyers",
      kind: "practice",
      set: "SET4",
      assessmentType: "Mid-Semester Test",
    },
  ],
  records: [{ studentId: "o", examId: "e", absent: false, scores: { R1: 0 } }],
};
const oldCam = {
  format: "cambridge-local",
  data: {
    students: [{ id: "x", name: "Demo", setName: "A4", className: "401", externalStudentId: "0001" }],
    exams: [],
    attempts: [
      {
        studentId: "x",
        status: "recorded",
        date: config.date,
        kind: "practice",
        exam: "Flyers",
        setAtExam: "SET4",
        scores: { yle_paper_parts_2024: true, y24_readingWriting_p1: 0, y24_listening_p1: null },
      },
    ],
  },
};
test("legacy backups merge by school number and preserve original anonymous roster ids", () => {
  const existing = startImport("姓名,行政班,R1\nDemo,401,0").next;
  const x = mergeLegacy(existing, oldAtlas);
  assert.equal(x.linked, 1);
  assert.equal(x.unchanged, 1);
  assert.equal(x.next.exams[0].id, existing.exams[0].id);
  assert.equal(existing.people[existing.exams[0].roster[0].id].number, "");
  assert(mergeLegacy(x.next, oldCam).needsType);
  const again = mergeLegacy(x.next, oldCam, "期中考试");
  assert.equal(again.unchanged, 1);
  assert.deepEqual(again.next, x.next);
});
test("legacy conflicts and malformed scores never overwrite data", () => {
  const original = mergeLegacy(blank, oldAtlas).next;
  const conflicting = structuredClone(oldAtlas);
  conflicting.records[0].scores.R1 = 1;
  assert.equal(mergeLegacy(original, conflicting).next, null);
  assert.equal(Object.values(original.exams[0].scores)[0].scores.R1, 0);
  conflicting.records[0].scores.R1 = 12;
  assert.throws(() => mergeLegacy(blank, conflicting));
  const unknown = structuredClone(oldCam);
  unknown.data.attempts[0].scores.extra = 2;
  assert.throws(() => mergeLegacy(original, unknown, "期中考试"));
});
test("legacy absence and recorded scores are different; partial matches fill only gaps", () => {
  const baseline = mergeLegacy(blank, oldAtlas).next;
  const plus = structuredClone(oldAtlas);
  plus.records[0].scores.R2 = 3;
  const filled = mergeLegacy(baseline, plus);
  assert.equal(filled.filled, 1);
  assert.deepEqual(Object.values(filled.next.exams[0].scores)[0].scores, { R1: 0, R2: 3 });
  plus.records[0].absent = true;
  plus.records[0].scores = {};
  assert(!mergeLegacy(baseline, plus).next);
  assert.equal(mergeLegacy(blank, plus).absences, 1);
});
for (const level of ["Starters", "Movers", "Flyers"])
  test(level + " reading alone shows shields in ordinary practice without total", () => {
    const e = { ...db.exams.find((x) => x.level === level && x.kind === "practice"), standard: false };
    const p = e.roster[0];
    const scores = Object.fromEntries(
      fields(e)
        .filter((f) => f.skill === "R")
        .map((f) => [f.id, f.max]),
    );
    e.scores = { [p.id]: { scores, absent: false } };
    const s = summary(e);
    assert.equal(s.students[0].estimatedOverall, null);
    for (const report of [true, false]) {
      const html = profile(e, s.students[0], s, [e], "all", report);
      assert.match(html, /aria-label="5 盾"/);
      assert.doesNotMatch(html, /总盾牌|听力|口语/);
    }
    delete scores.R1;
    assert.equal(summary(e).students[0].skills[0].est, null);
  });

for (const [level, values, expected] of [
  ["KET", [5, 6, 4, 5, 3], 127.5],
  ["PET", [4, 4, 4, 4, 4, 4], 143.3],
  ["FCE", [6, 6, 8, 4], 160],
]) {
  test(level + " practice single skill displays a Scale without an overall", () => {
    const e = structuredClone(db.exams.find((x) => x.level === level && x.kind === "practice"));
    e.standard = false;
    const fs = fields(e).filter((f) => f.skill === "R");
    const id = e.roster[0].id;
    const vals = Object.fromEntries(fs.map((f, i) => [f.id, values[i]]));
    e.scores = { [id]: { scores: vals, absent: false } };
    const stats = summary(e),
      s = stats.students[0];
    assert.equal(fmt(s.skills[0].est), String(expected));
    assert.equal(s.estimatedOverall, null);
    for (const mode of [true, false]) {
      const h = profile(e, s, stats, [e], "all", mode);
      assert(h.includes(expected + " Scale"));
      assert(!h.includes("Overall Scale") && !h.includes("语用"));
      if (level === "KET") {
        assert(h.includes("23 / 30"));
        assert(h.includes("76.7%"));
        if (mode) assert(h.includes("阅读 Part 5 · 单词填空"));
      }
      if (mode) {
        assert(h.includes("教师反馈与练习建议"));
        assert(h.includes("表现较好"));
      }
    }
    delete vals.R1;
    assert.equal(summary(e).students[0].skills[0].est, null);
  });
}
test("KET estimates give bounds for scores outside published anchors and preserve official scores", () => {
  const e = db.exams.find((x) => x.level === "KET" && x.kind === "practice");
  const fs = fields(e).filter((f) => f.skill === "R");
  for (const [full, text] of [
    [true, "高于 140"],
    [false, "低于 82"],
  ]) {
    const row = { scores: Object.fromEntries(fs.map((f) => [f.id, full ? f.max : 0])) };
    const c = calculate(e, row);
    assert.equal(c.skills[0].limit, text);
    assert.equal(c.skills[0].est, null);
  }
  const officialPaper = db.exams.find((x) => x.level === "KET" && x.kind === "official");
  const stats = summary(officialPaper);
  const p = stats.students[0];
  const html = profile(officialPaper, p, stats, [officialPaper], "all", true);
  assert(!html.includes("估算"));
  assert(html.includes(p.skills[0].raw + " Scale"));
});
test("all parts must be present before a numeric overall, including Use of English", () => {
  const e = structuredClone(db.exams.find((x) => x.level === "FCE" && x.kind === "practice"));
  e.standard = false;
  const row = {
    scores: {
      R1: 6,
      R5: 6,
      R6: 8,
      R7: 4,
      U2: 6,
      U3: 6,
      U4: 6,
      W1: 12,
      W2: 12,
      L1: 5,
      L2: 5,
      L3: 4,
      L4: 4,
      S: 36,
    },
  };
  const c = calculate(e, row);
  assert.equal(c.estimatedOverall, 160);
  delete row.scores.U3;
  assert.equal(calculate(e, row).estimatedOverall, null);
});

test("family reports keep the classroom comparisons in the teacher view", () => {
  for (const e of db.exams) {
    const stats = summary(e),
      p = stats.students[0];
    const html = profile(e, p, stats, db.exams, "all", true);
    assert.doesNotMatch(html, /班均|班级平均|class="radar"|NaN|undefined|null \/ 5|Infinity|Grade [ABC]/);
    assert.match(html, /English Progress Report/);
    const yle = ["Starters", "Movers", "Flyers"].includes(e.level);
    if (yle) {
      assert.equal((html.match(/class="shields"/g) || []).length, 3);
      assert(!html.includes("CEFR"));
    } else {
      assert.match(html, /Cambridge English Scale/);
      assert.equal((html.match(/class="lane"/g) || []).length, e.level === "FCE" ? 5 : 4);
      for (const [, n] of html.matchAll(/class="pin [^"]*" style="left:([\d.-]+)%"/g))
        assert(+n >= 0 && +n <= 100);
    }
    if (e.kind === "official") assert.doesNotMatch(html, /课堂估算|原始分|分项表现/);
    assert.match(profile(e, p, stats, db.exams, "all"), /class="radar"/);
  }
});
test("a score outside the conversion table is plotted at the Scale limit, never at a raw mark", () => {
  for (const level of ["KET", "PET", "FCE"]) {
    const e = structuredClone(db.exams.find((e) => e.level === level && e.kind === "practice"));
    const id = e.roster[0].id;
    for (const max of [true, false]) {
      e.scores[id].scores = Object.fromEntries(fields(e).map((f) => [f.id, max ? f.max : 0]));
      const stats = summary(e),
        p = stats.students[0],
        html = profile(e, p, stats, [e], "all", true);
      assert.doesNotMatch(html, /综合成绩/);
      for (const s of p.skills) {
        assert(html.includes(s.limit + " Scale"));
        assert(html.includes((max ? "&gt;" : "&lt;") + s.limit.split(" ")[1]));
      }
      const pins = [...html.matchAll(/class="pin outside" style="left:([\d.-]+)%"/g)];
      assert.equal(pins.length, p.skills.length);
      for (const [, n] of pins) assert(max ? +n > 80 && +n <= 100 : +n >= 0 && +n < 10);
    }
  }
});
test("incomplete parts and existing teacher feedback remain visible without a false overall", () => {
  const e = structuredClone(db.exams.find((e) => e.level === "KET" && e.kind === "practice"));
  const id = e.roster[0].id;
  e.scores[id].scores = { R1: 0, R2: 4 };
  e.notes[id] = "原评语 <test>";
  const stats = summary(e),
    html = profile(e, stats.students[0], stats, [e], "all", true);
  assert.match(html, /0\/6/);
  assert.match(html, /原评语 &lt;test&gt;/);
  assert.doesNotMatch(html, /综合成绩|CEFR|<test>|Scale|班均/);
});

test("KET single Reading mark and CEFR boundaries share the same horizontal axis", () => {
  const e = structuredClone(db.exams.find((e) => e.level === "KET" && e.kind === "practice"));
  const id = e.roster[0].id;
  e.scores[id].scores = { R1: 5, R2: 6, R3: 4, R4: 5, R5: 3 };
  const stats = summary(e),
    html = profile(e, stats.students[0], stats, [e], "all", true);
  const mark = html.match(/class="pin " style="left:([\d.]+)%"/);
  assert(mark && Math.abs(Number(mark[1]) - (100 * (127.5 - 80)) / 70) < 1e-6);
  assert(html.includes('class="scalePlot solo"'));
  assert(html.indexOf("127.5 Scale") < html.indexOf('class="scaleAxis"'));
  assert(html.indexOf('class="scaleAxis"') < html.indexOf('class="breakdown"'));
  assert.equal((html.match(/class="rail"/g) || []).length, 1);
  assert.match(html, /class="rail"><svg/);
});
