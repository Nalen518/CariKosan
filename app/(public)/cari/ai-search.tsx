"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Check,
  Columns,
  MapTrifold,
  PaperPlaneRight,
  SlidersHorizontal,
  X,
} from "@phosphor-icons/react";
import { Alert } from "@/components/alert";
import { ListingCard, toCardProps } from "@/components/listing-card";
import { buttonVariants } from "@/components/ui/button";
import { ApiProblem, apiGet, apiPost } from "@/lib/api-client";
import {
  MAX_TURNS,
  MAX_TURN_CHARS,
  type AiFilters,
  type AiMessage,
  type AiSearchResponse,
} from "@/lib/contracts/ai";
import type { ListingCard as ApiListingCard } from "@/lib/contracts/listings";
import { FACILITY_LABELS, GENDER_LABELS, formatKm } from "@/lib/listing-labels";
import { rupiah } from "@/lib/pricing";
import { toQueryString } from "@/lib/search-params";

// Figma 02 AI Results. FR-AI-S-02 (ranked results), FR-AI-S-03 (relaxed "Hampir cocok"), FR-AI-S-04
// (grounded, source line), FR-AI-C-01..03 (clarifying chips, earlier constraints carry over through
// `filters`), FR-AI-S-07 (open as filters), FR-FAV-02 (pick 2–3 to compare). API AI-01, REF-01.
// The server is stateless: the conversation lives in sessionStorage so Back from a listing restores it.

type Campus = { id: string; name: string; shortName: string };
type Turn = AiMessage & { clarification?: AiSearchResponse["clarification"]; sourceCount?: number };
type State = { turns: Turn[]; filters: AiFilters | null; last: AiSearchResponse | null };

const EMPTY: State = { turns: [], filters: null, last: null };
const STATE_KEY = "carikosan:ai-search";
const SESSION_KEY = "carikosan:ai-session";
const MAX_COMPARE = 3;

const chip =
  "flex h-9 items-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap";

function load<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function save(key: string, value: unknown) {
  try {
    sessionStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value));
  } catch {
    // private mode / storage blocked: the page still works for this visit
  }
}
function sessionId(): string {
  const existing = load<string>(SESSION_KEY);
  if (existing) return existing;
  const id = crypto.randomUUID();
  save(SESSION_KEY, JSON.stringify(id));
  return id;
}

/** AI-01 takes ≤ 20 turns starting with the user; older turns drop off (filters still carry them). */
function window(turns: Turn[]): AiMessage[] {
  let msgs = turns.map(({ role, content }) => ({
    role,
    content: content.slice(0, MAX_TURN_CHARS),
  }));
  if (msgs.length > MAX_TURNS) msgs = msgs.slice(-MAX_TURNS);
  while (msgs.length && msgs[0].role !== "user") msgs = msgs.slice(1);
  return msgs;
}

/** "Dipahami AI" chips: what the filters say, in words. quietPreference is not a filter (D-AI). */
function understood(f: AiFilters, campuses: Campus[]): string[] {
  const campus = campuses.find((c) => c.id === f.campusId)?.shortName;
  return [
    f.gender && GENDER_LABELS[f.gender],
    f.priceMin != null && f.priceMax != null
      ? `${rupiah(f.priceMin)} sampai ${rupiah(f.priceMax)}`
      : f.priceMax != null
        ? `Maks ${rupiah(f.priceMax)}`
        : f.priceMin != null && `Min ${rupiah(f.priceMin)}`,
    campus &&
      (f.maxDistanceKm ? `Maks ${formatKm(f.maxDistanceKm)} dari ${campus}` : `Dekat ${campus}`),
    f.cookingAllowed === true && "Boleh masak",
    f.cookingAllowed === false && "Nggak masak",
    f.noCurfew === true && "Tanpa jam malam",
    ...f.facilities.map((k) => FACILITY_LABELS[k]),
    ...f.area,
  ].filter((x): x is string => Boolean(x));
}

/** FR-AI-S-07: the same filters as LST-01 query params for /kos. */
function asFilterQuery(f: AiFilters): Record<string, string> {
  const q: Record<string, string> = {};
  if (f.gender) q.gender = f.gender;
  if (f.priceMin != null) q.priceMin = String(f.priceMin);
  if (f.priceMax != null) q.priceMax = String(f.priceMax);
  if (f.campusId) q.campusId = f.campusId;
  if (f.campusId && f.maxDistanceKm) q.maxDistanceKm = String(f.maxDistanceKm);
  if (f.cookingAllowed != null) q.cookingAllowed = String(f.cookingAllowed);
  if (f.noCurfew) q.noCurfew = "true";
  if (f.facilities.length) q.facilities = f.facilities.join(",");
  if (f.area.length) q.area = f.area.join(",");
  return q;
}

