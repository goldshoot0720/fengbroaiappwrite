// Scheduled and manual read-only compatibility check. Never print API responses or save them to disk.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { isDeepStrictEqual } from "node:util";
import { fileURLToPath } from "node:url";

const base = "https://fengbroaiappwrite.vercel.app";
const fields = {
  subscription: ["name", "nextdate", "price"], food: ["name", "todate", "amount"],
  bank: ["name", "expiry", "deposit"], article: ["title", "newDate"],
  routine: ["name", "lastdate1"], commonaccount: ["name"],
  "trial-purchase": ["name", "eventDate", "firstPurchasePrice"],
  reinstall: ["name", null, "subscriptionPrice"], commondocument: ["name"],
  music: ["name"], podcast: ["name"], financeinstrument2: ["name"],
  tubechannel: ["sourceUrl"], manualprice: ["name"],
};
const emptySamples = {
  subscription: { name: "Sub", nextdate: "2026-01-01", price: 1 },
  food: { name: "Food", todate: "2026-01-01", amount: 1 },
  bank: { name: "Bank", expiry: null, deposit: 0 },
  article: { title: "Note", newDate: "2026-01-01" },
  routine: { name: "Task", lastdate1: "2026-01-01" },
  commonaccount: { name: "Site" },
  reinstall: { name: "App", subscriptionPrice: 0, serial: "sample", viewPassword: "sample" },
  commondocument: { name: "Document" }, financeinstrument2: { name: "Instrument" },
  "trial-purchase": { name: "Trial", eventDate: "2026-01-01", firstPurchasePrice: 0 },
  music: { name: "Music", lyrics: "test" }, podcast: { name: "Podcast", file: "audio" },
  tubechannel: { sourceUrl: "https://example.org/channel", alias: "" },
  manualprice: { name: "Price", id: "sample", currency: "TWD", records: [] },
};

// Only locally defined diagnostics may appear in public Actions logs.
class CheckFailure extends Error {}

function check(ok, message) {
  if (!ok) throw new CheckFailure(message);
}

async function get(route) {
  check(Object.hasOwn(fields, route) || route === "database-stats", "unknown route");
  const res = await fetch(base + "/api/" + route, {
    method: "GET", redirect: "error", signal: AbortSignal.timeout(45000),
  });
  check(res.ok, "HTTP " + res.status);
  return res.json().catch(() => { throw new CheckFailure("invalid JSON"); });
}

// Replay a single live GET snapshot in isolated CLI processes for consistent comparisons.
function render(route, rows, flag) {
  const args = [fileURLToPath(import.meta.url), "--replay", route, "list"];
  if (flag) args.push(flag);
  const result = spawnSync(process.execPath, args, {
    input: JSON.stringify(rows), encoding: "utf8", timeout: 30000, maxBuffer: 128 * 1024 * 1024,
  });
  check(result.status === 0, "CLI process failed");
  if (flag === "--csv") return result.stdout.split("\n")[0];
  try { return JSON.parse(result.stdout); } catch { throw new CheckFailure("invalid CLI output"); }
}

function verify(route, rows) {
  const [name, date, amount] = fields[route];
  const expected = rows.map(row => {
    const copy = { ...row };
    if (route === "reinstall") {
      delete copy.serial;
      delete copy.viewPassword;
    }
    return copy;
  });
  check(isDeepStrictEqual(render(route, rows, "--json"), expected), "JSON field mismatch");
  const keys = [...new Set(expected.flatMap(Object.keys))];
  check(render(route, rows, "--csv") === keys.map(k => '"' + k + '"').join(","), "CSV field mismatch");
  if (!rows.length) return;
  const table = render(route, rows);
  check(table.length === rows.length, "row count");
  rows.forEach((row, i) => {
    const id = row.$id ?? row.id;
    check(typeof id === "string" && id && table[i].ID === id, "ID");
    const label = route === "tubechannel" ? row.alias || row.sourceUrl : row[name];
    check(typeof label === "string" && label && table[i].名稱 === label, name);
    for (const [field, column] of [[date, "日期"], [amount, "數量或金額"]]) {
      if (field) check(Object.hasOwn(row, field) && table[i][column] === (row[field] ?? ""), field);
    }
  });
}

async function test() {
  check(Object.keys(fields).length === 14, "module count");
  const registry = spawnSync(process.execPath, [fileURLToPath(new URL("../cli/fengbro", import.meta.url)), "modules"],
    { encoding: "utf8", timeout: 10000 });
  const routes = registry.stdout?.trim().split(/\r?\n/).map(line => line.split(/\s+/)[0]);
  check(registry.status === 0 && isDeepStrictEqual(routes?.sort(), Object.keys(fields).sort()), "module registry");
  let stats;
  let passed = 0;
  for (const route of Object.keys(fields)) {
    try {
      const rows = await get(route);
      check(Array.isArray(rows), "expected array");
      verify(route, rows);
      if (!rows.length) {
        const name = route === "trial-purchase" ? "trialpurchase" : route;
        stats ??= await get("database-stats");
        const table = stats.collections.find(t => t.name === name);
        check(table && table.columnCount > 0 && table.documentCount === 0 &&
          table.schemaMismatch === false && !table.error && !table.documentsError &&
          !table.attributesPending && !table.attributesFailed, "schema unavailable or incompatible");
        check(Object.hasOwn(emptySamples, route), "no sample for empty table");
        verify(route, [{ ...(route === "manualprice" ? {} : { $id: "sample" }), ...emptySamples[route] }]);
      }
      console.log("PASS", route);
      passed++;
    } catch (error) {
      console.error("FAIL", route, error instanceof CheckFailure ? error.message : "request or data shape");
      process.exitCode = 1;
    }
  }
  console.log(passed + "/" + Object.keys(fields).length);
}

if (process.argv[2] === "--replay") {
  process.argv.splice(2, 1);
  process.env.FENGBRO_BASE_URL = base;
  const snapshot = readFileSync(0, "utf8");
  globalThis.fetch = async (url, options) => {
    check(options.method === "GET" && url.href === base + "/api/" + process.argv[2], "unexpected request");
    return new Response(snapshot);
  };
  console.table = rows => console.log(JSON.stringify(rows));
  createRequire(import.meta.url)("../cli/fengbro");
} else {
  try {
    await test();
  } catch (error) {
    console.error("FAIL", error instanceof CheckFailure ? error.message : "compatibility check failed");
    process.exitCode = 1;
  }
}
