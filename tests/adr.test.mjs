// ADR 工具测试：创建/索引/接受（人工门禁）/Agent 名拒绝/取代链/受保护路径覆盖
import { test, after } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createAdr, listAdrs, syncIndex, validateAdrDir, renderIndex } from "../scripts/adr.mjs";

const REPO = fileURLToPath(new URL("../", import.meta.url));
const dirs = [];
after(async () => { for (const d of dirs) await rm(d, { recursive: true, force: true }); });

async function fixture() {
  const d = await mkdtemp(path.join(os.tmpdir(), "kilnmark-adr-"));
  dirs.push(d);
  await mkdir(path.join(d, "docs/adr"), { recursive: true });
  await writeFile(path.join(d, "docs/adr/template.md"), await readFile(path.join(REPO, "docs/adr/template.md")));
  await writeFile(path.join(d, "docs/adr/README.md"), await readFile(path.join(REPO, "docs/adr/README.md")));
  return d;
}

const cli = (cwd, args, env = {}) => spawnSync(process.execPath, [path.join(REPO, "scripts/adr.mjs"), ...args], { cwd, encoding: "utf8", env: { ...process.env, ...env } });

test("本仓库 ADR：编号连续、章节齐全、Accepted 由人工签署、索引一致", async () => {
  const r = await validateAdrDir(REPO);
  assert.equal(r.ok, true, r.errors.join("\n"));
  assert.ok(r.adrs.length >= 2);
  const a1 = r.adrs.find((a) => a.num === 1);
  assert.equal(a1.status, "Accepted");
  assert.ok(a1.deciders.includes("vince6799"));
  assert.ok(r.adrs.filter((a) => a.status === "Proposed").every((a) => a.deciders.length === 0));
});

test("new 创建 Proposed 并同步索引；accept 需人工且拒绝 Agent 名；非 TTY 需环境确认", async () => {
  const d = await fixture();
  const f = await createAdr(d, "Use SQLite With Versioned Migrations");
  assert.equal(f, "0001-use-sqlite-with-versioned-migrations.md");
  assert.match(await readFile(path.join(d, "docs/adr", f), "utf8"), /\nid: 0001\n/, "frontmatter id 必须四位补零，与文件名一致");
  await syncIndex(d);
  let r = await validateAdrDir(d);
  assert.equal(r.ok, true, r.errors.join("\n"));
  // 缺 --by / Agent 名
  let c = cli(d, ["accept", "0001"], { KILNMARK_HUMAN_CONFIRM: "yes" });
  assert.notEqual(c.status, 0);
  c = cli(d, ["accept", "0001", "--by", "claude"], { KILNMARK_HUMAN_CONFIRM: "yes" });
  assert.notEqual(c.status, 0);
  assert.match(c.stderr, /Agent 名称黑名单/);
  // 非 TTY 且无确认环境变量 → 拒绝
  c = cli(d, ["accept", "0001", "--by", "张三"], { KILNMARK_HUMAN_CONFIRM: "" });
  assert.notEqual(c.status, 0);
  assert.match(c.stderr, /必须由人工执行/);
  // 人工确认后接受
  c = cli(d, ["accept", "0001", "--by", "张三"], { KILNMARK_HUMAN_CONFIRM: "yes" });
  assert.equal(c.status, 0, c.stderr);
  const adrs = await listAdrs(d);
  assert.equal(adrs[0].status, "Accepted");
  assert.deepEqual(adrs[0].deciders, ["张三"]);
  assert.match(adrs[0].text, /Accepted by 张三 on \d{4}-\d{2}-\d{2}/);
  r = await validateAdrDir(d);
  assert.equal(r.ok, true, r.errors.join("\n"));
});

test("supersede 建立双向链；索引不一致与缺少章节被拦截", async () => {
  const d = await fixture();
  await createAdr(d, "First Decision");
  const c = cli(d, ["supersede", "0001", "--by", "张三", "--with", "Second Decision"], { KILNMARK_HUMAN_CONFIRM: "yes" });
  assert.equal(c.status, 0, c.stderr);
  const adrs = await listAdrs(d);
  assert.equal(adrs.length, 2);
  assert.equal(adrs[0].status, "Superseded");
  assert.deepEqual(adrs[0].superseded_by, ["0002"]);
  assert.deepEqual(adrs[1].supersedes, ["0001"]);
  let r = await validateAdrDir(d);
  assert.equal(r.ok, true, r.errors.join("\n"));
  // 手改导致索引不一致
  const file = path.join(d, "docs/adr/0002-second-decision.md");
  await writeFile(file, (await readFile(file, "utf8")).replace("## Compliance", "## Compliance (removed)").replace(/^title:.*$/m, "title: 改过的标题"));
  r = await validateAdrDir(d);
  assert.ok(r.errors.some((e) => e.includes("缺少章节")) || r.errors.some((e) => e.includes("索引")));
});

test("受保护路径变更必须附 ADR 或显式 --adr-not-needed", async () => {
  const d = await fixture();
  await createAdr(d, "Baseline Decision");
  await syncIndex(d);
  const r1 = await validateAdrDir(d, { changedFiles: ["backend/app/db.py", "README.md"] });
  assert.equal(r1.ok, false);
  assert.match(r1.errors[0], /缺少 ADR/);
  const r2 = await validateAdrDir(d, { changedFiles: ["backend/app/db.py", "docs/adr/0001-baseline-decision.md"] });
  assert.equal(r2.ok, true, r2.errors.join("\n"));
  const r3 = await validateAdrDir(d, { changedFiles: ["backend/app/db.py"], adrNotNeeded: true });
  assert.equal(r3.ok, true);
  const r4 = await validateAdrDir(d, { changedFiles: ["frontend/src/App.jsx"] });
  assert.equal(r4.ok, true);
});

test("索引渲染：标记注释与表格之间有空行（md-check MD004）", async () => {
  const d = await fixture();
  await createAdr(d, "index blank lines 索引空行");
  await syncIndex(d);
  const text = await readFile(path.join(d, "docs", "adr", "README.md"), "utf8");
  const { checkMarkdown } = await import("../scripts/md-check.mjs");
  assert.deepEqual(checkMarkdown(text).filter((i) => i.rule === "MD004"), [], text);
  assert.match(text, /adr-index:start -->\n\n\| ADR/);
  assert.match(text, /\|\n\n<!-- adr-index:end/);
});
