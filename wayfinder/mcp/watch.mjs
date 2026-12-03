#!/usr/bin/env node
// Wayfinder weekly watch run for one home. Prints the digest it would send, or nothing when nothing needs the family.
// There is no real channel yet (roadmap item 4), so "sending" means printing to stdout and recording that it went out.
// node wayfinder/mcp/watch.mjs --home <id> [--homes <dir>] [--grants H1,L1] [--dry-run]
//   --dry-run  print only; record nothing.
import { parseArgs, clock } from "./args.mjs";
import { loadHome, saveHome } from "../memory.mjs";
import { planDigest, recordDigest } from "../watching.mjs";

let o;
try { o = parseArgs(process.argv.slice(2)); } catch (e) { process.stderr.write(e.message + "\n"); process.exit(2); }
const now = clock();
let home;
try { home = loadHome(o.homes, o.home, now); }
catch (e) { process.stderr.write(e.code === "NO_HOME" ? `No home file for "${o.home}" in ${o.homes}. Check --home.\n` : `The home file for "${o.home}" can't be read.\n`); process.exit(2); }
const d = planDigest(home, now, { grants: o.grants, table: o.table });
if (d) process.stdout.write(d.text + "\n");
if (!o.flags.has("dry-run")) {
  if (d) recordDigest(home, d, now);
  home.last_watch_run = now.toISOString().slice(0, 10);
  saveHome(o.homes, home);
}