function UserBubble({ children }: { children: React.ReactNode }) {
  return (
    <p className="bg-ink max-w-[280px] self-end rounded-lg rounded-br-[4px] px-3 py-2 text-sm whitespace-pre-line text-white">
      {children}
    </p>
  );
}

function AiBubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-2">
      <span className="bg-brand-subtle grid size-7 shrink-0 place-items-center rounded-full">
        {/* eslint-disable-next-line @next/next/no-img-element -- Figma "chat-ai" icon */}
        <img src="/images/icon-chat-ai.svg" alt="" width={16} height={16} />
      </span>
      <div className="bg-muted text-ink flex flex-1 flex-col gap-2 rounded-lg rounded-tl-[4px] px-3 py-2 text-sm">
        {children}
      </div>
    </div>
  );
}

function errorText(err: unknown): string {
  if (err instanceof ApiProblem) {
    if (err.problem.code === "RATE_LIMITED")
      return "Kamu sudah banyak bertanya. Tunggu sebentar, atau pakai filter dulu.";
    if (err.problem.code === "ACCOUNT_RESTRICTED")
      return "Pencarian AI sedang dibatasi untuk akun atau sesi ini. Kamu tetap bisa pakai filter.";
    if (err.problem.code === "AI_UNAVAILABLE")
      return "AI lagi nggak bisa dipakai. Coba lagi nanti, atau pakai filter dulu.";
    if (err.problem.status === 401) return "Sesi kamu habis. Masuk lagi dulu ya.";
  }
  return "Belum berhasil. Coba kirim lagi.";
}

