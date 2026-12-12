import { types, validate } from "./model.js";
import { fields, YLE } from "./rules.js";
export function sample(reading = false, practice = false) {
  const names =
    "Mia Leo Olivia Ethan Luna Noah Ava Max Ella Theo Iris Lucas Zoey Oscar Ryan Grace Finn Alice Hugo Amy Nora Owen Elsa Ben Lily Aaron Chloe Eric Bella Aria".split(
      " ",
    );
  const sets = [
    ["A4", ["Flyers", "Movers", "Starters"]],
    ["A2", ["KET", "Flyers", "Movers"]],
    ["B1", ["PET", "KET", "FCE"]],
  ];
  const exams = [];
  let seed = 28;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  sets.forEach(([set, ls], si) =>
    ls.forEach((level, li) => {
      const roster = Array.from({ length: li === 0 ? 14 : li === 1 ? 8 : 6 }, (_, i) => ({
        name: names[(si * 5 + li * 9 + i) % names.length],
        id: "s" + si + li + "-" + i,
      }));
      ["2026-05-20", "2026-09-07", "2026-10-16", "2026-11-03", "2026-12-08"].forEach((date, di) => {
        const e = {
          id: "exam" + si + li + di,
          set,
          level,
          type: types[[4, 0, 3, 1, 3][di]],
          kind: di ? "practice" : "official",
          date,
          roster,
          standard: di > 0,
          speakingMax: 15,
          scores: {},
          notes: {},
        };
        const fs = fields(e);
        roster.forEach((p, i) => {
          const scores = {};
          fs.forEach((f, j) => {
            const ratio =
              0.56 +
              0.046 * di +
              0.12 * Math.cos(i * 2) +
              0.29 * (rnd() - 0.5) +
              [0.08, -0.04, 0.02, -0.25, 0.06, -0.08, -0.02, 0.13, 0.02, -0.1, 0.07, -0.01, 0.11][j % 13];
            scores[f.id] = di
              ? Math.max(0, Math.min(f.max, Math.round((ratio * f.max) / f.step) * f.step))
              : YLE(level)
                ? [4, 3, 5, 2, 4][(i + j) % 5]
                : Math.round(f.min + (f.max - f.min) * (0.43 + rnd() * 0.48));
          });
          if (!i && di === 4 && level === "Flyers")
            Object.assign(scores, {
              R1: 8,
              R2: 4,
              R3: 5,
              R4: 4,
              R5: 5,
              R6: 3,
              R7: 3,
              L1: 5,
              L2: 4,
              L3: 3,
              L4: 4,
              L5: 3,
              S: 9,
            });
          if (!i && di === 4 && level === "KET")
            Object.assign(scores, {
              R1: 4,
              R2: 5,
              R3: 3,
              R4: 4,
              R5: 3,
              W1: 10,
              W2: 11,
              L1: 4,
              L2: 4,
              L3: 3,
              L4: 4,
              L5: 4,
              S: 34.5,
            });
          e.scores[p.id] = di === 4 && i === 13 ? { absent: true, scores: {} } : { absent: false, scores };
        });
        exams.push(e);
      });
    }),
  );
  if (reading) {
    // Fictional practice example, isolated from all saved class data.
    const subset = exams.filter(
      (e) => e.set === "A4" && e.kind === "practice" && e.level !== "Starters" && e.date < "2026-12",
    );
    for (const e of subset) {
      for (const row of Object.values(e.scores))
        for (const id in row.scores) if (!id.startsWith("R")) delete row.scores[id];
      if (e.date === "2026-11-03") {
        e.scores[e.roster.at(-1).id] = { absent: true, scores: {} };
        if (e.level === "Flyers")
          Object.assign(e.scores[e.roster[0].id].scores, { R1: 9, R2: 4, R3: 5, R4: 6, R5: 6, R6: 2, R7: 4 });
      }
    }
    if (practice) {
      const e = subset.find((x) => x.level === "Flyers" && x.date === "2026-11-03");
      const follow = [7, 5, 6, 4, 7, 6, 2, 6, 8, null, null];
      const scores = Object.fromEntries(
        e.roster
          .filter((p) => e.scores[p.id].scores.R4 < 6)
          .map((p, i) => [p.id, [e.scores[p.id].scores.R4, follow[i]]]),
      );
      e.checks = [{ part: "R4", date: "2026-11-10", scores }];
    }
    return validate({ version: 1, exams: subset });
  }
  // Fictional KET cohort: a prior Flyers semester illustrates a change of level and SET.
  const cohort = exams.find((e) => e.id === "exam104").roster.slice(0, 4);
  const people = Object.fromEntries(
    cohort.map((p, i) => [
      p.id,
      { name: p.name, number: "Y4-00" + (i + 1), home: "40" + (1 + (i % 2)), set: "A2", level: "KET" },
    ]),
  );
  for (const [i, date] of ["2026-03-11", "2026-04-22"].entries()) {
    const origin = exams[i + 1];
    const scores = Object.fromEntries(
      cohort.map((p, j) => [p.id, structuredClone(origin.scores[origin.roster[j].id])]),
    );
    exams.push({
      ...origin,
      date,
      id: "spring" + i,
      type: i ? "期中考试" : "基线测试",
      roster: cohort,
      scores,
      notes: {},
    });
  }
  return validate({ version: 1, exams, people });
}
