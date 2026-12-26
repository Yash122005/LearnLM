import learnlmLogo from "../../assets/learnlm-logo.png";

interface LearnLMLogoProps {
  /** Pixel-equivalent Tailwind size class for the icon (default: `h-9 w-9`). */
  sizeClassName?: string;
  /** Shows the "LearnLM" wordmark beside the emblem. */
  showWordmark?: boolean;
  /** Tailwind classes for the wordmark text. */
  wordmarkClassName?: string;
  className?: string;
}

/**
 * Displays the LearnLM logo with clean sizing and contrast in both themes:
 * - Dark mode: transparent directly on the Deep Obsidian canvas.
 * - Light mode: seated inside a crisp obsidian rounded badge so the gold
 *   and cream circuit details remain sharp.
 */
export function LearnLMLogo({
  sizeClassName = "h-10 w-10",
  showWordmark = true,
  wordmarkClassName = "text-xl font-semibold tracking-tight text-foreground",
  className = "",
}: LearnLMLogoProps) {
  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <div
        className={`flex shrink-0 items-center justify-center rounded-xl bg-[#09090B] p-1.5 shadow-sm dark:rounded-none dark:bg-transparent dark:p-0 dark:shadow-none ${sizeClassName}`}
      >
        <img
          src={learnlmLogo}
          alt="LearnLM"
          className="h-full w-full object-contain select-none"
          draggable={false}
        />
      </div>
      {showWordmark && <span className={wordmarkClassName}>LearnLM</span>}
    </div>
  );
}
