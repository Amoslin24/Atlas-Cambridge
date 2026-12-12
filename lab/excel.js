// Excel is loaded on demand. No macros, external links or formula evaluation.
import { zipSync, unzipSync, strFromU8, strToU8 } from "./zip.js";
import { esc } from "./ui.js";
const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const root = "http://schemas.openxmlformats.org/package/2006/relationships";
const col = (n) => String.fromCharCode(65 + n);
const all = (node, tag) => Array.from(node.getElementsByTagNameNS("*", tag));
const txt = (node) =>
  all(node, "t")
    .map((t) => t.textContent)
    .join("");
export function workbook(buffer) {
  let size = 0,
    files;
  try {
    files = unzipSync(new Uint8Array(buffer), {
      filter: (f) => {
        if (
          !/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(
            f.name,
          )
        )
          return false;
        size += f.originalSize;
        if (size > 16e6) throw Error();
        return true;
      },
    });
  } catch {
    throw Error("无法打开工作簿。请另存为未加密的 .xlsx，或粘贴成绩。");
  }
  function xml(path) {
    const s = files[path] && strFromU8(files[path]);
    if (!s || /<!DOCTYPE/i.test(s)) throw Error("工作簿格式不受支持，请用 Excel 另存为 .xlsx。");
    const doc = new DOMParser().parseFromString(s, "application/xml");
    if (all(doc, "parsererror").length) throw Error("工作簿内容损坏，请重新保存。");
    return doc;
  }
  const shared = files["xl/sharedStrings.xml"] ? all(xml("xl/sharedStrings.xml"), "si").map(txt) : [];
  const paths = new Map(
    all(xml("xl/_rels/workbook.xml.rels"), "Relationship").map((r) => [
      r.getAttribute("Id"),
      r.getAttribute("Target"),
    ]),
  );
  const list = all(xml("xl/workbook.xml"), "sheet").filter(
    (n) => !["hidden", "veryHidden"].includes(n.getAttribute("state")),
  );
  return list.map((n) => ({
    name: n.getAttribute("name"),
    rows() {
      const target = paths.get(n.getAttributeNS(rel, "id") || n.getAttribute("r:id")) || "";
      const doc = xml(target.startsWith("/") ? target.slice(1) : "xl/" + target.replace(/^\.\//, ""));
      const rows = [];
      for (const r of all(doc, "row")) {
        const num = Number(r.getAttribute("r")) || rows.length + 1;
        const line = [];
        for (const cell of all(r, "c")) {
          const type = cell.getAttribute("t");
          let v = all(cell, "v")[0]?.textContent ?? "";
          if (type === "s" && v !== "") v = shared[Number(v)] ?? "";
          if (type === "inlineStr") v = txt(cell);
          if (all(cell, "f").length) v = "#公式";
          if (!v.trim()) continue;
          const code = cell.getAttribute("r")?.match(/^[A-Z]+/)?.[0];
          const i = code ? [...code].reduce((a, c) => 26 * a + c.charCodeAt(0) - 64, 0) - 1 : line.length;
          if (i >= 100 || num > 3000 || num < 1 || !Number.isInteger(num))
            throw Error("请限制在 3000 行、100 列以内。");
          if (line[i] != null) throw Error("工作表存在重复单元格。");
          line[i] = v.trim();
        }
        if (line.length) rows[num - 1] = line;
      }
      return Array.from(rows, (r) => Array.from(r || [], (s) => s ?? ""));
    },
  }));
}
export function writeBook(rows, caption = "") {
  const width = rows[0].length;
  if (caption) rows = [[caption], ...rows];
  const files = {};
  const add = (path, body) =>
    (files[path] = strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + body));
  const links = (items) =>
    `<Relationships xmlns="${root}">${items.map(([kind, target], i) => `<Relationship Id="rId${i + 1}" Type="${rel}/${kind}" Target="${target}"/>`).join("")}</Relationships>`;
  const overrides = [
    ["workbook", "sheet.main"],
    ["styles", "styles"],
    ["worksheets/sheet1", "worksheet"],
  ];
  add(
    "[Content_Types].xml",
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${overrides.map(([file, t]) => `<Override PartName="/xl/${file}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${t}+xml"/>`).join("")}</Types>`,
  );
  add("_rels/.rels", links([["officeDocument", "xl/workbook.xml"]]));
  add(
    "xl/workbook.xml",
    `<workbook xmlns="${NS}" xmlns:r="${rel}"><sheets><sheet name="成绩" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  );
  add(
    "xl/_rels/workbook.xml.rels",
    links([
      ["worksheet", "worksheets/sheet1.xml"],
      ["styles", "styles.xml"],
    ]),
  );
  add(
    "xl/styles.xml",
    `<styleSheet xmlns="${NS}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF5046AB"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
  );
  const body = rows
    .map(
      (row, i) =>
        `<row r="${i + 1}" ht="${i ? 21 : 30}" customHeight="1">${row.map((v, j) => `<c r="${col(j)}${i + 1}" s="${i === Number(!!caption) ? 1 : j === 1 ? 2 : 0}" ${typeof v === "number" ? `t="n"><v>${v}</v>` : `t="inlineStr"><is><t>${esc(v ?? "")}</t></is>`}</c>`).join("")}</row>`,
    )
    .join("");
  add(
    "xl/worksheets/sheet1.xml",
    `<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0"><pane xSplit="2" ySplit="${caption ? 2 : 1}" topLeftCell="C${caption ? 3 : 2}" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="30" customWidth="1"/><col min="2" max="${width}" width="19" customWidth="1"/></cols><sheetData>${body}</sheetData></worksheet>`,
  );
  return zipSync(files);
}
