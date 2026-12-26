import { useState, type ReactNode } from "react";
import { LayoutDashboard, LogOut } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../features/auth/AuthContext";
import { LearnLMLogo } from "../ui/LearnLMLogo";
import { ThemeToggle } from "../ui/ThemeToggle";

interface AppLayoutProps {
  children: ReactNode;
}

/**
 * Authenticated application shell using LearnLM semantic color tokens.
 * Includes a desktop sidebar, compact mobile header, theme toggle, and logout.
 */
export function AppLayout({ children }: AppLayoutProps) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const isDashboard = location.pathname === "/dashboard";

  const displayName =
    typeof user?.user_metadata?.full_name === "string" &&
    user.user_metadata.full_name.trim().length > 0
      ? user.user_metadata.full_name.trim()
      : user?.email ?? "Learner";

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
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-secondary md:flex">
        <div className="flex h-16 items-center border-b border-border px-5">
          <Link to="/dashboard" aria-label="LearnLM Home">
            <LearnLMLogo
              sizeClassName="h-8 w-8"
              wordmarkClassName="text-base font-semibold tracking-tight text-foreground"
            />
          </Link>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Main navigation">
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

        <div className="space-y-3 border-t border-border p-4">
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
      </aside>

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact mobile header */}
        <header className="flex h-14 items-center justify-between border-b border-border bg-secondary px-4 md:hidden">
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
