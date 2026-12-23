import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("ledgerflow :: tsconfig.json", () => {
  it("has a valid TypeScript configuration", () => {
    const tsPath = path.join(process.cwd(), "tsconfig.json");
    assert.ok(fs.existsSync(tsPath), "tsconfig.json must exist");
    const raw = fs.readFileSync(tsPath, "utf8");
    const parsed = JSON.parse(raw);
    assert.ok(parsed.compilerOptions && typeof parsed.compilerOptions === "object");
  });
});
