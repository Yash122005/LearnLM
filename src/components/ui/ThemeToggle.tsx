import { Moon, Sun } from "lucide-react";
import { useTheme } from "../../hooks/useTheme";

interface ThemeToggleProps {
  /** Shows a text label next to the icon (useful inside the sidebar). */
  showLabel?: boolean;
  className?: string;
}

/**
 * Accessible button that switches between light and dark mode.
 */
export function ThemeToggle({
  showLabel = false,
  className = "",
}: ThemeToggleProps) {
  const { isDark, toggleTheme } = useTheme();
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-card px-2.5 py-2 text-sm font-medium text-foreground transition hover:bg-secondary ${className}`}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-accent" />
      ) : (
        <Moon className="h-4 w-4 text-primary" />
      )}
      {showLabel && <span>{isDark ? "Light mode" : "Dark mode"}</span>}
    </button>
  );
}
