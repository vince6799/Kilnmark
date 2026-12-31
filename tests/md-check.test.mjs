// md-check：Markdown 渲染格式守卫（AGENTS.md 规则 8 / PROCESS §3.5）
// 规则：MD001 表格列数 · MD002 段落代码段 \| · MD003 围栏闭合 · MD004 表格前后空行 · MD005 标题层级
//       MD006 围栏语言标记 · MD007 行内代码配对 · MD008 相对链接有效 · MD011–014 Mermaid 语法
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { checkMarkdown, RULES, checkRepo } from "../scripts/md-check.mjs";

const rules = (text) => checkMarkdown(text).map((i) => i.rule);
const only = (text, rule) => checkMarkdown(text).filter((i) => i.rule === rule);

test("MD001：表格各行列数与表头一致；表格内 \\| 转义不计为分隔符", () => {
  assert.deepEqual(only("| a | b |\n|---|---|\n| `x \\| y` | c |\n| d | e |", "MD001"), [], "\\| 不计为分隔符；它本身由 MD009 另行报告");
  const issues = checkMarkdown("| a | b |\n|---|---|\n| `p create|list` | c |");
  assert.equal(issues.length, 1);
  assert.equal(issues[0].rule, "MD001");
  assert.equal(issues[0].line, 3);
  assert.match(issues[0].message, /期望 2 列.*实际 3 列/);
});

test("MD002：非表格行代码段内的 \\| 是转义误用；表格行与 <!-- md-check:allow --> 不报", () => {
  const issues = checkMarkdown("输出路径：`docs/x/{adr\\|spec}-r1.md`，请查收。");
  assert.deepEqual(issues.map((i) => [i.rule, i.line]), [["MD002", 1]]);
  assert.deepEqual(only("| h |\n|---|\n| `a \\| b` |", "MD002"), []);
  assert.deepEqual(checkMarkdown("正则 `\\|\\|` <!-- md-check:allow -->"), []);
  assert.deepEqual(checkMarkdown("<!-- md-check:allow -->\n正则 `\\|\\|`"), []);
});

test("MD003：代码围栏必须闭合；围栏内的表格样式行不参与其它规则", () => {
  assert.deepEqual(checkMarkdown("文字\n```text\n| 不是表格 | 行 |\n```\n继续"), []);
  const issues = checkMarkdown("文字\n```bash\n| a | b |\n| c |");
  assert.deepEqual(issues.map((i) => [i.rule, i.line]), [["MD003", 2]]);
});

test("MD004：表格前后必须有空行（否则多数渲染器不识别为表格）", () => {
  assert.deepEqual(only("段落文字\n| a |\n|---|\n| b |", "MD004"), [{ rule: "MD004", line: 2, message: "表格前缺少空行" }]);
  assert.deepEqual(only("| a |\n|---|\n| b |\n紧接段落", "MD004"), [{ rule: "MD004", line: 4, message: "表格后缺少空行" }]);
  assert.deepEqual(only("段落\n\n| a |\n|---|\n| b |\n\n段落", "MD004"), []);
  assert.deepEqual(only("# 标题\n| a |\n|---|", "MD004"), [], "标题后紧接表格可渲染");
});

test("MD005：标题层级不得跳跃；每文件只允许一个 H1", () => {
  assert.deepEqual(only("# a\n### b", "MD005").map((i) => i.line), [2]);
  assert.deepEqual(only("# a\n# b", "MD005").map((i) => i.message), ["重复的 H1"]);
  assert.deepEqual(only("# a\n## b\n### c\n## d", "MD005"), []);
});

test("MD006：开围栏必须带语言标记；<!-- md-check:allow --> 可抑制", () => {
  assert.deepEqual(only("```\nplain\n```", "MD006").map((i) => i.line), [1]);
  assert.deepEqual(only("```mermaid\ngraph LR\n```", "MD006"), []);
  assert.deepEqual(only("``` <!-- md-check:allow -->\nplain\n```", "MD006"), []);
});

test("MD007：非围栏行的行内反引号必须配对", () => {
  assert.deepEqual(only("这是 `未闭合 的行内代码", "MD007").map((i) => i.line), [1]);
  assert.deepEqual(only("正常 `code` 与 ``a ` b``", "MD007"), []);
});

