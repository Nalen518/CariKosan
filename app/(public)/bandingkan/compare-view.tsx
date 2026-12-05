"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Check,
  PaperPlaneRight,
  ShieldCheck,
  ShieldWarning,
  Star,
  Trash,
  X,
} from "@phosphor-icons/react";
import { buttonVariants } from "@/components/ui/button";
import { ApiProblem, apiGet, apiPost } from "@/lib/api-client";
import {
  MAX_TURNS,
  MAX_TURN_CHARS,
  type AiCompareResponse,
  type AiMessage,
} from "@/lib/contracts/ai";
import type { CompareRow } from "@/lib/contracts/favorites";
import { FACILITIES, FEE_KEYS } from "@/lib/contracts/listings";
import { FACILITY_LABELS, formatKm, includedNote } from "@/lib/listing-labels";
import { rupiah } from "@/lib/pricing";
import { toQueryString } from "@/lib/search-params";

// Figma 05 Compare. FR-FAV-02 (side-by-side table, 2–3 listings), FR-FAV-03 + FR-AI-CMP-01/02 (AI
// summary + follow-ups, answers only from these listings, unknown attributes said so).
// API FAV-04 (table), AI-02 (summary), REF-01 (campus name). CompareRow has no photo, so the column
// head is the name only. The AI conversation is kept per listing set in sessionStorage.

type Campus = { id: string; name: string; shortName: string };
type Turn = AiMessage & { unknown?: string[] };

const SESSION_KEY = "carikosan:ai-session";
const FIRST_QUESTION = "Bandingkan kos-kos ini untukku.";
const GUESTS = {
  none: "Tamu nggak boleh menginap",
  same_gender_only: "Tamu sesama jenis boleh menginap",
  any: "Tamu boleh menginap",
};

const rowHead = "text-ink-soft w-[240px] py-4 pr-4 pl-5 text-left align-top text-sm font-semibold";
const cell = "p-4 align-top";

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="bg-success-subtle text-success flex w-fit items-center gap-1 rounded-full px-2 py-1 text-xs font-medium">
      <Check size={14} className="text-success-icon" aria-hidden />
      {children}
    </span>
  );
}

function sessionId(): string {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (raw) return JSON.parse(raw) as string;
    const id = crypto.randomUUID();
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(id));
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

function errorText(err: unknown): string {
  if (err instanceof ApiProblem) {
    if (err.problem.code === "RATE_LIMITED") return "Kamu sudah banyak bertanya. Tunggu sebentar.";
    if (err.problem.code === "ACCOUNT_RESTRICTED")
      return "Fitur AI sedang dibatasi untuk akun atau sesi ini. Tabel di bawah tetap bisa dipakai.";
    if (err.problem.code === "AI_UNAVAILABLE")
      return "AI lagi nggak bisa dipakai. Tabel di bawah tetap bisa dipakai.";
  }
  return "Ringkasan AI belum berhasil dimuat.";
}

