import { expect, test } from "vitest";
import { rupiah } from "./listing-card";

test("rupiah formats whole Rupiah as Rp1.500.000 (NFR-A11Y-03)", () => {
  expect(rupiah(1500000)).toBe("Rp1.500.000");
  expect(rupiah(950000)).toBe("Rp950.000");
});
