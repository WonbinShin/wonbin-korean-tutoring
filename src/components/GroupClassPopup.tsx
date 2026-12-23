import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X, ArrowRight } from "lucide-react";
import { ENROLLMENT as e } from "@/data/groupEnrollment";
import { useEnrollment } from "@/hooks/useEnrollment";

const KEY = `group-popup-dismissed:${e.id}`;

const wasDismissed = () => {
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

// Announces the enrolling group class. Closing it keeps it closed for the visit.
export default function GroupClassPopup() {
  const status = useEnrollment();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (status !== "open" || wasDismissed()) return;
    const t = window.setTimeout(() => setOpen(true), 700);
    return () => window.clearTimeout(t);
  }, [status]);

  const close = () => {
    setOpen(false);
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {
      // storage blocked: it just shows again on the next load
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[200] bg-black/50 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content
          data-lenis-prevent="true"
          onOpenAutoFocus={(ev) => ev.preventDefault()}
          className="fixed z-[201] left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-2rem)] max-w-[440px] max-h-[90dvh] overflow-y-auto bg-white rounded-3xl shadow-2xl p-6 sm:p-7 outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%]"
        >
          <Dialog.Close
            aria-label="Close"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-muted-foreground hover:bg-gray-200 transition-colors"
          >
            <X size={18} />
          </Dialog.Close>

          <p className="pr-12 text-[11px] font-black uppercase tracking-[0.2em] text-primary">
            {e.month} Group Class
          </p>
          <Dialog.Title className="mt-2 pr-12 text-[28px] sm:text-3xl font-black text-foreground tracking-tight leading-tight">
            {e.theme}
          </Dialog.Title>
          <Dialog.Description className="mt-2 text-sm text-muted-foreground">
            {e.tagline}
            <span className="block">Level: {e.level}</span>
          </Dialog.Description>

          <ol className="mt-5 border-y border-gray-100 divide-y divide-gray-100">
            {e.weeks.map((w, i) => (
              <li key={w.en} className="py-2.5 flex items-baseline gap-4">
                <span className="text-xs font-bold text-muted-foreground w-12 shrink-0">Week {i + 1}</span>
                <span className="text-sm font-bold text-foreground">{w.en}</span>
              </li>
            ))}
          </ol>

          <div className="mt-4 grid grid-cols-2 gap-3">
            {e.groups.map((g) => (
              <div key={g.day}>
                <p className="text-sm font-bold text-foreground">{g.day}</p>
                <p className="text-sm text-foreground">{g.time}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{g.dates}</p>
              </div>
            ))}
          </div>

          <p className="mt-5 flex items-baseline gap-2.5">
            <span className="text-2xl font-black text-foreground tracking-tight">{e.price}</span>
            <span className="text-xs text-muted-foreground">{e.priceNote}</span>
          </p>

          <a
            href={e.formUrl}
            target="_blank"
            rel="noreferrer"
            onClick={close}
            className="mt-4 w-full py-4 rounded-2xl bg-primary text-primary-foreground font-black text-sm flex items-center justify-center gap-2 hover:bg-primary/90 transition-colors"
          >
            Sign up for {e.month} <ArrowRight size={16} />
          </a>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
