import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { Link } from "react-router-dom";
import { LearnLMLogo } from "../../../components/ui/LearnLMLogo";
import { ThemeToggle } from "../../../components/ui/ThemeToggle";

const NAV_LINKS = [
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#architecture", label: "Architecture" },
  { href: "#faq", label: "FAQ" },
];

/**
 * Scroll-morphing glass pill navbar inspired by modern SaaS previews:
 * - At scroll 0: spacious full-width header.
 * - Scrolled: smoothly compacts into a centered floating blurred pill and
 *   slides in the primary "Start for free" CTA button.
 */
export function LandingNavbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 36);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 sm:px-6">
      <div
        className={`mx-auto flex items-center justify-between transition-all duration-300 ${
          scrolled
            ? "mt-3 h-[54px] max-w-[960px] rounded-full border border-border bg-card/85 px-4 shadow-lg shadow-black/15 backdrop-blur-md dark:bg-card/80 dark:shadow-black/50"
            : "mt-0 h-16 max-w-6xl rounded-none border border-transparent bg-transparent px-1 sm:px-2"
        }`}
      >
        <div className="flex items-center gap-7">
          <a href="#top" className="shrink-0">
            <LearnLMLogo
              sizeClassName="h-8 w-8"
              wordmarkClassName="text-base font-semibold tracking-tight text-foreground"
            />
          </a>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-6 md:flex"
          >
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-muted transition hover:text-foreground"
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle className="h-9 w-9 rounded-full p-0" />

          <Link
            to="/login"
            className="hidden rounded-full px-3.5 py-2 text-sm font-medium text-muted transition hover:text-foreground sm:inline-flex"
          >
            Log in
          </Link>

          <AnimatePresence initial={false}>
            {scrolled && (
              <motion.div
                initial={{ opacity: 0, width: 0, scale: 0.92 }}
                animate={{ opacity: 1, width: "auto", scale: 1 }}
                exit={{ opacity: 0, width: 0, scale: 0.92 }}
                transition={{ duration: 0.22, ease: "easeOut" }}
                className="hidden overflow-hidden sm:block"
              >
                <Link
                  to="/signup"
                  className="inline-flex h-9 items-center whitespace-nowrap rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary-hover"
                >
                  Start free
                </Link>
              </motion.div>
            )}
          </AnimatePresence>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground md:hidden"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="mx-auto mt-2 max-w-[960px] rounded-2xl border border-border bg-card/95 p-4 shadow-xl backdrop-blur-md md:hidden"
          >
            <nav className="flex flex-col gap-1">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-foreground transition hover:bg-secondary"
                >
                  {link.label}
                </a>
              ))}
            </nav>
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3">
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-10 items-center justify-center rounded-full border border-border bg-secondary text-sm font-medium text-foreground"
              >
                Log in
              </Link>
              <Link
                to="/signup"
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-10 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
              >
                Start free
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
