import { cn } from '@/lib/utils';

type PriorityLevel = 'low' | 'medium' | 'high' | 'urgent';

interface PriorityBadgeProps {
  priority: PriorityLevel;
  className?: string;
}

const priorityStyles: Record<PriorityLevel, string> = {
  low: 'bg-priority-low/15 text-priority-low border-priority-low/30',
  medium: 'bg-priority-medium/15 text-priority-medium border-priority-medium/30',
  high: 'bg-priority-high/15 text-priority-high border-priority-high/30',
  urgent: 'bg-red-100 text-red-700 border-red-300',
};

const priorityLabels: Record<PriorityLevel, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
};

export function PriorityBadge({ priority, className }: PriorityBadgeProps) {
  return (
    <span className={cn(
      'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium',
      priorityStyles[priority],
      className
    )}>
      {priorityLabels[priority]}
    </span>
  );
}
