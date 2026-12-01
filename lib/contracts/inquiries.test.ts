import { describe, expect, it } from "vitest";
import { detectContactDetails, sendMessageSchema } from "@/lib/contracts/inquiries";

describe("detectContactDetails (FR-CHAT-03)", () => {
  it.each([
    ["Telpon aja 081234567890", ["phone"]],
    ["nomor saya 0812-3456-7890", ["phone"]],
    ["0812 3456 7890 ya bu", ["phone"]],
    ["+62 812.3456.7890", ["phone"]],
    ["62812345678", ["phone"]],
    ["email ke budi.s@gmail.com", ["email"]],
    ["chat di wa.me/6281234567890", ["phone", "whatsapp"]],
    ["follow ig @kos_sri.rejeki", ["social"]],
    ["cek instagram.com/kossri", ["social"]],
    ["t.me/kossri", ["social"]],
  ])("flags %s", (text, kinds) => {
    expect(detectContactDetails(text)).toEqual(kinds);
  });

  it.each([
    "Bu, tamu boleh menginap?",
    "Harga Rp1.500.000 per bulan, deposit 500000",
    "Jam malam 22:00, kamar nomor 12",
    "Saya mau lihat tanggal 2026-07-02 jam 09.00",
    "budi@ aja",
  ])("does not flag %s", (text) => {
    expect(detectContactDetails(text)).toEqual([]);
  });

  it("does not double-count an email as a social handle", () => {
    expect(detectContactDetails("a@b.co")).toEqual(["email"]);
  });
});

describe("sendMessageSchema", () => {
  it("rejects empty and over-long bodies", () => {
    expect(sendMessageSchema.safeParse({ body: "   " }).success).toBe(false);
    expect(sendMessageSchema.safeParse({ body: "x".repeat(2001) }).success).toBe(false);
    expect(sendMessageSchema.safeParse({ body: "halo" }).success).toBe(true);
  });
});
