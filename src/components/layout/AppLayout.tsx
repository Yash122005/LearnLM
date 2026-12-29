import { useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../features/auth/AuthContext";
import { LearnLMLogo } from "../ui/LearnLMLogo";
import { ThemeToggle } from "../ui/ThemeToggle";

const SIDEBAR_STORAGE_KEY = "learnlm-sidebar-open";

function getInitialSidebarOpen(): boolean {
  try {
    const saved = localStorage.getItem(SIDEBAR_STORAGE_KEY);
    return saved === null ? true : saved === "true";
  } catch {
    return true;
  }
}

interface AppLayoutProps {
  children: ReactNode;
}

/**
 * Authenticated application shell using LearnLM semantic color tokens.
 * The desktop sidebar stays pinned to the viewport (`sticky top-0 h-screen`)
 * so account details, theme toggle, and logout always remain at the bottom-left,
 * and can be toggled open or closed with full width for reading and chat.
 */
export function AppLayout({ children }: AppLayoutProps) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(
    getInitialSidebarOpen
  );
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const isDashboard = location.pathname === "/dashboard";

  const displayName =
    typeof user?.user_metadata?.full_name === "string" &&
    user.user_metadata.full_name.trim().length > 0
      ? user.user_metadata.full_name.trim()
      : user?.email ?? "Learner";

  function toggleSidebar() {
    setIsSidebarOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors (e.g., private browsing mode).
      }
      return next;
    });
  }

  async function handleSignOut() {
    setLogoutError(null);
    setSigningOut(true);

    try {
      await signOut();
      navigate("/login", { replace: true });
    } catch (error) {
      setLogoutError(
        error instanceof Error
          ? error.message
          : "Unable to sign out right now. Please try again."
      );
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-main text-foreground">
      {/* Desktop sidebar — sticky to viewport height so footer stays fixed at bottom-left */}
      <aside
        className={`hidden shrink-0 overflow-hidden bg-secondary transition-all duration-200 md:sticky md:top-0 md:flex md:h-screen md:flex-col ${
          isSidebarOpen
            ? "md:w-64 md:border-r md:border-border"
            : "md:w-0 md:border-r-0"
        }`}
        aria-hidden={!isSidebarOpen}
      >
        <div className="flex h-full w-64 flex-col">
          {/* Brand header + collapse button */}
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
            <Link to="/dashboard" aria-label="LearnLM Home">
              <LearnLMLogo
                sizeClassName="h-8 w-8"
                wordmarkClassName="text-base font-semibold tracking-tight text-foreground"
              />
            </Link>
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Close sidebar"
              title="Close sidebar"
              className="rounded-lg p-1.5 text-muted transition hover:bg-card hover:text-foreground"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </div>

          {/* Scrollable navigation area */}
          <nav
            className="flex-1 space-y-1 overflow-y-auto p-3"
            aria-label="Main navigation"
          >
            <Link
              to="/dashboard"
              className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                isDashboard
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted hover:bg-card hover:text-foreground"
              }`}
            >
              <LayoutDashboard className="h-4 w-4" />
              Notebooks
            </Link>
          </nav>

          {/* Pinned bottom-left account footer */}
          <div className="shrink-0 space-y-3 border-t border-border p-4">
            <div className="truncate">
              <p className="truncate text-sm font-medium text-foreground">
                {displayName}
              </p>
              {user?.email && displayName !== user.email && (
                <p className="truncate text-xs text-muted">{user.email}</p>
              )}
            </div>

            <ThemeToggle showLabel className="w-full" />

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground transition hover:border-error/50 hover:text-error disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LogOut className="h-4 w-4" />
              {signingOut ? "Signing out..." : "Log out"}
            </button>
          </div>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact mobile header */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-secondary px-4 md:hidden">
          <Link to="/dashboard" aria-label="LearnLM Home">
            <LearnLMLogo
              sizeClassName="h-7 w-7"
              wordmarkClassName="text-sm font-semibold tracking-tight text-foreground"
            />
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle className="px-2 py-1.5" />
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground transition hover:border-error/50 hover:text-error disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5" />
              {signingOut ? "Signing out..." : "Log out"}
            </button>
          </div>
        </header>

        {/* Desktop re-open button shown only when the left panel is collapsed */}
        {!isSidebarOpen && (
          <div className="sticky top-4 z-20 hidden h-0 pl-4 md:block">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Open sidebar"
              title="Open sidebar"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-muted shadow-sm transition hover:border-primary/50 hover:text-foreground"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
          {logoutError && (
            <div
              role="alert"
              className="mb-6 rounded-lg border border-error/30 bg-error/10 px-4 py-3 text-sm text-error"
            >
              {logoutError}
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
