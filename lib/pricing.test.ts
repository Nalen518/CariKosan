import { expect, test } from "vitest";
import { feeLabel, monthlyTotal, rupiah } from "./pricing";

test("rupiah formats whole Rupiah as Rp1.500.000 (NFR-A11Y-03)", () => {
  expect(rupiah(1500000)).toBe("Rp1.500.000");
  expect(rupiah(950000)).toBe("Rp950.000");
});

test("monthlyTotal adds fixed and estimated fees, skips included ones (BR-01)", () => {
  const fees = [
    { mode: "estimate", amount: 150000 },
    { mode: "fixed", amount: 50000 },
    { mode: "included", amount: 0 },
  ] as const;
  expect(monthlyTotal(1000000, [...fees])).toBe(1200000);
  expect(monthlyTotal(1000000, [])).toBe(1000000);
});

test("feeLabel marks included and estimated fees (FR-LST-01)", () => {
  expect(feeLabel({ mode: "included", amount: 0 })).toBe("Termasuk sewa");
  expect(feeLabel({ mode: "estimate", amount: 150000 })).toBe("± Rp150.000");
  expect(feeLabel({ mode: "fixed", amount: 50000 })).toBe("Rp50.000");
});
