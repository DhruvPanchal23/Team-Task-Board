import { useState } from "react";
import { useListTasks, useUpdateTask, useListProjects, useListMembers } from "@workspace/api-client-react";
import { getListTasksQueryKey } from "@workspace/api-client-react";
import { TaskDrawer } from "@/components/task-drawer";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { CreateTaskDialog } from "@/components/forms/create-task-dialog";
import { KanbanBoard } from "@/components/kanban-board";
import { format } from "date-fns";
import { Link } from "wouter";
import { LayoutList, Columns } from "lucide-react";
import { cn } from "@/lib/utils";

type ViewMode = "list" | "board";

export default function Tasks() {
  const [view, setView] = useState<ViewMode>("list");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterProject, setFilterProject] = useState<string>("all");
  const [filterAssignee, setFilterAssignee] = useState<string>("all");
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const queryParams: Record<string, unknown> = {};
  if (filterStatus !== "all") queryParams.status = filterStatus;
  if (filterProject !== "all") queryParams.projectId = parseInt(filterProject);
  if (filterAssignee !== "all") queryParams.assigneeId = parseInt(filterAssignee);

  const params = queryParams as Parameters<typeof getListTasksQueryKey>[0];
  const { data: tasks, isLoading: isLoadingTasks } = useListTasks(params, {
    query: { queryKey: getListTasksQueryKey(params) },
  });
  const { data: projects } = useListProjects();
  const { data: members } = useListMembers();

  const updateTask = useUpdateTask();

  const handleStatusChange = (taskId: number, newStatus: string) => {
    updateTask.mutate(
      { id: taskId, data: { status: newStatus as "todo" | "in_progress" | "in_review" | "done" } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
          toast({ title: "Task updated" });
        },
        onError: () => {
          toast({ title: "Failed to update task", variant: "destructive" });
        },
      }
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
          <p className="text-sm text-muted-foreground">All tasks across your workspace.</p>
        </div>
        <div className="flex items-center gap-3">
          {/* View toggle */}
          <div className="flex items-center bg-muted rounded-lg p-1 gap-0.5" data-testid="view-toggle">
            <button
              data-testid="button-view-list"
              onClick={() => setView("list")}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all",
                view === "list"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <LayoutList className="w-3.5 h-3.5" />
              List
            </button>
            <button
              data-testid="button-view-board"
              onClick={() => setView("board")}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all",
                view === "board"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Columns className="w-3.5 h-3.5" />
              Board
            </button>
          </div>
          <CreateTaskDialog />
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 bg-card p-4 rounded-lg border">
        <div className="flex-1">
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger data-testid="select-filter-status">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="todo">To Do</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="in_review">In Review</SelectItem>
              <SelectItem value="done">Done</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex-1">
          <Select value={filterProject} onValueChange={setFilterProject}>
            <SelectTrigger data-testid="select-filter-project">
              <SelectValue placeholder="Project" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Projects</SelectItem>
              {projects?.map((p) => (
                <SelectItem key={p.id} value={p.id.toString()}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex-1">
          <Select value={filterAssignee} onValueChange={setFilterAssignee}>
            <SelectTrigger data-testid="select-filter-assignee">
              <SelectValue placeholder="Assignee" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Assignees</SelectItem>
              {members?.map((m) => (
                <SelectItem key={m.id} value={m.id.toString()}>
                  {m.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <TaskDrawer taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} />

      {/* Content */}
      {isLoadingTasks ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : view === "board" ? (
        <KanbanBoard tasks={tasks ?? []} />
      ) : (
        <Card>
          <CardContent className="p-0">
            {tasks && tasks.length > 0 ? (
              <div className="divide-y">
                {tasks.map((task) => (
                  <div
                    key={task.id}
                    data-testid={`task-row-${task.id}`}
                    className="flex flex-col sm:flex-row sm:items-center justify-between p-4 hover:bg-muted/30 transition-colors cursor-pointer"
                    onClick={() => setSelectedTaskId(task.id)}
                  >
                    <div className="flex-1 min-w-0 pr-4">
                      <p className="font-medium text-sm truncate">{task.title}</p>
                      <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                        <Link
                          href={`/projects/${task.projectId}`}
                          className="hover:text-foreground transition-colors max-w-[150px] truncate"
                        >
                          {task.project?.name || `Project #${task.projectId}`}
                        </Link>
                        <span>&bull;</span>
                        <Badge variant="outline" className="text-[10px] uppercase tracking-wider h-4">
                          {task.priority}
                        </Badge>
                        {task.dueDate && (
                          <>
                            <span>&bull;</span>
                            <span
                              className={
                                new Date(task.dueDate) < new Date() && task.status !== "done"
                                  ? "text-destructive"
                                  : ""
                              }
                            >
                              {format(new Date(task.dueDate), "MMM d")}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-4 mt-3 sm:mt-0 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                      <div className="w-8 flex justify-center">
                        {task.assignee ? (
                          <Avatar className="w-6 h-6 border" title={task.assignee.name}>
                            <AvatarImage src={task.assignee.avatarUrl ?? undefined} />
                            <AvatarFallback className="text-[10px]">
                              {task.assignee.name.substring(0, 2)}
                            </AvatarFallback>
                          </Avatar>
                        ) : (
                          <div className="w-6 h-6 rounded-full border border-dashed flex items-center justify-center text-[10px] text-muted-foreground">
                            ?
                          </div>
                        )}
                      </div>
                      <Select
                        value={task.status}
                        onValueChange={(val) => handleStatusChange(task.id, val)}
                      >
                        <SelectTrigger className="w-[130px] h-8 text-xs" data-testid={`select-task-status-${task.id}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="todo">To Do</SelectItem>
                          <SelectItem value="in_progress">In Progress</SelectItem>
                          <SelectItem value="in_review">In Review</SelectItem>
                          <SelectItem value="done">Done</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-20">
                <h3 className="text-base font-medium">No tasks found</h3>
                <p className="text-sm text-muted-foreground mt-1 mb-4">
                  Try adjusting your filters or create a new task.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
