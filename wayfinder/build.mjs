// Bundles core.mjs + rules.mjs + incentives.mjs + brain.mjs + agent.mjs into page.html -> dist/index.html (one file, no tooling).
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const here = (p) => new URL(p, import.meta.url);
const mods = [
  ["__core", "../core.mjs"],
  ["__rules", "./rules.mjs"],
  ["__interval", "./interval.mjs"],
  ["__intake", "./intake.mjs"],
  ["__rates", "./rates.mjs"],
  ["__incentives", "./incentives.mjs"],
  ["__brain", "./brain.mjs"],
  ["__agent", "./agent.mjs"],
];
const nameOf = { "../core.mjs": "__core", "./rules.mjs": "__rules", "./interval.mjs": "__interval", "./intake.mjs": "__intake", "./rates.mjs": "__rates", "./incentives.mjs": "__incentives", "./brain.mjs": "__brain", "./agent.mjs": "__agent" };
let bundle = "";
for (const [ns, path] of mods) {
  let src = readFileSync(here(path), "utf8");
  const exported = [];
  src = src.replace(/^import\s*\{([^}]+)\}\s*from\s*"([^"]+)";?/gm, (_, names, from) => `const {${names}} = ${nameOf[from]};`);
  src = src.replace(/^export\s+(const|function|let|class)\s+(\w+)/gm, (_, kw, n) => (exported.push(n), `${kw} ${n}`));
  src = src.replace(/^export\s*\{([^}]+)\};?/gm, (_, names) => (exported.push(...names.split(",").map((s) => s.trim()).filter(Boolean)), ""));
  bundle += `const ${ns} = (() => {\n${src}\nreturn { ${[...new Set(exported)].join(", ")} };\n})();\n`;
}
const page = readFileSync(here("./page.html"), "utf8").replace("/*__BUNDLE__*/", () => bundle);
mkdirSync(here("./dist/"), { recursive: true });
writeFileSync(here("./dist/index.html"), page);
writeFileSync(here("./dist/bundle.test.mjs"), bundle + "\nexport { __core, __rules, __interval, __intake, __rates, __incentives, __brain, __agent };\n");
console.log("built wayfinder/dist/index.html", page.length, "bytes");
