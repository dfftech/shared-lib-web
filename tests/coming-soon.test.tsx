// Tests for ComingSoon: the embedded base64 picture, its translated alt text and its size classes.
import { afterEach, describe, it } from "node:test";
import { expect } from "./expect.ts";
import { cleanup, render, screen } from "@testing-library/react";
import { COMING_SOON_IMAGE, ComingSoon, SharedWebUiProvider } from "../src/index.ts";
import { COMING_SOON_IMAGE_CLASS } from "../src/components/coming-soon.tsx";
import { testConfig } from "./test-config.ts";

const PNG_DATA_URL_START = "data:image/png;base64,";
const PNG_SIGNATURE = "\x89PNG\r\n\x1a\n";

function testImageIsTransparentPng(): void {
  expect(COMING_SOON_IMAGE.startsWith(PNG_DATA_URL_START)).toBe(true);
  const base64Text = COMING_SOON_IMAGE.slice(PNG_DATA_URL_START.length);
  const imageBytes = Buffer.from(base64Text, "base64");
  const signatureText = imageBytes.toString("latin1", 0, 8);
  expect(signatureText).toBe(PNG_SIGNATURE);
  // The palette PNG carries its per-colour transparency in a tRNS chunk: the background is see-through.
  const hasTransparency = imageBytes.includes("tRNS", 0, "latin1");
  expect(hasTransparency).toBe(true);
}

async function testShowsPictureWithAltText(): Promise<void> {
  render(
    <SharedWebUiProvider config={testConfig}>
      <ComingSoon />
    </SharedWebUiProvider>,
  );
  const picture = await screen.findByAltText("Coming soon");
  expect(picture.getAttribute("src")).toBe(COMING_SOON_IMAGE);
  expect(picture.className).toBe(COMING_SOON_IMAGE_CLASS);
  expect(picture.closest("[data-coming-soon]")).not.toBeNull();
}

async function testOwnAltTextAndSize(): Promise<void> {
  render(
    <SharedWebUiProvider config={testConfig}>
      <ComingSoon titleKey="Reports are coming" imageClassName="w-64" />
    </SharedWebUiProvider>,
  );
  const picture = await screen.findByAltText("Reports are coming");
  expect(picture.className).toBe("w-64");
}

async function testOwnImage(): Promise<void> {
  render(
    <SharedWebUiProvider config={testConfig}>
      <ComingSoon imageUrl="/images/reports-soon.png" />
    </SharedWebUiProvider>,
  );
  const picture = await screen.findByAltText("Coming soon");
  expect(picture.getAttribute("src")).toBe("/images/reports-soon.png");
}

async function testEmptyImageUsesBuiltIn(): Promise<void> {
  render(
    <SharedWebUiProvider config={testConfig}>
      <ComingSoon imageUrl="" />
    </SharedWebUiProvider>,
  );
  const picture = await screen.findByAltText("Coming soon");
  expect(picture.getAttribute("src")).toBe(COMING_SOON_IMAGE);
}

describe("ComingSoon", function describeComingSoon() {
  afterEach(cleanup);
  it("embeds the picture as a base64 PNG with a transparent background", testImageIsTransparentPng);
  it("shows the picture with the translated alt text", testShowsPictureWithAltText);
  it("takes its own alt text and size", testOwnAltTextAndSize);
  it("shows imageUrl when given", testOwnImage);
  it("falls back to the built-in picture when imageUrl is empty", testEmptyImageUsesBuiltIn);
});
