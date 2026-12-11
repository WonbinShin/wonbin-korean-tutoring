import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, CalendarCheck, Check, Clock, Globe, Loader2, Mail, RotateCcw, Video } from "lucide-react";

/**
 * 25-min taster lesson: $15, refunded if the student continues with regular lessons.
 *
 * Flow: pick a time (shown in the student's own time zone) → name/email →
 * pay $15 with PayPal → the lesson is added to Wonbin's Google Calendar with a
 * Meet link and the student gets a calendar invite by email.
 *
 * Data comes from /api/booking/* (see api/_lib/booking-config.js for hours).
 * If the booking backend isn't configured, it falls back to "email me to book".
 */

type Config = {
  enabled: boolean;
  slots?: string[];
  paypalClientId?: string;
  price: string;
  lessonMinutes: number;
  contactEmail: string;
};

type Step = "pick" | "details" | "pay" | "done";

declare global {
  interface Window {
    paypalBooking?: any;
  }
}

const LEVELS = ["Complete beginner", "I can read Hangul", "Basic conversation", "Intermediate or above"];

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
  const [cfg, setCfg] = useState<Config | null>(null);
  const [tz, setTz] = useState(guessTz);
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [step, setStep] = useState<Step>("pick");
  const [form, setForm] = useState({ name: "", email: "", level: LEVELS[0], goal: "" });
  const [error, setError] = useState<string | null>(null);
  const [payLoading, setPayLoading] = useState(false);
  const [done, setDone] = useState<{ start: string; meetLink: string | null } | null>(null);
  const payRef = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    fetch("/api/booking/availability")
      .then((r) => r.json())
      .then((j: Config) => setCfg(j))
      .catch(() => setCfg({ enabled: false, price: "15.00", lessonMinutes: 25, contactEmail: "wonbinssem@gmail.com" }));
  }, []);
  useEffect(load, [load]);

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

  const price = cfg ? `$${Number(cfg.price).toFixed(0)}` : "$15";
  const email = cfg?.contactEmail || "wonbinssem@gmail.com";
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim());
  const detailsValid = form.name.trim().length > 0 && emailValid;

  // Render PayPal buttons on the pay step
  useEffect(() => {
    if (step !== "pay" || !cfg?.paypalClientId || !slot || !payRef.current) return;
    let cancelled = false;
    setPayLoading(true);
    loadPayPal(cfg.paypalClientId)
      .then((paypal) => {
        if (cancelled || !payRef.current) return;
        payRef.current.innerHTML = "";
        return paypal
          .Buttons({
            style: { layout: "vertical", shape: "pill", label: "pay", height: 48 },
            createOrder: async () => {
              setError(null);
              const j = await postJson("/api/booking/create-order", { start: slot });
              return j.id;
            },
            onApprove: async (data: { orderID: string }) => {
              try {
                const j = await postJson("/api/booking/book", {
                  orderID: data.orderID,
                  start: slot,
                  timezone: tz,
                  ...form,
                });
                setDone({ start: j.start, meetLink: j.meetLink });
                setStep("done");
              } catch (e) {
                setError((e as Error).message);
                load();
              }
            },
            onError: (e: Error) => {
              setError(e?.message && !/^\[/.test(e.message) ? e.message : "Payment couldn't start. Please try again.");
              load();
            },
          })
          .render(payRef.current);
      })
      .catch((e) => setError(e.message))
      .finally(() => !cancelled && setPayLoading(false));
    return () => {
      cancelled = true;
    };
  }, [step, cfg?.paypalClientId, slot, tz, form, load]);

  const slotLabel = slot
    ? `${fmt(slot, tz, { weekday: "long", month: "long", day: "numeric" })} · ${fmt(slot, tz, { hour: "numeric", minute: "2-digit" })}`
    : "";

  return (
    <section id="booking" className="py-20 sm:py-24 bg-[#FAFAF7]">
      <div className="container mx-auto px-6 max-w-xl">
        <motion.div {...reveal} className="mb-8">
          <p className="text-xs font-black text-primary uppercase tracking-[0.22em]">Taster Lesson</p>
          <h2 className="mt-3 text-3xl sm:text-4xl font-black text-foreground tracking-tight">Try a lesson first</h2>
          <p className="mt-3 text-[15px] text-muted-foreground">
            A real 25-minute lesson with me. We check your level, find what you need, and you leave with a clear plan.
          </p>
        </motion.div>

        <motion.div {...reveal} className="rounded-3xl border border-gray-200 bg-white shadow-card p-6 sm:p-8">
          {/* Price + refund rule */}
          <div className="flex items-baseline gap-3">
            <span className="text-4xl font-black text-primary tracking-tight">{price}</span>
            <span className="text-sm font-bold text-muted-foreground">25 min · half the price of a regular lesson</span>
          </div>
          <div className="mt-4 rounded-2xl bg-primary/[0.06] border border-primary/15 p-4 flex gap-3">
            <RotateCcw size={18} className="text-primary shrink-0 mt-0.5" />
            <p className="text-sm text-foreground/85 leading-relaxed">
              <span className="font-black text-foreground">Continue with regular lessons and I refund your {price} in full</span>, so
              your taster ends up free.
            </p>
          </div>

          <div className="h-px bg-gray-100 my-6" />

          {/* Loading */}
          {!cfg && (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
              <Loader2 size={16} className="animate-spin" /> Loading my calendar…
            </div>
          )}

          {/* Fallback: booking backend not set up */}
          {cfg && !cfg.enabled && (
            <div className="text-center space-y-4 py-2">
              <p className="text-sm text-muted-foreground">Email me with your time zone and a few times that work for you.</p>
              <a
                href={`mailto:${email}?subject=${encodeURIComponent("25-min taster lesson")}`}
                className="inline-flex items-center justify-center gap-2 w-full h-14 rounded-2xl bg-foreground text-white font-black hover:bg-primary transition-colors"
              >
                <Mail size={17} /> Email to book your taster
              </a>
            </div>
          )}

          {/* Step 1: pick a time */}
          {cfg?.enabled && step === "pick" && (
            <div>
              <label className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
                <Globe size={14} className="text-primary" />
                Your time zone
                <select
                  value={tz}
                  onChange={(e) => {
                    setTz(e.target.value);
                    setSlot(null);
                  }}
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
                  <a className="text-primary font-bold" href={`mailto:${email}?subject=${encodeURIComponent("25-min taster lesson")}`}>
                    Email me
                  </a>{" "}
                  and we'll find one.
                </p>
              ) : (
                <>
                  <div className="mt-4 -mx-1 flex gap-2 overflow-x-auto pb-2 px-1" data-lenis-prevent="true">
                    {[...byDay.keys()].map((k) => {
                      const first = byDay.get(k)![0];
                      const active = k === day;
                      return (
                        <button
                          key={k}
                          onClick={() => {
                            setDay(k);
                            setSlot(null);
                          }}
                          className={`shrink-0 w-[68px] rounded-2xl border py-2.5 text-center transition-colors ${
                            active ? "bg-primary border-primary text-white" : "border-gray-200 hover:border-primary/40"
                          }`}
                        >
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
                    {(day ? byDay.get(day) || [] : []).map((s) => (
                      <button
                        key={s}
                        onClick={() => setSlot(s)}
                        className={`h-11 rounded-xl border text-sm font-bold transition-colors ${
                          s === slot ? "bg-primary border-primary text-white" : "border-gray-200 hover:border-primary/50 text-foreground"
                        }`}
                      >
                        {fmt(s, tz, { hour: "numeric", minute: "2-digit" })}
                      </button>
                    ))}
                  </div>

                  <button
                    disabled={!slot}
                    onClick={() => {
                      setError(null);
                      setStep("details");
                    }}
                    className="mt-6 w-full h-14 rounded-2xl bg-foreground text-white font-black disabled:opacity-30 hover:bg-primary transition-colors"
                  >
                    {slot ? `Continue · ${fmt(slot, tz, { weekday: "short", hour: "numeric", minute: "2-digit" })}` : "Pick a time"}
                  </button>
                </>
              )}
            </div>
          )}

          {/* Step 2: details */}
          {cfg?.enabled && step === "details" && (
            <div className="space-y-4">
              <BackLink onClick={() => setStep("pick")} />
              <SlotSummary label={slotLabel} tz={tz} />
              <Field label="Your name">
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full h-12 rounded-xl border border-gray-200 px-4 text-sm focus:outline-none focus:border-primary"
                  autoComplete="name"
                />
              </Field>
              <Field label="Email (the calendar invite goes here)">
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
              <SlotSummary label={slotLabel} tz={tz} />
              <p className="text-sm text-muted-foreground">
                Pay {price} to confirm. You'll get a Google Calendar invite with the video link right after.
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
              <p className="text-sm text-foreground/80">
                {fmt(done.start, tz, { weekday: "long", month: "long", day: "numeric" })} ·{" "}
                {fmt(done.start, tz, { hour: "numeric", minute: "2-digit", timeZoneName: "short" })}
              </p>
              <p className="text-sm text-muted-foreground">A calendar invite is on its way to {form.email}.</p>
              {done.meetLink && (
                <a
                  href={done.meetLink}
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
          Paid securely through PayPal. When you book your first regular package, the {price} goes back to the same PayPal account.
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

function SlotSummary({ label, tz }: { label: string; tz: string }) {
  return (
    <div className="rounded-2xl bg-gray-50 p-4 flex items-start gap-3">
      <Clock size={18} className="text-primary shrink-0 mt-0.5" />
      <div>
        <p className="text-sm font-black text-foreground">{label}</p>
        <p className="text-xs text-muted-foreground mt-0.5">
          25 minutes · {tz.replace(/_/g, " ")} time · <Check size={11} className="inline -mt-0.5" /> Google Meet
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
