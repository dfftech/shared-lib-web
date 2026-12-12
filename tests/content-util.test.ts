// content-util.test.ts — unwrapData: the content of a content-load reply.
import { describe, it } from "node:test";
import { expect } from "./expect.ts";
import { unwrapData } from "../src/index.ts";

describe("unwrapData", () => {
  it("takes off the data wrapper and keeps everything else as it is", () => {
    const groups = { ui: { save: "Save" }, stores: { title: "Stores" } };
    expect(unwrapData({ status: 200, data: groups })).toEqual(groups);
    expect(unwrapData(groups)).toEqual(groups);
    expect(unwrapData(null)).toBe(null);
  });
});
