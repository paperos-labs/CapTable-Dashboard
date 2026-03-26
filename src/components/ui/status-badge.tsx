import { cn } from '@/lib/utils';

type StatusVariant = 'open' | 'pending' | 'closed' | 'paid' | 'sent' | 'draft' | 'overdue' |
                     'todo' | 'in-progress' | 'completed' | 'active' | 'inactive' |
                     'in-review' | 'approved' | 'changes-requested' | 'rejected' | 'paused';

interface StatusBadgeProps {
  status: StatusVariant;
  className?: string;
}

const statusStyles: Record<StatusVariant, string> = {
  open: 'bg-status-open/15 text-status-open border-status-open/30',
  pending: 'bg-status-pending/15 text-status-pending border-status-pending/30',
  closed: 'bg-status-closed/15 text-status-closed border-status-closed/30',
  paid: 'bg-status-open/15 text-status-open border-status-open/30',
  sent: 'bg-info/15 text-info border-info/30',
  draft: 'bg-muted text-muted-foreground border-border',
  overdue: 'bg-status-overdue/15 text-status-overdue border-status-overdue/30',
  todo: 'bg-muted text-muted-foreground border-border',
  'in-progress': 'bg-info/15 text-info border-info/30',
  completed: 'bg-status-open/15 text-status-open border-status-open/30',
  active: 'bg-status-open/15 text-status-open border-status-open/30',
  inactive: 'bg-muted text-muted-foreground border-border',
  'in-review': 'bg-blue-100 text-blue-700 border-blue-200',
  approved: 'bg-green-100 text-green-700 border-green-200',
  'changes-requested': 'bg-purple-100 text-purple-700 border-purple-200',
  rejected: 'bg-red-100 text-red-700 border-red-200',
  paused: 'bg-slate-100 text-slate-600 border-slate-200',
};

const statusLabels: Record<StatusVariant, string> = {
  open: 'Open',
  pending: 'Pending',
  closed: 'Closed',
  paid: 'Paid',
  sent: 'Sent',
  draft: 'Draft',
  overdue: 'Overdue',
  todo: 'To Do',
  'in-progress': 'In Progress',
  completed: 'Completed',
  active: 'Active',
  inactive: 'Inactive',
  'in-review': 'In Review',
  approved: 'Approved',
  'changes-requested': 'Changes Requested',
  rejected: 'Rejected',
  paused: 'Paused',
};

export function StatusBadge({ status, className }: StatusBadgeProps) {
  return (
    <span className={cn(
      'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium',
      statusStyles[status],
      className
    )}>
      {statusLabels[status]}
    </span>
  );
}
