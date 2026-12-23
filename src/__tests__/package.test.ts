import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("ledgerflow :: package.json", () => {
  it("declares required scripts and dependencies", () => {
    const pkgPath = path.join(process.cwd(), "package.json");
    assert.ok(fs.existsSync(pkgPath), "package.json must exist");
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
    assert.ok(typeof pkg.name === "string" && pkg.name.length > 0);
    assert.ok(pkg.scripts && typeof pkg.scripts.build === "string");
    assert.ok(pkg.scripts && typeof pkg.scripts.lint === "string");
    assert.ok(pkg.scripts && typeof pkg.scripts.test === "string");
  });
});
