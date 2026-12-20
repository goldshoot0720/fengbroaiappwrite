import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { promisify } from "node:util";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

const shell = process.argv[2];
const portable = shell === "portable";
const lang = portable ? "cmd" : shell;
const section = readFileSync("README.md", "utf8").replaceAll("\r\n", "\n")
  .split("## 終端機版 fengbro\n")[1].split("### 使用方式")[0];
const blocks = [...section.matchAll(/^```(\w+)\n([\s\S]*?)^```$/gm)]
  .filter(match => match[1] === lang);
assert.equal(blocks.length, lang === "cmd" ? 2 : 1);
const commands = blocks[portable ? 1 : 0][2];
const cwd = mkdtempSync(join(tmpdir(), "fengbro-install-"));
const windows = process.platform === "win32";
const script = { cmd: "install.cmd", powershell: "install.ps1" }[lang] ?? "install.sh";
writeFileSync(join(cwd, script), windows ? commands.replaceAll("\n", "\r\n") : commands);
const run = (file, ...args) => execFileSync(file, args, { cwd, encoding: "utf8", timeout: 90000 });
const ps = (...args) => run("powershell.exe", "-NoProfile", "-NonInteractive", ...args);
const installed = portable ? join(cwd, "fengbro.cjs") : windows
  ? join(process.env.LOCALAPPDATA, "fengbro", "fengbro.cjs")
  : join(homedir(), ".local/bin/fengbro");
const expected = readFileSync("cli/fengbro", "utf8").replaceAll("\r\n", "\n");

for (const phase of ["Install", "Update"]) {
  console.log(phase, shell);
  const output = lang === "cmd" ? run("cmd.exe", "/d", "/c", script)
    : lang === "powershell" ? ps("-File", script) : run(lang, script);
  console.log(output);
  assert.match(output, /Node\.js 20\+/);
  assert.equal(readFileSync(installed, "utf8").replaceAll("\r\n", "\n"), expected);
}

// Start a fresh process with the saved PATH, independent of the install shell.
const modules = portable ? run("node", installed, "modules") : windows
  ? ps("-Command", "$env:Path = [Environment]::GetEnvironmentVariable('Path','User') + ';' + $env:Path; fengbro modules")
  : run(lang, "-ic", "fengbro modules");
console.log(modules);
assert.match(modules, /^subscription\s/m);
assert.match(modules, /^food\s/m);

