export type ScoreRingProps = {
  score: number | null;
  size?: number;
  label?: string;
  strokeWidth?: number;
};

export default function ScoreRing({ score, size = 76, label, strokeWidth = 7 }: ScoreRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const safeScore = score === null ? 0 : Math.max(0, Math.min(100, score));
  const offset = circumference - (safeScore / 100) * circumference;
  const color =
    score === null
      ? 'var(--line-2)'
      : score >= 80
        ? 'var(--success)'
        : score >= 50
          ? 'var(--warning)'
          : 'var(--error)';

  return (
    <div className="s10-ring-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="s10-ring-svg" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--line)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="s10-ring-center">
        <strong dir="ltr">{score === null ? '—' : score}</strong>
        {label ? <span>{label}</span> : null}
      </div>
    </div>
  );
}
