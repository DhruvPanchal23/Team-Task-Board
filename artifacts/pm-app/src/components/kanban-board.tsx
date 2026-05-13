import { useState, useRef } from "react";
import { useUpdateTask, getListTasksQueryKey, getGetProjectStatsQueryKey, getGetDashboardSummaryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { CreateTaskDialog } from "@/components/forms/create-task-dialog";
import { format } from "date-fns";
import { Link } from "wouter";
import { CalendarDays, Plus, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

type TaskStatus = "todo" | "in_progress" | "in_review" | "done";

interface Task {
  id: number;
  title: string;
  description?: string | null;
  status: string;
  priority: string;
  projectId: number;
  assigneeId?: number | null;
  dueDate?: string | null;
  assignee?: { id: number; name: string; avatarUrl?: string | null } | null;
  project?: { id: number; name: string; color?: string | null } | null;
}

interface KanbanBoardProps {
  tasks: Task[];
}

const COLUMNS: { key: TaskStatus; label: string; accent: string; headerBg: string }[] = [
  { key: "todo",        label: "To Do",       accent: "border-t-slate-400",   headerBg: "bg-slate-50 dark:bg-slate-900/50" },
  { key: "in_progress", label: "In Progress", accent: "border-t-blue-500",    headerBg: "bg-blue-50 dark:bg-blue-950/30" },
  { key: "in_review",   label: "In Review",   accent: "border-t-amber-500",   headerBg: "bg-amber-50 dark:bg-amber-950/30" },
  { key: "done",        label: "Done",        accent: "border-t-emerald-500", headerBg: "bg-emerald-50 dark:bg-emerald-950/30" },
];

const PRIORITY_COLORS: Record<string, string> = {
  urgent: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400",
  high:   "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-400",
  medium: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400",
  low:    "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400",
};

function TaskCard({
  task,
  onDragStart,
  onDragEnd,
  isDragging,
}: {
  task: Task;
  onDragStart: (id: number) => void;
  onDragEnd: () => void;
  isDragging: boolean;
}) {
  const now = new Date();
  const isOverdue = task.dueDate && new Date(task.dueDate) < now && task.status !== "done";

  return (
    <div
      data-testid={`kanban-card-${task.id}`}
      draggable
      onDragStart={() => onDragStart(task.id)}
      onDragEnd={onDragEnd}
      className={cn(
        "bg-card border rounded-lg p-3 shadow-sm cursor-grab active:cursor-grabbing select-none",
        "transition-all duration-150",
        isDragging ? "opacity-40 scale-95 ring-2 ring-primary/40" : "hover:shadow-md hover:-translate-y-0.5"
      )}
    >
      <p className="text-sm font-medium leading-snug mb-2 line-clamp-2">{task.title}</p>

      {task.project && (
        <Link href={`/projects/${task.projectId}`}>
          <span
            className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground transition-colors mb-2"
            onClick={(e) => e.stopPropagation()}
          >
            {task.project.color && (
              <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: task.project.color }} />
            )}
            <span className="truncate max-w-[140px]">{task.project.name}</span>
          </span>
        </Link>
      )}

      <div className="flex items-center justify-between mt-2 gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className={cn("text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded", PRIORITY_COLORS[task.priority])}>
            {task.priority}
          </span>
          {task.dueDate && (
            <span className={cn("flex items-center gap-0.5 text-[10px]", isOverdue ? "text-destructive font-medium" : "text-muted-foreground")}>
              {isOverdue ? <AlertCircle className="w-3 h-3" /> : <CalendarDays className="w-3 h-3" />}
              {format(new Date(task.dueDate), "MMM d")}
            </span>
          )}
        </div>
        <div className="flex-shrink-0">
          {task.assignee ? (
            <Avatar className="w-6 h-6 border">
              <AvatarImage src={task.assignee.avatarUrl ?? undefined} />
              <AvatarFallback className="text-[9px] font-semibold">
                {task.assignee.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
              </AvatarFallback>
            </Avatar>
          ) : (
            <div className="w-6 h-6 rounded-full border border-dashed border-muted-foreground/40 flex items-center justify-center">
              <span className="text-[9px] text-muted-foreground">?</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function KanbanColumn({
  col,
  tasks,
  draggingId,
  onDragStart,
  onDragEnd,
  onDrop,
}: {
  col: (typeof COLUMNS)[number];
  tasks: Task[];
  draggingId: number | null;
  onDragStart: (id: number) => void;
  onDragEnd: () => void;
  onDrop: (status: TaskStatus) => void;
}) {
  const [isOver, setIsOver] = useState(false);
  const counterRef = useRef(0);

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    counterRef.current++;
    setIsOver(true);
  };
  const handleDragLeave = () => {
    counterRef.current--;
    if (counterRef.current === 0) setIsOver(false);
  };
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    counterRef.current = 0;
    setIsOver(false);
    onDrop(col.key);
  };

  return (
    <div className="flex-1 min-w-[260px] max-w-[320px] flex flex-col" data-testid={`kanban-column-${col.key}`}>
      {/* Column header */}
      <div className={cn("flex items-center justify-between px-3 py-2.5 rounded-t-lg border border-b-0 border-t-[3px]", col.accent, col.headerBg)}>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold">{col.label}</span>
          <span className="text-xs text-muted-foreground bg-muted rounded-full px-1.5 py-0.5 font-medium tabular-nums">
            {tasks.length}
          </span>
        </div>
        <CreateTaskDialog
          trigger={
            <button
              data-testid={`button-add-task-${col.key}`}
              className="w-6 h-6 flex items-center justify-center rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          }
        />
      </div>

      {/* Drop zone */}
      <div
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        className={cn(
          "flex-1 flex flex-col gap-2 p-2 rounded-b-lg border border-t-0 min-h-[120px] transition-colors duration-150",
          isOver && draggingId !== null
            ? "bg-primary/5 border-primary/30 border-dashed"
            : "bg-muted/20"
        )}
      >
        {tasks.length === 0 && !isOver && (
          <div className="flex-1 flex items-center justify-center">
            <p className="text-xs text-muted-foreground/50 select-none">Drop tasks here</p>
          </div>
        )}
        {tasks.map((task) => (
          <TaskCard
            key={task.id}
            task={task}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            isDragging={draggingId === task.id}
          />
        ))}
        {isOver && draggingId !== null && (
          <div className="h-1.5 rounded-full bg-primary/30 mx-1 animate-pulse" />
        )}
      </div>
    </div>
  );
}

export function KanbanBoard({ tasks }: KanbanBoardProps) {
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const updateTask = useUpdateTask();

  const handleDrop = (targetStatus: TaskStatus) => {
    if (draggingId === null) return;
    const task = tasks.find((t) => t.id === draggingId);
    if (!task || task.status === targetStatus) {
      setDraggingId(null);
      return;
    }
    updateTask.mutate(
      { id: draggingId, data: { status: targetStatus } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          if (task.projectId) {
            queryClient.invalidateQueries({ queryKey: getGetProjectStatsQueryKey(task.projectId) });
          }
          toast({ title: "Task moved" });
        },
        onError: () => {
          toast({ title: "Failed to move task", variant: "destructive" });
        },
      }
    );
    setDraggingId(null);
  };

  const grouped = COLUMNS.reduce<Record<string, Task[]>>(
    (acc, col) => {
      acc[col.key] = tasks.filter((t) => t.status === col.key);
      return acc;
    },
    {} as Record<string, Task[]>
  );

  return (
    <div className="flex gap-3 overflow-x-auto pb-4" data-testid="kanban-board">
      {COLUMNS.map((col) => (
        <KanbanColumn
          key={col.key}
          col={col}
          tasks={grouped[col.key] ?? []}
          draggingId={draggingId}
          onDragStart={setDraggingId}
          onDragEnd={() => setDraggingId(null)}
          onDrop={handleDrop}
        />
      ))}
    </div>
  );
}
