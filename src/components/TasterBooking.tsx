import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, CalendarCheck, Clock, Globe, Loader2, Mail, RotateCcw, Video, X } from "lucide-react";

/**
 * Booking for the 25-min taster ($15) and the 4-week 1:1 package ($119.99, 4 × 50 min).
 *
 * Flow: pick time(s) in the student's own time zone → name/email → pay with
 * PayPal → lessons are added to Wonbin's Google Calendar with Meet links and
 * the student gets calendar invites by email. A package bought with the same
 * email as an earlier taster refunds the taster automatically (server side).
 *
 * Data: /api/booking/* (hours and prices live in api/_lib/booking-config.js).
 * Falls back to "email me to book" when the backend isn't configured.
 * Deep links: #booking (taster), #book-package (package).
 */

type Product = "taster" | "package";

type Config = {
  enabled: boolean;
  slots?: string[];
  paypalClientId?: string;
  price: string;
  lessonMinutes: number;
  lessons: number;
  firstWithinDays: number;
  contactEmail: string;
};

type Step = "pick" | "details" | "pay" | "done";
type Lesson = { start: string; meetLink: string | null };

declare global {
  interface Window {
    paypalBooking?: any;
  }
}

const LEVELS = ["Complete beginner", "I can read Hangul", "Basic conversation", "Intermediate or above"];
const FALLBACK: Record<Product, Config> = {
  taster: { enabled: false, price: "15.00", lessonMinutes: 25, lessons: 1, firstWithinDays: 21, contactEmail: "wonbinssem@gmail.com" },
  package: { enabled: false, price: "119.99", lessonMinutes: 50, lessons: 4, firstWithinDays: 21, contactEmail: "wonbinssem@gmail.com" },
};

const reveal = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-60px" },
  transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] as const },
};

function guessTz() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

function allTimeZones(current: string): string[] {
  const fn = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf;
  const list = fn ? fn("timeZone") : [];
  return list.includes(current) ? list : [current, ...list];
}

const dayKey = (iso: string, tz: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));

const fmt = (iso: string, tz: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { timeZone: tz, ...opts }).format(new Date(iso));

const longLabel = (iso: string, tz: string) =>
  `${fmt(iso, tz, { weekday: "short", month: "short", day: "numeric" })} · ${fmt(iso, tz, { hour: "numeric", minute: "2-digit" })}`;

const productFromHash = (): Product =>
  typeof window !== "undefined" && window.location.hash.toLowerCase() === "#book-package" ? "package" : "taster";