export function CompareView() {
  const router = useRouter();
  const params = useSearchParams();
  const ids = [...new Set((params.get("ids") ?? "").split(",").filter(Boolean))].slice(0, 3);
  const campusId = params.get("campusId") ?? undefined;
  const key = `carikosan:ai-compare:${ids.join(",")}:${campusId ?? ""}`;

  const table = useQuery({
    queryKey: ["compare", ids.join(","), campusId],
    queryFn: () =>
      apiGet<{ data: CompareRow[] }>("/compare", {
        ids: ids.join(","),
        ...(campusId && { campusId }),
      }),
    enabled: ids.length >= 2,
    retry: false,
  });
  const campuses = useQuery({
    queryKey: ["campuses"],
    queryFn: async () => (await apiGet<{ data: Campus[] }>("/campuses")).data,
    staleTime: Infinity,
    enabled: Boolean(campusId),
  });

  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const asked = useRef<string | null>(null);

  async function ask(text: string, base: Turn[]) {
    const content = text.trim().slice(0, MAX_TURN_CHARS);
    if (!content) return;
    const withQ: Turn[] = [...base, { role: "user", content }];
    setTurns(withQ);
    setBusy(true);
    setError(null);
    setDraft("");
    try {
      let messages = withQ.map(({ role, content: c }) => ({ role, content: c }));
      if (messages.length > MAX_TURNS) messages = messages.slice(-MAX_TURNS);
      while (messages[0]?.role !== "user") messages = messages.slice(1);
      const res = await apiPost<AiCompareResponse>("/ai/compare", {
        sessionId: sessionId(),
        listingIds: ids,
        messages,
        ...(campusId && { campusId }),
      });
      const next: Turn[] = [
        ...withQ,
        { role: "assistant", content: res.reply, unknown: res.unknownAttributes },
      ];
      setTurns(next);
      try {
        sessionStorage.setItem(key, JSON.stringify(next));
      } catch {}
    } catch (err) {
      setError(errorText(err));
      setTurns(base);
      if (base.length) setDraft(content);
    } finally {
      setBusy(false);
    }
  }

  // The summary runs once per listing set; going back and forth reuses the stored conversation.
  useEffect(() => {
    if (!table.data || asked.current === key) return;
    asked.current = key;
    let stored: Turn[] | null = null;
    try {
      const raw = sessionStorage.getItem(key);
      stored = raw ? (JSON.parse(raw) as Turn[]) : null;
    } catch {}
    if (stored?.length) {
      setTurns(stored);
    } else {
      void ask(FIRST_QUESTION, []);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per listing set
  }, [table.data, key]);

  function remove(id: string) {
    const rest = ids.filter((x) => x !== id);
    router.replace(
      `/bandingkan${toQueryString({ ids: rest.join(","), ...(campusId && { campusId }) })}`,
      { scroll: false },
    );
  }

  const back = (
    <Link href="/cari" className={`${buttonVariants({ variant: "ghost" })} self-start`}>
      Kembali ke hasil
    </Link>
  );

  if (ids.length < 2) {
    return (
      <>
        {back}
        <div className="bg-background flex flex-col gap-3 rounded-lg border p-6">
          <h1 className="page-title">Bandingkan kos</h1>
          <p className="text-ink-soft text-sm">
            Pilih 2 sampai 3 kos dulu, dari hasil pencarian AI atau dari kos yang kamu simpan.
          </p>
          <div className="flex gap-2">
            <Link href="/cari" className={buttonVariants()}>
              Cari pakai AI
            </Link>
            <Link href="/akun/tersimpan" className={buttonVariants({ variant: "outline" })}>
              Kos tersimpan
            </Link>
          </div>
        </div>
      </>
    );
  }

  if (table.isError) {
    return (
      <>
        {back}
        <p className="bg-background text-ink-soft rounded-lg border p-6 text-sm">
          Ada kos yang sudah nggak tersedia, jadi belum bisa dibandingkan. Pilih ulang dari hasil
          pencarian atau kos tersimpan.
        </p>
      </>
    );
  }

  const rows = table.data?.data ?? [];
  const campus = campuses.data?.find((c) => c.id === campusId);
  const cheapest = rows.length ? Math.min(...rows.map((r) => r.price.monthlyTotal)) : null;
  const distances = rows.map((r) => r.distanceKm).filter((d): d is number => d != null);
  const nearest = distances.length ? Math.min(...distances) : null;
  const facilities = FACILITIES.filter((f) => rows.some((r) => r.facilities.includes(f)));
  const verifiedAll = rows.length > 0 && rows.every((r) => r.ownerVerified);
  const answer = turns.filter((t) => t.role === "assistant");

  return (
    <>
      {back}
      <div className="flex flex-col gap-1">
        <h1 className="page-title">Bandingkan {ids.length} kos</h1>
        <p className="text-ink-soft text-sm">
          Semua harga sudah all-in per bulan. Data diambil dari listing CariKosan.
        </p>
      </div>

      <section className="bg-background flex gap-4 rounded-lg border p-5" aria-live="polite">
        <span className="bg-brand-subtle grid size-10 shrink-0 place-items-center rounded-full">
          {/* eslint-disable-next-line @next/next/no-img-element -- Figma "chat-ai" icon */}
          <img src="/images/icon-chat-ai.svg" alt="" width={20} height={20} />
        </span>
        <div className="flex flex-1 flex-col gap-2.5">
          <h2 className="text-ink font-semibold">Ringkasan dari AI</h2>
          {turns.map((t, i) =>
            // The first question is ours, not the user's; only follow-ups are shown as questions.
            t.role === "user" ? (
              i > 0 && (
                <p key={i} className="text-ink-soft text-sm font-semibold">
                  Kamu: {t.content}
                </p>
              )
            ) : (
              <div key={i} className="flex flex-col gap-1">
                <p className="text-ink text-sm whitespace-pre-line">{t.content}</p>
                {t.unknown && t.unknown.length > 0 && (
                  <p className="text-muted-foreground text-xs">
                    Belum ada datanya di listing: {t.unknown.join(", ")}
                  </p>
                )}
              </div>
            ),
          )}
          {busy && <p className="text-ink-soft text-sm">Lagi membandingkan…</p>}
          {error && (
            <p role="alert" className="text-sogan text-sm">
              {error}
            </p>
          )}
          {/* FR-AI-CMP-02: answers come only from these listings */}
          {answer.length > 0 && (
            <p className="text-muted-foreground text-xs">
              Dari {rows.length} listing {verifiedAll ? "terverifikasi " : ""}yang kamu pilih
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void ask(draft, turns);
            }}
            className="border-border-strong bg-background focus-within:border-ring flex w-full items-center gap-3 rounded-md border py-2 pr-2 pl-3 lg:w-[560px]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- Figma "chat-ai" icon */}
            <img src="/images/icon-chat-ai.svg" alt="" width={20} height={20} />
            <input
              required
              maxLength={MAX_TURN_CHARS}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              aria-label="Tanya lagi tentang kos yang dibandingkan"
              placeholder="Tanya lagi, misal: mana yang boleh bawa tamu?"
              className="text-ink placeholder:text-muted-foreground min-w-0 flex-1 text-sm outline-none"
            />
            <button
              type="submit"
              aria-label="Kirim"
              disabled={busy || !rows.length}
              className="bg-primary hover:bg-brand-hover grid size-9 place-items-center rounded-sm text-white disabled:opacity-50"
            >
              <PaperPlaneRight size={18} />
            </button>
          </form>
        </div>
      </section>

      {table.isPending ? (
        <p className="text-ink-soft text-sm">Memuat tabel…</p>
      ) : (
        <div className="bg-background overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[720px] table-fixed border-collapse">
            <caption className="sr-only">Perbandingan {rows.length} kos</caption>
            <colgroup>
              <col className="w-[240px]" />
            </colgroup>
            <thead>
              <tr>
                <td />
                {rows.map((r) => (
                  <th key={r.listingId} scope="col" className={`${cell} text-left`}>
                    <span className="text-ink font-semibold">{r.title}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="[&>tr]:border-t">
              <tr>
                <th scope="row" className={rowHead}>
                  Harga all-in per bulan
                </th>
                {rows.map((r) => (
                  <td key={r.listingId} className={cell}>
                    <p className="text-ink text-lg leading-6 font-bold">
                      {rupiah(r.price.monthlyTotal)}
                    </p>
                    {includedNote(FEE_KEYS.filter((k) => r.price[k].mode === "included")) && (
                      <p className="text-success text-xs">
                        {includedNote(FEE_KEYS.filter((k) => r.price[k].mode === "included"))}
                      </p>
                    )}
                    {rows.length > 1 && r.price.monthlyTotal === cheapest && (
                      <div className="mt-1.5">
                        <Tag>Paling hemat</Tag>
                      </div>
                    )}
                  </td>
                ))}
              </tr>
              {campusId && (
                <tr>
                  <th scope="row" className={rowHead}>
                    Jarak ke {campus?.shortName ?? "kampus"}
                  </th>
                  {rows.map((r) => (
                    <td key={r.listingId} className={cell}>
                      <p className="text-ink leading-6">
                        {r.distanceKm == null ? "–" : formatKm(r.distanceKm)}
                      </p>
                      {distances.length > 1 && r.distanceKm === nearest && (
                        <div className="mt-1.5">
                          <Tag>Paling dekat</Tag>
                        </div>
                      )}
                    </td>
                  ))}
                </tr>
              )}
              <tr>
                <th scope="row" className={rowHead}>
                  Fasilitas
                </th>
                {rows.map((r) => (
                  <td key={r.listingId} className={cell}>
                    <ul className="flex flex-col gap-1.5 text-sm">
                      {facilities.map((f) =>
                        r.facilities.includes(f) ? (
                          <li key={f} className="text-ink flex items-center gap-2">
                            <Check size={16} className="text-icon" aria-hidden />
                            {FACILITY_LABELS[f]}
                          </li>
                        ) : (
                          <li key={f} className="text-muted-foreground flex items-center gap-2">
                            <X size={16} aria-hidden />
                            <span>
                              <span className="sr-only">Tidak ada: </span>
                              {FACILITY_LABELS[f]}
                            </span>
                          </li>
                        ),
                      )}
                      {!facilities.length && <li className="text-muted-foreground">–</li>}
                    </ul>
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className={rowHead}>
                  Aturan kos
                </th>
                {rows.map((r) => (
                  <td key={r.listingId} className={`${cell} text-ink text-sm`}>
                    <ul className="flex flex-col gap-1.5">
                      <li>{r.rules.cookingAllowed ? "Boleh masak" : "Nggak boleh masak"}</li>
                      <li>
                        {r.rules.curfew
                          ? `Jam malam ${r.rules.curfew.replace(":", ".")}`
                          : "Bebas jam malam"}
                      </li>
                      <li>{GUESTS[r.rules.guestPolicy]}</li>
                    </ul>
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className={rowHead}>
                  Pemilik
                </th>
                {rows.map((r) => (
                  <td key={r.listingId} className={cell}>
                    {r.ownerVerified ? (
                      <span className="bg-success-subtle text-success flex w-fit items-center gap-1 rounded-full px-2 py-1 text-xs font-medium">
                        <ShieldCheck size={14} className="text-success-icon" aria-hidden />
                        Terverifikasi
                      </span>
                    ) : (
                      <span className="bg-muted text-ink-soft flex w-fit items-center gap-1 rounded-full px-2 py-1 text-xs font-medium">
                        <ShieldWarning size={14} aria-hidden />
                        Belum diverifikasi
                      </span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className={rowHead}>
                  Rating penghuni
                </th>
                {rows.map((r) => (
                  <td key={r.listingId} className={`${cell} text-ink text-sm`}>
                    {r.rating.average == null ? (
                      <span className="text-muted-foreground">Belum ada ulasan</span>
                    ) : (
                      <span className="flex items-center gap-1.5">
                        <Star size={16} weight="fill" className="text-rating" aria-hidden />
                        {r.rating.average.toLocaleString("id-ID", {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 1,
                        })}{" "}
                        ({r.rating.count})
                      </span>
                    )}
                  </td>
                ))}
              </tr>
              <tr className="bg-cream">
                <td />
                {rows.map((r) => (
                  <td key={r.listingId} className={cell}>
                    <div className="flex gap-2">
                      <Link href={`/kos/${r.listingId}`} className={buttonVariants()}>
                        Lihat detail
                      </Link>
                      <button
                        type="button"
                        onClick={() => remove(r.listingId)}
                        aria-label={`Hapus ${r.title} dari perbandingan`}
                        className={buttonVariants({ variant: "ghost" })}
                      >
                        <Trash aria-hidden />
                        Hapus
                      </button>
                    </div>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
