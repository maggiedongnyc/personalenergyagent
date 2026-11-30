// Inlines core.mjs into page.html -> dist/index.html (one self-contained file for Vercel or any static host).
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const core = readFileSync(new URL("./core.mjs", import.meta.url), "utf8").replace(/^export /gm, "");
const page = readFileSync(new URL("./page.html", import.meta.url), "utf8").replace("/*__CORE__*/", () => core);
mkdirSync(new URL("./dist/", import.meta.url), { recursive: true });
writeFileSync(new URL("./dist/index.html", import.meta.url), page);
console.log("built dist/index.html", page.length, "bytes");
