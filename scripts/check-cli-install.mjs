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
