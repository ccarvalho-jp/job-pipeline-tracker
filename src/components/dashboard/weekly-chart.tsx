import type { WeeklyPoint } from '@/lib/domain/metrics';
import { formatWeekLabel } from '@/lib/format';

type WeeklyChartProps = {
  data: WeeklyPoint[];
};

const WIDTH = 600;
const HEIGHT = 220;
const PADDING = { top: 24, right: 12, bottom: 34, left: 34 };

/** Dependency-free column chart. Counts are printed on top of each bar. */
export function WeeklyChart({ data }: WeeklyChartProps) {
  const plotWidth = WIDTH - PADDING.left - PADDING.right;
  const plotHeight = HEIGHT - PADDING.top - PADDING.bottom;
  const maxCount = Math.max(1, ...data.map((point) => point.count));
  const slotWidth = plotWidth / Math.max(1, data.length);
  const barWidth = Math.min(38, slotWidth * 0.56);

  const ticks = Array.from(new Set([0, Math.ceil(maxCount / 2), maxCount]));

  const summary = data
    .map((point) => `${formatWeekLabel(point.weekStart)}: ${point.count}`)
    .join(', ');

  return (
    <figure className="mt-4">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`Applications per week for the last ${data.length} weeks. ${summary}.`}
        data-testid="weekly-chart"
        className="h-auto w-full"
      >
        {ticks.map((tick) => {
          const y = PADDING.top + plotHeight - (tick / maxCount) * plotHeight;
          return (
            <g key={tick}>
              <line
                x1={PADDING.left}
                x2={WIDTH - PADDING.right}
                y1={y}
                y2={y}
                stroke="currentColor"
                className="text-stone-200"
                strokeWidth={1}
                strokeDasharray={tick === 0 ? undefined : '3 4'}
              />
              <text
                x={PADDING.left - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-stone-500 text-[11px] tabular-nums"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {data.map((point, index) => {
          const x = PADDING.left + index * slotWidth + (slotWidth - barWidth) / 2;
          const barHeight = (point.count / maxCount) * plotHeight;
          const y = PADDING.top + plotHeight - barHeight;
          return (
            <g key={point.weekStart}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={Math.max(barHeight, point.count > 0 ? 2 : 0)}
                rx={4}
                className={point.count > 0 ? 'fill-emerald-800' : 'fill-stone-200'}
              />
              <text
                x={x + barWidth / 2}
                y={y - 6}
                textAnchor="middle"
                className="fill-stone-700 text-[11px] font-medium tabular-nums"
              >
                {point.count > 0 ? point.count : ''}
              </text>
              <text
                x={x + barWidth / 2}
                y={HEIGHT - 12}
                textAnchor="middle"
                className="fill-stone-500 text-[10px]"
              >
                {formatWeekLabel(point.weekStart)}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-1 text-xs text-stone-500">
        Applications by week (Monday–Sunday, UTC). The last bar is the current week.
      </figcaption>
    </figure>
  );
}