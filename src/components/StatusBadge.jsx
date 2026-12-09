import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { LOAN_STATUS } from '../utils/loanEngine';

const STATUS_CONFIG = {
  [LOAN_STATUS.READY]: {
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Icon: CheckCircle2,
  },
  [LOAN_STATUS.HOLD]: {
    classes: 'bg-amber-50 text-amber-700 border-amber-200',
    Icon: Clock,
  },
  [LOAN_STATUS.REJECTED]: {
    classes: 'bg-red-50 text-red-700 border-red-200',
    Icon: XCircle,
  },
};

export default function StatusBadge({ status, compact = false }) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG[LOAN_STATUS.HOLD];
  const { classes, Icon } = config;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      } ${classes}`}
    >
      <Icon className={compact ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5 shrink-0'} />
      <span>{status}</span>
    </span>
  );
}
