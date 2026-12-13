import { useEffect, useRef, useState, type FormEvent } from "react";
import { BookOpen, Check, ChevronRight, CircleHelp, Lightbulb, LockKeyhole, MessageSquareText, Sparkles, X } from "lucide-react";

type Book = {
  id: number;
  title: string;
  pages: number;
  steps: number;
  quizzes: number;
  stages: number;
  story: string;
  summary: string;
  topics: string[];
};

type Config = { enabled: boolean; paypalClientId?: string; contactEmail?: string };
type Selection = { productId: string; level?: number };
type CheckoutStep = "details" | "pay" | "done";

declare global {
  interface Window {
    paypalBooks?: any;
  }
}

const BOOKS: Book[] = [
  { id: 1, title: "Foundations", pages: 184, steps: 41, quizzes: 8, stages: 8, story: "Emily’s first days in Seoul", summary: "Build a sturdy base, from first introductions to the small situations you meet outside the classroom.", topics: ["Meeting people and getting acquainted", "Cafés, meals, and daily routines", "Plans, directions, and shopping"] },
  { id: 2, title: "Building", pages: 163, steps: 48, quizzes: 7, stages: 8, story: "Emily’s first year in Seoul", summary: "Connect ideas, make plans, and adapt your speech as Emily’s everyday world gets bigger.", topics: ["Settling into a new place", "Friends, plans, and a café job", "Casual speech and connected stories"] },
  { id: 3, title: "Flowing", pages: 179, steps: 50, quizzes: 7, stages: 8, story: "Emily’s first year at work", summary: "Move into longer conversations and communicate with more ease at work and with friends.", topics: ["Honorifics and the commute", "Lunch, opinions, and reported speech", "Business trips and changes in meaning"] },
  { id: 4, title: "Nuance", pages: 177, steps: 49, quizzes: 7, stages: 8, story: "A wedding for close friends", summary: "Choose expressions with more care and bring natural detail to personal conversations.", topics: ["Hearsay, insistence, and refusals", "Recommendations and causative forms", "Wedding speeches and idioms"] },
  { id: 5, title: "Fluent", pages: 114, steps: 32, quizzes: 4, stages: 6, story: "A year apart, then a reunion", summary: "Use flexible expressions to handle complicated moments and pick up a friendship after time apart.", topics: ["Asking for help and making a request", "Airport, taxi, and directions", "Meeting again and natural idioms"] },
];

const STORY = [
  { level: "Level 1", title: "First days", text: "Emily meets Minji and Jihun, explores cafés, makes plans, and learns to handle the basics of daily life." },
  { level: "Level 2", title: "Finding a rhythm", text: "She settles in, starts a café job, grows closer to friends, and learns how speech changes with relationships." },
  { level: "Level 3", title: "A new workplace", text: "At a small company in Seongsu, she navigates commutes, lunch, opinions, and a business trip." },
  { level: "Level 4", title: "A meaningful celebration", text: "Wedding plans bring delicate refusals, recommendations, idioms, and a speech for Jihun and Sua." },
  { level: "Level 5", title: "Distance and reunion", text: "Minji leaves for Vancouver; Emily handles the airport, a taxi, time apart, and a long-awaited reunion." },
];

const PREVIEWS = [
  { key: "scene", title: "Story scene · Level 1", src: "/textbook-previews/preview-scene.webp", alt: "A story scene from Real Korean Level 1" },
  { key: "lesson", title: "Pattern lesson · clear breakdown", src: "/textbook-previews/preview-lesson.webp", alt: "A grammar pattern lesson from Real Korean" },
  { key: "watchout", title: "Watch Out · common learner slip", src: "/textbook-previews/preview-watchout.webp", alt: "A common mistake note from Real Korean" },
  { key: "quiz", title: "Stage quiz · check what stayed", src: "/textbook-previews/preview-quiz.webp", alt: "A stage quiz from Real Korean" },
  { key: "idioms", title: "Idioms · Level 4", src: "/textbook-previews/preview-idioms.webp", alt: "An idiom lesson from Real Korean Level 4" },
];

const PREVIEW_COVERS = BOOKS.map((book) => ({
  ...book,
  image: `/textbook-previews/book-${book.id}-cover.webp`,
}));

function money(productId: string) {
  return productId === "bundle" ? "$20.00" : "$4.99";
}