function loadPayPal(clientId: string): Promise<any> {
  if (window.paypalBooking) return Promise.resolve(window.paypalBooking);
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=USD&intent=capture&components=buttons&disable-funding=venmo,paylater`;
    s.setAttribute("data-namespace", "paypalBooking");
    s.async = true;
    s.onload = () => (window.paypalBooking ? resolve(window.paypalBooking) : reject(new Error("PayPal failed to load")));
    s.onerror = () => reject(new Error("PayPal failed to load"));
    document.body.appendChild(s);
  });
}

async function postJson(url: string, body: unknown) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Something went wrong. Please try again.");
  return j;
}

export default function TasterBooking() {
  const [product, setProduct] = useState<Product>(productFromHash);
  const [configs, setConfigs] = useState<Partial<Record<Product, Config>>>({});
  const [tz, setTz] = useState(guessTz);
  const [day, setDay] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [step, setStep] = useState<Step>("pick");
  const [form, setForm] = useState({ name: "", email: "", level: LEVELS[0], goal: "" });
  const [error, setError] = useState<string | null>(null);
  const [payLoading, setPayLoading] = useState(false);
  const [done, setDone] = useState<{ lessons: Lesson[]; tasterRefunded: boolean | null } | null>(null);
  const payRef = useRef<HTMLDivElement>(null);

  const cfg = configs[product];
  const need = cfg?.lessons ?? FALLBACK[product].lessons;
  const minutes = cfg?.lessonMinutes ?? FALLBACK[product].lessonMinutes;

  const load = useCallback((p: Product) => {
    fetch(`/api/booking/availability?product=${p}`)
      .then((r) => r.json())
      .then((j: Config) => setConfigs((c) => ({ ...c, [p]: j })))
      .catch(() => setConfigs((c) => ({ ...c, [p]: FALLBACK[p] })));
  }, []);
  useEffect(() => load(product), [load, product]);

  // #book-package / #booking switch the product
  useEffect(() => {
    const onHash = () => {
      const h = window.location.hash.toLowerCase();
      if (h === "#book-package" || h === "#booking") switchTo(productFromHash());
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function switchTo(p: Product) {
    setProduct(p);
    setPicked([]);
    setStep("pick");
    setError(null);
    setDone(null);
  }

  const zones = useMemo(() => allTimeZones(tz), [tz]);

  const byDay = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const s of cfg?.slots || []) {
      const k = dayKey(s, tz);
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(s);
    }
    return m;
  }, [cfg, tz]);

  useEffect(() => {
    if (!day || !byDay.has(day)) setDay(byDay.keys().next().value ?? null);
  }, [byDay, day]);

  const sortedPicked = useMemo(() => [...picked].sort(), [picked]);
  const pickedDays = useMemo(() => new Set(picked.map((s) => dayKey(s, tz))), [picked, tz]);

  // A time overlaps one already picked (lesson + 5-min gap)
  const clashes = (s: string) =>
    picked.some((p) => p !== s && Math.abs(Date.parse(p) - Date.parse(s)) < (minutes + 5) * 60000);

  const firstLimit = Date.now() + (cfg?.firstWithinDays ?? 21) * 86400000;
  const firstTooLate = sortedPicked.length > 0 && Date.parse(sortedPicked[0]) > firstLimit;
  const pickValid = picked.length === need && !firstTooLate;

  function toggle(s: string) {
    setError(null);
    if (need === 1) return setPicked([s]);
    if (picked.includes(s)) return setPicked(picked.filter((p) => p !== s));
    if (picked.length >= need || clashes(s)) return;
    setPicked([...picked, s]);
  }

  const priceNum = Number(cfg?.price ?? FALLBACK[product].price);
  const price = `$${priceNum % 1 === 0 ? priceNum.toFixed(0) : priceNum.toFixed(2)}`;
  const email = cfg?.contactEmail || "wonbinssem@gmail.com";
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim());
  const detailsValid = form.name.trim().length > 0 && emailValid;
  const mailSubject = product === "taster" ? "25-min taster lesson" : "4-week 1:1 lessons";

  // Render PayPal buttons on the pay step
  useEffect(() => {
    if (step !== "pay" || !cfg?.paypalClientId || picked.length !== need || !payRef.current) return;
    let cancelled = false;
    setPayLoading(true);
    const starts = [...picked].sort();
    loadPayPal(cfg.paypalClientId)
      .then((paypal) => {
        if (cancelled || !payRef.current) return;
        payRef.current.innerHTML = "";
        return paypal
          .Buttons({
            style: { layout: "vertical", shape: "pill", label: "pay", height: 48 },
            createOrder: async () => {
              setError(null);
              const j = await postJson("/api/booking/create-order", { product, starts });
              return j.id;
            },
            onApprove: async (data: { orderID: string }) => {
              try {
                const j = await postJson("/api/booking/book", { orderID: data.orderID, product, starts, timezone: tz, ...form });
                setDone({ lessons: j.lessons || [], tasterRefunded: j.tasterRefunded ?? null });
                setStep("done");
              } catch (e) {
                setError((e as Error).message);
                load(product);
              }
            },
            onError: (e: Error) => {
              setError(e?.message && !/^\[/.test(e.message) ? e.message : "Payment couldn't start. Please try again.");
              load(product);
            },
          })
          .render(payRef.current);
      })
      .catch((e) => setError(e.message))
      .finally(() => !cancelled && setPayLoading(false));
    return () => {
      cancelled = true;
    };
  }, [step, cfg?.paypalClientId, picked, need, product, tz, form, load]);

  return (
    <section id="booking" className="py-20 sm:py-24 bg-[#FAFAF7]">
      <div id="book-package" className="relative -top-24" aria-hidden />
      <div className="container mx-auto px-6 max-w-xl">
        <motion.div {...reveal} className="mb-6">
          <p className="text-xs font-black text-primary uppercase tracking-[0.22em]">Book a lesson</p>
          <h2 className="mt-3 text-3xl sm:text-4xl font-black text-foreground tracking-tight">
            {product === "taster" ? "Try a lesson first" : "Book your 4 lessons"}
          </h2>
          <p className="mt-3 text-[15px] text-muted-foreground">
            {product === "taster"
              ? "A real 25-minute lesson with me. We check your level, find what you need, and you leave with a clear plan."
              : "Pick four 50-minute lessons that fit your week. Every time is shown in your own time zone."}
          </p>
        </motion.div>

        {/* Product switch */}
        <div className="mb-4 grid grid-cols-2 gap-1 rounded-2xl bg-gray-100 p-1">
          {(["taster", "package"] as Product[]).map((p) => (
            <button
              key={p}
              onClick={() => switchTo(p)}
              className={`h-11 rounded-xl text-sm font-black transition-colors ${
                product === p ? "bg-white text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {p === "taster" ? "25-min taster · $15" : "4 lessons · $119.99"}
            </button>
          ))}
        </div>

        <motion.div {...reveal} className="rounded-3xl border border-gray-200 bg-white shadow-card p-6 sm:p-8">
          {/* Price + refund rule */}
          <div className="flex items-baseline gap-3">
            <span className="text-4xl font-black text-primary tracking-tight">{price}</span>
            <span className="text-sm font-bold text-muted-foreground">
              {product === "taster" ? "25 min · half the price of a regular lesson" : "4 lessons · 50 min each"}
            </span>
          </div>
          <div className="mt-4 rounded-2xl bg-primary/[0.06] border border-primary/15 p-4 flex gap-3">
            <RotateCcw size={18} className="text-primary shrink-0 mt-0.5" />
            <p className="text-sm text-foreground/85 leading-relaxed">
              {product === "taster" ? (
                <>
                  <span className="font-black text-foreground">Continue with regular lessons and I refund your $15 in full</span>, so
                  your taster ends up free.
                </>
              ) : (
                <>
                  <span className="font-black text-foreground">Took a taster lesson?</span> Book with the same email and your $15 taster
                  is refunded automatically.
                </>
              )}
            </p>
          </div>

          <div className="h-px bg-gray-100 my-6" />

          {!cfg && (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
              <Loader2 size={16} className="animate-spin" /> Loading my calendar…
            </div>
          )}

          {cfg && !cfg.enabled && (
            <div className="text-center space-y-4 py-2">
              <p className="text-sm text-muted-foreground">Email me with your time zone and a few times that work for you.</p>
              <a
                href={`mailto:${email}?subject=${encodeURIComponent(mailSubject)}`}
                className="inline-flex items-center justify-center gap-2 w-full h-14 rounded-2xl bg-foreground text-white font-black hover:bg-primary transition-colors"
              >
                <Mail size={17} /> Email to book
              </a>
            </div>
          )}

          {/* Step 1: pick time(s) */}
          {cfg?.enabled && step === "pick" && (
            <div>
              <label className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
                <Globe size={14} className="text-primary" />
                Your time zone
                <select
                  value={tz}
                  onChange={(e) => setTz(e.target.value)}
                  className="ml-auto max-w-[60%] truncate rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs font-bold text-foreground"
                >
                  {zones.map((z) => (
                    <option key={z} value={z}>
                      {z.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </label>

              {byDay.size === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  No open times right now.{" "}
                  <a className="text-primary font-bold" href={`mailto:${email}?subject=${encodeURIComponent(mailSubject)}`}>
                    Email me
                  </a>{" "}
                  and we'll find one.
                </p>
              ) : (
                <>
                  {need > 1 && (
                    <p className="mt-4 text-xs text-muted-foreground">
                      Pick {need} times. The first lesson should be within {Math.round((cfg.firstWithinDays || 21) / 7)} weeks.
                    </p>
                  )}

                  <div className="mt-3 -mx-1 flex gap-2 overflow-x-auto pb-2 px-1" data-lenis-prevent="true">
                    {[...byDay.keys()].map((k) => {
                      const first = byDay.get(k)![0];
                      const active = k === day;
                      return (
                        <button
                          key={k}
                          onClick={() => setDay(k)}
                          className={`relative shrink-0 w-[68px] rounded-2xl border py-2.5 text-center transition-colors ${
                            active ? "bg-primary border-primary text-white" : "border-gray-200 hover:border-primary/40"
                          }`}
                        >
                          {pickedDays.has(k) && (
                            <span className={`absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full ${active ? "bg-white" : "bg-primary"}`} />
                          )}
                          <span className={`block text-[10px] font-black uppercase tracking-wider ${active ? "text-white/80" : "text-muted-foreground"}`}>
                            {fmt(first, tz, { weekday: "short" })}
                          </span>
                          <span className="block text-lg font-black leading-tight">{fmt(first, tz, { day: "numeric" })}</span>
                          <span className={`block text-[10px] font-bold ${active ? "text-white/80" : "text-muted-foreground"}`}>
                            {fmt(first, tz, { month: "short" })}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-4 grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {(day ? byDay.get(day) || [] : []).map((s) => {
                      const on = picked.includes(s);
                      const off = !on && need > 1 && (picked.length >= need || clashes(s));
                      return (
                        <button
                          key={s}
                          disabled={off}
                          onClick={() => toggle(s)}
                          className={`h-11 rounded-xl border text-sm font-bold transition-colors ${
                            on
                              ? "bg-primary border-primary text-white"
                              : off
                              ? "border-gray-100 text-gray-300"
                              : "border-gray-200 hover:border-primary/50 text-foreground"
                          }`}
                        >
                          {fmt(s, tz, { hour: "numeric", minute: "2-digit" })}
                        </button>
                      );
                    })}
                  </div>

                  {need > 1 && (
                    <div className="mt-5 rounded-2xl bg-gray-50 p-4">
                      <p className="text-xs font-black uppercase tracking-wider text-muted-foreground">
                        Your lessons · {picked.length}/{need}
                      </p>
                      {sortedPicked.length === 0 ? (
                        <p className="mt-2 text-sm text-muted-foreground">Tap a time to add it.</p>
                      ) : (
                        <ul className="mt-2 space-y-1.5">
                          {sortedPicked.map((s, i) => (
                            <li key={s} className="flex items-center gap-2 text-sm">
                              <span className="w-5 text-primary font-black">{i + 1}</span>
                              <span className="flex-1 font-bold text-foreground">{longLabel(s, tz)}</span>
                              <button
                                onClick={() => setPicked(picked.filter((p) => p !== s))}
                                className="w-7 h-7 rounded-full hover:bg-gray-200 flex items-center justify-center text-muted-foreground"
                                aria-label="Remove"
                              >
                                <X size={14} />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                      {firstTooLate && (
                        <p className="mt-2 text-xs font-bold text-red-600">
                          Please make the first lesson within {Math.round((cfg.firstWithinDays || 21) / 7)} weeks.
                        </p>
                      )}
                    </div>
                  )}

                  <button
                    disabled={!pickValid}
                    onClick={() => {
                      setError(null);
                      setStep("details");
                    }}
                    className="mt-6 w-full h-14 rounded-2xl bg-foreground text-white font-black disabled:opacity-30 hover:bg-primary transition-colors"
                  >
                    {need === 1
                      ? picked[0]
                        ? `Continue · ${fmt(picked[0], tz, { weekday: "short", hour: "numeric", minute: "2-digit" })}`
                        : "Pick a time"
                      : picked.length < need
                      ? `Pick ${need - picked.length} more`
                      : "Continue"}
                  </button>
                </>
              )}
            </div>
          )}

          {/* Step 2: details */}
          {cfg?.enabled && step === "details" && (
            <div className="space-y-4">
              <BackLink onClick={() => setStep("pick")} />
              <LessonSummary starts={sortedPicked} tz={tz} minutes={minutes} />
              <Field label="Your name">
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full h-12 rounded-xl border border-gray-200 px-4 text-sm focus:outline-none focus:border-primary"
                  autoComplete="name"
                />
              </Field>
              <Field label={product === "package" ? "Email (use the same one as your taster lesson, if you had one)" : "Email (the calendar invite goes here)"}>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full h-12 rounded-xl border border-gray-200 px-4 text-sm focus:outline-none focus:border-primary"
                  autoComplete="email"
                />
              </Field>
              <Field label="Your Korean level">
                <select
                  value={form.level}
                  onChange={(e) => setForm({ ...form, level: e.target.value })}
                  className="w-full h-12 rounded-xl border border-gray-200 px-3 text-sm bg-white focus:outline-none focus:border-primary"
                >
                  {LEVELS.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </Field>
              <Field label="What do you want to be able to do in Korean? (optional)">
                <textarea
                  value={form.goal}
                  onChange={(e) => setForm({ ...form, goal: e.target.value })}
                  rows={3}
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm focus:outline-none focus:border-primary resize-none"
                />
              </Field>
              <button
                disabled={!detailsValid}
                onClick={() => {
                  setError(null);
                  setStep("pay");
                }}
                className="w-full h-14 rounded-2xl bg-foreground text-white font-black disabled:opacity-30 hover:bg-primary transition-colors"
              >
                Continue to payment · {price}
              </button>
            </div>
          )}

          {/* Step 3: pay */}
          {cfg?.enabled && step === "pay" && (
            <div className="space-y-4">
              <BackLink onClick={() => setStep("details")} />
              <LessonSummary starts={sortedPicked} tz={tz} minutes={minutes} />
              <p className="text-sm text-muted-foreground">
                Pay {price} to confirm. You'll get Google Calendar invites with the video link right after.
              </p>
              {payLoading && (
                <div className="flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground">
                  <Loader2 size={16} className="animate-spin" /> Loading PayPal…
                </div>
              )}
              <div ref={payRef} />
            </div>
          )}

          {/* Step 4: done */}
          {step === "done" && done && (
            <div className="text-center space-y-4 py-2">
              <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                <CalendarCheck size={26} className="text-primary" />
              </div>
              <h3 className="text-xl font-black text-foreground">You're booked!</h3>
              <ul className="space-y-1.5">
                {done.lessons.map((l) => (
                  <li key={l.start} className="text-sm text-foreground/80">
                    {fmt(l.start, tz, { weekday: "long", month: "long", day: "numeric" })} ·{" "}
                    {fmt(l.start, tz, { hour: "numeric", minute: "2-digit", timeZoneName: "short" })}
                  </li>
                ))}
              </ul>
              <p className="text-sm text-muted-foreground">
                Calendar {done.lessons.length > 1 ? "invites are" : "invite is"} on the way to {form.email}.
              </p>
              {done.tasterRefunded && (
                <p className="text-sm font-bold text-primary">Your $15 taster has been refunded to your PayPal.</p>
              )}
              {done.lessons[0]?.meetLink && (
                <a
                  href={done.lessons[0].meetLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 text-sm font-black text-primary hover:underline"
                >
                  <Video size={16} /> Google Meet link
                </a>
              )}
              <p className="text-xs text-muted-foreground">
                Need a different time? Email{" "}
                <a className="text-primary font-bold" href={`mailto:${email}`}>
                  {email}
                </a>
                .
              </p>
            </div>
          )}

          {error && <p className="mt-4 text-sm font-bold text-red-600 text-center">{error}</p>}
        </motion.div>

        <p className="mt-4 text-xs text-muted-foreground text-center leading-relaxed">
          {product === "taster"
            ? "Paid securely through PayPal. When you book the 4-week lessons with the same email, the $15 goes back to your PayPal automatically."
            : "Paid securely through PayPal. Need to move a lesson? Email me at least 24 hours before."}
        </p>
      </div>
    </section>
  );
}

function BackLink({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-muted-foreground hover:text-primary">
      <ArrowLeft size={14} /> Back
    </button>
  );
}

function LessonSummary({ starts, tz, minutes }: { starts: string[]; tz: string; minutes: number }) {
  return (
    <div className="rounded-2xl bg-gray-50 p-4 flex items-start gap-3">
      <Clock size={18} className="text-primary shrink-0 mt-0.5" />
      <div className="min-w-0">
        {starts.map((s) => (
          <p key={s} className="text-sm font-black text-foreground">
            {longLabel(s, tz)}
          </p>
        ))}
        <p className="text-xs text-muted-foreground mt-0.5">
          {minutes} minutes each · {tz.replace(/_/g, " ")} time · Google Meet
        </p>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-bold text-muted-foreground mb-1.5">{label}</span>
      {children}
    </label>
  );
}
