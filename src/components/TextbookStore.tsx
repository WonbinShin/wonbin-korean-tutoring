import { useEffect, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from "react";
import { BookOpen, Check, ChevronLeft, ChevronRight, CircleHelp, CreditCard, LockKeyhole, MailCheck, MessageSquareText, Sparkles, X } from "lucide-react";
import { TEXTBOOK_CURRICULUM } from "@/data/textbookCurriculum";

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
  sample: string;
};

type Config = { enabled: boolean; paypalClientId?: string; contactEmail?: string };
type CheckoutStep = "details" | "pay" | "done";
type BuyerForm = { name: string; email: string; level: string; goal: string };
type PreviewPage = { title: string; text: string; location: string; page: number; src: string; alt: string };
type Preview = PreviewPage & { key: string; tab: string; continuation?: PreviewPage };

declare global {
  interface Window {
    paypalBooks?: any;
  }
}

const BOOKS: Book[] = [
  { id: 1, title: "Foundations", pages: 188, steps: 41, quizzes: 8, stages: 8, story: "Emily’s first days in Seoul", summary: "Start from the foundations and follow Emily as she finds her feet in the city.", topics: ["First meetings & introductions", "Cafés, meals & daily routines", "Plans, directions & shopping"], sample: "Weekend conversations and the small phrases that make a first meeting feel natural." },
  { id: 2, title: "Building", pages: 163, steps: 48, quizzes: 7, stages: 8, story: "Emily’s first year in Seoul", summary: "Build longer sentences, settle into a new routine, and speak comfortably with friends.", topics: ["A new home & daily plans", "Friends & a café job", "Casual speech & connected stories"], sample: "Follow Emily through a year of new routines, friendships, and a café job." },
  { id: 3, title: "Flowing", pages: 179, steps: 50, quizzes: 7, stages: 8, story: "Emily’s first year at work", summary: "Bring your Korean into the workplace and keep conversations moving with more detail.", topics: ["Honorifics & the commute", "Lunch, opinions & reported speech", "Business trips & changes in meaning"], sample: "Practice what Emily says at work, on her commute, and during a business trip." },
  { id: 4, title: "Nuance", pages: 177, steps: 49, quizzes: 7, stages: 8, story: "A wedding for close friends", summary: "Choose expressions with care and find the right words for meaningful conversations.", topics: ["Hearsay & gentle refusals", "Recommendations & causative forms", "Wedding speeches & idioms"], sample: "Help Emily find natural words for wedding plans, advice, and delicate refusals." },
  { id: 5, title: "Fluent", pages: 114, steps: 32, quizzes: 4, stages: 6, story: "Distance, then a reunion", summary: "Use flexible expressions to ask for help, handle travel, and reconnect with a friend.", topics: ["Making requests & asking for help", "Airports, taxis & directions", "Time apart, reunion & idioms"], sample: "Go with Emily through an airport goodbye and a reunion in Seoul." },
];

const STORY = [
  { title: "First days", text: "Emily meets Minji and Jihun, explores cafés, makes plans, and learns the basics of daily life." },
  { title: "Finding a rhythm", text: "She settles in, starts a café job, grows closer to friends, and adapts her speech to each relationship." },
  { title: "A new workplace", text: "At a small Seongsu company, she navigates commutes, lunch, opinions, and a business trip." },
  { title: "A celebration", text: "Wedding plans bring recommendations, thoughtful refusals, idioms, and a speech for Jihun and Sua." },
  { title: "Distance & reunion", text: "Minji leaves for Vancouver. Emily handles the airport, a taxi, time apart, and a long-awaited reunion." },
];

const PREVIEW_PAGES = [["Cover","Real Korean, Step by Step","A quick look at the book and the full path ahead.","Book 1 · Foundations"],["How this book works","Learn in small, useful steps","See the rhythm each step follows, plus simple study habits for self-study.","Welcome"],["Book 1 roadmap","Eight stages built around real situations","From first meetings and cafés to daily routines, plans, and shopping: see the path at a glance.","Roadmap"],["The Map","Start with the shape of Korean","A short opening stage makes sentence order and the book’s color code easier to follow.","Stage 0 · The Map"],["The most important word comes last","See Korean word order","A clear English–Korean comparison shows why the action comes at the end.","Stage 0 · Step 0.1"],["Build a sentence","Put each piece in its place","A visual example turns the word-order rule into a sentence you can read.","Stage 0 · Step 0.1"],["The pieces—and your color code","See what every word is doing","Sentence roles, meanings, colors, and underlining work together so you can follow the structure at a glance.","Stage 0 · Step 0.2"],["Particles change with the last sound","Connect pronunciation and grammar","A compact table shows which particle follows each word, then gives you a quick chance to practise.","Stage 0 · Step 0.2"],["Three secrets of real Korean","Learn the forms people actually use","See when Korean speakers leave out obvious words or particles, and how polite 요-style works in everyday speech.","Stage 0 · Step 0.3"],["Try it: what can you leave out?","Put the speech tips to work","Short prompts let you practise making a sentence sound natural and keeping only what matters.","Stage 0 · Step 0.3"],["Meet someone new","Know the scene and the plan","A Hongdae café language exchange sets up the conversation, the people, and all six steps in the stage.","Stage 1 · Opening scene"],["Greetings & the magic words","Useful phrases with context","Pronunciation, meaning, and when to say each greeting or polite expression—all together.","Stage 1 · Step 1"],["Goodbyes, replies, and real-life tips","Understand the details behind the words","Memory hooks, pronunciation, culture notes, and common mistakes make these phrases easier to use.","Stage 1 · Step 1"],["At the café door","See the language in a small scene","A short dialogue shows the greetings from the lesson in the moment they are used.","Stage 1 · Step 1 · Dialogue"],["Your first sentence pattern","Understand 이에요 / 예요","Color-coded examples explain how to say “am / is / are” and when each form attaches.","Stage 1 · Step 2"],["It in real life","Connect the rule to everyday meaning","Follow the pattern into natural situations, where the same phrase can mean “It’s me,” “It’s here,” or “I’m at home.”","Stage 1 · Step 2"],["Practise the pattern","Try a little, then think it through","A few short exercises let you check the new form before using it in conversation.","Stage 1 · Step 2"],["From introduction to conversation","Bring the pieces together","Use the new sentence pattern with names, jobs, and simple questions.","Stage 1 · Step 2 · Practice"],["Introduce yourself","Words you’ll need for a first meeting","New vocabulary and examples help you say who you are and where you’re from.","Stage 1 · Step 3"],["Make it your own","Use Korean for your own life","A guided self-introduction brings the first lessons together in a short personal practice.","Stage 1 · Review"],["Ask what, who, and where","Keep Korean word order in a question","The answer-seat rule shows where a question word belongs without moving the rest of the sentence.","Stage 1 · Step 4"],["Short answers, real dialogue","See questions turn into a conversation","A café table scene models how to answer simply and ask the other person back.","Stage 1 · Step 4"],["A stage quiz","Check what you can recall","Choose a question word, reconstruct the question, and practise changing answers into questions.","Stage 1 · Quiz"],["Keep going with the conversation","Practise question forms, bring back earlier phrases, and write your own questions","Swap answer words for question words, choose whether 예요 is needed, revisit earlier particles, and write questions for a new Korean friend.","Stage 1 · Quiz & review"]] as const;

const PREVIEWS: Preview[] = PREVIEW_PAGES.map(([tab, title, text, location], index) => ({
  key: `page-${index + 1}`, tab, title, text, location, page: index + 1,
  src: `/textbook-previews/book-1-page-${String(index + 1).padStart(2, "0")}.webp`,
  alt: `Real Korean Book 1, printed page ${index + 1}: ${title}.`,
}));

const PREVIEW_HIGHLIGHT_PAGES = [7, 9, 11, 15, 23];

const KOREAN_LEVELS = ["Complete beginner", "I can read Hangul", "Basic conversation", "Intermediate or above"];
const ALL_BOOK_IDS = BOOKS.map((book) => book.id);
const asMoney = (amount: number) => `$${amount.toFixed(2)}`;
const bookPrice = (ids: number[]) => ids.length === 5 ? 20 : ids.length * 4.99;
const formattedBookNames = (ids: number[]) => ids.map((id) => `Level ${id}`).join(", ");

function BookPageMagnifier({ preview }: { preview: Preview }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const [lens, setLens] = useState<{ left: number; top: number; size: number; backgroundSize: string; backgroundPosition: string } | null>(null);
  const [touchZoom, setTouchZoom] = useState(false);
  const zoom = 2.1;

  function moveLens(event: ReactPointerEvent<HTMLDivElement>) {
    const frame = frameRef.current;
    const image = imageRef.current;
    if (!frame || !image || !image.naturalWidth || !image.naturalHeight) return;
    const rect = frame.getBoundingClientRect();
    const imageRect = image.getBoundingClientRect();
    const lensSize = Math.min(168, Math.max(128, rect.width * 0.38));
    const scale = Math.min(imageRect.width / image.naturalWidth, imageRect.height / image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    const offsetX = imageRect.left - rect.left + (imageRect.width - width) / 2;
    const offsetY = imageRect.top - rect.top + (imageRect.height - height) / 2;
    const x = event.clientX - rect.left - offsetX;
    const y = event.clientY - rect.top - offsetY;
    if (x < 0 || y < 0 || x > width || y > height) {
      setLens(null);
      return;
    }
    setLens({
      left: Math.max(0, Math.min(rect.width - lensSize, offsetX + x - lensSize / 2)),
      top: Math.max(0, Math.min(rect.height - lensSize, offsetY + y - lensSize / 2)),
      size: lensSize,
      backgroundSize: `${width * zoom}px ${height * zoom}px`,
      backgroundPosition: `${lensSize / 2 - x * zoom}px ${lensSize / 2 - y * zoom}px`,
    });
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" || touchZoom) moveLens(event);
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch" || event.pointerType === "pen") {
      setTouchZoom(true);
      moveLens(event);
    }
  }

  return <>
    <div
      ref={frameRef}
      className="rk-page-window"
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerLeave={(event) => { if (event.pointerType === "mouse" || !touchZoom) setLens(null); }}
      onWheel={(event) => {
        event.stopPropagation();
        const frame = event.currentTarget;
        const atTop = frame.scrollTop <= 0 && event.deltaY < 0;
        const atBottom = frame.scrollTop + frame.clientHeight >= frame.scrollHeight - 1 && event.deltaY > 0;
        if (frame.scrollHeight <= frame.clientHeight || atTop || atBottom) event.preventDefault();
      }}
      aria-label="Move your pointer over the page to magnify details"
    >
      <img ref={imageRef} src={preview.src} alt={preview.alt} draggable={false} />
      {lens && <div
        className="rk-zoom-lens"
        aria-hidden="true"
        style={{
          left: lens.left,
          top: lens.top,
          width: lens.size,
          height: lens.size,
          backgroundImage: `url("${preview.src}")`,
          backgroundSize: lens.backgroundSize,
          backgroundPosition: lens.backgroundPosition,
        }}
      />}
    </div>
    <div className="rk-zoom-hint"><span>Move over the page to inspect details</span><button type="button" onClick={() => { setTouchZoom((value) => !value); setLens(null); }}>{touchZoom ? "Turn off tap zoom" : "Tap the page to zoom"}</button></div>
  </>;
}

