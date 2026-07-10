import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

interface StarRatingProps {
  rating: number;
  maxRating?: number;
  size?: "sm" | "md" | "lg";
  interactive?: boolean;
  onChange?: (rating: number) => void;
  className?: string;
}

export function StarRating({
  rating,
  maxRating = 5,
  size = "md",
  interactive = false,
  onChange,
  className,
}: StarRatingProps) {
  const sizeClasses = {
    sm: "h-3 w-3",
    md: "h-4 w-4",
    lg: "h-5 w-5",
  };

  const handleClick = (index: number) => {
    if (interactive && onChange) {
      onChange(index + 1);
    }
  };

  return (
    <div className={cn("flex items-center gap-0.5", className)}>
      {Array.from({ length: maxRating }).map((_, index) => {
        const filled = index < Math.floor(rating);
        const partial = index === Math.floor(rating) && rating % 1 !== 0;
        const percentage = partial ? (rating % 1) * 100 : 0;

        // For interactive mode, wrap in button
        if (interactive) {
          return (
            <button
              key={index}
              type="button"
              onClick={() => handleClick(index)}
              className="relative focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm cursor-pointer hover:scale-110 transition-transform"
            >
              {/* Background star (empty) */}
              <Star
                className={cn(
                  sizeClasses[size],
                  "text-gray-300 dark:text-gray-600 fill-gray-100 dark:fill-gray-800"
                )}
              />
              {/* Filled star overlay */}
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ width: filled ? "100%" : partial ? `${percentage}%` : "0%" }}
              >
                <Star
                  className={cn(
                    sizeClasses[size],
                    "text-yellow-400 fill-yellow-400 flex-shrink-0"
                  )}
                />
              </div>
            </button>
          );
        }

        // For display-only mode, use div
        return (
          <div key={index} className="relative">
            {/* Background star (empty) */}
            <Star
              className={cn(
                sizeClasses[size],
                "text-gray-300 dark:text-gray-600 fill-gray-100 dark:fill-gray-800"
              )}
            />
            {/* Filled star overlay */}
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ width: filled ? "100%" : partial ? `${percentage}%` : "0%" }}
            >
              <Star
                className={cn(
                  sizeClasses[size],
                  "text-yellow-400 fill-yellow-400 flex-shrink-0"
                )}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
