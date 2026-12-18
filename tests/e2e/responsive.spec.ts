import { expect, test, type Page } from "@playwright/test";
import { seedActiveStaff } from "./database";
import { signInAs } from "./session";

// Responsive behaviour of the built screens (DESIGN §8, §9): no sideways scrolling down to 320 CSS
// pixels, pointer targets of at least 24 px, and on touch devices 44 px targets 8 px apart with
// typed text at 16 px so phone browsers do not zoom.

const TIERS = [
  { name: "phone at 320 px", width: 320, height: 640, touch: true },
  { name: "phone", width: 390, height: 844, touch: true },
  { name: "tablet", width: 768, height: 1024, touch: true },
  { name: "desktop", width: 1024, height: 768, touch: false },
  { name: "wide", width: 1440, height: 900, touch: false },
] as const;

interface Target {
  testId: string;
  box: { x: number; y: number; width: number; height: number };
  fontSize: number;
  isInput: boolean;
}

async function targets(page: Page): Promise<Target[]> {
  return page
    .locator("button, input:not([type=hidden]), a[href]")
    .evaluateAll((elements) =>
      elements.map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          testId: element.getAttribute("data-testid") ?? element.outerHTML,
          box: {
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: rect.height,
          },
          fontSize: Number.parseFloat(getComputedStyle(element).fontSize),
          isInput: element.tagName === "INPUT",
        };
      }),
    );
}

function gapBetween(a: Target["box"], b: Target["box"]): number {
  const horizontal = Math.max(b.x - (a.x + a.width), a.x - (b.x + b.width));
  const vertical = Math.max(b.y - (a.y + a.height), a.y - (b.y + b.height));
  return Math.max(horizontal, vertical);
}

async function expectResponsive(page: Page, touch: boolean): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow, "sideways scrolling").toBeLessThanOrEqual(0);

  const found = await targets(page);
  expect(found.length).toBeGreaterThan(0);
  const minimum = touch ? 44 : 24;
  // Soft, so one run reports every target that breaks a rule, not only the first.
  for (const target of found) {
    expect
      .soft(
        Math.min(target.box.width, target.box.height),
        `${target.testId} target size`,
      )
      .toBeGreaterThanOrEqual(minimum);
    if (touch && target.isInput) {
      expect.soft(target.fontSize, `${target.testId} typed text`).toBe(16);
    }
  }
  if (touch) {
    for (const [index, a] of found.entries()) {
      for (const b of found.slice(index + 1)) {
        expect
          .soft(
            gapBetween(a.box, b.box),
            `space between ${a.testId} and ${b.testId}`,
          )
          .toBeGreaterThanOrEqual(8);
      }
    }
  }
}

for (const tier of TIERS) {
  test.describe(tier.name, () => {
    test.use({
      viewport: { width: tier.width, height: tier.height },
      hasTouch: tier.touch,
      isMobile: tier.touch,
    });

    test("the sign-in page, the account page and the gallery fit the screen", async ({
      page,
    }) => {
      await page.goto("/sign-in");
      // The touch rules apply only if the browser really reports a coarse pointer.
      expect(
        await page.evaluate(() => matchMedia("(pointer: coarse)").matches),
      ).toBe(tier.touch);
      await expectResponsive(page, tier.touch);

      const staff = await seedActiveStaff();
      await signInAs(page, staff.email);
      await expect(page).toHaveURL(/\/account$/);
      await expectResponsive(page, tier.touch);

      await page.goto("/design");
      await expectResponsive(page, tier.touch);
    });
  });
}
