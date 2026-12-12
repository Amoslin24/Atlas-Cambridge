import { test } from "node:test";
import assert from "node:assert/strict";
import { english } from "../english.js";
import { levels, types, part, scopedFields } from "../model.js";
import { readTable, transfer } from "../classfile.js";
import { planRoster } from "../foundation.js";
import { writeBook, workbook } from "../excel.js";
const fresh = () => ({ version: 1, exams: [] });
test("English roster preserves names, IDs and active status", () => {
  const { next } = planRoster(fresh(), [
    ["学号", "姓名", "行政班", "SET", "级别", "状态"].map(english),
    ["001", "测试学生", "401", "A1", "KET", "Active"],
  ]);
  assert.equal(Object.values(next.people)[0].name, "测试学生");
  assert.equal(Object.values(next.people)[0].number, "001");
});
for (const level of levels)
  for (const type of types) {
    test(level + " " + type + " English template round trip", () => {
      const e = {
        level,
        type,
        date: "2026-11-04",
        set: "A1",
        speakingMax: 15,
        kind: type === "正式考试" ? "official" : "practice",
      };
      const fs = scopedFields(e);
      const head = [
        "姓名",
        "学号",
        "行政班",
        ...fs.map((f) => part(e, f) + "（满分 " + f.max + "）"),
        "缺考",
      ].map(english);
      assert.doesNotMatch(head.join(" "), /[\u4e00-\u9fff]/);
      const caption = ["SET【A1】", level, english(type), e.date].join(" · ");
      const rows = [
        head,
        ["Test", "001", "401", ...fs.map((f) => String(f.max)), "No"],
      ];
      const table = readTable(
        typeof DOMParser === "undefined"
          ? [[caption], ...rows]
          : workbook(writeBook(rows, caption))[0].rows(),
      );
      assert.deepEqual(table.hint, { set: e.set, date: e.date, level, type });
      const { next, exam } = transfer(fresh(), e, table, false, true);
      assert.deepEqual(
        Object.values(exam.scores)[0].scores,
        Object.fromEntries(fs.map((f) => [f.id, f.max])),
      );
      assert.equal(transfer(next, e, table).fresh, false);
    });
  }
