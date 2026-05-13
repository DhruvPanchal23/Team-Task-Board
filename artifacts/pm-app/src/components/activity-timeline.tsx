import { formatDistanceToNow } from "date-fns";
import { type ActivityItem } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CheckCircle2,
  Circle,
  GitCommitHorizontal,
  UserCheck,
  Pencil,
  PlusCircle,
  MinusCircle,
  Zap,
  FolderOpen,
} from "lucide-react";

interface ActivityTimelineProps {
  items: ActivityItem[] | undefined;
  isLoading: boolean;
  emptyMessage?: string;
}

const typeConfig: Record<
  string,
  { icon: React.ReactNode; color: string }
> = {
  task_created: {
    icon: <Circle className="w-3.5 h-3.5" />,
    color: "text-blue-500 bg-blue-50 dark:bg-blue-950/50 dark:text-blue-400",
  },
  task_updated: {
    icon: <Pencil className="w-3.5 h-3.5" />,
    color: "text-slate-500 bg-slate-100 dark:bg-slate-800 dark:text-slate-400",
  },
  task_status_changed: {
    icon: <GitCommitHorizontal className="w-3.5 h-3.5" />,
    color: "text-violet-500 bg-violet-50 dark:bg-violet-950/50 dark:text-violet-400",
  },
  task_completed: {
    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
    color: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 dark:text-emerald-400",
  },
  task_assigned: {
    icon: <UserCheck className="w-3.5 h-3.5" />,
    color: "text-amber-500 bg-amber-50 dark:bg-amber-950/50 dark:text-amber-400",
  },
  sprint_created: {
    icon: <Zap className="w-3.5 h-3.5" />,
    color: "text-blue-500 bg-blue-50 dark:bg-blue-950/50 dark:text-blue-400",
  },
  sprint_updated: {
    icon: <Pencil className="w-3.5 h-3.5" />,
    color: "text-slate-500 bg-slate-100 dark:bg-slate-800 dark:text-slate-400",
  },
  sprint_task_added: {
    icon: <PlusCircle className="w-3.5 h-3.5" />,
    color: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 dark:text-emerald-400",
  },
  sprint_task_removed: {
    icon: <MinusCircle className="w-3.5 h-3.5" />,
    color: "text-rose-500 bg-rose-50 dark:bg-rose-950/50 dark:text-rose-400",
  },
  project_created: {
    icon: <FolderOpen className="w-3.5 h-3.5" />,
    color: "text-blue-500 bg-blue-50 dark:bg-blue-950/50 dark:text-blue-400",
  },
  project_updated: {
    icon: <Pencil className="w-3.5 h-3.5" />,
    color: "text-slate-500 bg-slate-100 dark:bg-slate-800 dark:text-slate-400",
  },
  member_added: {
    icon: <UserCheck className="w-3.5 h-3.5" />,
    color: "text-amber-500 bg-amber-50 dark:bg-amber-950/50 dark:text-amber-400",
  },
};

const fallbackConfig = {
  icon: <Circle className="w-3.5 h-3.5" />,
  color: "text-muted-foreground bg-muted",
};

export function ActivityTimeline({ items, isLoading, emptyMessage = "No activity yet." }: ActivityTimelineProps) {
  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map(i => (
          <div key={i} className="flex items-start gap-3">
            <Skeleton className="w-6 h-6 rounded-full shrink-0 mt-0.5" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-4/5" />
              <Skeleton className="h-3 w-16" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!items || items.length === 0) {
    return (
      <div className="text-center py-6 text-sm text-muted-foreground">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="space-y-0">
      {items.map((item, idx) => {
        const cfg = typeConfig[item.type] ?? fallbackConfig;
        const isLast = idx === items.length - 1;
        return (
          <div key={item.id} className="flex items-start gap-3 group">
            <div className="flex flex-col items-center shrink-0">
              <div className={`w-6 h-6 rounded-full flex items-center justify-center ${cfg.color}`}>
                {cfg.icon}
              </div>
              {!isLast && <div className="w-px flex-1 bg-border min-h-[20px] mt-1" />}
            </div>
            <div className={`pb-4 flex-1 min-w-0 ${isLast ? "" : ""}`}>
              <p className="text-sm leading-snug">{item.message}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
