"use client";

interface ConfidenceBadgeProps {
  /** Confidence score between 0 and 1. */
  score: number;
  /** Show percentage number alongside the label. Defaults to true. */
  showPercent?: boolean;
  className?: string;
}

interface ConfidenceConfig {
  label: string;
  textColor: string;
  bgColor: string;
  dotColor: string;
}

function getConfidenceConfig(score: number): ConfidenceConfig {
  if (score > 0.8) {
    return {
      label: "HIGH",
      textColor: "text-tactical-green",
      bgColor: "bg-tactical-green/10",
      dotColor: "bg-tactical-green",
    };
  }
  if (score > 0.5) {
    return {
      label: "MED",
      textColor: "text-tactical-amber",
      bgColor: "bg-tactical-amber/10",
      dotColor: "bg-tactical-amber",
    };
  }
  if (score > 0.3) {
    return {
      label: "LOW",
      textColor: "text-orange-500",
      bgColor: "bg-orange-500/10",
      dotColor: "bg-orange-500",
    };
  }
  return {
    label: "UNVER",
    textColor: "text-tactical-red",
    bgColor: "bg-tactical-red/10",
    dotColor: "bg-tactical-red",
  };
}

/**
 * Compact inline badge showing a confidence score with color coding.
 * GREEN >0.8 (HIGH), YELLOW 0.5-0.8 (MED), ORANGE 0.3-0.5 (LOW), RED <0.3 (UNVERIFIED)
 */
export default function ConfidenceBadge({
  score,
  showPercent = true,
  className = "",
}: ConfidenceBadgeProps) {
  const config = getConfidenceConfig(score);
  const pct = Math.round(score * 100);

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 font-jetbrains text-[9px] font-semibold tracking-wider ${config.bgColor} ${config.textColor} ${className}`}
    >
      <span className={`h-1 w-1 rounded-full ${config.dotColor}`} />
      {showPercent ? `${pct}%` : config.label}
    </span>
  );
}
