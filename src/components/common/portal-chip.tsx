import { PORTAL_LABELS, type Portal } from '@/lib/domain/portal';

export function PortalChip({ portal }: { portal: Portal }) {
  return (
    <span className="inline-flex items-center rounded-md border border-stone-200 bg-white px-1.5 py-0.5 text-[11px] font-medium text-stone-600">
      {PORTAL_LABELS[portal]}
    </span>
  );
}
