#!/usr/bin/env node
// Kilnmark Markdown 渲染格式守卫（零依赖）。AGENTS.md 规则 8 / PROCESS §3.5。
//
// 用法：node scripts/md-check.mjs [--paths <file,...>]   （缺省扫描 README.md AGENTS.md CLAUDE.md docs/**/*.md）
// 退出码：0 通过；1 有问题（stderr 列出 文件:行号 [规则] 说明 + 修正指引）
// 抑制：行末或上一行加 <!-- md-check:allow -->，该行跳过所有行级规则（MD003 / MD013 为块级，不可抑制）
//
// 规则与修法见 RULES。不提供 --fix：可"安全"自动改的规则会损坏正则 / 字面内容，手工修只需几秒。
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const RULES = {
  MD001: "表格列数不一致。修法：命令列表改 ` · ` 或 `、`；二选一拆成两个代码段；管道符本身是内容时改 \\|；漏写分隔则补齐。",
  MD002: "非表格行的代码段内含 \\|（转义误用）。修法：直接改 |；若是正则等字面内容，该行末或上一行加 <!-- md-check:allow -->。",
  MD003: "代码围栏未闭合。修法：找到最后一个未闭合的围栏，补上对应的 ``` 或 ~~~。",
  MD004: "表格前后缺少空行（多数渲染器不会把它识别为表格）。修法：在表格首行前、末行后各加一个空行。",
  MD005: "标题层级跳跃或重复 H1。修法：按 # → ## → ### 逐级使用；每个文件只保留一个 # 标题。",
  MD006: "代码围栏缺少语言标记。修法：写成 ```bash / ```mermaid / ```text 等；确无语言用 ```text。",
  MD007: "行内反引号不配对。修法：补上缺失的 `；需要显示反引号本身用双反引号包裹。",
  MD008: "相对链接目标不存在。修法：改正路径，或创建目标文件；锚点不检查。",
  MD009: "表格单元格内出现 \\|（GitHub 能渲染，但多数本地预览器会切坏表格）。修法：改写单元格避开管道符——命令列表用 ` · `，正则 / 操作符清单移到表格外的小节或代码块；确需保留时行末加 <!-- md-check:allow -->。",
  MD011: "Mermaid 首行不是合法图类型。修法：以 flowchart / graph / stateDiagram-v2 / sequenceDiagram / erDiagram 等开头。",
  MD012: "Mermaid flowchart 节点标签含 ( ) [ ] { } 却未加引号。修法：写成 ID[\"标签 (x)\"]。",
  MD013: "Mermaid subgraph 与 end 不配对。修法：每个 subgraph 补一个 end。",
  MD014: "Mermaid 时序图消息行需「箭头 + 冒号」；ER 图关系行需合法语法。修法：A->>B: 文本；users ||--o{ sessions : has。",
};
const ALLOW = "<!-- md-check:allow -->";
const FENCE = /^\s*(`{3,}|~{3,})\s*([\w+-]*)\s*.*$/;
const SEP_ROW = /^\|[\s:|-]+\|?\s*$/;
const HEADING = /^(#{1,6})\s/;
const DIAGRAM_TYPES =
  /^(flowchart|graph)(\s+(LR|RL|TB|BT|TD))?$|^stateDiagram(-v2)?$|^sequenceDiagram$|^erDiagram$|^classDiagram$|^gantt$|^journey$|^pie(\s+title\s+.*)?$|^gitGraph/;
const NODE_SHAPES = /\w+\s*(?:\(\((.*?)\)\)|\[\[(.*?)\]\]|\[\((.*?)\)\]|\(\[(.*?)\]\)|\[(.*?)\]|\((.*?)\)|\{(.*?)\})/g;
const SEQ_MSG = /^\s*[\w-]+\s*(->>|-->>|->|-->|-x|--x)\s*[\w-]+\s*:/;
const ER_REL = /^\s*\w+\s+[|}o][|}o]--[|{o][|{o]?\s+\w+\s*:\s*\w+/;
const cellCount = (l) => l.replace(/\\\|/g, "\u0000").split("|").length - 2;

/** Mermaid 块静态检查（非完整解析；覆盖常见错误类别）。lines 为围栏内各行，base 为首行行号。 */
function checkMermaid(lines, base) {
  const issues = [];
  const first = lines.findIndex((l) => l.trim() !== "");
  if (first < 0) return issues;
  const head = lines[first].trim();
  if (!DIAGRAM_TYPES.test(head)) {
    issues.push({ rule: "MD011", line: base + first, message: "Mermaid 首行不是合法图类型" });
    return issues;
  }
  const kind = head.split(/\s/)[0];
  lines.forEach((l, i) => {
    const n = base + i;
    const s = l.trim();
    if (!s || s.startsWith("%%")) return;
    if (kind === "flowchart" || kind === "graph") {
      for (const m of l.matchAll(NODE_SHAPES)) {
        const inner = m.slice(1).find((g) => g !== undefined) ?? "";
        if (/[()\[\]{}]/.test(inner) && !inner.trimStart().startsWith('"')) {
          issues.push({ rule: "MD012", line: n, message: "flowchart 节点标签含括号但未加引号" });
          break;
        }
      }
    } else if (kind === "sequenceDiagram") {
      if (/(->>|-->>|->|-->|-x|--x)/.test(s) && !SEQ_MSG.test(l) && !/^(participant|actor|note|loop|alt|opt|par|rect|box)/.test(s)) {
        issues.push({ rule: "MD014", line: n, message: "时序图消息行需「箭头 + 冒号」" });
      }
    } else if (kind === "erDiagram") {
      if (s.includes("--") && !ER_REL.test(l)) issues.push({ rule: "MD014", line: n, message: "ER 图关系行语法不合法" });
    }
  });
  if (kind === "flowchart" || kind === "graph") {
    let opens = 0, closes = 0, lastOpen = base;
    lines.forEach((l, i) => {
      if (/^\s*subgraph\b/.test(l)) { opens++; lastOpen = base + i; }
      else if (/^\s*end\s*$/.test(l)) closes++;
    });
    if (opens !== closes) issues.push({ rule: "MD013", line: lastOpen, message: `subgraph ${opens} 个与 end ${closes} 个不配对` });
  }
  return issues;
}

/** 检查一段 Markdown 文本，返回 issues[{rule, line, message}]（行号 1 起）。filePath 用于解析相对链接。 */
export function checkMarkdown(text, filePath) {
  const lines = text.split("\n");
  const issues = [];
  const push = (rule, line, message) => issues.push({ rule, line, message });
  let fence = null; // { line, lang, lines[] }
  let h1 = 0, lastLevel = 0;
  let header = null, lastTableRow = -1;

  lines.forEach((raw, idx) => {
    const n = idx + 1;
    const fm = FENCE.exec(raw);
    if (fm) {
      if (fence) {
        if (fence.lang === "mermaid") issues.push(...checkMermaid(fence.lines, fence.line + 1));
        fence = null;
      } else {
        fence = { line: n, lang: fm[2], lines: [] };
        const allowed = raw.includes(ALLOW) || (idx > 0 && lines[idx - 1].includes(ALLOW));
        if (!fm[2] && !allowed) push("MD006", n, "代码围栏缺少语言标记");
      }
      return;
    }
    if (fence) { fence.lines.push(raw); return; }
    const allowed = raw.includes(ALLOW) || (idx > 0 && lines[idx - 1].includes(ALLOW));
    const isRow = raw.startsWith("|");
    // 表格结束：上一行是表格行，本行非空且不是标题 / 围栏 → 缺空行
    if (!isRow && lastTableRow === idx && raw.trim() !== "" && !HEADING.test(raw)) push("MD004", n, "表格后缺少空行");
    if (isRow) {
      if (header === null) {
        const prev = idx > 0 ? lines[idx - 1] : "";
        if (prev.trim() !== "" && !prev.startsWith("|") && !HEADING.test(prev)) push("MD004", n, "表格前缺少空行");
        header = cellCount(raw);
      } else if (!SEP_ROW.test(raw) && cellCount(raw) !== header) {
        push("MD001", n, `表格列数不一致：期望 ${header} 列，实际 ${cellCount(raw)} 列`);
      }
      lastTableRow = idx + 1;
      if (!allowed && /`[^`\n]*\\\|[^`\n]*`/.test(raw)) push("MD009", n, "表格单元格内出现 \\|（本地预览器会切坏表格）");
      return;
    }
    header = null;
    const hm = HEADING.exec(raw);
    if (hm) {
      const level = hm[1].length;
      if (level === 1 && ++h1 > 1) push("MD005", n, "重复的 H1");
      if (lastLevel && level > lastLevel + 1) push("MD005", n, `标题层级跳跃：H${lastLevel} → H${level}`);
      lastLevel = level;
      return;
    }
    if (allowed) return; // 行级抑制
    if (/`[^`\n]*\\\|[^`\n]*`/.test(raw)) push("MD002", n, "非表格行的代码段内含 \\|（GitHub 会原样显示反斜杠）");
    if (((raw.replace(/``.*?``/g, "").match(/`/g) || []).length & 1) === 1) push("MD007", n, "行内反引号不配对");
    if (filePath) {
      for (const m of raw.matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)) {
        const t = m[1];
        if (/^(https?:|mailto:|#)/.test(t)) continue;
        const target = decodeURIComponent(t.split("#")[0]);
        if (target && !existsSync(resolve(dirname(filePath), target))) push("MD008", n, `相对链接目标不存在：${t}`);
      }
    }
  });
  if (fence) push("MD003", fence.line, "代码围栏未闭合");
  return issues;
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) {
      if (name === "node_modules" || name.startsWith(".")) continue;
      walk(p, out);
    } else if (name.endsWith(".md")) out.push(p);
  }
  return out;
}

