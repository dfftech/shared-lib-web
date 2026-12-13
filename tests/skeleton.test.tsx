// Tests for SkeletonHead and SkeletonPage: the page placeholder starts with a HeadLayout-shaped bar
// (title + two buttons, same box as HeadLayout) instead of an article card.
import { afterEach, describe, it } from "node:test";
import { expect } from "./expect.ts";
import { cleanup, render } from "@testing-library/react";
import { SkeletonHead, SkeletonPage } from "../src/index.ts";
import { HEAD_CARD_CLASS, HEAD_FULL_WIDTH_CLASS } from "../src/layouts/layout-constants.ts";

function testPageStartsWithHeadBar(): void {
  const { container } = render(<SkeletonPage />);
  const page = container.firstElementChild;
  const firstPart = page?.firstElementChild;
  expect(firstPart?.hasAttribute("data-skeleton-head")).toBe(true);
  const barClass = firstPart?.className ?? "";
  // The same box as HeadLayout, so the page does not jump when it loads.
  expect(barClass).toContain(HEAD_FULL_WIDTH_CLASS);
  expect(barClass).toContain("min-h-16");
  // A title block and two button blocks.
  const blocks = firstPart?.querySelectorAll(".skeleton") ?? [];
  expect(blocks.length).toBe(3);
  // No article placeholder (title + text lines) at the top any more.
  expect(container.querySelector(".w-1\\/3")).toBeNull();
}

function testCardShape(): void {
  const { container } = render(<SkeletonHead isFullWidth={false} />);
  const barClass = container.firstElementChild?.className ?? "";
  expect(barClass).toContain(HEAD_CARD_CLASS);
  expect(barClass.includes("-mx-4")).toBe(false);
}

describe("SkeletonHead / SkeletonPage", function describeSkeletons() {
  afterEach(cleanup);
  it("SkeletonPage starts with a HeadLayout bar, not an article card", testPageStartsWithHeadBar);
  it("SkeletonHead takes the card shape with isFullWidth={false}", testCardShape);
});
