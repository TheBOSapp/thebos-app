// One identifier per build: it is compiled into the app (`__BOS_BUILD__`) and written to `version.json` next to it.
// The running app compares its own identifier with the one on the server to know that a newer version is available.
import type { Plugin } from "vite";

const id = (process.env["BOS_BUILD_ID"] || process.env["GITHUB_SHA"]?.slice(0, 12) || Date.now().toString(36)).trim();
const builtAt = Date.now();

export const buildDefine = { __BOS_BUILD__: JSON.stringify(id) };

/** Writes `version.json` ({id, builtAt}) into the build output. */
export function versionFile(): Plugin {
  return {
    name: "bos-version-file",
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ id, builtAt }) });
    },
  };
}
