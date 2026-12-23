import React, { useState, useEffect, useCallback } from "react";
import Header, { TabItem } from "@/components/Header";
import HeroSection from "@/components/HeroSection";
import HowItWorksSection from "@/components/HowItWorksSection";
import MentorSection from "@/components/MentorSection";
import CoursesSection from "@/components/CoursesSection";
import LevelTestSection from "@/components/LevelTestSection";
import ResourcesSection from "@/components/ResourcesSection";
import WatchSection from "@/components/WatchSection";
import TextbookStore from "@/components/TextbookStore";
import UsefulKoreanSection from "@/components/MnemonicSection";
import ReviewsSection from "@/components/ReviewsSection";
import GroupLessonsSection from "@/components/GroupLessonsSection";
import GroupClassPopup from "@/components/GroupClassPopup";
import TasterBooking from "@/components/TasterBooking";
import Footer from "@/components/Footer";

// Top-level tabs shown in the header. Order = display order.
const TABS: TabItem[] = [
  { id: "home", label: "Home" },
  { id: "about", label: "About" },
  { id: "classes", label: "Classes" },
  { id: "level-test", label: "Level Test" },
  { id: "watch", label: "Watch" },
  { id: "resources", label: "Resources" },
  { id: "reviews", label: "Reviews" },
];

// Any in-page anchor (e.g. #courses used inside existing sections) maps to the
// tab that now contains it, so all existing links keep working.
const ANCHOR_TO_TAB: Record<string, string> = {
  "": "classes",
  home: "home",
  how: "home",
  "how-it-works": "home",
  about: "about",
  experience: "about",
  mentor: "about",
  classes: "classes",
  courses: "classes",
  curriculum: "classes",
  booking: "classes",
  taster: "classes",
  "book-package": "classes",
  package: "classes",
  trial: "classes",
  pricing: "classes",
  "level-test": "level-test",
  leveltest: "level-test",
  test: "level-test",
  watch: "watch",
  videos: "watch",
  video: "watch",
  youtube: "watch",
  vlog: "watch",
  vlogs: "watch",
  player: "watch",
  "slow-korean": "watch",
  "word-hack": "watch",
  wordhack: "watch",
  resources: "resources",
  textbooks: "resources",
  "rk-books": "resources",
  "rk-inside": "resources",
  "rk-pricing": "resources",
  "free-materials": "resources",
  "useful-korean": "resources",
  ebooks: "resources",
  library: "resources",
  materials: "resources",
  "coming-soon": "resources",
  reviews: "reviews",
};

const getHash = () =>
  (typeof window !== "undefined" ? window.location.hash.replace("#", "") : "").toLowerCase();

const Index = () => {
  const [active, setActive] = useState<string>(() => ANCHOR_TO_TAB[getHash()] || "home");

  // React to hash changes (tab clicks, in-page anchors, deep links, back/forward)
  useEffect(() => {
    const applyHash = () => {
      const raw = getHash();
      const tab = ANCHOR_TO_TAB[raw] || "home";
      setActive(tab);
      // After the new tab renders, scroll to the specific element if it exists,
      // otherwise scroll to the top of the page.
      window.setTimeout(() => {
        const el = raw ? document.getElementById(raw) : null;
        const isTopLevelTab = TABS.some((t) => t.id === raw);
        if (el && !isTopLevelTab) el.scrollIntoView({ behavior: "smooth", block: "start" });
        else window.scrollTo({ top: 0, behavior: "smooth" });
      }, 60);
    };
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, []);

  const go = useCallback((id: string) => {
    const current = getHash();
    if (current === id) {
      // Same hash: no hashchange event fires, so update + scroll manually.
      setActive(ANCHOR_TO_TAB[id] || "home");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      window.location.hash = id;
    }
  }, []);

  return (
    <div className="min-h-screen bg-white">
      <Header active={active} onNavigate={go} tabs={TABS} />
      <main>
        {active === "home" && (
          <>
            <HeroSection />
            <HowItWorksSection />
          </>
        )}

        {active === "about" && <MentorSection />}

        {active === "classes" && (
          <>
            <CoursesSection />
            <TasterBooking />
            <GroupLessonsSection />
          </>
        )}

        {active === "level-test" && <LevelTestSection />}

        {active === "watch" && <WatchSection />}

        {active === "resources" && (
          <>
            {/* Quick-jump bar (lots to scroll here) */}
            <div className="pt-28 pb-4 bg-white">
              <div className="container mx-auto px-4 flex flex-wrap items-center justify-center gap-2">
                <span className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground mr-1">
                  Jump to
                </span>
                {[
                  { href: "#textbooks", label: "Real Korean Books" },
                  { href: "#useful-korean", label: "Word Cards" },
                  { href: "#free-materials", label: "Free Materials" },
                  { href: "#coming-soon", label: "Video Lessons" },
                ].map((j) => (
                  <a
                    key={j.href}
                    href={j.href}
                    className="px-4 py-2 rounded-full bg-gray-50 border border-gray-100 text-foreground text-xs font-black hover:bg-primary hover:text-white hover:border-primary transition-colors"
                  >
                    {j.label}
                  </a>
                ))}
              </div>
            </div>

            <TextbookStore />
            <UsefulKoreanSection />
            <ResourcesSection />
          </>
        )}

        {active === "reviews" && <ReviewsSection />}
      </main>
      <Footer />
      <GroupClassPopup />
    </div>
  );
};

export default Index;

