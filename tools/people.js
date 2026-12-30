// 해 본 사람의 기록을 난이도 표에 붙인다: node tools/people.js
// docs/balance/play/ 의 파일마다 '기록 복사'로 받은 글(첫 줄이 JSON)을 읽어 docs/balance/난이도.md의 '해 본 사람' 절을 새로 쓴다
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const Data = require("../src/data.js");
const Record = require("../src/record.js");

const root = path.resolve(__dirname, "..");
const play = path.join(root, "docs/balance/play"), target = path.join(root, "docs/balance/난이도.md");

const records = fs.readdirSync(play).sort().map((name) => {
  const text = fs.readFileSync(path.join(play, name), "utf8");
  let saved;
  try { saved = JSON.parse(text); } catch { saved = JSON.parse(text.split("\n")[0]); }
  return saved.attempts.map((a) => JSON.stringify(a));
});
// 같은 사람이 이어서 낸 기록은 앞의 것이 뒤의 것의 앞부분이 된다. 그때는 긴 것 하나만 센다
const prefix = (a, b) => a.length <= b.length && a.every((x, i) => x === b[i]);
const mine = records.filter((a, i) => !records.some((b, j) => i !== j && prefix(a, b) && (a.length < b.length || j > i)));

const rows = [];
for (const attempts of mine) {
  const table = Record.table(attempts.map((a) => JSON.parse(a)).filter((a) => a.rule === Data.RULE));
  if (table) rows.push(...table.split("\n").slice(2));
}
const before = fs.readFileSync(target, "utf8").split("\n## 해 본 사람")[0].trimEnd();
const section = rows.length ? `\n\n## 해 본 사람\n\n\`node tools/people.js\`가 적은 값. 도움을 켠 판과 시험 값을 바꾼 판은 뺌.\n\n| 판 | 시도 | 걸린 초 | 진 까닭 |\n|---|---|---|---|\n${rows.join("\n")}` : "";
fs.writeFileSync(target, `${before}${section}\n`);
console.log(`해 본 사람 ${rows.length}줄`);