export function AiSearch() {
  const router = useRouter();
  const params = useSearchParams();
  const [state, setState] = useState<State>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const started = useRef(false);
  const bottom = useRef<HTMLDivElement>(null);

  const campuses = useQuery({
    queryKey: ["campuses"],
    queryFn: async () => (await apiGet<{ data: Campus[] }>("/campuses")).data,
    staleTime: Infinity,
  });

  async function send(text: string, base: State) {
    const content = text.trim().slice(0, MAX_TURN_CHARS);
    if (!content || busy) return;
    const turns: Turn[] = [...base.turns, { role: "user", content }];
    setState({ ...base, turns });
    setBusy(true);
    setError(null);
    setDraft("");
    try {
      const res = await apiPost<AiSearchResponse>("/ai/search", {
        sessionId: sessionId(),
        messages: window(turns),
        filters: base.filters,
      });
      const next: State = {
        turns: [
          ...turns,
          {
            role: "assistant",
            content: res.reply || res.clarification?.question || "",
            clarification: res.type === "clarification" ? res.clarification : null,
            sourceCount: res.type === "results" ? res.results.length : undefined,
          },
        ],
        // A clarification keeps the earlier constraints; results bring the updated set.
        filters: res.filters,
        last: res.type === "clarification" ? base.last : res,
      };
      setState(next);
      setPicked([]);
      save(STATE_KEY, next);
    } catch (err) {
      setError(errorText(err));
      setState(base);
      setDraft(content);
    } finally {
      setBusy(false);
    }
  }

  // First load: a new question from the Home box (?q=) starts a new conversation; otherwise restore
  // from sessionStorage (browser-only, so it has to happen after mount).
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const q = params.get("q")?.trim();
    const restored = load<State>(STATE_KEY);
    if (q) {
      router.replace("/cari", { scroll: false });
      void send(q, EMPTY);
    } else if (restored) {
      setState(restored);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once on mount
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    // Braces matter: newer Chromium returns a Promise from scrollIntoView.
    bottom.current?.scrollIntoView({ block: "nearest" });
  }, [state.turns.length]);

  function restart() {
    setState(EMPTY);
    setPicked([]);
    setError(null);
    try {
      sessionStorage.removeItem(STATE_KEY);
    } catch {}
  }

  function toggle(id: string) {
    setPicked((p) =>
      p.includes(id) ? p.filter((x) => x !== id) : p.length < MAX_COMPARE ? [...p, id] : p,
    );
  }

  const last = state.last;
  const campusList = campuses.data ?? [];
  const campus = campusList.find((c) => c.id === last?.filters.campusId);
  const results = last?.type === "results" ? last.results : [];
  const relaxed = last?.relaxed ?? [];
  const chips = last ? understood(last.filters, campusList) : [];
  const filterQuery = last ? asFilterQuery(last.filters) : {};
  const byId = new Map(results.map((l) => [l.id, l]));
  const compareHref = `/bandingkan${toQueryString({
    ids: picked.join(","),
    ...(campus && { campusId: campus.id }),
  })}`;

  const card = (l: ApiListingCard) => {
    const on = picked.includes(l.id);
    return (
      <div key={l.id} className="flex flex-col gap-2">
        <ListingCard {...toCardProps(l, campus?.shortName)} />
        <label className="text-ink-soft flex cursor-pointer items-center gap-2 self-start text-sm">
          <input
            type="checkbox"
            checked={on}
            disabled={!on && picked.length >= MAX_COMPARE}
            onChange={() => toggle(l.id)}
            className="accent-primary size-4"
          />
          Pilih untuk dibandingkan
        </label>
      </div>
    );
  };

  return (
    <main className="mx-auto flex w-full max-w-[1440px] flex-col items-stretch gap-8 px-4 pt-6 pb-12 lg:flex-row lg:items-start lg:px-20">
      <aside
        aria-label="Cari pakai AI"
        className="bg-background flex max-h-[70vh] w-full shrink-0 flex-col gap-4 rounded-lg border p-4 lg:sticky lg:top-6 lg:max-h-[calc(100vh-48px)] lg:w-[400px] lg:p-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-ink font-semibold">Cari pakai AI</h2>
          {state.turns.length > 0 && (
            <button
              type="button"
              onClick={restart}
              className={buttonVariants({ variant: "ghost" })}
            >
              Mulai ulang
            </button>
          )}
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto" aria-live="polite">
          {state.turns.length === 0 && !busy && (
            <AiBubble>
              <p>
                Ceritain kos yang kamu cari: kampus, budget, putra atau putri, fasilitas. Aku
                carikan dari listing CariKosan.
              </p>
            </AiBubble>
          )}
          {state.turns.map((t, i) =>
            t.role === "user" ? (
              <UserBubble key={i}>{t.content}</UserBubble>
            ) : (
              <AiBubble key={i}>
                <p className="whitespace-pre-line">{t.content}</p>
                {t.clarification && i === state.turns.length - 1 && (
                  <div className="flex flex-wrap gap-2">
                    {t.clarification.options.map((o) => (
                      <button
                        key={o.value}
                        type="button"
                        disabled={busy}
                        onClick={() => void send(o.label, state)}
                        className={`${chip} border-border-strong bg-background text-ink hover:bg-muted`}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                )}
                {t.sourceCount != null && t.sourceCount > 0 && (
                  <p className="text-muted-foreground text-xs">
                    Dari {t.sourceCount} listing CariKosan
                  </p>
                )}
              </AiBubble>
            ),
          )}
          {busy && (
            <AiBubble>
              <p className="text-ink-soft">Lagi nyariin…</p>
            </AiBubble>
          )}
          <div ref={bottom} />
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send(draft, state);
          }}
          className="border-border-strong bg-background focus-within:border-ring flex items-center gap-3 rounded-md border py-2 pr-2 pl-3"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- Figma "chat-ai" icon */}
          <img src="/images/icon-chat-ai.svg" alt="" width={20} height={20} />
          <input
            required
            maxLength={MAX_TURN_CHARS}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            aria-label={state.turns.length ? "Tambah permintaan" : "Ceritain kos yang kamu cari"}
            placeholder={
              state.turns.length ? "Misal: ada parkir motor" : "Misal: kos putri dekat FT UGM"
            }
            className="text-ink placeholder:text-muted-foreground min-w-0 flex-1 text-sm outline-none"
          />
          <button
            type="submit"
            aria-label="Kirim"
            disabled={busy}
            className="bg-primary hover:bg-brand-hover grid size-9 place-items-center rounded-sm text-white disabled:opacity-50"
          >
            <PaperPlaneRight size={18} />
          </button>
        </form>
        {error && (
          <p role="alert" className="text-sogan text-sm">
            {error}{" "}
            <Link href="/kos" className="underline">
              Pakai filter
            </Link>
          </p>
        )}
        <Alert tone="info" title="Hasil cuma dari listing CariKosan">
          AI CariKosan nggak bakal ngarang listing. Permintaanmu dicatat untuk keamanan.
        </Alert>
      </aside>

      <section className="flex w-full min-w-0 flex-col gap-5 lg:w-[848px]">
        {!last ? (
          <div className="bg-background flex flex-col gap-2 rounded-lg border p-6">
            <h1 className="text-ink text-[28px] leading-9 font-bold tracking-[-0.25px]">
              Cari kos pakai AI
            </h1>
            <p className="text-ink-soft text-sm">
              {busy
                ? "Sebentar, lagi dicarikan…"
                : "Hasilnya muncul di sini. Kalau lebih suka atur sendiri, pakai filter."}
            </p>
            <Link href="/kos" className={`${buttonVariants({ variant: "ghost" })} self-start`}>
              <SlidersHorizontal aria-hidden />
              Lebih suka pakai filter
            </Link>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h1 className="text-ink text-[28px] leading-9 font-bold tracking-[-0.25px]">
                  {last.type === "out_of_scope"
                    ? "Belum ada hasil"
                    : relaxed.length
                      ? "Nggak ada yang cocok persis"
                      : `${results.length} kos cocok`}
                </h1>
                {results.length > 0 && (
                  <p className="text-ink-soft text-sm">
                    Pemilik terverifikasi di atas, lalu yang paling cocok
                    {campus ? ` dan paling dekat ke ${campus.shortName}` : ""}
                  </p>
                )}
              </div>
              <Link
                href={`/kos${toQueryString({ ...filterQuery, view: "peta" })}`}
                className={buttonVariants({ variant: "ghost" })}
              >
                <MapTrifold aria-hidden />
                Peta
              </Link>
            </div>

            {chips.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-muted-foreground text-sm">Dipahami AI:</span>
                <ul className="flex flex-wrap gap-2">
                  {chips.map((f) => (
                    <li key={f} className={`${chip} border-primary bg-brand-subtle text-primary`}>
                      <Check size={16} aria-hidden />
                      {f}
                    </li>
                  ))}
                </ul>
                <Link
                  href={`/kos${toQueryString(filterQuery)}`}
                  className={buttonVariants({ variant: "ghost" })}
                >
                  <SlidersHorizontal aria-hidden />
                  Ubah filter
                </Link>
              </div>
            )}

            {relaxed.length === 0 && results.length > 0 && (
              <div className="grid w-full grid-cols-1 gap-6 sm:grid-cols-2 lg:w-[824px]">
                {results.map(card)}
              </div>
            )}

            {relaxed.length > 0 && results.length > 0 && (
              // FR-AI-S-03: closest matches with the relaxed criteria explained
              <div className="flex flex-col gap-4">
                <h2 className="text-ink text-xl leading-7 font-semibold">Hampir cocok</h2>
                <p className="text-ink-soft text-sm">
                  {relaxed.map((r) => r.explanation).join(", ")}. Kriteria lain tetap sama.
                </p>
                <div className="grid w-full grid-cols-1 gap-6 sm:grid-cols-2 lg:w-[824px]">
                  {results.map(card)}
                </div>
              </div>
            )}

            {results.length === 0 && (
              <p className="bg-background text-ink-soft rounded-lg border p-6 text-sm">
                {last.type === "out_of_scope"
                  ? "Coba ceritakan kos yang kamu cari, misalnya kampus, budget, atau fasilitas."
                  : "Belum ada kos yang cocok. Coba longgarkan permintaanmu, atau pakai filter."}
              </p>
            )}

            {picked.length > 0 && (
              <div className="bg-ink sticky bottom-6 flex flex-wrap items-center justify-between gap-4 rounded-[14px] py-3.5 pr-3.5 pl-5">
                <p className="text-sm font-semibold text-white">
                  {picked.length} kos dipilih:{" "}
                  {picked.map((id) => byId.get(id)?.kosName ?? "").join(", ")}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPicked([])}
                    aria-label="Batal pilih"
                    className="grid size-10 place-items-center rounded-md text-white hover:bg-white/10"
                  >
                    <X aria-hidden />
                  </button>
                  {picked.length >= 2 ? (
                    <Link href={compareHref} className={buttonVariants()}>
                      <Columns aria-hidden />
                      Bandingkan
                    </Link>
                  ) : (
                    <span className="text-sm text-white/70">Pilih 1 lagi untuk membandingkan</span>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
