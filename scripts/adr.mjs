#!/usr/bin/env node
// Kilnmark ADR 工具（零依赖）：new / list / accept / reject / deprecate / supersede / index / check
// 约定参考 https://adr.github.io（adr-tools 文件命名 + MADR 章节 + 轻量 frontmatter）
import { readdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

export const ADR_DIR = "docs/adr";
export const TEMPLATE = "template.md";
export const INDEX_START = "<!-- adr-index:start -->";
export const INDEX_END = "<!-- adr-index:end -->";
export const STATUSES = ["Proposed", "Accepted", "Rejected", "Deprecated", "Superseded"];
export const REQUIRED_SECTIONS = ["## Status", "## Context", "## Decision", "## Consequences", "## Compliance"];
export const AGENT_NAMES = ["agent", "assistant", "bot", "ai", "claude", "codex", "cursor", "copilot", "pi", "glm", "gpt", "llm"];
export const PROTECTED_GLOBS = [
  "backend/app/db.py", "backend/app/main.py", "backend/app/auth*", "backend/app/rbac*", "desktop/**",
  ".github/workflows/**", "packages/**", "skills/**", "specs/**",
];
const FILE_RE = /^(\d{4})-([a-z0-9][a-z0-9-]*)\.md$/;
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const today = () => new Date().toISOString().slice(0, 10);
const pad4 = (n) => String(n).padStart(4, "0");
const usage = (msg) => {
  console.error(`✗ ${msg}\n用法见 docs/adr/README.md`);
  process.exit(2);
};

export function parseAdr(text) {
  const fm = {};
  const m = /^---\n([\s\S]*?)\n---/m.exec(text);
  if (m) {
    for (const line of m[1].split("\n")) {
      const r = /^([a-z_]+):\s*(.*)$/.exec(line);
      if (r) fm[r[1]] = r[2].trim();
    }
  }
  const status = /^## Status\s*\n+([A-Za-z]+)/m.exec(text)?.[1] || "";
  const list = (v) => (v && typeof v === "string" ? v.replace(/^\[|\]$/g, "").split(",").map((s) => s.trim().replace(/^['"]|['"]$/g, "")).filter(Boolean) : []);
  return { id: fm.id || "", title: fm.title || "", status, date: fm.date || "", deciders: list(fm.deciders), supersedes: list(fm.supersedes), superseded_by: list(fm.superseded_by) };
}

function setStatus(text, status, by) {
  let t = text.replace(/^status:.*$/m, `status: ${status}`);
  if (by) t = t.replace(/^deciders:.*$/m, `deciders: [${by}]`);
  const start = t.indexOf("## Status");
  if (start === -1) return t;
  const bodyStart = t.indexOf("\n", start) + 1;
  const nextIdx = t.indexOf("\n## ", bodyStart);
  const end = nextIdx === -1 ? t.length : nextIdx + 1;
  const body = status === "Accepted" && by ? `${status}\n\nAccepted by ${by} on ${today()}\n` : `${status}\n`;
  return `${t.slice(0, bodyStart)}\n${body}\n${t.slice(end)}`;
}

export async function listAdrs(root = REPO) {
  const dir = path.join(root, ADR_DIR);
  if (!existsSync(dir)) return [];
  const files = (await readdir(dir)).filter((f) => FILE_RE.test(f)).sort();
  const out = [];
  for (const file of files) {
    const text = await readFile(path.join(dir, file), "utf8");
    out.push({ file, num: Number(FILE_RE.exec(file)[1]), text, ...parseAdr(text) });
  }
  return out;
}

export function renderIndex(adrs) {
  const rows = adrs.map((a) => `| ${a.id || pad4(a.num)} | ${a.title || a.file} | ${a.status || "—"} | ${a.date || "—"} | ${a.deciders.join(", ") || "—"} | [${a.file}](${a.file}) |`);
  return [INDEX_START, "", "| ADR | 标题 | 状态 | 日期 | 决策人 | 文件 |", "|-----|------|------|------|--------|------|", ...rows, "", INDEX_END].join("\n");
}

export async function syncIndex(root = REPO) {
  const adrs = await listAdrs(root);
  const file = path.join(root, ADR_DIR, "README.md");
  const readme = await readFile(file, "utf8");
  const next = readme.replace(new RegExp(`${INDEX_START.replace(/[-]/g, "\\-")}[\\s\\S]*?${INDEX_END}`), renderIndex(adrs));
  await writeFile(file, next);
  return adrs.length;
}

export async function validateAdrDir(root = REPO, { changedFiles = null, adrNotNeeded = false } = {}) {
  const errors = [];
  const adrs = await listAdrs(root);
  if (!adrs.length) errors.push("docs/adr 下没有任何 ADR");
  adrs.forEach((a, i) => {
    if (a.num !== i + 1) errors.push(`${a.file}: 编号应为 ${pad4(i + 1)}（需从 0001 连续）`);
    if (Number(a.id) !== a.num) errors.push(`${a.file}: frontmatter id 应为 ${a.num}`);
    if (!a.title) errors.push(`${a.file}: frontmatter.title 必填`);
    if (!STATUSES.includes(a.status)) errors.push(`${a.file}: Status 非法（${a.status || "空"}），允许 ${STATUSES.join("/")}`);
    if (a.status === "Accepted" && a.deciders.length === 0) errors.push(`${a.file}: Accepted 的 ADR 必须有 deciders`);
    if (a.status === "Accepted" && !/Accepted by .+ on \d{4}-\d{2}-\d{2}/.test(a.text)) errors.push(`${a.file}: Accepted 的 ADR 需在 Status 下记录「Accepted by <人工姓名> on <日期>」`);
    for (const d of a.deciders) {
      const n = d.toLowerCase();
      if (AGENT_NAMES.some((x) => n === x || n.includes(`${x}-`) || n.startsWith(`${x}_`))) errors.push(`${a.file}: deciders「${d}」命中 Agent 名称黑名单`);
    }
    for (const s of REQUIRED_SECTIONS) if (!a.text.includes(s)) errors.push(`${a.file}: 缺少章节 ${s}`);
    if (!/## Decision[\s\S]*?(被拒|拒绝|备选|候选|不选|替代)/.test(a.text)) errors.push(`${a.file}: Decision 需列出候选方案并写明被拒原因`);
    if (a.status === "Superseded" && a.superseded_by.length === 0) errors.push(`${a.file}: Superseded 必须填写 superseded_by`);
  });
  const byNum = new Map(adrs.map((a) => [a.num, a]));
  for (const a of adrs) {
    for (const s of a.supersedes) {
      const old = byNum.get(Number(s));
      if (!old) errors.push(`${a.file}: supersedes 指向不存在的 ADR ${s}`);
      else if (!old.superseded_by.includes(pad4(a.num))) errors.push(`${a.file}: supersedes ${s} 但对方未记录 superseded_by`);
    }
    for (const s of a.superseded_by) {
      const nw = byNum.get(Number(s));
      if (!nw) errors.push(`${a.file}: superseded_by 指向不存在的 ADR ${s}`);
      else if (!nw.supersedes.includes(pad4(a.num))) errors.push(`${a.file}: superseded_by ${s} 但对方未记录 supersedes`);
    }
  }
  // 索引一致
  const readmeFile = path.join(root, ADR_DIR, "README.md");
  if (existsSync(readmeFile)) {
    const readme = await readFile(readmeFile, "utf8");
    if (!readme.includes(INDEX_START) || !readme.includes(INDEX_END)) errors.push("docs/adr/README.md 缺少索引标记");
    else {
      const current = readme.match(new RegExp(`${INDEX_START.replace(/[-]/g, "\\-")}[\\s\\S]*?${INDEX_END}`))?.[0];
      if (current !== renderIndex(adrs)) errors.push("索引与 ADR 文件不一致：运行 node scripts/adr.mjs index");
    }
  }
  // 受保护路径覆盖
  if (changedFiles && changedFiles.length) {
    const hits = changedFiles.filter((f) => PROTECTED_GLOBS.some((g) => globMatch(g, f)));
    const adrChanged = changedFiles.filter((f) => /^docs\/adr\/\d{4}-/.test(f));
    if (hits.length && !adrChanged.length && !adrNotNeeded) {
      errors.push(`[ADR] 架构性变更缺少 ADR：${hits.slice(0, 6).join(", ")}${hits.length > 6 ? " …" : ""} → 先新增/修改 ADR，或显式 --adr-not-needed`);
    }
  }
  return { ok: errors.length === 0, errors, adrs };
}

function globMatch(glob, f) {
  const re = new RegExp("^" + glob.split("**").map((p) => p.split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join("[^/]*")).join("[\\s\\S]*") + "$");
  return re.test(f);
}

async function confirmHuman(action) {
  if (process.env.KILNMARK_HUMAN_CONFIRM === "yes") return;
  if (process.stdin.isTTY) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const ans = await rl.question(`⚠  即将执行人工操作：${action}\n   确认请输入 yes：`);
    rl.close();
    if (ans.trim().toLowerCase() === "yes") return;
    usage("已取消");
  }
  usage(`「${action}」必须由人工执行：请在终端交互运行，或由人工设置 KILNMARK_HUMAN_CONFIRM=yes`);
}

function assertHuman(by) {
  if (!by || by === true) usage("需要 --by <人工姓名>");
  const n = by.toLowerCase();
  if (AGENT_NAMES.some((x) => n === x || n.includes(`${x}-`) || n.startsWith(`${x}_`))) usage(`「${by}」命中 Agent 名称黑名单，必须由人工执行`);
}

export async function createAdr(root, title, { supersedes = [], by = "" } = {}) {
  const adrs = await listAdrs(root);
  const num = adrs.length + 1;
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!slug) usage("标题需包含英文字母/数字以生成文件名");
  const file = `${pad4(num)}-${slug}.md`;
  const tpl = await readFile(path.join(root, ADR_DIR, TEMPLATE), "utf8");
  let text = tpl
    .replace(/^(id|title|status|date|deciders|supersedes|superseded_by):.*$/gm, "")
    .replace(/^---\n/m, `---\nid: ${num}\ntitle: ${title}\nstatus: Proposed\ndate: ${today()}\ndeciders: []\nsupersedes: [${supersedes.join(", ")}]\nsuperseded_by: []\n`)
    .replace(/^# ADR-NNNN:.*$/m, `# ADR-${pad4(num)}：${title}`);
  await writeFile(path.join(root, ADR_DIR, file), text);
  return file;
}

async function changeStatus(root, num, status, by, { supersededBy = [] } = {}) {
  const adrs = await listAdrs(root);
  const a = adrs.find((x) => x.num === num);
  if (!a) usage(`ADR ${pad4(num)} 不存在`);
  const file = path.join(root, ADR_DIR, a.file);
  let text = await readFile(file, "utf8");
  text = setStatus(text, status, by);
  if (supersededBy.length) text = text.replace(/^superseded_by:.*$/m, `superseded_by: [${supersededBy.join(", ")}]`);
  await writeFile(file, text);
  return a.file;
}

async function main(argv) {
  const [cmd, ...rest] = argv;
  const root = process.cwd();
  const opt = (name) => {
    const i = rest.indexOf(name);
    return i === -1 ? undefined : rest[i + 1];
  };
  const flag = (name) => rest.includes(name);
  if (!cmd || cmd === "list") {
    const adrs = await listAdrs(root);
    for (const a of adrs) console.log(`${pad4(a.num)}  ${a.status.padEnd(10)}  ${a.title || a.file}  ${a.deciders.join(", ")}`);
    return 0;
  }
  if (cmd === "new") {
    const title = rest[0];
    if (!title || title.startsWith("--")) usage('需要标题，例如：node scripts/adr.mjs new "use sqlite"');
    const file = await createAdr(root, title, { supersedes: (opt("--supersedes") || "").split(",").map((s) => s.trim()).filter(Boolean) });
    await syncIndex(root);
    console.log(`✓ 已创建 ${ADR_DIR}/${file}（Proposed）`);
    return 0;
  }
  if (["accept", "reject", "deprecate"].includes(cmd)) {
    const num = Number(rest[0]);
    const by = opt("--by");
    assertHuman(by);
    await confirmHuman(`${cmd} ADR-${pad4(num)} by ${by}`);
    const status = { accept: "Accepted", reject: "Rejected", deprecate: "Deprecated" }[cmd];
    const file = await changeStatus(root, num, status, by);
    await syncIndex(root);
    console.log(`✓ ${file} → ${status}（deciders: ${by}）`);
    return 0;
  }
  if (cmd === "supersede") {
    const num = Number(rest[0]);
    const by = opt("--by");
    const withTitle = opt("--with");
    assertHuman(by);
    if (!withTitle) usage("需要 --with <新 ADR 标题>");
    await confirmHuman(`supersede ADR-${pad4(num)} by ${by}`);
    const file = await createAdr(root, withTitle, { supersedes: [pad4(num)], by });
    const newNum = Number(FILE_RE.exec(file)[1]);
    await changeStatus(root, num, "Superseded", undefined, { supersededBy: [pad4(newNum)] });
    await syncIndex(root);
    console.log(`✓ ADR-${pad4(num)} → Superseded by ADR-${pad4(newNum)}（${file}）`);
    return 0;
  }
  if (cmd === "index") {
    const n = await syncIndex(root);
    console.log(`✓ 已同步索引（${n} 篇 ADR）`);
    return 0;
  }
  if (cmd === "check") {
    let changed = null;
    const listFile = opt("--changed");
    if (listFile) changed = (await readFile(listFile, "utf8")).split("\n").map((s) => s.trim()).filter(Boolean);
    const r = await validateAdrDir(root, { changedFiles: changed, adrNotNeeded: flag("--adr-not-needed") });
    if (r.ok) {
      console.log(`✓ ADR 校验通过（${r.adrs.length} 篇）`);
      return 0;
    }
    console.error(`✗ ADR 校验失败（${r.errors.length}）：\n  - ${r.errors.join("\n  - ")}`);
    return 1;
  }
  usage(`未知命令：${cmd}`);
}

export { globMatch };

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then(
    (c) => process.exit(c),
    (e) => {
      console.error(`✗ ${e.stack || e}`);
      process.exit(1);
    },
  );
}