function loadPayPal(clientId: string): Promise<any> {
  if (window.paypalBooks) return Promise.resolve(window.paypalBooks);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=USD&intent=capture&components=buttons&enable-funding=card&disable-funding=venmo,paylater`;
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
  const [activePreview, setActivePreview] = useState(6);
  const [selectedBooks, setSelectedBooks] = useState<number[]>([1]);
  const [step, setStep] = useState<CheckoutStep>("details");
  const [form, setForm] = useState<BuyerForm>({ name: "", email: "", level: "Complete beginner", goal: "" });
  const [config, setConfig] = useState<Config | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [approvedOrderID, setApprovedOrderID] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [open, setOpen] = useState(false);
  const [curriculumBookId, setCurriculumBookId] = useState<number | null>(null);
  const paypalRef = useRef<HTMLDivElement>(null);
  const currentPreview = PREVIEWS[activePreview];
  const sortedIds = [...selectedBooks].sort((a, b) => a - b);
  const total = bookPrice(selectedBooks);
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim());
  const detailsValid = form.name.trim().length > 0 && emailValid && selectedBooks.length > 0;
  const checkoutReady = config?.enabled === true && !!config.paypalClientId;
  const contactEmail = config?.contactEmail || "wonbinssem@gmail.com";
  const selectionKey = sortedIds.join(",");
  const isCompleteSet = selectedBooks.length === 5;
  const modalActive = open || curriculumBookId !== null;

  useEffect(() => {
    fetch("/api/books/config")
      .then((response) => response.json())
      .then((value: Config) => setConfig(value))
      .catch(() => setConfig({ enabled: false }));
  }, []);

  useEffect(() => {
    if (!modalActive) return;
    const scrollY = window.scrollY;
    const body = document.body;
    const root = document.documentElement;
    const previousBody = {
      overflow: body.style.overflow,
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
    };
    const previousRootOverflow = root.style.overflow;
    body.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    root.style.overflow = "hidden";
    return () => {
      body.style.overflow = previousBody.overflow;
      body.style.position = previousBody.position;
      body.style.top = previousBody.top;
      body.style.left = previousBody.left;
      body.style.right = previousBody.right;
      body.style.width = previousBody.width;
      root.style.overflow = previousRootOverflow;
      window.scrollTo(0, scrollY);
    };
  }, [modalActive]);

  useEffect(() => {
    if (!modalActive) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (curriculumBookId !== null) setCurriculumBookId(null);
      else if (open) closeCheckout();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [modalActive, open, curriculumBookId]);

  useEffect(() => {
    if (!open || step !== "pay" || !config?.paypalClientId || !paypalRef.current) return;
    let cancelled = false;
    setBusy(true);
    loadPayPal(config.paypalClientId)
      .then((paypal) => {
        if (cancelled || !paypalRef.current) return;
        paypalRef.current.replaceChildren();
        return paypal.Buttons({
          style: { layout: "vertical", shape: "pill", label: "pay", height: 48 },
          createOrder: async () => {
            setError(null);
            const result = await postJson("/api/books/create-order", { bookIds: sortedIds, ...form });
            return result.id;
          },
          onApprove: async (data: { orderID: string }) => {
            setApprovedOrderID(data.orderID);
            try {
              const result = await postJson("/api/books/complete", { orderID: data.orderID, bookIds: sortedIds, ...form });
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
  }, [open, step, config?.paypalClientId, selectionKey, form]);

  function beginPurchase(bookIds: number[]) {
    setSelectedBooks([...new Set(bookIds)].filter((id) => ALL_BOOK_IDS.includes(id)).sort((a, b) => a - b));
    setStep("details");
    setForm({ name: "", email: "", level: "Complete beginner", goal: "" });
    setApprovedOrderID("");
    setError(null);
    setOpen(true);
  }

  function closeCheckout() {
    setOpen(false);
    setError(null);
    setStep("details");
  }

  function toggleBook(id: number) {
    setSelectedBooks((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id].sort((a, b) => a - b));
    setError(null);
  }

  function continueToPay(event: FormEvent) {
    event.preventDefault();
    if (!detailsValid) return;
    if (!checkoutReady) {
      setError("Secure online checkout is being prepared. Your selected books are saved in this window; please try again later.");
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
      const result = await postJson("/api/books/complete", { orderID: approvedOrderID, bookIds: sortedIds, ...form });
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
            <p className="rk-eyebrow"><Sparkles size={14} /> THE REAL KOREAN SERIES · LEVELS 1–5</p>
            <h2>Korean for the life you’re <span>actually living.</span></h2>
            <p className="rk-lede">Five story-led books, built from four years of teaching Korean. Learn the grammar and expressions that make everyday conversations feel natural.</p>
            <div className="rk-actions"><a className="rk-button rk-primary" href="#rk-books">Explore the five books <ChevronRight size={17} /></a><a className="rk-button rk-secondary" href="#rk-inside">See real pages</a></div>
            <div className="rk-proof"><span><Check size={15} /> Made by Wonbin Ssem</span><span><Check size={15} /> Designed for self-study</span><span><Check size={15} /> Everyday Korean & culture</span></div>
          </div>
          <div className="rk-hero-books" aria-label="The five Real Korean textbook covers">
            <div className="rk-hero-books-top"><span>Emily’s journey across Korea</span><span>Five connected books</span></div>
            <div className="rk-cover-row">{BOOKS.map((book) => <button key={book.id} className="rk-cover-button" type="button" onClick={() => beginPurchase([book.id])} aria-label={`Choose Real Korean Level ${book.id}: ${book.title}`}><img src={`/textbook-previews/book-${book.id}-cover.webp`} alt={`Real Korean Level ${book.id}: ${book.title}`} /><span>0{book.id}</span></button>)}</div>
            <div className="rk-hero-books-note"><span className="rk-online-dot" />Start anywhere—or follow Emily from her first days in Seoul.</div>
          </div>
        </header>
        <div className="rk-metrics" aria-label="Series overview"><div><b>5</b><span>connected books</span></div><div><b>220</b><span>learning steps</span></div><div><b>33</b><span>stage quizzes</span></div><div><b>4</b><span>level-end tests · one each in Levels 2–5</span></div></div>
      </div>

      <section className="rk-story" aria-labelledby="rk-story-title">
        <div className="rk-wrap rk-section-inner">
          <div className="rk-section-heading"><p className="rk-eyebrow">A story that grows with your Korean</p><h3 id="rk-story-title">Five levels. Emily’s life in Korea.</h3><p>Emily’s story unfolds as her Korean does. Familiar faces return, everyday situations get richer, and each next stage gives you more ways to take part.</p></div>
          <div className="rk-story-grid">{STORY.map((part, index) => <article key={part.title}><div className="rk-story-number">0{index + 1}</div><p className="rk-level-label">LEVEL {index + 1}</p><h4>{part.title}</h4><p>{part.text}</p></article>)}</div>
          <div className="rk-cast"><span className="rk-cast-icon"><MessageSquareText size={18} /></span><p><b>Meet Emily, Minji, Jihun, Sua, and the people around them.</b><br />Their conversations give each grammar point a person, a place, and a reason to remember it.</p></div>
        </div>
      </section>

      <section className="rk-inside" id="rk-inside">
        <div className="rk-wrap rk-section-inner">
          <div className="rk-section-heading"><p className="rk-eyebrow">A preview from the books</p><h3>See how a page becomes something you can use.</h3><p>Real scenes, clear grammar, useful phrases, and quick review.</p></div>
          <div className="rk-inside-grid">
            <div className="rk-lesson-copy"><div className="rk-inside-badge"><BookOpen size={17} /> WHAT’S INSIDE EACH STAGE</div><h4>Understand it once.<br /><span>Find it again when you need it.</span></h4><p>A step-by-step course you can revisit whenever you need a phrase or pattern.</p>
              <ul className="rk-parts">
                <li><i>01</i><div><b>Meet the situation</b><span>Follow a story rooted in situations an international resident could actually meet in Korea.</span></div></li>
                <li><i>02</i><div><b>See how the Korean works</b><span>Clear, color-coded examples break a pattern into words, meaning, and natural spoken forms.</span></div></li>
                <li><i>03</i><div><b>Pick up the useful details</b><span>Get pronunciation help, culture notes, practical tips, and common learner questions in context.</span></div></li>
                <li><i>04</i><div><b>Review and bring it to life</b><span>Short quizzes and a closing dialogue help you revisit what the stage introduced.</span></div></li>
              </ul>
              <div className="rk-real-example"><span>FROM LEVEL 1</span><b>“주말에 뭐 해요?”</b><small>What do you usually do on weekends?</small></div>
            </div>
            <div className="rk-preview-card">
              <div className="rk-preview-intro"><span>BOOK 1 · PAGES 1–24</span><p>Explore the opening 24 pages. Start with the highlighted examples, then browse in order.</p></div>
              <div className="rk-preview-highlights" aria-label="Featured sample pages">{PREVIEW_HIGHLIGHT_PAGES.map((page) => {
                const index = page - 1;
                const preview = PREVIEWS[index];
                return <button key={page} type="button" className={index === activePreview ? "active" : ""} aria-pressed={index === activePreview} onClick={() => setActivePreview(index)}><b>p.{page}</b><span>{preview.tab}</span></button>;
              })}</div>
              <div className="rk-page-heading"><div><span>REAL KOREAN · BOOK 1 · PAGE {currentPreview.page} OF 24</span><b>{currentPreview.title}</b></div><span className="rk-page-mark">HOVER OR TAP TO ZOOM</span></div>
              <BookPageMagnifier key={currentPreview.page} preview={currentPreview} />
              <div className="rk-preview-pager">
                <button type="button" onClick={() => setActivePreview((page) => Math.max(0, page - 1))} disabled={activePreview === 0} aria-label="Previous preview page"><ChevronLeft size={15} /><span>Previous</span></button>
                <input type="range" min={0} max={PREVIEWS.length - 1} value={activePreview} onChange={(event) => setActivePreview(Number(event.target.value))} aria-label="Browse preview pages 1 to 24" />
                <button type="button" onClick={() => setActivePreview((page) => Math.min(PREVIEWS.length - 1, page + 1))} disabled={activePreview === PREVIEWS.length - 1} aria-label="Next preview page"><span>Next</span><ChevronRight size={15} /></button>
                <b>{currentPreview.page} / {PREVIEWS.length}</b>
              </div>
              <div className="rk-page-caption"><p>{currentPreview.text}</p><span>{currentPreview.location}</span></div>
            </div>
          </div>
        </div>
      </section>

      <section className="rk-books" id="rk-books">
        <div className="rk-wrap rk-section-inner">
          <div className="rk-section-heading"><p className="rk-eyebrow">Choose one level—or the complete series</p><h3>Pick the part of Emily’s journey you want to follow.</h3><p>Choose a level to see its full stage-by-stage grammar and expression list.</p><a className="rk-level-test-link" href="#level-test">Not sure where to start? Take the free level test <ChevronRight size={14} /></a></div>
          <div className="rk-book-grid">{BOOKS.map((book) => <article className="rk-book-card" key={book.id}>
            <div className="rk-book-cover"><img src={`/textbook-previews/book-${book.id}-cover.webp`} alt={`Real Korean Level ${book.id}: ${book.title} cover`} /></div>
            <div className="rk-book-content"><div className="rk-book-index"><span>LEVEL 0{book.id}</span><span>{book.pages} pages</span></div><h4>{book.title}</h4><p className="rk-book-story">{book.story}</p><p className="rk-book-summary">{book.summary}</p><p className="rk-book-meta">{book.stages} stages <span>·</span> {book.steps} steps <span>·</span> {book.quizzes} stage quizzes{book.id > 1 ? " + one final test" : ""}{book.id === 5 ? " + certificate" : ""}</p>
            <button className="rk-curriculum-open" type="button" onClick={() => setCurriculumBookId(book.id)}>View stages & steps <ChevronRight size={14} /></button>
            <button type="button" className="rk-button rk-book-button" onClick={() => beginPurchase([book.id])}>Choose Level {book.id} <span>$4.99</span><ChevronRight size={16} /></button></div>
          </article>)}</div>
        </div>
      </section>

      <section className="rk-practical">
        <div className="rk-wrap rk-practical-grid"><div><p className="rk-eyebrow">Built for the Korean you hear around you</p><h3>Less translating.<br /><span>More taking part.</span></h3></div><div><p>Many learners meet Korean first through formal examples or exam preparation. Those have their place. Real Korean is built around the conversations, relationships, culture, and practical details you meet in daily life.</p><p>Start with careful foundations, then keep returning to scenes, patterns, tips, common questions, and review dialogues as your world in Korean gets bigger. You can work through the books at your own pace, with enough explanation to study independently and look things up when you need them.</p><div className="rk-author-note"><Sparkles size={18} /><p><b>Four years of teaching, brought together</b>This series is built from four years of Korean teaching, my lesson materials and learning data, and the tips I’ve refined with students—not AI-generated lessons. Every pattern is explained through real questions and situations learners meet.</p></div></div></div>
      </section>

      <section className="rk-pricing" id="rk-pricing">
        <div className="rk-wrap rk-section-inner"><div className="rk-section-heading"><p className="rk-eyebrow">Simple, upfront pricing</p><h3>Choose your books. The total updates for you.</h3><p>$4.99 per book · all five for $20.</p></div>
          <div className="rk-price-grid">
            <article className="rk-price-card"><div className="rk-price-icon"><BookOpen size={19} /></div><p className="rk-eyebrow">Choose the levels you want</p><h4>Build your own set</h4><p>Select one or more levels and see the exact total before checkout.</p><div className="rk-price"><span>from</span> $4.99 <small>/ book</small></div><ul><li>Any level from 1 to 5</li><li>$4.99 for each selected book</li><li>Digital PDF delivery by email</li></ul><button className="rk-button rk-secondary rk-price-button" type="button" onClick={() => beginPurchase([1])}>Choose books <ChevronRight size={16} /></button></article>
            <article className="rk-price-card rk-featured"><div className="rk-saving"><Sparkles size={14} /> Save $4.95</div><div className="rk-price-icon"><BookOpen size={19} /></div><p className="rk-eyebrow">For the complete journey</p><h4>All five books</h4><p>From Emily’s first days in Seoul to a reunion with an old friend.</p><div className="rk-price">$20.00 <small>/ all five</small></div><ul><li>All five complete PDFs</li><li>220 learning steps across the series</li><li>33 stage quizzes, plus final tests</li></ul><button className="rk-button rk-primary rk-price-button" type="button" onClick={() => beginPurchase(ALL_BOOK_IDS)}>Get the complete set <ChevronRight size={16} /></button></article>
          </div>
          <p className="rk-fine-print"><LockKeyhole size={14} /> PayPal checkout · Credit or debit card where available · Secure download links after payment</p>
        </div>
      </section>

      <section className="rk-faq"><div className="rk-wrap rk-section-inner"><div className="rk-section-heading"><p className="rk-eyebrow">A few helpful details</p><h3>Before you choose.</h3></div><div className="rk-faq-grid">
        <article><h4><CircleHelp size={18} /> Can I start with Level 1?</h4><p>Yes. If you can read Hangul—even slowly—Level 1 starts with the foundations and explains each point carefully.</p></article>
        <article><h4><BookOpen size={18} /> Can I study on my own?</h4><p>The books are designed for self-study, with step-by-step explanations, examples, review quizzes, practical tips, and closing dialogues.</p></article>
        <article><h4><MailCheck size={18} /> How do I receive my books?</h4><p>After PayPal confirms the payment, secure download links for the selected PDF books are sent to your checkout email.</p></article>
        <article><h4><MessageSquareText size={18} /> Is this a TOPIK prep series?</h4><p>No. Its focus is everyday spoken Korean and life in Korea. It can complement exam study, but it is not an exam-preparation course.</p></article>
        <article><h4><CreditCard size={18} /> How is the total calculated?</h4><p>Each book is $4.99. All five together are $20.00. The total is shown before you continue to PayPal; PayPal may deduct processing fees from the seller’s payout.</p></article>
        <article><h4><LockKeyhole size={18} /> Can I preview the books?</h4><p>Yes. The real page previews above show the kinds of dialogue, explanations, review, and practical details you’ll find inside.</p></article>
      </div><p className="rk-policy-note">Digital PDF links are sent automatically after payment. As delivery starts right away, cancellation or refund options may be limited under applicable consumer rules. Please review the sample pages before purchase.</p></div></section>

      <section className="rk-closing"><div className="rk-wrap"><p className="rk-eyebrow">Real Korean for real life</p><h3>Start with a conversation you can picture.</h3><p>Choose the levels that fit you now. Emily’s story—and your Korean—can keep going from there.</p><a className="rk-button rk-light" href="#rk-books">Explore the books <ChevronRight size={17} /></a></div></section>

      {curriculumBookId !== null && (() => {
        const book = BOOKS.find((item) => item.id === curriculumBookId);
        if (!book) return null;
        return <div className="rk-modal-backdrop rk-curriculum-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCurriculumBookId(null); }}>
          <section className="rk-modal rk-curriculum-modal" role="dialog" aria-modal="true" aria-labelledby="rk-curriculum-title">
            <button className="rk-modal-close" type="button" onClick={() => setCurriculumBookId(null)} aria-label="Close stage and step list"><X size={20} /></button>
            <div className="rk-modal-heading"><p className="rk-eyebrow">LEVEL 0{book.id} · {book.steps} LEARNING STEPS</p><h3 id="rk-curriculum-title">{book.title}</h3><p>{book.story}. Open a stage to see its grammar, patterns, and expressions.</p></div>
            <div className="rk-popup-stage-list" onWheel={(event) => {
              event.stopPropagation();
              const list = event.currentTarget;
              const atTop = list.scrollTop <= 0 && event.deltaY < 0;
              const atBottom = list.scrollTop + list.clientHeight >= list.scrollHeight - 1 && event.deltaY > 0;
              if (list.scrollHeight <= list.clientHeight || atTop || atBottom) event.preventDefault();
            }}>{TEXTBOOK_CURRICULUM[book.id].map((stage) => <details key={stage.stage}><summary><span>{stage.stage === 0 ? "START HERE" : `STAGE ${stage.stage}`}</span><b>{stage.title}</b><small>{stage.steps.length} topics</small></summary><p>{stage.summary}</p><ol>{stage.steps.map((item, index) => <li key={`${stage.stage}-${index}`}>{item}</li>)}</ol></details>)}</div>
            <p className="rk-curriculum-footer">{book.stages} stages · {book.quizzes} stage quizzes{book.id > 1 ? " · one final test" : ""}{book.id === 5 ? " · certificate" : ""}</p>
          </section>
        </div>;
      })()}
      {open && <div className="rk-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeCheckout(); }}>
        <section className="rk-modal" role="dialog" aria-modal="true" aria-labelledby="rk-modal-title" onWheel={(event) => {
          event.stopPropagation();
          const modal = event.currentTarget;
          const atTop = modal.scrollTop <= 0 && event.deltaY < 0;
          const atBottom = modal.scrollTop + modal.clientHeight >= modal.scrollHeight - 1 && event.deltaY > 0;
          if (modal.scrollHeight <= modal.clientHeight || atTop || atBottom) event.preventDefault();
        }}>
          <button className="rk-modal-close" type="button" onClick={closeCheckout} aria-label="Close checkout"><X size={20} /></button>
          {step === "details" && <>
            <div className="rk-modal-heading"><p className="rk-eyebrow">YOUR BOOKS · SECURE CHECKOUT</p><h3 id="rk-modal-title">Choose the levels you’d like.</h3><p>Pick one level or several. Your total changes as you select.</p></div>
            <div className="rk-modal-selection-heading"><div><b>{selectedBooks.length ? `${selectedBooks.length} ${selectedBooks.length === 1 ? "book" : "books"} selected` : "Choose at least one book"}</b><span>{selectedBooks.length ? formattedBookNames(sortedIds) : "Select the levels you want below."}</span></div><div className="rk-modal-total"><span>TOTAL</span><b>{asMoney(total)}</b></div></div>
            <div className="rk-selection-grid" aria-label="Select textbook levels">{BOOKS.map((book) => {
              const checked = selectedBooks.includes(book.id);
              return <label key={book.id} className={`rk-selection-card ${checked ? "selected" : ""}`}>
                <input type="checkbox" checked={checked} onChange={() => toggleBook(book.id)} aria-label={`Select Level ${book.id}, ${book.title}`} />
                <span className="rk-selection-check"><Check size={14} /></span>
                <img src={`/textbook-previews/book-${book.id}-cover.webp`} alt="" />
                <span className="rk-selection-copy"><span className="rk-selection-kicker">LEVEL 0{book.id} · {book.pages} PAGES</span><b>{book.title}</b><span className="rk-selection-story">{book.story}</span><small>{book.topics.join(" · ")}</small></span>
                <span className="rk-selection-price">$4.99</span>
              </label>;
            })}</div>
            <div className="rk-modal-curriculum"><p className="rk-topic-label">EXPLORE THE BOOK CONTENT</p>{BOOKS.filter((book) => selectedBooks.includes(book.id)).map((book) => <button type="button" key={book.id} onClick={() => setCurriculumBookId(book.id)}>View Level 0{book.id} stages & steps <ChevronRight size={14} /></button>)}</div>
            <div className="rk-modal-bundle-row"><span><Sparkles size={16} /> Select all five for <b>$20.00</b> <small>Save $4.95</small></span><button type="button" onClick={() => setSelectedBooks(isCompleteSet ? [] : ALL_BOOK_IDS)}>{isCompleteSet ? "Clear selection" : "Select all five"}</button></div>
            {selectedBooks.length === 4 && <p className="rk-four-note">You’re only $0.04 away from the complete five-book set at $20.00.</p>}
            <form className="rk-checkout-form" onSubmit={continueToPay}>
              <div className="rk-form-grid"><div className="rk-field"><label htmlFor="buyer-name">Your name</label><input id="buyer-name" autoComplete="name" value={form.name} onChange={(event) => setForm((value) => ({ ...value, name: event.target.value }))} maxLength={80} required /></div><div className="rk-field"><label htmlFor="buyer-email">Email address <span>· your PDF links will be sent here</span></label><input id="buyer-email" type="email" autoComplete="email" value={form.email} onChange={(event) => setForm((value) => ({ ...value, email: event.target.value }))} maxLength={120} required /></div><div className="rk-field"><label htmlFor="buyer-level">Your Korean level</label><select id="buyer-level" value={form.level} onChange={(event) => setForm((value) => ({ ...value, level: event.target.value }))}>{KOREAN_LEVELS.map((level) => <option key={level}>{level}</option>)}</select></div><div className="rk-field rk-field-goal"><label htmlFor="buyer-goal">What would you like to do in Korean? <span>· optional</span></label><textarea id="buyer-goal" value={form.goal} onChange={(event) => setForm((value) => ({ ...value, goal: event.target.value }))} maxLength={500} rows={3} placeholder="For example: make Korean friends, feel confident ordering at a restaurant, or understand everyday conversations." /></div></div>
              {error && <p className="rk-error" role="alert">{error}</p>}
              {!checkoutReady && <p className="rk-checkout-status"><LockKeyhole size={15} /> Secure checkout is being prepared. Payment will open here as soon as it’s ready.</p>}
              <button className="rk-button rk-primary rk-modal-submit" type="submit" disabled={!detailsValid || !checkoutReady || busy}>{busy ? "Preparing checkout…" : <>Continue to payment <span>·</span> {asMoney(total)}</>}</button>
              <p className="rk-modal-terms">PDF download links are emailed automatically after payment. Since delivery starts immediately, cancellations or refunds may be limited under applicable consumer rules. Please review the sample pages before purchase.</p>
            </form>
          </>}
          {step === "pay" && <div className="rk-pay-step"><p className="rk-eyebrow">SECURE PAYMENT</p><h3 id="rk-modal-title">Complete your payment.</h3><div className="rk-pay-summary"><div><span>{selectedBooks.length === 5 ? "Complete series · Levels 1–5" : `Level${selectedBooks.length > 1 ? "s" : ""} ${sortedIds.join(", ")}`}</span><small>Digital PDF{selectedBooks.length > 1 ? "s" : ""} · sent to {form.email}</small></div><b>{asMoney(total)}</b></div><p className="rk-pay-note">Choose PayPal or an available debit/credit card in the secure payment window. PDF links are sent automatically after payment; because delivery starts right away, cancellations or refunds may be limited under applicable consumer rules.</p><div ref={paypalRef} className="rk-paypal-buttons" />{busy && <p className="rk-loading">Loading secure payment…</p>}{error && <p className="rk-error" role="alert">{error}</p>}{approvedOrderID && error && <button className="rk-button rk-secondary rk-modal-submit" type="button" onClick={retryDelivery} disabled={busy}>{busy ? "Retrying…" : "Retry email delivery"}</button>}<button className="rk-back" type="button" onClick={() => { setStep("details"); setError(null); }}>Back to your books and details</button></div>}
          {step === "done" && <div className="rk-success"><div className="rk-success-icon"><Check size={26} /></div><p className="rk-eyebrow">PAYMENT CONFIRMED</p><h3 id="rk-modal-title">Your books are on their way.</h3><p>We’ve sent secure download links to <b>{sentTo}</b>. If the email doesn’t appear soon, check your spam folder or contact <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.</p><button className="rk-button rk-primary rk-modal-submit" type="button" onClick={closeCheckout}>Done</button></div>}
        </section>
      </div>}
    </section>
  );
}

const TEXTBOOK_STYLES = `
.rk-root{--rk-blue:#4D71FF;--rk-blue-dark:#3458ed;--rk-navy:#1d2940;--rk-ink:#202b3c;--rk-muted:#596579;--rk-line:#e1e6ef;--rk-pale:#f3f6ff;--rk-paper:#fdfcf8;--rk-white:#fff;background:#fff;color:var(--rk-ink);font-family:Inter,Pretendard,Arial,sans-serif;scroll-margin-top:90px;overflow:hidden}.rk-root *{box-sizing:border-box}.rk-wrap{width:min(100% - 48px,1180px);margin:0 auto}.rk-root a{color:inherit}.rk-eyebrow{display:flex;justify-content:center;align-items:center;gap:8px;margin:0;color:var(--rk-blue);font-size:11px;font-weight:850;letter-spacing:.12em;line-height:1.5}.rk-hero{display:grid;grid-template-columns:1.08fr .92fr;gap:50px;align-items:center;padding:74px 0 52px}.rk-hero-copy>.rk-eyebrow{justify-content:flex-start}.rk-hero h2{max-width:640px;margin:18px 0 17px;color:var(--rk-navy);font-size:clamp(42px,5.2vw,65px);font-weight:900;line-height:1.02;letter-spacing:-.055em}.rk-hero h2 span,.rk-lesson-copy h4 span,.rk-practical h3 span{color:var(--rk-blue)}.rk-lede{max-width:610px;margin:0;color:var(--rk-muted);font-size:16px;line-height:1.75}.rk-actions{display:flex;flex-wrap:wrap;gap:11px;margin:25px 0 20px}.rk-button{display:inline-flex;justify-content:center;align-items:center;gap:9px;min-height:48px;padding:12px 20px;border:1px solid transparent;border-radius:18px;font-family:inherit;font-size:14px;font-weight:800;text-decoration:none;cursor:pointer;transition:background .18s,border-color .18s,color .18s,transform .18s,box-shadow .18s}.rk-button:hover{transform:translateY(-1px)}.rk-button:focus-visible,.rk-root button:focus-visible,.rk-root input:focus-visible,.rk-root select:focus-visible,.rk-root textarea:focus-visible{outline:3px solid rgba(77,113,255,.28);outline-offset:2px}.rk-button:disabled{opacity:.55;cursor:not-allowed;transform:none}.rk-primary{background:var(--rk-blue);color:white!important;box-shadow:0 8px 22px rgba(77,113,255,.2)}.rk-primary:hover{background:var(--rk-blue-dark)}.rk-secondary{border-color:#dce3f2;background:#fff;color:var(--rk-navy)!important}.rk-secondary:hover{border-color:#b7c6ff;background:var(--rk-pale)}.rk-light{background:#fff;color:var(--rk-blue)!important}.rk-proof{display:flex;flex-wrap:wrap;gap:10px 18px;color:var(--rk-muted);font-size:11px;font-weight:650}.rk-proof span{display:flex;align-items:center;gap:5px}.rk-proof svg{color:var(--rk-blue)}.rk-hero-books{padding:22px 22px 18px;border:1px solid #e4e9f4;border-radius:30px;background:linear-gradient(145deg,#f6f8ff 0%,#edf1ff 100%);box-shadow:0 14px 42px rgba(38,56,108,.08)}.rk-hero-books-top{display:flex;justify-content:space-between;gap:12px;margin:0 1px 17px;color:#596a99;font-size:10px;font-weight:800;letter-spacing:.1em;text-transform:uppercase}.rk-cover-row{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;align-items:center}.rk-cover-button{position:relative;display:block;width:100%;padding:0;border:0;border-radius:6px;background:transparent;cursor:pointer;transition:transform .18s,box-shadow .18s}.rk-cover-button:hover{transform:translateY(-5px);box-shadow:0 15px 25px rgba(39,56,100,.15)}.rk-cover-button img{display:block;width:100%;height:auto;border:1px solid rgba(30,41,59,.1);border-radius:6px;box-shadow:0 7px 14px rgba(30,41,59,.12)}.rk-cover-button>span{position:absolute;right:-5px;bottom:-7px;display:grid;width:24px;height:24px;place-items:center;border:2px solid white;border-radius:50%;background:var(--rk-blue);color:white;font-size:9px;font-weight:900}.rk-hero-books-note{display:flex;align-items:center;gap:8px;margin-top:19px;color:var(--rk-muted);font-size:11px;line-height:1.5}.rk-online-dot{width:8px;height:8px;flex:none;border-radius:50%;background:#45b887;box-shadow:0 0 0 4px rgba(69,184,135,.12)}.rk-metrics{display:grid;grid-template-columns:repeat(4,1fr);margin-bottom:72px;border:1px solid #e5eaf3;border-radius:23px;background:white;box-shadow:0 8px 30px rgba(29,41,64,.045)}.rk-metrics>div{padding:20px 12px;text-align:center;border-right:1px solid #edf0f5}.rk-metrics>div:last-child{border-right:0}.rk-metrics b{display:block;color:var(--rk-blue);font-size:29px;font-weight:900;line-height:1}.rk-metrics span{display:block;margin-top:7px;color:var(--rk-muted);font-size:10px;font-weight:750;letter-spacing:.09em;text-transform:uppercase}.rk-section-inner{padding-top:78px;padding-bottom:84px}.rk-section-heading{max-width:760px;margin:0 auto 38px;text-align:center}.rk-section-heading h3,.rk-practical h3,.rk-closing h3{margin:12px 0;color:var(--rk-navy);font-size:clamp(31px,4vw,47px);font-weight:900;line-height:1.1;letter-spacing:-.045em}.rk-section-heading>p:last-child{max-width:650px;margin:0 auto;color:var(--rk-muted);font-size:14px;line-height:1.75}.rk-story{background:var(--rk-paper)}.rk-story-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:13px}.rk-story-grid article{position:relative;min-height:222px;padding:20px 16px;border:1px solid #e7e9ef;border-radius:22px;background:#fff;box-shadow:0 7px 23px rgba(35,48,76,.035)}.rk-story-number{display:grid;width:34px;height:34px;place-items:center;border-radius:12px;background:var(--rk-pale);color:var(--rk-blue);font-size:12px;font-weight:900}.rk-level-label{margin:17px 0 7px;color:#7b88a1;font-size:9px;font-weight:900;letter-spacing:.13em}.rk-story-grid h4{margin:0 0 8px;color:var(--rk-navy);font-size:18px;font-weight:850;letter-spacing:-.025em}.rk-story-grid article>p:last-child{margin:0;color:var(--rk-muted);font-size:11px;line-height:1.65}.rk-cast{display:flex;align-items:center;gap:14px;max-width:700px;margin:24px auto 0;padding:17px 20px;border:1px solid #dce4ff;border-radius:18px;background:#f3f6ff}.rk-cast-icon{display:grid;width:38px;height:38px;flex:none;place-items:center;border-radius:13px;background:white;color:var(--rk-blue)}.rk-cast p{margin:0;color:var(--rk-muted);font-size:12px;line-height:1.6}.rk-cast b{color:var(--rk-navy)}.rk-inside{background:white;scroll-margin-top:82px}.rk-inside-grid{display:grid;grid-template-columns:.8fr 1.2fr;gap:40px;align-items:start}.rk-lesson-copy{padding:8px 0}.rk-inside-badge{display:inline-flex;align-items:center;gap:8px;padding:8px 11px;border:1px solid #e0e7ff;border-radius:12px;background:#f5f7ff;color:var(--rk-blue);font-size:10px;font-weight:900;letter-spacing:.05em}.rk-lesson-copy h4{margin:18px 0 13px;color:var(--rk-navy);font-size:32px;font-weight:900;line-height:1.16;letter-spacing:-.04em}.rk-lesson-copy>p:not(.rk-eyebrow){margin:0;color:var(--rk-muted);font-size:13px;line-height:1.75}.rk-parts{display:grid;gap:15px;list-style:none;margin:22px 0 0;padding:0}.rk-parts li{display:grid;grid-template-columns:32px 1fr;gap:10px;align-items:start}.rk-parts i{display:grid;width:29px;height:29px;place-items:center;border-radius:10px;background:var(--rk-pale);color:var(--rk-blue);font-size:10px;font-style:normal;font-weight:900}.rk-parts b,.rk-parts span{display:block}.rk-parts b{margin:1px 0 3px;color:var(--rk-navy);font-size:12px;font-weight:850}.rk-parts span{color:var(--rk-muted);font-size:11px;line-height:1.55}.rk-real-example{display:grid;grid-template-columns:auto 1fr;gap:3px 13px;align-items:center;margin-top:24px;padding:15px 16px;border:1px solid #dce5ff;border-radius:17px;background:#f4f7ff}.rk-real-example>span{grid-row:span 2;color:var(--rk-blue);font-size:9px;font-weight:900;letter-spacing:.09em}.rk-real-example>b{color:var(--rk-navy);font-size:15px;font-weight:900}.rk-real-example>small{color:var(--rk-muted);font-size:11px}.rk-preview-card{overflow:hidden;padding:17px;border:1px solid #e4e8f1;border-radius:26px;background:#f8f9fc;box-shadow:0 10px 32px rgba(31,48,82,.07)}.rk-preview-tabs{display:flex;gap:7px;overflow-x:auto;margin:0 0 14px;padding:1px 1px 5px;scrollbar-width:thin}.rk-preview-tabs button{flex:none;padding:9px 12px;border:1px solid #e1e6f0;border-radius:999px;background:#fff;color:#5d687c;font-family:inherit;font-size:10px;font-weight:800;white-space:nowrap;cursor:pointer;transition:all .17s}.rk-preview-tabs button:hover{border-color:#becbff;color:var(--rk-blue)}.rk-preview-tabs button.active{border-color:var(--rk-blue);background:var(--rk-blue);color:#fff;box-shadow:0 5px 13px rgba(77,113,255,.18)}.rk-preview-intro{display:grid;gap:4px;margin:0 1px 12px}.rk-preview-intro>span{color:var(--rk-blue);font-size:9px;font-weight:950;letter-spacing:.12em}.rk-preview-intro>p{margin:0;color:var(--rk-muted);font-size:10px;line-height:1.5}.rk-preview-highlights{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin-bottom:13px}.rk-preview-highlights button{display:grid;gap:4px;min-width:0;padding:9px 8px;border:1px solid #e1e6f0;border-radius:13px;background:#fff;text-align:left;cursor:pointer;transition:all .16s}.rk-preview-highlights button:hover{border-color:#bac8ff;background:#fafbff}.rk-preview-highlights button.active{border-color:var(--rk-blue);background:#eef2ff;box-shadow:inset 0 0 0 1px rgba(77,113,255,.1)}.rk-preview-highlights b{color:var(--rk-blue);font-size:9px;font-weight:950}.rk-preview-highlights span{overflow:hidden;color:#536078;font-size:8px;font-weight:800;line-height:1.3;text-overflow:ellipsis}.rk-preview-highlights button.active span{color:var(--rk-navy)}.rk-page-heading{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px}.rk-page-heading>div{display:grid;gap:3px}.rk-page-heading span{color:#7d8aa4;font-size:8px;font-weight:900;letter-spacing:.12em}.rk-page-heading b{color:var(--rk-navy);font-size:13px;font-weight:850}.rk-page-mark{padding:6px 8px;border-radius:9px;background:#fff;color:#76829a!important;font-size:8px;font-weight:900;white-space:nowrap}.rk-preview-pager{display:grid;grid-template-columns:auto minmax(70px,1fr) auto auto;gap:8px;align-items:center;margin:10px 0 2px}.rk-preview-pager>button{display:inline-flex;align-items:center;gap:4px;padding:7px 9px;border:1px solid #dce3f4;border-radius:999px;background:#fff;color:#5266ba;font-family:inherit;font-size:9px;font-weight:850;cursor:pointer}.rk-preview-pager>button:hover:not(:disabled){border-color:#bac8ff;background:#f4f6ff}.rk-preview-pager>button:disabled{opacity:.42;cursor:not-allowed}.rk-preview-pager>input{width:100%;accent-color:var(--rk-blue);cursor:pointer}.rk-preview-pager>b{min-width:34px;color:#728098;font-size:9px;text-align:right;white-space:nowrap}.rk-map-page-nav{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:3px 1px 10px;color:var(--rk-muted);font-size:9px}.rk-map-page-nav button{display:inline-flex;align-items:center;gap:3px;padding:6px 9px;border:1px solid #dce4f4;border-radius:999px;background:#fff;color:#5266ba;font-family:inherit;font-size:9px;font-weight:850;cursor:pointer}.rk-map-page-nav button:hover{border-color:#bdcaff;background:#f4f6ff}.rk-chevron-back{transform:rotate(180deg)}.rk-page-window{position:relative;display:flex;justify-content:center;align-items:flex-start;min-height:340px;height:min(76vh,680px);overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:10px;border:1px solid #e2e6ef;border-radius:17px;background:#fff;cursor:crosshair;touch-action:pan-y;scrollbar-color:#cbd5f1 transparent;scrollbar-width:thin}.rk-page-window img{display:block;width:100%;height:auto;max-width:100%;max-height:none;object-fit:contain;object-position:top center;user-select:none;flex:none}.rk-zoom-lens{position:absolute;z-index:2;border:4px solid #fff;border-radius:50%;background-repeat:no-repeat;box-shadow:0 8px 26px rgba(20,33,65,.3);pointer-events:none}.rk-zoom-hint{display:flex;justify-content:space-between;align-items:center;gap:9px;margin:8px 2px 0;color:#758096;font-size:9px;line-height:1.4}.rk-zoom-hint button{display:none;padding:6px 9px;border:1px solid #dce3f4;border-radius:999px;background:#fff;color:#5266ba;font-family:inherit;font-size:9px;font-weight:800;white-space:nowrap}.rk-page-caption{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 2px 0}.rk-page-caption p{margin:0;color:var(--rk-muted);font-size:10px;line-height:1.5}.rk-page-caption span{flex:none;color:#8792a5;font-size:9px;font-weight:850;letter-spacing:.08em}.rk-books{background:#f7f8fc;scroll-margin-top:80px}.rk-book-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:16px}.rk-book-card{grid-column:span 2;display:flex;min-width:0;flex-direction:column;overflow:hidden;border:1px solid #e2e6ef;border-radius:25px;background:#fff;box-shadow:0 8px 24px rgba(31,48,82,.045);transition:transform .2s,box-shadow .2s}.rk-book-card:hover{transform:translateY(-3px);box-shadow:0 16px 32px rgba(31,48,82,.09)}.rk-book-card:nth-child(4){grid-column:2/span 2}.rk-book-card:nth-child(5){grid-column:4/span 2}.rk-book-cover{display:grid;min-height:225px;place-items:center;padding:16px;background:linear-gradient(135deg,#f3f5ff,#eef1fa)}.rk-book-cover img{display:block;width:auto;height:190px;max-width:100%;object-fit:contain;border-radius:4px;box-shadow:0 10px 21px rgba(31,48,82,.16)}.rk-book-content{display:flex;flex:1;flex-direction:column;padding:19px 19px 17px}.rk-book-index{display:flex;justify-content:space-between;gap:8px;color:#7b88a1;font-size:9px;font-weight:900;letter-spacing:.08em}.rk-book-index span:first-child{color:var(--rk-blue)}.rk-book-card h4{margin:8px 0 2px;color:var(--rk-navy);font-size:23px;font-weight:900;letter-spacing:-.04em}.rk-book-story{margin:0 0 10px;color:#65749a;font-size:11px;font-weight:800}.rk-book-summary{margin:0 0 15px;color:var(--rk-muted);font-size:11px;line-height:1.6}.rk-topic-label{margin-bottom:8px;color:#8892a4;font-size:8px;font-weight:900;letter-spacing:.12em}.rk-topics{display:grid;gap:7px;margin:0;padding:0;list-style:none}.rk-topics li{display:flex;align-items:flex-start;gap:6px;color:#49566c;font-size:10px;line-height:1.45}.rk-topics svg{flex:none;margin-top:1px;color:var(--rk-blue)}.rk-book-sample{margin:14px 0 0;padding:10px 11px;border-radius:12px;background:#f5f7ff;color:#52628d;font-size:10px;line-height:1.5}.rk-book-meta{margin:14px 0 0;padding-top:11px;border-top:1px solid #edf0f5;color:#758096;font-size:9px;line-height:1.5}.rk-book-meta span{padding:0 3px;color:#b1b9c7}.rk-book-button{width:100%;justify-content:space-between;margin-top:13px;padding:11px 13px;border:0;border-radius:15px;background:#f0f3ff;color:var(--rk-navy);font-size:11px}.rk-book-button span{margin-left:auto;color:var(--rk-blue);font-size:12px;font-weight:900}.rk-book-button:hover{background:var(--rk-blue);color:#fff}.rk-book-button:hover span{color:#fff}.rk-practical{background:#f4f6ff}.rk-practical-grid{display:grid;grid-template-columns:.85fr 1.15fr;gap:60px;align-items:center;padding-top:74px;padding-bottom:74px}.rk-practical h3{font-size:clamp(34px,4vw,50px)}.rk-practical-grid>div:nth-child(2)>p{color:var(--rk-muted);font-size:13px;line-height:1.8}.rk-author-note{display:flex;gap:13px;margin-top:21px;padding:16px;border:1px solid #dde5ff;border-radius:18px;background:#fff;color:var(--rk-blue)}.rk-author-note svg{flex:none;margin-top:1px}.rk-author-note p{margin:0;color:var(--rk-muted);font-size:12px;line-height:1.65}.rk-author-note b{display:block;margin-bottom:3px;color:var(--rk-navy);font-size:12px}.rk-pricing{background:#fff;scroll-margin-top:80px}.rk-price-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;max-width:900px;margin:auto}.rk-price-card{position:relative;display:flex;flex-direction:column;min-height:360px;padding:25px 28px;border:1px solid #e1e6f0;border-radius:25px;background:#fff;box-shadow:0 8px 28px rgba(31,48,82,.045)}.rk-price-icon{display:grid;width:42px;height:42px;place-items:center;margin-bottom:17px;border-radius:14px;background:#f2f5ff;color:var(--rk-blue)}.rk-price-card>.rk-eyebrow{justify-content:flex-start;font-size:9px}.rk-price-card h4{margin:7px 0;color:var(--rk-navy);font-size:22px;font-weight:900;letter-spacing:-.035em}.rk-price-card>p:not(.rk-eyebrow){margin:0;color:var(--rk-muted);font-size:12px;line-height:1.6}.rk-price{margin:19px 0;color:var(--rk-blue);font-size:37px;font-weight:900;line-height:1}.rk-price>span{color:#8993a7;font-size:12px}.rk-price small{color:#77839a;font-size:11px;font-weight:700}.rk-price-card ul{display:grid;gap:9px;flex:1;margin:0 0 18px;padding:15px 0;border-top:1px solid #edf0f5;list-style:none}.rk-price-card li{display:flex;gap:8px;color:#4e5c71;font-size:11px;line-height:1.5}.rk-price-card li:before{content:'✓';color:var(--rk-blue);font-weight:900}.rk-price-button{width:100%;margin-top:auto}.rk-featured{border-color:#cad5ff;background:linear-gradient(145deg,#f7f8ff,#eef2ff)}.rk-featured .rk-price-icon{background:#fff}.rk-featured .rk-eyebrow{color:var(--rk-blue)}.rk-saving{position:absolute;top:18px;right:18px;display:flex;align-items:center;gap:5px;padding:7px 9px;border:1px solid #dfe5ff;border-radius:99px;background:#fff;color:var(--rk-blue);font-size:9px;font-weight:900}.rk-featured .rk-price{color:var(--rk-blue-dark)}.rk-fine-print{display:flex;justify-content:center;align-items:center;gap:7px;margin:18px auto 0;color:var(--rk-muted);font-size:10px;text-align:center}.rk-fine-print svg{flex:none;color:var(--rk-blue)}.rk-faq{background:#f8f9fc}.rk-faq-grid{display:grid;grid-template-columns:1fr 1fr;gap:13px;max-width:900px;margin:auto}.rk-faq-grid article{padding:17px 18px;border:1px solid #e5e9f0;border-radius:18px;background:#fff}.rk-faq-grid h4{display:flex;align-items:center;gap:8px;margin:0 0 8px;color:var(--rk-navy);font-size:13px;font-weight:850}.rk-faq-grid h4 svg{flex:none;color:var(--rk-blue)}.rk-faq-grid p{margin:0;color:var(--rk-muted);font-size:11px;line-height:1.65}.rk-policy-note{max-width:800px;margin:18px auto 0;color:#778196;font-size:10px;line-height:1.6;text-align:center}.rk-closing{padding:62px 0;background:linear-gradient(135deg,#4D71FF,#7590ff);color:white;text-align:center}.rk-closing .rk-eyebrow{color:#e4e9ff}.rk-closing h3{margin:13px 0;color:white;font-size:clamp(32px,4vw,46px)}.rk-closing p:not(.rk-eyebrow){max-width:580px;margin:0 auto 20px;color:#f0f2ff;font-size:13px;line-height:1.7}.rk-modal-backdrop{position:fixed;z-index:1000;inset:0;display:grid;place-items:center;padding:16px;background:rgba(24,35,60,.56);backdrop-filter:blur(4px)}.rk-modal{position:relative;width:min(100%,880px);max-height:min(94svh,980px);overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:27px 30px 25px;border:1px solid rgba(255,255,255,.76);border-radius:28px;background:#fff;box-shadow:0 30px 100px rgba(15,28,55,.28);scrollbar-color:#cbd5f1 transparent;scrollbar-width:thin}.rk-modal-close{position:absolute;top:18px;right:18px;z-index:1;display:grid;width:38px;height:38px;place-items:center;border:1px solid #e5e9f1;border-radius:13px;background:#fff;color:#596579;cursor:pointer}.rk-modal-close:hover{border-color:#cbd5ff;background:#f5f7ff;color:var(--rk-blue)}.rk-modal-heading{padding-right:42px}.rk-modal-heading .rk-eyebrow,.rk-pay-step>.rk-eyebrow{justify-content:flex-start;font-size:9px}.rk-modal h3{margin:8px 0;color:var(--rk-navy);font-size:28px;font-weight:900;line-height:1.15;letter-spacing:-.04em}.rk-modal-heading>p:last-child,.rk-pay-step>p:not(.rk-eyebrow){margin:0;color:var(--rk-muted);font-size:12px;line-height:1.55}.rk-modal-selection-heading{display:flex;justify-content:space-between;align-items:center;gap:15px;margin:18px 0 11px;padding:13px 15px;border:1px solid #dfe6ff;border-radius:17px;background:#f5f7ff}.rk-modal-selection-heading>div:first-child{display:grid;gap:4px}.rk-modal-selection-heading b{color:var(--rk-navy);font-size:13px;font-weight:850}.rk-modal-selection-heading span{color:#6e7b94;font-size:10px;line-height:1.5}.rk-modal-total{display:grid;justify-items:end;gap:1px}.rk-modal-total span{color:#7d89a2;font-size:8px;font-weight:900;letter-spacing:.13em}.rk-modal-total b{color:var(--rk-blue);font-size:24px;font-weight:950;white-space:nowrap}.rk-selection-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.rk-selection-card{position:relative;display:grid;grid-template-columns:18px 40px minmax(0,1fr) auto;gap:9px;align-items:center;min-width:0;min-height:77px;padding:8px 10px;border:1px solid #e4e8f0;border-radius:16px;background:#fff;cursor:pointer;transition:border .16s,background .16s,box-shadow .16s}.rk-selection-card:hover{border-color:#bdcaff;background:#fbfcff}.rk-selection-card.selected{border-color:#8da4ff;background:#f5f7ff;box-shadow:inset 0 0 0 1px rgba(77,113,255,.08)}.rk-selection-card>input{position:absolute;width:1px;height:1px;opacity:0}.rk-selection-check{display:grid;width:17px;height:17px;place-items:center;border:1.5px solid #c7cfdd;border-radius:5px;background:#fff;color:transparent}.rk-selection-card.selected .rk-selection-check{border-color:var(--rk-blue);background:var(--rk-blue);color:#fff}.rk-selection-card img{width:40px;height:55px;object-fit:cover;border:1px solid #e5e8ef;border-radius:4px;box-shadow:0 3px 7px rgba(31,48,82,.1)}.rk-selection-copy{display:grid;min-width:0;gap:2px}.rk-selection-kicker{color:var(--rk-blue);font-size:8px;font-weight:900;letter-spacing:.08em}.rk-selection-copy>b{overflow:hidden;color:var(--rk-navy);font-size:12px;font-weight:900;text-overflow:ellipsis;white-space:nowrap}.rk-selection-story{overflow:hidden;color:#66748f;font-size:9px;font-weight:700;text-overflow:ellipsis;white-space:nowrap}.rk-selection-copy>small{overflow:hidden;color:#7c879a;font-size:8px;line-height:1.4;text-overflow:ellipsis;white-space:nowrap}.rk-selection-price{align-self:start;padding-top:4px;color:#52617c;font-size:9px;font-weight:850;white-space:nowrap}.rk-modal-bundle-row{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:10px;padding:9px 12px;border-radius:13px;background:#f6f7fb}.rk-modal-bundle-row>span{display:flex;align-items:center;gap:6px;color:#4b5870;font-size:10px}.rk-modal-bundle-row>span svg{flex:none;color:var(--rk-blue)}.rk-modal-bundle-row>span b{color:var(--rk-blue);font-size:11px}.rk-modal-bundle-row>span small{padding:4px 6px;border-radius:99px;background:#e8edff;color:#4d65c7;font-size:8px;font-weight:900;white-space:nowrap}.rk-modal-bundle-row button{flex:none;padding:7px 10px;border:1px solid #dce3f4;border-radius:10px;background:#fff;color:var(--rk-blue);font-family:inherit;font-size:9px;font-weight:900;cursor:pointer}.rk-modal-bundle-row button:hover{border-color:var(--rk-blue)}.rk-four-note{margin:7px 0 0;color:#526cc5;font-size:10px;font-weight:750}.rk-checkout-form{margin-top:15px;padding-top:14px;border-top:1px solid #edf0f5}.rk-form-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px 14px}.rk-field label{display:block;margin:0 0 6px;color:#4d5a70;font-size:10px;font-weight:850}.rk-field label span{color:#8490a3;font-size:9px;font-weight:600}.rk-field input,.rk-field select,.rk-field textarea{display:block;width:100%;min-height:43px;padding:10px 12px;border:1.5px solid #dfe4ed;border-radius:13px;background:#fff;color:var(--rk-ink);font:inherit;font-size:12px;transition:border .15s,box-shadow .15s}.rk-field input:focus,.rk-field select:focus,.rk-field textarea:focus{border-color:var(--rk-blue);outline:0;box-shadow:0 0 0 3px rgba(77,113,255,.1)}.rk-field textarea{min-height:65px;resize:vertical;line-height:1.5}.rk-field textarea::placeholder{color:#a0a9b8;font-size:10px}.rk-checkout-status{display:flex;align-items:center;gap:7px;margin:12px 0 0;padding:10px 12px;border:1px solid #dce4ff;border-radius:12px;background:#f5f7ff;color:#596987;font-size:10px;line-height:1.45}.rk-checkout-status svg{flex:none;color:var(--rk-blue)}.rk-modal-submit{width:100%;min-height:52px;margin-top:12px;border-radius:16px;font-size:14px}.rk-modal-terms{margin:8px 0 0;color:#8490a3;font-size:9px;text-align:center}.rk-error{margin:10px 0 0;padding:10px 12px;border:1px solid #ffd6d0;border-radius:12px;background:#fff4f2;color:#a43c2e;font-size:11px;line-height:1.5}.rk-pay-step{padding:9px 5px 2px}.rk-pay-step h3{margin-bottom:17px}.rk-pay-summary{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:15px;border:1px solid #dce4ff;border-radius:16px;background:#f5f7ff}.rk-pay-summary>div{display:grid;gap:4px}.rk-pay-summary>div span{color:var(--rk-navy);font-size:12px;font-weight:850}.rk-pay-summary small{color:var(--rk-muted);font-size:10px}.rk-pay-summary>b{color:var(--rk-blue);font-size:23px;font-weight:950;white-space:nowrap}.rk-pay-note{margin:13px 0 0!important}.rk-paypal-buttons{max-width:460px;min-height:52px;margin:15px auto 5px}.rk-loading,.rk-back{color:var(--rk-muted);font-size:10px}.rk-back{display:block;margin:8px auto 0;padding:8px;border:0;background:transparent;font-family:inherit;text-decoration:underline;cursor:pointer}.rk-success{max-width:520px;margin:15px auto;text-align:center}.rk-success-icon{display:grid;width:56px;height:56px;place-items:center;margin:6px auto 17px;border-radius:19px;background:#edf3ff;color:var(--rk-blue)}.rk-success .rk-eyebrow{justify-content:center}.rk-success p:not(.rk-eyebrow){color:var(--rk-muted);font-size:12px;line-height:1.7}.rk-success a{color:var(--rk-blue);font-weight:850}
@media(max-width:960px){.rk-hero{grid-template-columns:1fr;gap:28px;padding-top:57px}.rk-hero-copy{text-align:center}.rk-hero-copy>.rk-eyebrow{justify-content:center}.rk-hero h2{max-width:760px;margin-right:auto;margin-left:auto}.rk-lede{margin:auto}.rk-actions,.rk-proof{justify-content:center}.rk-hero-books{max-width:620px;width:100%;margin:auto}.rk-metrics{margin-bottom:55px}.rk-story-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.rk-story-grid article:nth-child(4),.rk-story-grid article:nth-child(5){min-height:190px}.rk-story-grid article:nth-child(4){grid-column:1/2;margin-left:50%}.rk-story-grid article:nth-child(5){grid-column:2/3;margin-left:25%}.rk-inside-grid{grid-template-columns:1fr;gap:28px}.rk-lesson-copy{max-width:760px;margin:auto}.rk-preview-card{max-width:800px;width:100%;margin:auto}.rk-book-grid{grid-template-columns:repeat(4,minmax(0,1fr))}.rk-book-card{grid-column:span 2}.rk-book-card:nth-child(4){grid-column:2/span 2}.rk-book-card:nth-child(5){grid-column:2/span 2}.rk-practical-grid{gap:32px}}
@media(hover:none),(pointer:coarse){.rk-zoom-hint button{display:inline-flex;align-items:center;justify-content:center}.rk-page-window{cursor:default}}
@media(max-width:640px){.rk-preview-highlights{grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}.rk-preview-highlights button{grid-template-columns:auto 1fr;align-items:center;gap:8px;padding:8px 9px}.rk-preview-highlights button:last-child{grid-column:1/-1}.rk-preview-highlights b{font-size:8px}.rk-preview-highlights span{font-size:8px}.rk-preview-pager{grid-template-columns:auto minmax(50px,1fr) auto;gap:5px}.rk-preview-pager>b{grid-column:1/-1;justify-self:end}.rk-preview-pager>button{padding:6px 8px;font-size:8px}.rk-preview-intro>p{font-size:9px}.rk-map-page-nav{font-size:8px}.rk-map-page-nav button{padding:6px 8px;font-size:8px}.rk-wrap{width:min(100% - 32px,1180px)}.rk-hero{gap:23px;padding:38px 0 32px}.rk-hero h2{max-width:520px;font-size:clamp(38px,11vw,52px)}.rk-lede{font-size:13px}.rk-actions{display:grid;grid-template-columns:1fr;gap:8px;margin:20px 0 16px}.rk-actions .rk-button{width:100%}.rk-proof{gap:7px 12px;font-size:9px}.rk-hero-books{padding:14px 12px 13px;border-radius:21px}.rk-hero-books-top{margin-bottom:13px;font-size:8px}.rk-cover-row{gap:6px}.rk-cover-button img{border-radius:4px}.rk-cover-button>span{width:19px;height:19px;font-size:8px}.rk-hero-books-note{margin-top:13px;font-size:9px}.rk-metrics{grid-template-columns:repeat(2,1fr);margin-bottom:39px;border-radius:18px}.rk-metrics>div{padding:14px 7px;border-bottom:1px solid #edf0f5}.rk-metrics>div:nth-child(2){border-right:0}.rk-metrics>div:nth-child(3),.rk-metrics>div:nth-child(4){border-bottom:0}.rk-metrics b{font-size:25px}.rk-metrics span{font-size:8px}.rk-section-inner{padding-top:57px;padding-bottom:60px}.rk-section-heading{margin-bottom:26px}.rk-section-heading h3{font-size:34px}.rk-section-heading>p:last-child{font-size:12px}.rk-story-grid{grid-template-columns:1fr;gap:9px}.rk-story-grid article,.rk-story-grid article:nth-child(4),.rk-story-grid article:nth-child(5){display:grid;grid-template-columns:40px 1fr;min-height:0;grid-column:auto;margin:0;padding:13px;border-radius:17px}.rk-story-number{grid-row:span 3;width:34px;height:34px}.rk-level-label{align-self:end;margin:0 0 3px;font-size:8px}.rk-story-grid h4{margin:0 0 3px;font-size:15px}.rk-story-grid article>p:last-child{font-size:10px}.rk-cast{align-items:flex-start;margin-top:15px;padding:13px;border-radius:15px}.rk-cast-icon{width:33px;height:33px}.rk-cast p{font-size:10px}.rk-lesson-copy h4{font-size:29px}.rk-parts{gap:12px}.rk-parts span{font-size:10px}.rk-real-example{grid-template-columns:1fr;gap:4px}.rk-real-example>span{grid-row:auto}.rk-preview-card{padding:11px;border-radius:20px}.rk-preview-tabs{gap:5px;margin-bottom:10px}.rk-preview-tabs button{padding:8px 10px;font-size:9px}.rk-page-heading b{font-size:11px}.rk-page-mark{font-size:7px}.rk-page-window{min-height:245px;height:min(67svh,590px);padding:7px;border-radius:13px}.rk-page-caption p{font-size:9px}.rk-book-grid{grid-template-columns:1fr;gap:12px}.rk-book-card,.rk-book-card:nth-child(4),.rk-book-card:nth-child(5){grid-column:auto;display:grid;grid-template-columns:95px minmax(0,1fr);align-items:stretch;border-radius:20px}.rk-book-cover{min-height:100%;padding:10px 7px}.rk-book-cover img{width:auto;height:134px;max-width:100%}.rk-book-content{padding:13px 12px}.rk-book-index{font-size:8px}.rk-book-card h4{font-size:19px}.rk-book-story{font-size:9px}.rk-book-summary{margin-bottom:10px;font-size:9px}.rk-topic-label{font-size:7px}.rk-topics{gap:5px}.rk-topics li{font-size:9px}.rk-book-sample{grid-column:1/-1;margin-top:10px;padding:8px;font-size:9px}.rk-book-meta{grid-column:1/-1;margin-top:10px;padding-top:8px;font-size:8px}.rk-book-button{grid-column:1/-1;margin-top:9px;padding:10px 11px;font-size:10px}.rk-practical-grid{grid-template-columns:1fr;gap:10px;padding-top:56px;padding-bottom:56px}.rk-practical h3{font-size:37px}.rk-practical-grid>div:nth-child(2)>p{font-size:11px}.rk-author-note{padding:13px;border-radius:15px}.rk-price-grid{grid-template-columns:1fr}.rk-price-card{min-height:0;padding:22px 19px;border-radius:21px}.rk-saving{top:15px;right:13px;font-size:8px}.rk-fine-print{max-width:330px;align-items:flex-start;font-size:9px;line-height:1.5}.rk-faq-grid{grid-template-columns:1fr;gap:9px}.rk-faq-grid article{padding:14px;border-radius:15px}.rk-faq-grid h4{font-size:12px}.rk-policy-note{font-size:9px}.rk-closing{padding:52px 0}.rk-closing h3{font-size:34px}.rk-modal-backdrop{align-items:end;padding:0;background:rgba(24,35,60,.5)}.rk-modal{width:100%;max-height:94svh;padding:22px 16px calc(18px + env(safe-area-inset-bottom));border-radius:25px 25px 0 0}.rk-modal-close{top:14px;right:13px;width:34px;height:34px;border-radius:11px}.rk-modal-heading{padding-right:36px}.rk-modal h3{font-size:23px}.rk-modal-heading>p:last-child{font-size:10px}.rk-modal-selection-heading{margin:13px 0 9px;padding:10px 12px}.rk-modal-selection-heading b{font-size:11px}.rk-modal-selection-heading span{font-size:8px}.rk-modal-total b{font-size:21px}.rk-selection-grid{grid-template-columns:1fr;gap:6px}.rk-selection-card{grid-template-columns:17px 34px minmax(0,1fr) auto;min-height:64px;gap:8px;padding:6px 8px;border-radius:13px}.rk-selection-card img{width:34px;height:47px}.rk-selection-kicker{font-size:7px}.rk-selection-copy>b{font-size:11px}.rk-selection-story{font-size:8px}.rk-selection-copy>small{font-size:7px}.rk-selection-price{font-size:8px}.rk-modal-bundle-row{align-items:flex-start;padding:9px;border-radius:11px}.rk-modal-bundle-row>span{flex-wrap:wrap;font-size:9px}.rk-modal-bundle-row>span small{font-size:7px}.rk-modal-bundle-row button{padding:7px 8px;font-size:8px}.rk-four-note{font-size:9px}.rk-checkout-form{margin-top:11px;padding-top:11px}.rk-form-grid{grid-template-columns:1fr;gap:9px}.rk-field label{margin-bottom:4px;font-size:9px}.rk-field input,.rk-field select,.rk-field textarea{min-height:39px;padding:8px 10px;border-radius:11px;font-size:11px}.rk-field textarea{min-height:58px}.rk-field textarea::placeholder{font-size:9px}.rk-checkout-status{font-size:9px}.rk-modal-submit{min-height:47px;font-size:12px}.rk-modal-terms{font-size:8px}.rk-pay-step{padding:4px 0}.rk-pay-summary{padding:12px}.rk-pay-summary>div span{font-size:11px}.rk-pay-summary small{font-size:9px}.rk-pay-summary>b{font-size:21px}.rk-success h3{font-size:24px}}
@media(max-width:360px){.rk-wrap{width:min(100% - 26px,1180px)}.rk-hero h2{font-size:37px}.rk-proof{font-size:8px}.rk-book-card,.rk-book-card:nth-child(4),.rk-book-card:nth-child(5){grid-template-columns:82px minmax(0,1fr)}.rk-book-content{padding:11px 9px}.rk-book-cover img{height:122px}.rk-selection-copy>small{display:none}}

.rk-level-test-link{display:inline-flex;align-items:center;gap:4px;margin-top:10px;color:#5266ba;font-size:11px;font-weight:800;text-decoration:none}.rk-level-test-link:hover{text-decoration:underline}.rk-level-test-link svg{transition:transform .15s}.rk-level-test-link:hover svg{transform:translateX(2px)}.rk-curriculum-open{display:inline-flex;align-items:center;gap:5px;margin:1px 0 14px;padding:8px 0;border:0;background:transparent;color:#5266ba;font-family:inherit;font-size:10px;font-weight:850;cursor:pointer}.rk-curriculum-open:hover{text-decoration:underline}.rk-modal-curriculum{display:grid;gap:7px;margin:4px 0 12px}.rk-modal-curriculum>.rk-topic-label{margin:0}.rk-modal-curriculum button{display:flex;align-items:center;justify-content:space-between;padding:11px 13px;border:1px solid #e5e9f2;border-radius:12px;background:#fbfcff;color:#5266ba;font-family:inherit;font-size:11px;font-weight:800;cursor:pointer}.rk-modal-curriculum button:hover{background:#f2f5ff}.rk-curriculum-backdrop{z-index:1010}.rk-curriculum-modal{display:flex;flex-direction:column;width:min(100%,760px);max-height:min(90dvh,900px);overflow:hidden}.rk-curriculum-modal .rk-modal-heading{flex:none;padding:4px 35px 12px 0;text-align:left}.rk-curriculum-modal .rk-modal-heading .rk-eyebrow{justify-content:flex-start}.rk-curriculum-modal .rk-modal-heading h3{margin:7px 0;font-size:25px}.rk-curriculum-modal .rk-modal-heading>p:last-child{margin:0;color:#758096;font-size:12px;line-height:1.5}.rk-popup-stage-list{display:grid;flex:1;gap:8px;min-height:100px;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:2px 4px 12px 0;scrollbar-color:#cbd5f1 transparent;scrollbar-width:thin}.rk-popup-stage-list details{border:1px solid #e5e9f2;border-radius:13px;background:#fbfcff}.rk-popup-stage-list summary{display:flex;align-items:center;gap:10px;padding:13px 14px;cursor:pointer;list-style:none}.rk-popup-stage-list summary::-webkit-details-marker{display:none}.rk-popup-stage-list summary span{min-width:67px;color:#6879bf;font-size:8px;font-weight:850;letter-spacing:.06em}.rk-popup-stage-list summary b{flex:1;color:#202a40;font-size:12px}.rk-popup-stage-list summary small{color:#8290a7;font-size:9px}.rk-popup-stage-list details[open]{background:#fff}.rk-popup-stage-list details>p{margin:0;padding:0 14px 7px;color:#758096;font-size:11px}.rk-popup-stage-list ol{display:grid;gap:4px;margin:0;padding:0 16px 14px 33px;color:#45516a;font-size:11px;line-height:1.5}.rk-popup-stage-list li{padding-left:2px}.rk-curriculum-footer{flex:none;margin:4px 0 0;padding-top:10px;border-top:1px solid #edf0f5;color:#758096;font-size:10px}
.rk-curriculum-toggle{margin:4px 0 14px;border:1px solid #e5e9f2;border-radius:14px;background:#fbfcff}.rk-curriculum-toggle>summary,.rk-modal-curriculum details>summary{padding:12px 14px;color:#5266ba;font-size:11px;font-weight:850;cursor:pointer;list-style:none}.rk-curriculum-toggle>summary::-webkit-details-marker,.rk-modal-curriculum details>summary::-webkit-details-marker{display:none}.rk-curriculum-toggle>summary:after,.rk-modal-curriculum details>summary:after{content:"+";float:right;font-size:16px}.rk-curriculum-toggle[open]>summary:after,.rk-modal-curriculum details[open]>summary:after{content:"−"}.rk-stage-list{display:grid;gap:9px;padding:0 10px 10px}.rk-stage-list article{padding:11px 12px;border:1px solid #edf0f5;border-radius:11px;background:#fff}.rk-stage-heading{display:flex;align-items:baseline;gap:8px}.rk-stage-heading b{flex:none;color:#6879bf;font-size:8px;letter-spacing:.08em}.rk-stage-heading strong{color:#202a40;font-size:11px}.rk-stage-list article>p{margin:4px 0 7px;color:#758096;font-size:10px;line-height:1.45}.rk-stage-list ol{display:grid;gap:3px;margin:0;padding-left:18px;color:#45516a;font-size:10px;line-height:1.4}.rk-stage-list li{padding-left:2px}.rk-modal-curriculum{display:grid;gap:7px;margin:4px 0 12px}.rk-modal-curriculum>.rk-topic-label{margin:0}.rk-modal-curriculum details{border:1px solid #e5e9f2;border-radius:12px;background:#fbfcff}.rk-modal-curriculum .rk-stage-list{max-height:360px;overflow:auto}.rk-book-meta{line-height:1.5}
`;