const REPO = fileURLToPath(new URL("..", import.meta.url)).replace(/\/$/, "");
export const defaultPaths = () =>
  ["README.md", "AGENTS.md", "CLAUDE.md", ...walk(join(REPO, "docs")).sort()].map((p) => relative(REPO, p));

/** 检查仓库（或给定路径列表），返回 issues[{file, rule, line, message}]。 */
export function checkRepo(paths = defaultPaths()) {
  const out = [];
  for (const p of paths) {
    const abs = resolve(REPO, p);
    const rel = relative(REPO, abs);
    for (const i of checkMarkdown(readFileSync(abs, "utf8"), abs)) out.push({ file: rel, ...i });
  }
  return out;
}

function main(argv) {
  const paths = argv.includes("--paths") ? argv[argv.indexOf("--paths") + 1].split(",") : defaultPaths();
  const issues = checkRepo(paths);
  if (issues.length) {
    console.error(`✗ Markdown 校验发现 ${issues.length} 个问题：`);
    for (const i of issues) console.error(`  ${i.file}:${i.line} [${i.rule}] ${i.message}`);
    console.error("\n修正指引：");
    for (const [k, v] of Object.entries(RULES)) console.error(`  ${k}  ${v}`);
    return 1;
  }
  console.log(`✓ Markdown 校验通过（${paths.length} 个文件）`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv.slice(2)));
}
