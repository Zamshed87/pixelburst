import test from "node:test";
import assert from "node:assert/strict";
import { clampInteger, safeFilename, outputExtension } from "./utils.js";

test("clampInteger applies boundaries and fallback", () => {
  assert.equal(clampInteger("1200", 320, 2400, 900), 1200);
  assert.equal(clampInteger("20", 320, 2400, 900), 320);
  assert.equal(clampInteger("9000", 320, 2400, 900), 2400);
  assert.equal(clampInteger("bad", 320, 2400, 900), 900);
});

test("safeFilename strips unsafe characters", () => {
  assert.equal(safeFilename("../../hello world.png"), "hello-world.png");
  assert.equal(safeFilename(""), "image");
});

test("jpeg output extension is jpg", () => {
  assert.equal(outputExtension("jpeg"), "jpg");
  assert.equal(outputExtension("webp"), "webp");
});