// Exercise the installed script with disposable data. Block non-local fetches
// even if the CLI stops honoring FENGBRO_BASE_URL.
writeFileSync(join(cwd, "local-only.cjs"), `
const request = global.fetch;
global.fetch = (url, options) => {
  if (new URL(url).origin !== process.env.FENGBRO_BASE_URL) throw Error("Unexpected API origin");
  return request(url, options);
};
`);
const food = { name: '茶,"綠"', amount: 2, todate: "2000-01-02" };
const subscription = { $id: "s1", name: "影音", nextdate: "2000-01-01" };
// Keep this contract independent of the CLI registry so missing modules fail CI.
const catalog = [
  ["subscription", "訂閱", "sub"], ["food", "食品"], ["bank", "銀行"],
  ["article", "筆記", "note"], ["routine", "例行"], ["commonaccount", "常用"],
  ["trial-purchase", "試用", "trial"], ["reinstall", "重灌"],
  ["commondocument", "文件"], ["music", "音樂"], ["podcast", "播客"],
  ["financeinstrument2", "金融", "fi"], ["tubechannel", "頻道", "tube"],
  ["manualprice", "比價"],
];
const inventory = new Map(catalog.map(([route]) => [route, []]));
const readOnly = new Set(["reinstall", "manualprice"]);
const id = "f1";
const calls = [];
const server = createServer(async (req, res) => {
  const key = req.method + " " + req.url;
  calls.push(key);
  let body = "";
  req.setEncoding("utf8");
  for await (const chunk of req) body += chunk;
  res.setHeader("Content-Type", "application/json");
  const [, prefix, route, item, ...extra] = req.url.split("/");
  const rows = inventory.get(route);
  if (prefix === "api" && rows && !extra.length) {
    if (req.method === "GET" && item === undefined) return res.end(JSON.stringify(rows));
    if (!readOnly.has(route)) {
      if (req.method === "POST" && item === undefined && !rows.length) {
        rows.push({ ...JSON.parse(body), $id: id });
        return res.end(JSON.stringify(rows[0]));
      }
      if (item === id && rows[0]?.$id === id) {
        if (req.method === "PUT") {
          rows[0] = { ...JSON.parse(body), $id: id };
          return res.end(JSON.stringify(rows[0]));
        }
        if (req.method === "DELETE") {
          rows.pop();
          res.statusCode = 204;
          return res.end();
        }
      }
    }
  }
  res.statusCode = 404;
  res.end(JSON.stringify({ error: "Unexpected request: " + key }));
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const env = { ...process.env, FENGBRO_BASE_URL: "http://127.0.0.1:" + server.address().port };
const execute = promisify(execFile);
async function cli(...args) {
  const { stdout } = await execute(process.execPath, ["--require", "./local-only.cjs", installed, ...args],
    { cwd, env, timeout: 15000 });
  return stdout;
}
try {
  const listed = (await cli("modules")).trim().split(/\r?\n/).map(line => line.trim().split(/\s+/));
  assert.deepEqual(listed, catalog);
  for (const [route, label, alias] of catalog) {
    console.log("Testing", route, label);
    const payload = route === "food" ? food : { name: label + ',"範例"' };
    const expectedRow = { ...payload, $id: id };
    const rows = inventory.get(route);
    const json = JSON.stringify(payload);
    if (readOnly.has(route)) {
      const secrets = route === "reinstall" ? { serial: "hidden-key", viewPassword: "hidden-pass" } : {};
      rows.push({ ...expectedRow, ...secrets });
      const before = calls.length;
      for (const args of [["add", json], ["edit", id, json], ["delete", id, "--yes"]]) {
        await assert.rejects(cli(route, ...args), { code: 1, stderr: /僅供查詢/ });
      }
      assert.equal(calls.length, before);
    } else {
      await cli(route, "add", json);
      assert.deepEqual(rows, [expectedRow]);
    }
    const keyword = payload.name.split(",")[0];
    assert.deepEqual(JSON.parse(await cli(label, "list", keyword, "--json")), [expectedRow]);
    assert.deepEqual(JSON.parse(await cli(route, "list", "無此項目", "--json")), []);
    assert.deepEqual(JSON.parse(await cli(route, "show", id)), expectedRow);
    if (alias) assert.deepEqual(JSON.parse(await cli(alias, "--json")), [expectedRow]);
    const csv = await cli(route, "list", "--csv");
    assert.ok(csv.includes('"' + payload.name.replaceAll('"', '""') + '"'));
    assert.doesNotMatch(csv, /hidden-key|hidden-pass|viewPassword|serial/);
    if (!readOnly.has(route)) {
      await cli(label, "edit", id, '{"name":"更新"}');
      assert.deepEqual(rows, [{ ...expectedRow, name: "更新" }]);
      const before = calls.length;
      await assert.rejects(cli(route, "delete", id), { code: 1, stderr: /--yes/ });
      assert.equal(calls.length, before);
      await cli(route, "delete", id, "--yes");
      assert.deepEqual(rows, []);
      assert.deepEqual(JSON.parse(await cli(route, "--json")), []);
    }
    console.log("PASS", route, readOnly.has(route) ? "read-only" : "CRUD");
  }
  inventory.set("subscription", [subscription]);
  inventory.set("food", [{ ...food, $id: id }]);
  const home = JSON.parse(await cli("首頁", "--json"));
  assert.deepEqual(home.map(row => row.$id), ["s1", id]);
  console.log("Passed all", catalog.length, "modules and home");
} finally {
  server.close();
}
