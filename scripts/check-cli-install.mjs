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
let rows = [];
const calls = [];
const server = createServer(async (req, res) => {
  const key = req.method + " " + req.url;
  calls.push(key);
  let body = "";
  req.setEncoding("utf8");
  for await (const chunk of req) body += chunk;
  res.setHeader("Content-Type", "application/json");
  switch (key) {
    case "GET /api/subscription": return res.end(JSON.stringify([subscription]));
    case "GET /api/food": return res.end(JSON.stringify(rows));
    case "POST /api/food":
      rows.push({ ...JSON.parse(body), $id: "f1" });
      return res.end(JSON.stringify(rows[0]));
    case "PUT /api/food/f1":
      rows[0] = { ...JSON.parse(body), $id: "f1" };
      return res.end(JSON.stringify(rows[0]));
    case "DELETE /api/food/f1":
      rows = [];
      res.statusCode = 204;
      return res.end();
    default:
      res.statusCode = 404;
      res.end(JSON.stringify({ error: "Unknown route" }));
  }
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
  await cli("食品", "add", JSON.stringify(food));
  assert.deepEqual(JSON.parse(await cli("食品", "list", "茶", "--json")), [{ ...food, $id: "f1" }]);
  assert.deepEqual(JSON.parse(await cli("food", "list", "咖啡", "--json")), []);
  assert.match(await cli("food", "list", "--csv"), /"茶,""綠"""/);
  const home = JSON.parse(await cli("首頁", "--json"));
  assert.deepEqual(home.map(row => row.$id), ["s1", "f1"]);
  await cli("food", "edit", "f1", '{"amount":3}');
  assert.deepEqual(JSON.parse(await cli("food", "show", "f1")), { ...food, amount: 3, $id: "f1" });
  const before = calls.length;
  await assert.rejects(cli("food", "delete", "f1"), { code: 1, stderr: /--yes/ });
  assert.equal(calls.length, before);
  await cli("food", "delete", "f1", "--yes");
  assert.deepEqual(JSON.parse(await cli("food", "--json")), []);
  console.log("Passed: home, Chinese search, JSON, CSV, create, edit, show, guarded delete");
} finally {
  server.close();
}