test("MD008：相对链接必须指向存在的文件（http/mailto/# 锚点不检查）", () => {
  const dir = mkdtempSync(join(tmpdir(), "mdcheck-"));
  try {
    mkdirSync(join(dir, "sub"));
    writeFileSync(join(dir, "exists.md"), "# ok");
    const file = join(dir, "sub", "doc.md");
    const bad = checkMarkdown("见 [缺失](../nope.md) 与 [存在](../exists.md#anchor) 与 [外链](https://x.y/z) 与 [锚](#top)", file);
    assert.deepEqual(bad.map((i) => [i.rule, i.line, i.message]), [["MD008", 1, "相对链接目标不存在：../nope.md"]]);
    assert.deepEqual(checkMarkdown("[目录](../sub) 也算存在", file), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("MD011：Mermaid 首行必须是合法图类型", () => {
  const bad = checkMarkdown("```mermaid\nfoo bar\n```\n");
  assert.deepEqual(bad.map((i) => [i.rule, i.line]), [["MD011", 2]]);
  assert.deepEqual(rules("```mermaid\nstateDiagram-v2\n  [*] --> a\n```\n```mermaid\nerDiagram\n  a ||--o{ b : has\n```\n"), []);
});

test("MD012：flowchart 节点标签含 ( ) [ ] { } 必须加引号", () => {
  const bad = checkMarkdown("```mermaid\nflowchart LR\n  API[平台内核 (FastAPI)] --> DB[(SQLite)]\n  OK[\"平台内核 (FastAPI)\"] --> DB\n```\n");
  assert.deepEqual(bad.map((i) => [i.rule, i.line]), [["MD012", 3]]);
  assert.deepEqual(rules("```mermaid\ngraph TD\n  A[简单] --> B{\"带引号?\"}\n  subgraph S[\"标题 (x)\"]\n  end\n```\n"), []);
});

test("MD013：flowchart 的 subgraph 与 end 必须配对", () => {
  const bad = checkMarkdown("```mermaid\nflowchart LR\n  subgraph A\n  subgraph B\n  end\n```\n");
  assert.deepEqual(bad.map((i) => [i.rule, i.line]), [["MD013", 4]]);
  assert.deepEqual(rules("```mermaid\nflowchart LR\n  subgraph A\n  end\n```\n"), []);
});

test("MD014：sequenceDiagram 消息行需 箭头+冒号；erDiagram 关系行需合法语法", () => {
  const seq = checkMarkdown("```mermaid\nsequenceDiagram\n  participant A\n  A->>B 没有冒号\n  A->>B: 正常\n```\n");
  assert.deepEqual(seq.map((i) => [i.rule, i.line]), [["MD014", 4]]);
  const er = checkMarkdown("```mermaid\nerDiagram\n  users ||--o{ sessions : has\n  users -- sessions : bad\n```\n");
  assert.deepEqual(er.map((i) => [i.rule, i.line]), [["MD014", 4]]);
});

test("MD009：表格单元格内不得出现 \\|（GitHub 可渲染但本地预览器会切坏表格）；allow 可抑制", () => {
  const issues = checkMarkdown("| a | b |\n|---|---|\n| `x \\| y` | c |\n");
  assert.deepEqual(issues.map((i) => [i.rule, i.line]), [["MD009", 3]]);
  assert.deepEqual(checkMarkdown("| a |\n|---|\n| `x · y` |"), []);
  assert.deepEqual(checkMarkdown("| a |\n|---|\n| `x \\| y` <!-- md-check:allow --> |"), []);
});

test("RULES 覆盖全部规则并给出修法", () => {
  assert.deepEqual(Object.keys(RULES).sort(), ["MD001", "MD002", "MD003", "MD004", "MD005", "MD006", "MD007", "MD008", "MD009", "MD011", "MD012", "MD013", "MD014"]);
  for (const r of Object.values(RULES)) assert.match(r, /修法/);
});

test("CLI：有问题时列出 文件:行号 [规则] 到 stderr 并非零退出；无问题时输出通过", () => {
  const dir = mkdtempSync(join(tmpdir(), "mdcheck-"));
  try {
    const bad = join(dir, "bad.md");
    writeFileSync(bad, "| a |\n|---|---|\n| x \\| y | z |\n段落 `a\\|b`\n");
    const r1 = spawnSync(process.execPath, ["scripts/md-check.mjs", "--paths", bad], { encoding: "utf8" });
    assert.notEqual(r1.status, 0);
    assert.match(r1.stderr, /bad\.md:3 \[MD001\]/);
    assert.match(r1.stderr, /bad\.md:4 \[MD002\]/);
    assert.match(r1.stderr, /修正指引/);
    const good = join(dir, "good.md");
    writeFileSync(good, "| a |\n|---|\n| b |\n\n段落里的 `a|b` 没有转义，没问题。\n");
    const r2 = spawnSync(process.execPath, ["scripts/md-check.mjs", "--paths", good], { encoding: "utf8" });
    assert.equal(r2.status, 0, r2.stdout + r2.stderr);
    assert.match(r2.stdout, /✓ Markdown 校验通过（1 个文件）/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("仓库现有文档全部通过（回归）", () => {
  const issues = checkRepo();
  assert.deepEqual(issues, [], issues.map((i) => `${i.file}:${i.line} [${i.rule}] ${i.message}`).join("\n"));
});
