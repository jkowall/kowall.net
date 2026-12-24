// node scripts/snapshot.mjs, after a build: saves today's readings as dist/conditions.json.
// Only for a preview without the Worker, such as a copy of dist/ on another host. The page then says when they were taken.
import fs from "node:fs";
import { read } from "../worker/conditions.js";

const readings = { snapshot: true, ...(await read()) };
fs.writeFileSync(new URL("../dist/conditions.json", import.meta.url), JSON.stringify(readings));
