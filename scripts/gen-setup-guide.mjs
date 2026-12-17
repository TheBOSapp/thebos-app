// Writes docs/PODLACZENIE-KROK-PO-KROKU.md from src/lib/setupGuide.ts (Node 22.6+):
//   node --experimental-strip-types scripts/gen-setup-guide.mjs
// src/test/setupGuide.test.ts fails when the file and the source differ, so run this after editing the guide.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { guideMarkdown } from "../src/lib/setupGuide.ts";

const target = fileURLToPath(new URL("../docs/PODLACZENIE-KROK-PO-KROKU.md", import.meta.url));
writeFileSync(target, guideMarkdown());
console.log("Zapisano", target);
