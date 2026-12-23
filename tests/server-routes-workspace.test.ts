import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const TARGET_FILE = path.join(ROOT, "server/routes/workspace.ts");

describe("ledgerflow :: server/routes/workspace.ts", () => {
  it("exists on disk and is non-empty", () => {
    assert.ok(fs.existsSync(TARGET_FILE), "Expected server/routes/workspace.ts to exist");
    const content = fs.readFileSync(TARGET_FILE, "utf8");
    assert.ok(content.trim().length > 0, "Expected server/routes/workspace.ts to be non-empty");
  });

  it("contains valid module syntax markers without merge conflicts", () => {
    const content = fs.readFileSync(TARGET_FILE, "utf8");
    assert.ok(!content.includes("<<<<<<<"), "Unexpected merge conflict start marker");
    assert.ok(!content.includes(">>>>>>>"), "Unexpected merge conflict end marker");
    assert.match(content, /(export|import|const|function|interface|type)\s+/);
  });
});
