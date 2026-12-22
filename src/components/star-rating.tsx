import { Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils.ts";

type StarRatingProps = {
  value: number;
  onChange?: (value: number) => void;
  size?: "sm" | "md" | "lg";
};

const SIZES = { sm: "size-3.5", md: "size-5", lg: "size-8" } as const;

export default function StarRating({ value, onChange, size = "sm" }: StarRatingProps) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-0.5" role={onChange ? "radiogroup" : undefined}>
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = value >= n - 0.25;
        const icon = (
          <Star
            className={cn(SIZES[size], filled ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40")}
          />
        );
        return onChange ? (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={t("rating.stars", { count: n })}
            onClick={() => onChange(n)}
            className="p-0.5 transition-transform hover:scale-110 cursor-pointer"
          >
            {icon}
          </button>
        ) : (
          <span key={n}>{icon}</span>
        );
      })}
    </div>
  );
}

export function RatingSummary({ avg, count }: { avg: number; count: number }) {
  const { t } = useTranslation();
  if (count === 0) return <span className="text-xs text-muted-foreground">{t("rating.none")}</span>;
  return (
    <span className="flex items-center gap-1.5 text-sm">
      <StarRating value={avg} />
      <span className="font-semibold">{avg.toFixed(1)}</span>
      <span className="text-muted-foreground">({count})</span>
    </span>
  );
}
