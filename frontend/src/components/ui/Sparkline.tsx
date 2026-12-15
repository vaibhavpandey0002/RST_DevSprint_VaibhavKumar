import { useId } from 'react';

export function Sparkline({
  values,
  height = 36,
  stroke = '#6366f1',
}: {
  values: number[];
  height?: number;
  stroke?: string;
}) {
  const gradId = useId();
  if (values.length < 2) {
    return (
      <div className="flex items-center text-[11px] font-mono text-slate-400" style={{ height }}>
        Not enough trend data
      </div>
    );
  }

  const width = 140;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(1, max - min);
  const stepX = width / (values.length - 1);

  const points = values.map((v, idx) => {
    const x = idx * stepX;
    const y = height - 4 - ((v - min) / range) * (height - 8);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const linePath = `M ${points.join(' L ')}`;
  const areaPath = `${linePath} L ${width},${height} L 0,${height} Z`;

  return (
    <svg width="100%" viewBox={`0 0 ${width} ${height}`} className="overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.3" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path d={linePath} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