function loadPayPal(clientId: string): Promise<any> {
  if (window.paypalBooks) return Promise.resolve(window.paypalBooks);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=USD&intent=capture&components=buttons&disable-funding=venmo,paylater`;
    script.dataset.namespace = "paypalBooks";
    script.async = true;
    script.onload = () => window.paypalBooks ? resolve(window.paypalBooks) : reject(new Error("PayPal could not load. Please try again."));
    script.onerror = () => reject(new Error("PayPal could not load. Please try again."));
    document.body.appendChild(script);
  });
}

async function postJson(url: string, body: unknown) {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Something went wrong. Please try again.");
  return result;
}

export default function TextbookStore() {
  const [activePreview, setActivePreview] = useState(0);
  const [selection, setSelection] = useState<Selection>({ productId: "book-1", level: 1 });
  const [step, setStep] = useState<CheckoutStep>("details");
  const [form, setForm] = useState({ name: "", email: "" });
  const [config, setConfig] = useState<Config | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [approvedOrderID, setApprovedOrderID] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [open, setOpen] = useState(false);
  const paypalRef = useRef<HTMLDivElement>(null);
  const currentPreview = PREVIEWS[activePreview];
  const isBundle = selection.productId === "bundle";
  const chosenBook = selection.level ? BOOKS[selection.level - 1] : BOOKS[0];
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim());
  const detailsValid = form.name.trim().length > 0 && emailValid;
  const contactEmail = config?.contactEmail || "wonbinssem@gmail.com";

  useEffect(() => {
    fetch("/api/books/config")
      .then((response) => response.json())
      .then((value: Config) => setConfig(value))
      .catch(() => setConfig({ enabled: false }));
  }, []);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); setError(null); setStep("details"); } };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  useEffect(() => {
    if (!open || step !== "pay" || !config?.paypalClientId || !paypalRef.current) return;
    let cancelled = false;
    setBusy(true);
    loadPayPal(config.paypalClientId)
      .then((paypal) => {
        if (cancelled || !paypalRef.current) return;
        paypalRef.current.replaceChildren();
        return paypal.Buttons({
          style: { layout: "vertical", shape: "rect", label: "pay", height: 48 },
          createOrder: async () => {
            setError(null);
            const result = await postJson("/api/books/create-order", { productId: selection.productId, ...form });
            return result.id;
          },
          onApprove: async (data: { orderID: string }) => {
            setApprovedOrderID(data.orderID);
            try {
              const result = await postJson("/api/books/complete", { orderID: data.orderID, productId: selection.productId, ...form });
              setSentTo(result.email || form.email.trim());
              setStep("done");
            } catch (cause) {
              setError((cause as Error).message);
            }
          },
          onError: (cause: Error) => setError(cause?.message || "PayPal could not start. Please try again."),
        }).render(paypalRef.current);
      })
      .catch((cause) => setError(cause.message))
      .finally(() => !cancelled && setBusy(false));
    return () => { cancelled = true; };
  }, [open, step, config?.paypalClientId, selection.productId, form]);

  function beginPurchase(productId: string, level?: number) {
    setSelection({ productId, level });
    setStep("details");
    setForm({ name: "", email: "" });
    setApprovedOrderID("");
    setError(null);
    setOpen(true);
  }

  function closeCheckout() {
    setOpen(false);
    setError(null);
    setStep("details");
  }

  function continueToPay(event: FormEvent) {
    event.preventDefault();
    if (!detailsValid) return;
    if (!config?.enabled || !config.paypalClientId) {
      setError(`Online checkout is being set up. Please email ${contactEmail} and I’ll help you purchase the book.`);
      return;
    }
    setError(null);
    setStep("pay");
  }

  async function retryDelivery() {
    if (!approvedOrderID) return;
    setBusy(true);
    setError(null);
    try {
      const result = await postJson("/api/books/complete", { orderID: approvedOrderID, productId: selection.productId, ...form });
      setSentTo(result.email || form.email.trim());
      setStep("done");
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="textbooks" className="rk-root">
      <style>{TEXTBOOK_STYLES}</style>
      <div className="rk-wrap">
        <header className="rk-hero">
          <div className="rk-hero-copy">
            <p className="rk-eyebrow">The Real Korean Series · Levels 1–5</p>
            <h2>Korean for the life you’re <em>actually living.</em></h2>
            <p className="rk-lede">Follow Emily, a foreign student, from her first days in Seoul through the friendships, work, celebrations, and goodbyes that make a place feel like home. Told from a newcomer’s point of view, the connected scenes build practical Korean through clear, step-by-step explanations.</p>
            <div className="rk-actions"><a className="rk-button rk-dark" href="#rk-books">Find your starting point</a><a className="rk-button rk-quiet" href="#rk-inside">Preview real pages</a></div>
            <div className="rk-proof"><span>Written and designed by Wonbin Ssem</span><span>Self-study friendly</span><span>Focused on everyday Korean</span></div>
          </div>
          <div className="rk-cover-scene" aria-label="The five Real Korean books">
            <div className="rk-cover-oval" />
            {PREVIEW_COVERS.map((book, index) => <img key={book.id} className={`rk-cover rk-cover-${index + 1}`} src={book.image} alt={`Real Korean Book ${book.id}: ${book.title}`} />)}
            <div className="rk-stamp"><strong>220</strong><span>learning steps<br />across five books</span></div>
          </div>
        </header>

        <div className="rk-metrics">
          <div><b>5</b><span>connected books</span></div><div><b>220</b><span>learning steps</span></div><div><b>33</b><span>stage quizzes</span></div><div><b>1</b><span>story that grows</span></div>
        </div>
      </div>

      <section className="rk-story" aria-labelledby="rk-story-title">
        <div className="rk-wrap rk-section-inner">
          <div className="rk-section-heading rk-heading-light"><p className="rk-eyebrow">More than separate grammar lessons</p><h3 id="rk-story-title">One story. Five stages of life in Korea.</h3><p>Emily’s life unfolds book by book. As her Korean grows, the situations become more layered—and the language she needs changes with them.</p></div>
          <div className="rk-story-grid">{STORY.map((part) => <article key={part.level}><span>{part.level}</span><h4>{part.title}</h4><p>{part.text}</p></article>)}</div>
          <p className="rk-story-note">The same characters return, so each new situation feels like the next chapter—not another disconnected textbook dialogue.</p>
        </div>
      </section>

      <section className="rk-inside" id="rk-inside">
        <div className="rk-wrap rk-section-inner">
          <div className="rk-section-heading"><p className="rk-eyebrow">Take a look inside</p><h3>See it. Understand it. Use it. Remember it.</h3><p>Real pages show how each stage connects useful language to the people and situations around it.</p></div>
          <div className="rk-inside-grid">
            <div className="rk-lesson-copy"><p className="rk-eyebrow">A repeatable study rhythm</p><h4>Every element has a job.</h4><p>Clear explanations make it easy to study on your own and return later when you need to look something up.</p>
              <ul className="rk-parts">
                <li><i>01</i><div><b>Start in a real situation</b><span>Follow a scene Emily could actually face while living in Korea.</span></div></li>
                <li><i>02</i><div><b>Break down the pattern</b><span>Color-coded sentences show how meaning, word order, and everyday speech fit together.</span></div></li>
                <li><i>03</i><div><b>Watch for common slips</b><span>“Watch Out” notes and mistake checks help you catch tricky points.</span></div></li>
                <li><i>04</i><div><b>Review, then say it yourself</b><span>Stage quizzes, practical tips, and closing dialogues bring the language back.</span></div></li>
              </ul>
            </div>
            <div className="rk-preview-card">
              <div className="rk-preview-tabs" role="tablist" aria-label="Sample book pages">{PREVIEWS.map((preview, index) => <button key={preview.key} type="button" role="tab" aria-selected={index === activePreview} className={index === activePreview ? "active" : ""} onClick={() => setActivePreview(index)}>{preview.key === "watchout" ? "Watch Out" : preview.key === "lesson" ? "Pattern lesson" : preview.key === "scene" ? "Story scene" : preview.key === "quiz" ? "Stage quiz" : "Idioms"}</button>)}</div>
              <div className="rk-page-window"><img src={currentPreview.src} alt={currentPreview.alt} /></div>
              <div className="rk-page-caption"><span>{currentPreview.title}</span><span>Actual book page</span></div>
            </div>
          </div>
        </div>
      </section>

      <section className="rk-books" id="rk-books">
        <div className="rk-wrap rk-section-inner">
          <div className="rk-section-heading"><p className="rk-eyebrow">Choose one level—or continue the whole story</p><h3>Your next Korean conversation starts here.</h3><p>Start at the level that fits you. Each book has its own clear roadmap, while Emily’s story continues from one stage to the next.</p></div>
          <div className="rk-book-grid">{BOOKS.map((book) => <article className="rk-book-card" key={book.id}>
            <div className="rk-book-cover"><img src={`/textbook-previews/book-${book.id}-cover.webp`} alt={`Book ${book.id} cover`} /></div>
            <p className="rk-book-index">Book 0{book.id} · {book.pages} pages</p><h4>{book.title}</h4><p className="rk-book-summary">{book.summary}</p><p className="rk-book-story">{book.story}</p>
            <ul className="rk-topics">{book.topics.map((topic) => <li key={topic}>{topic}</li>)}</ul>
            <p className="rk-book-meta">{book.stages} stages · {book.steps} steps · {book.quizzes} stage quizzes{book.id > 1 ? " + final test" : ""}{book.id === 5 ? " + certificate" : ""}</p>
            {config === null ? <button type="button" className="rk-button rk-book-button" disabled>Loading checkout…</button> : config.enabled ? <button type="button" className="rk-button rk-book-button" onClick={() => beginPurchase(`book-${book.id}`, book.id)}>Choose Book {book.id} · $4.99</button> : <a className="rk-button rk-book-button" href={`mailto:${contactEmail}?subject=${encodeURIComponent("Real Korean Book " + book.id)}`}>Email to purchase</a>}
          </article>)}</div>
        </div>
      </section>

      <section className="rk-practical">
        <div className="rk-wrap rk-practical-grid"><div><p className="rk-eyebrow">Built for actual life</p><h3>Useful Korean, taught with care.</h3></div><div><p>Exam preparation has its place. This series keeps its focus on the language you can carry into everyday conversations, Korean culture, and the small situations that come with living here.</p><p>Study at your own pace with concrete explanations you can return to, practical tips, common learner mistakes, and repeated reviews. It’s designed to help you keep building confidence between lessons—or entirely on your own.</p><p className="rk-author-note"><b>My promise:</b> Master this series at your own pace, and you’ll be better equipped for everyday conversations, Korean friendships, and the practical moments that shape life in Korea.</p></div></div>
      </section>

      <section className="rk-pricing" id="rk-pricing">
        <div className="rk-wrap rk-section-inner"><div className="rk-section-heading"><p className="rk-eyebrow">Your books, your pace</p><h3>Choose the path that works for you.</h3><p>Buy any single level, or get the complete five-book series and follow Emily’s story from the beginning.</p></div>
          <div className="rk-price-grid">
            <article className="rk-price-card"><p className="rk-eyebrow">Pick a starting point</p><h4>One book</h4><p>Choose any level from 1 to 5.</p><div className="rk-price">$4.99</div><ul><li>One complete level as a PDF</li><li>Study on your phone, tablet, or computer</li><li>Secure email delivery after PayPal checkout</li></ul>{config === null ? <button className="rk-button rk-quiet" type="button" disabled>Loading checkout…</button> : config.enabled ? <button className="rk-button rk-quiet" type="button" onClick={() => beginPurchase("book-1", 1)}>Choose a level <ChevronRight size={14} /></button> : <a className="rk-button rk-quiet" href={`mailto:${contactEmail}?subject=${encodeURIComponent("Real Korean single book")}`}>Email to purchase</a>}</article>
            <article className="rk-price-card rk-featured"><span className="rk-saving">Save $4.95</span><p className="rk-eyebrow">Best value · full story</p><h4>Complete series · Books 1–5</h4><p>Every level, from the first Seoul scene to the reunion.</p><div className="rk-price">$20.00</div><ul><li>All five complete PDFs</li><li>220 learning steps across the series</li><li>33 stage quizzes to review as you go</li><li>Download links sent to your email after payment</li></ul>{config === null ? <button className="rk-button rk-coral" type="button" disabled>Loading checkout…</button> : config.enabled ? <button className="rk-button rk-coral" type="button" onClick={() => beginPurchase("bundle")}>Get all five books <ChevronRight size={14} /></button> : <a className="rk-button rk-coral" href={`mailto:${contactEmail}?subject=${encodeURIComponent("Real Korean complete series")}`}>Email to purchase</a>}</article>
          </div>
          <p className="rk-fine-print"><LockKeyhole size={12} /> Secure PayPal checkout · Name and email first · Download email after payment is confirmed</p>
        </div>
      </section>

      <section className="rk-faq"><div className="rk-wrap rk-section-inner"><div className="rk-section-heading"><p className="rk-eyebrow">A few useful details</p><h3>Before you start.</h3></div><div className="rk-faq-grid">
        <article><h4><CircleHelp size={16} /> Which level should I buy?</h4><p>Choose the first book whose situations and grammar feel right for you. If you can read Hangul—even slowly—you can start with Level 1; it moves carefully and explains the foundations in detail.</p></article>
        <article><h4><BookOpen size={16} /> Can I study without a teacher?</h4><p>Yes. The series is designed for independent study, with explanations, practical examples, review points, quizzes, and conversations to revisit when you need them.</p></article>
        <article><h4><MessageSquareText size={16} /> How are the books delivered?</h4><p>After PayPal confirms payment, we email secure download links to the address you entered at checkout.</p></article>
        <article><h4><Lightbulb size={16} /> Is this a TOPIK test-prep series?</h4><p>No. It focuses on everyday spoken Korean and situations in Korea. It can complement exam study, but it is not an exam-preparation course.</p></article>
      </div></div></section>

      <section className="rk-closing"><div className="rk-wrap"><p className="rk-eyebrow">A little more at home in Korea</p><h3>Start with one conversation.</h3><p>Take the next step toward the Korean you can use—with a story that keeps going as your skills grow.</p><a className="rk-button rk-light" href="#rk-pricing">Explore the books</a></div></section>

      {open && <div className="rk-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeCheckout(); }}>
        <section className="rk-modal" role="dialog" aria-modal="true" aria-labelledby="rk-modal-title">
          <button className="rk-modal-close" type="button" onClick={closeCheckout} aria-label="Close checkout"><X size={20} /></button>
          <p className="rk-eyebrow">Secure checkout · {money(selection.productId)}</p>
          {step === "details" && <><h3 id="rk-modal-title">Where should we send your book?</h3><p>Enter your name and email, then continue to PayPal. Download links arrive after payment is confirmed.</p>
            <form onSubmit={continueToPay}>
              <label htmlFor="buyer-name">Name</label><input id="buyer-name" autoComplete="name" value={form.name} onChange={(event) => setForm((value) => ({ ...value, name: event.target.value }))} maxLength={80} required />
              <label htmlFor="buyer-email">Email address</label><input id="buyer-email" type="email" autoComplete="email" value={form.email} onChange={(event) => setForm((value) => ({ ...value, email: event.target.value }))} maxLength={120} required />
              {!isBundle && <><label htmlFor="book-level">Book selection</label><select id="book-level" value={selection.level} onChange={(event) => { const level = Number(event.target.value); setSelection({ productId: `book-${level}`, level }); }}>
                {BOOKS.map((book) => <option key={book.id} value={book.id}>Book {book.id} · {book.title}</option>)}
              </select></>}
              {isBundle && <div className="rk-bundle-summary"><Sparkles size={16} /> Complete series · Books 1–5 · $20.00</div>}
              {error && <p className="rk-error">{error}</p>}
              <button className="rk-button rk-dark rk-modal-submit" type="submit" disabled={!detailsValid}>Continue to PayPal</button>
            </form>
          </>}
          {step === "pay" && <><h3 id="rk-modal-title">Complete your PayPal payment</h3><p>{isBundle ? "Complete series · all five books" : `Book ${chosenBook.id} · ${chosenBook.title}`} · {money(selection.productId)}<br />Delivery email: <b>{form.email}</b></p><div ref={paypalRef} className="rk-paypal-buttons" />{busy && <p className="rk-loading">Loading secure checkout…</p>}{error && <p className="rk-error">{error}</p>}{approvedOrderID && error && <button className="rk-button rk-quiet rk-modal-submit" type="button" onClick={retryDelivery} disabled={busy}>{busy ? "Retrying…" : "Retry email delivery"}</button>}<button className="rk-back" type="button" onClick={() => { setStep("details"); setError(null); }}>Back to your details</button></>}
          {step === "done" && <div className="rk-success"><div className="rk-success-icon"><Check size={24} /></div><h3 id="rk-modal-title">Your books are on their way.</h3><p>Payment is confirmed. Check <b>{sentTo}</b> for your secure download links. If the email doesn’t appear soon, check your spam folder or contact <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.</p><button className="rk-button rk-dark rk-modal-submit" type="button" onClick={closeCheckout}>Done</button></div>}
        </section>
      </div>}
    </section>
  );
}

const TEXTBOOK_STYLES = `
.rk-root{--rk-paper:#f7f5f0;--rk-white:#fffefa;--rk-ink:#192b39;--rk-muted:#66727a;--rk-line:#e7e2d8;--rk-blue:#4b7485;--rk-blue-pale:#e7eef0;--rk-coral:#c87b5e;--rk-coral-pale:#f4e8e0;background:var(--rk-paper);color:var(--rk-ink);font-family:inherit;scroll-margin-top:96px}.rk-root *{box-sizing:border-box}.rk-wrap{max-width:1180px;margin:0 auto;padding:0 32px}.rk-hero{display:grid;grid-template-columns:1.05fr .95fr;gap:38px;align-items:center;padding:70px 0 58px}.rk-eyebrow{margin:0;color:var(--rk-coral);font-size:10px;font-weight:800;letter-spacing:.2em;text-transform:uppercase}.rk-hero h2,.rk-section-heading h3,.rk-practical h3,.rk-closing h3{font-family:Georgia,'Times New Roman',serif;font-size:clamp(36px,4.8vw,64px);font-weight:400;line-height:1.04;letter-spacing:-.04em;margin:18px 0}.rk-hero h2 em{color:var(--rk-blue)}.rk-lede{max-width:560px;margin:0;color:#58636b;font-size:15px;line-height:1.8}.rk-actions{display:flex;flex-wrap:wrap;gap:10px;margin:25px 0}.rk-button{display:inline-flex;justify-content:center;align-items:center;gap:8px;min-height:44px;padding:11px 17px;border:1px solid transparent;border-radius:3px;font-size:12px;font-weight:750;text-decoration:none;cursor:pointer;transition:background .2s,color .2s,transform .2s}.rk-button:hover{transform:translateY(-1px)}.rk-button:disabled{opacity:.5;cursor:not-allowed;transform:none}.rk-dark{background:var(--rk-ink);color:white}.rk-dark:hover{background:var(--rk-blue)}.rk-quiet{background:transparent;color:var(--rk-ink);border-color:#d8d4cc}.rk-quiet:hover{background:white}.rk-coral{background:var(--rk-coral);color:white}.rk-coral:hover{background:#b96749}.rk-light{background:white;color:var(--rk-ink)}.rk-proof{display:flex;flex-wrap:wrap;gap:15px 21px;color:var(--rk-muted);font-size:10px}.rk-proof span:before{content:'';display:inline-block;width:5px;height:5px;margin-right:7px;border-radius:50%;background:var(--rk-coral);vertical-align:2px}.rk-cover-scene{height:440px;position:relative;isolation:isolate}.rk-cover-oval{position:absolute;z-index:-1;top:11%;right:0;width:82%;height:76%;background:#e9e5db;border-radius:48% 52% 47% 53%;transform:rotate(-7deg)}.rk-cover{position:absolute;width:34%;height:auto;top:12%;border-radius:3px;box-shadow:0 18px 36px rgba(25,43,57,.17)}.rk-cover-1{left:2%;top:20%;transform:rotate(-12deg)}.rk-cover-2{left:17%;top:12%;transform:rotate(-6deg)}.rk-cover-3{left:32%;top:8%;z-index:2}.rk-cover-4{left:47%;top:12%;z-index:1;transform:rotate(6deg)}.rk-cover-5{left:62%;top:20%;transform:rotate(12deg)}.rk-stamp{position:absolute;right:0;bottom:4%;width:106px;height:106px;display:grid;align-content:center;justify-items:center;border-radius:50%;background:var(--rk-coral);color:white;text-align:center;transform:rotate(7deg);box-shadow:0 12px 25px rgba(148,82,58,.2)}.rk-stamp strong{font:normal 25px/1 Georgia,serif}.rk-stamp span{margin-top:6px;font-size:8px;line-height:1.4;letter-spacing:.12em;text-transform:uppercase}.rk-metrics{display:grid;grid-template-columns:repeat(4,1fr);border-top:1px solid var(--rk-line);border-bottom:1px solid var(--rk-line)}.rk-metrics>div{text-align:center;padding:20px 8px;border-right:1px solid var(--rk-line)}.rk-metrics>div:last-child{border-right:0}.rk-metrics b{display:block;color:var(--rk-blue);font:normal 27px/1 Georgia,serif}.rk-metrics span{display:block;margin-top:7px;color:var(--rk-muted);font-size:9px;letter-spacing:.12em;text-transform:uppercase}.rk-story{background:var(--rk-ink);color:#f8f5ed}.rk-section-inner{padding-top:82px;padding-bottom:86px}.rk-section-heading{max-width:680px;margin:0 auto 39px;text-align:center}.rk-section-heading h3{font-size:clamp(32px,4vw,48px);margin:12px 0}.rk-section-heading>p:last-child{max-width:600px;margin:0 auto;color:var(--rk-muted);font-size:13px;line-height:1.8}.rk-heading-light .rk-section-heading>p:last-child{color:#c1c7c8}.rk-heading-light .rk-eyebrow{color:#d99a7d}.rk-story .rk-section-heading>p:last-child{color:#c1c7c8}.rk-story-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));max-width:1080px;margin:auto}.rk-story-grid article{position:relative;padding:31px 15px 0;border-top:1px solid rgba(255,255,255,.22)}.rk-story-grid article:before{content:'';position:absolute;top:-5px;left:15px;width:9px;height:9px;border-radius:50%;background:#d99a7d;box-shadow:0 0 0 5px var(--rk-ink)}.rk-story-grid article span{color:#aab5b8;font-size:9px;letter-spacing:.14em;text-transform:uppercase}.rk-story-grid h4{margin:10px 0;font:normal 21px/1.1 Georgia,serif}.rk-story-grid p{margin:0;color:#c2c8c9;font-size:11px;line-height:1.7}.rk-story-note{max-width:720px;margin:38px auto 0;color:#f1dbd0;text-align:center;font:italic 17px/1.55 Georgia,serif}.rk-inside{background:var(--rk-white)}.rk-inside-grid{display:grid;grid-template-columns:.8fr 1.2fr;gap:48px;align-items:center;max-width:1060px;margin:auto}.rk-lesson-copy h4{margin:13px 0;font:normal 30px/1.15 Georgia,serif}.rk-lesson-copy>p:not(.rk-eyebrow){color:var(--rk-muted);font-size:12px;line-height:1.8}.rk-parts{display:grid;gap:13px;list-style:none;margin:24px 0 0;padding:0}.rk-parts li{display:grid;grid-template-columns:29px 1fr;gap:11px;align-items:start}.rk-parts i{display:grid;width:27px;height:27px;place-items:center;border-radius:50%;background:var(--rk-blue-pale);color:var(--rk-blue);font-size:10px;font-style:normal;font-weight:800}.rk-parts b,.rk-parts span{display:block}.rk-parts b{font-size:11px;margin:2px 0 3px}.rk-parts span{color:var(--rk-muted);font-size:10px;line-height:1.5}.rk-preview-card{padding:15px;background:#eee9df}.rk-preview-tabs{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:10px}.rk-preview-tabs button{padding:7px 9px;background:transparent;border:1px solid rgba(25,43,57,.14);border-radius:20px;color:var(--rk-muted);font-size:9px;font-weight:700}.rk-preview-tabs button.active{background:var(--rk-ink);border-color:var(--rk-ink);color:white}.rk-page-window{min-height:370px;display:grid;place-items:center;padding:12px;border:1px solid #ded8ce;background:white}.rk-page-window img{display:block;max-width:100%;max-height:480px;object-fit:contain;box-shadow:0 5px 20px rgba(25,43,57,.1)}.rk-page-caption{display:flex;justify-content:space-between;gap:8px;margin-top:9px;color:var(--rk-muted);font-size:8px;letter-spacing:.1em;text-transform:uppercase}.rk-books{background:var(--rk-paper)}.rk-book-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:13px}.rk-book-card{display:flex;min-width:0;flex-direction:column;padding:12px;background:var(--rk-white);border:1px solid var(--rk-line)}.rk-book-cover{display:grid;min-height:200px;place-items:center;padding:8px;background:#e5e2d9}.rk-book-cover img{display:block;max-width:100%;height:184px;object-fit:contain;box-shadow:0 7px 17px rgba(22,42,56,.15)}.rk-book-index{margin:16px 0 0;color:var(--rk-coral);font-size:8px;font-weight:800;letter-spacing:.15em;text-transform:uppercase}.rk-book-card h4{margin:7px 0;font:normal 23px/1.1 Georgia,serif}.rk-book-summary{margin:0 0 9px;color:var(--rk-muted);font-size:10px;line-height:1.6}.rk-book-story{margin:0 0 8px;color:var(--rk-blue);font-size:9px;line-height:1.4;font-weight:750}.rk-topics{display:grid;gap:5px;margin:8px 0 13px;padding:0;list-style:none}.rk-topics li{position:relative;padding-left:11px;color:#58636b;font-size:9px;line-height:1.45}.rk-topics li:before{position:absolute;left:0;top:5px;width:4px;height:4px;border-radius:50%;background:var(--rk-coral);content:''}.rk-book-meta{margin:auto 0 0;padding-top:10px;border-top:1px solid var(--rk-line);color:#768087;font-size:8px;line-height:1.5}.rk-book-button{background:var(--rk-ink);color:white;margin-top:11px;width:100%;padding:9px 4px;font-size:9px}.rk-practical{background:var(--rk-coral-pale)}.rk-practical-grid{display:grid;grid-template-columns:.85fr 1.15fr;gap:55px;align-items:center;padding-top:74px;padding-bottom:74px}.rk-practical h3{font-size:clamp(34px,4vw,48px);margin:12px 0}.rk-practical-grid>div:nth-child(2)>p{color:#5e666b;font-size:12px;line-height:1.8}.rk-author-note{margin:22px 0 0;padding:12px 0 12px 20px;border-left:2px solid var(--rk-coral);color:#47525a;font:italic 15px/1.6 Georgia,serif}.rk-author-note b{display:block;margin-bottom:5px;color:#8b7770;font-size:9px;line-height:1.5;letter-spacing:.1em;text-transform:uppercase}.rk-pricing{background:var(--rk-white)}.rk-price-grid{display:grid;grid-template-columns:1fr 1.12fr;gap:16px;max-width:870px;margin:auto}.rk-price-card{position:relative;display:flex;flex-direction:column;padding:29px 30px;border:1px solid var(--rk-line);background:#fff}.rk-price-card h4{margin:0 0 7px;font:normal 23px/1.2 Georgia,serif}.rk-price-card>p:not(.rk-eyebrow){margin:0;color:var(--rk-muted);font-size:11px;line-height:1.6}.rk-price{margin:20px 0;font:normal 42px/1 Georgia,serif}.rk-price-card ul{display:grid;gap:9px;flex:1;margin:0 0 20px;padding:16px 0;border-top:1px solid var(--rk-line);list-style:none}.rk-price-card li{display:flex;gap:8px;color:#4e5a62;font-size:10px;line-height:1.5}.rk-price-card li:before{content:'✓';color:var(--rk-coral);font-weight:900}.rk-price-card>.rk-button{width:100%}.rk-featured{border-color:var(--rk-ink);background:var(--rk-ink);color:white}.rk-featured .rk-eyebrow{color:#d99a7d}.rk-featured>p:not(.rk-eyebrow){color:#c1c7c8}.rk-featured ul{border-color:rgba(255,255,255,.18)}.rk-featured li{color:#e2e6e5}.rk-saving{position:absolute;top:15px;right:15px;padding:6px 9px;border-radius:20px;background:var(--rk-coral-pale);color:#9c543c;font-size:8px;font-weight:800;letter-spacing:.1em;text-transform:uppercase}.rk-fine-print{display:flex;justify-content:center;align-items:center;gap:6px;margin:17px auto 0;color:var(--rk-muted);font-size:9px;text-align:center}.rk-faq{background:var(--rk-paper)}.rk-faq-grid{display:grid;grid-template-columns:1fr 1fr;gap:22px 36px;max-width:820px;margin:auto}.rk-faq-grid article{padding-top:13px;border-top:1px solid var(--rk-line)}.rk-faq-grid h4{display:flex;align-items:center;gap:8px;margin:0 0 7px;font:normal 17px/1.25 Georgia,serif}.rk-faq-grid h4 svg{flex:0 0 auto;color:var(--rk-blue)}.rk-faq-grid p{margin:0;color:var(--rk-muted);font-size:10px;line-height:1.7}.rk-closing{padding:60px 0;background:var(--rk-blue);color:white;text-align:center}.rk-closing .rk-eyebrow{color:#dce9ed}.rk-closing h3{margin:13px 0;font-size:clamp(32px,4vw,46px)}.rk-closing p:not(.rk-eyebrow){max-width:560px;margin:0 auto 20px;color:#e2eaec;font-size:12px;line-height:1.7}.rk-modal-backdrop{position:fixed;z-index:1000;inset:0;display:grid;place-items:center;padding:18px;background:rgba(14,28,38,.66)}.rk-modal{position:relative;width:min(100%,460px);max-height:calc(100dvh - 36px);overflow:auto;padding:30px;background:var(--rk-white);box-shadow:0 25px 80px rgba(0,0,0,.26)}.rk-modal-close{position:absolute;top:13px;right:13px;display:grid;width:34px;height:34px;place-items:center;border:0;background:transparent;color:var(--rk-muted)}.rk-modal h3{margin:11px 0;font:normal 29px/1.15 Georgia,serif}.rk-modal>p:not(.rk-eyebrow),.rk-success p{color:var(--rk-muted);font-size:11px;line-height:1.7}.rk-modal label{display:block;margin:14px 0 6px;color:#4e5b64;font-size:10px;font-weight:800}.rk-modal input,.rk-modal select{width:100%;height:43px;padding:0 11px;border:1px solid var(--rk-line);border-radius:2px;background:white;color:var(--rk-ink)}.rk-modal-submit{width:100%;margin-top:17px}.rk-bundle-summary{display:flex;align-items:center;gap:8px;margin-top:14px;padding:12px;background:var(--rk-blue-pale);color:var(--rk-ink);font-size:11px;font-weight:700}.rk-error{padding:10px;background:#f9e9e5;color:#a1432c!important;font-size:10px!important;line-height:1.5}.rk-paypal-buttons{min-height:52px;margin:20px 0 8px}.rk-loading,.rk-back{color:var(--rk-muted);font-size:10px}.rk-back{padding:8px 0;border:0;background:transparent;text-decoration:underline}.rk-success{text-align:center}.rk-success-icon{display:grid;width:48px;height:48px;place-items:center;margin:15px auto;border-radius:50%;background:var(--rk-blue-pale);color:var(--rk-blue)}.rk-success a{color:var(--rk-blue);font-weight:800}
@media(max-width:950px){.rk-hero{grid-template-columns:1fr .9fr;gap:18px}.rk-cover-scene{height:370px}.rk-book-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.rk-book-card:nth-child(4),.rk-book-card:nth-child(5){margin-top:0}.rk-story-grid article{padding-right:9px;padding-left:9px}}
@media(max-width:650px){.rk-wrap{padding-right:20px;padding-left:20px}.rk-hero{grid-template-columns:1fr;gap:4px;padding:48px 0 35px}.rk-hero h2{max-width:540px;font-size:48px}.rk-lede{font-size:13px}.rk-proof{gap:9px 13px;font-size:9px}.rk-cover-scene{width:100%;height:275px;margin-top:4px}.rk-stamp{right:0;bottom:0;width:82px;height:82px}.rk-stamp strong{font-size:19px}.rk-stamp span{font-size:7px}.rk-metrics{grid-template-columns:repeat(2,1fr)}.rk-metrics>div{padding:15px 5px;border-bottom:1px solid var(--rk-line)}.rk-metrics>div:nth-child(2){border-right:0}.rk-metrics>div:nth-child(3),.rk-metrics>div:nth-child(4){border-bottom:0}.rk-section-inner{padding-top:61px;padding-bottom:63px}.rk-section-heading{margin-bottom:28px}.rk-section-heading h3{font-size:36px}.rk-section-heading>p:last-child{font-size:12px}.rk-story-grid{grid-template-columns:1fr;gap:18px;padding-left:8px;border-left:1px solid rgba(255,255,255,.22)}.rk-story-grid article{padding:0 0 0 17px;border:0}.rk-story-grid article:before{top:4px;left:-5px;box-shadow:0 0 0 4px var(--rk-ink)}.rk-story-grid h4{margin:7px 0;font-size:20px}.rk-story-note{margin-top:24px;font-size:16px}.rk-inside-grid{grid-template-columns:1fr;gap:25px}.rk-lesson-copy h4{font-size:27px}.rk-page-window{min-height:290px;padding:8px}.rk-page-window img{max-height:360px}.rk-preview-tabs{gap:4px}.rk-preview-tabs button{padding:7px 8px;font-size:8px}.rk-book-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.rk-book-card{padding:9px}.rk-book-cover{min-height:162px;padding:7px}.rk-book-cover img{height:148px}.rk-book-card h4{font-size:21px}.rk-book-summary{font-size:9px}.rk-topics li{font-size:8px}.rk-practical-grid{grid-template-columns:1fr;gap:10px;padding-top:60px;padding-bottom:60px}.rk-practical h3{font-size:37px}.rk-practical-grid>div:nth-child(2)>p{font-size:11px}.rk-price-grid{grid-template-columns:1fr}.rk-price-card{padding:25px 21px}.rk-faq-grid{grid-template-columns:1fr;gap:18px}.rk-fine-print{max-width:340px;line-height:1.5}.rk-modal{padding:25px 20px}}
@media(max-width:370px){.rk-hero h2{font-size:42px}.rk-cover-scene{height:245px}.rk-book-grid{gap:7px}.rk-book-cover{min-height:142px}.rk-book-cover img{height:128px}.rk-book-card{padding:7px}.rk-book-card h4{font-size:19px}}
`;
