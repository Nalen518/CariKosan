import { describe, expect, it } from "vitest";
import { chooseRoleSchema, deleteMeSchema, updateMeSchema } from "@/lib/contracts/me";
import { camelize } from "@/lib/server/case";

describe("ME-02 updateMeSchema", () => {
  it("accepts any subset, including partial prefs and clearing the phone", () => {
    expect(updateMeSchema.parse({ displayName: "  Dinda " })).toEqual({ displayName: "Dinda" });
    expect(updateMeSchema.parse({ phone: null })).toEqual({ phone: null });
    expect(updateMeSchema.parse({ notificationPrefs: { emailNewInquiries: true } })).toEqual({
      notificationPrefs: { emailNewInquiries: true },
    });
  });

  it("accepts Indonesian phone formats", () => {
    for (const phone of ["081234567890", "+62 812 3456 7890", "0812-3456-7890"]) {
      expect(updateMeSchema.safeParse({ phone }).success).toBe(true);
    }
  });

  it("rejects empty bodies, unknown fields and bad values", () => {
    expect(updateMeSchema.safeParse({}).success).toBe(false);
    expect(updateMeSchema.safeParse({ role: "admin" }).success).toBe(false);
    expect(updateMeSchema.safeParse({ displayName: "" }).success).toBe(false);
    expect(updateMeSchema.safeParse({ phone: "abc" }).success).toBe(false);
    expect(updateMeSchema.safeParse({ notificationPrefs: { foo: true } }).success).toBe(false);
  });
});

describe("ME-03 / ME-05 schemas", () => {
  it("only allows tenant or owner as a self-chosen role", () => {
    expect(chooseRoleSchema.safeParse({ role: "owner" }).success).toBe(true);
    expect(chooseRoleSchema.safeParse({ role: "admin" }).success).toBe(false);
  });

  it("requires the exact confirmation word", () => {
    expect(deleteMeSchema.safeParse({ confirm: "HAPUS" }).success).toBe(true);
    expect(deleteMeSchema.safeParse({ confirm: "hapus" }).success).toBe(false);
  });
});

describe("camelize", () => {
  it("converts nested keys and leaves values alone", () => {
    expect(camelize({ listing_id: "a_b", messages: [{ sender_id: 1, created_at: "x" }] })).toEqual({
      listingId: "a_b",
      messages: [{ senderId: 1, createdAt: "x" }],
    });
  });
});
