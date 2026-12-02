import { describe, expect, it } from "vitest";
import { safeNext, signInHref } from "@/lib/safe-next";

describe("safeNext (FR-AUTH-06, no open redirect)", () => {
  it("keeps same-site paths", () => {
    expect(safeNext("/kos/abc?campusId=ugm-ft")).toBe("/kos/abc?campusId=ugm-ft");
  });

  it("rejects other sites, missing values and auth screens", () => {
    for (const bad of [
      "https://evil.test",
      "//evil.test",
      "/\\evil.test",
      "/\t/evil.test",
      "/\n/evil.test",
      "/\r/evil.test",
      "kos",
      "",
      null,
      "/masuk",
      "/auth/callback",
    ]) {
      expect(safeNext(bad)).toBe("/");
    }
    expect(safeNext(undefined, "/beranda")).toBe("/beranda");
  });

  it("builds the sign-in link", () => {
    expect(signInHref("/akun/tersimpan")).toBe("/masuk?next=%2Fakun%2Ftersimpan");
    expect(signInHref("/", "peran")).toBe("/masuk?mode=peran&next=%2F");
  });
});
