import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetTask, useUpdateTask, useDeleteTask, useGetTaskActivity,
  useListProjects, useListMembers,
  getGetTaskQueryKey, getGetTaskActivityQueryKey,
  getListTasksQueryKey, getListProjectTasksQueryKey,
  type Task,
} from "@workspace/api-client-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ActivityTimeline } from "@/components/activity-timeline";
import { useToast } from "@/hooks/use-toast";
import { Trash2, Calendar, Save, X } from "lucide-react";

const taskSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  status: z.enum(["todo", "in_progress", "in_review", "done"]),
  priority: z.enum(["low", "medium", "high", "urgent"]),
  projectId: z.coerce.number().min(1),
  assigneeId: z.coerce.number().nullable().optional(),
  dueDate: z.string().optional(),
});

const priorityColors: Record<string, string> = {
  low: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  medium: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300",
  high: "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300",
  urgent: "bg-rose-100 text-rose-700 dark:bg-rose-900 dark:text-rose-300",
};

const statusLabels: Record<string, string> = {
  todo: "To Do",
  in_progress: "In Progress",
  in_review: "In Review",
  done: "Done",
};

interface TaskDrawerProps {
  taskId: number | null;
  onClose: () => void;
}

export function TaskDrawer({ taskId, onClose }: TaskDrawerProps) {
  const open = taskId !== null;
  const id = taskId ?? 0;
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { data: task, isLoading } = useGetTask(id, {
    query: { enabled: !!taskId, queryKey: getGetTaskQueryKey(id) },
  });
  const { data: activity, isLoading: isLoadingActivity } = useGetTaskActivity(id, {
    query: { enabled: !!taskId, queryKey: getGetTaskActivityQueryKey(id) },
  });
  const { data: projects } = useListProjects();
  const { data: members } = useListMembers();

  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();

  const form = useForm<z.infer<typeof taskSchema>>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: "",
      description: "",
      status: "todo",
      priority: "medium",
      projectId: 1,
      assigneeId: null,
      dueDate: "",
    },
  });

  useEffect(() => {
    if (task) {
      form.reset({
        title: task.title,
        description: task.description ?? "",
        status: task.status as z.infer<typeof taskSchema>["status"],
        priority: task.priority as z.infer<typeof taskSchema>["priority"],
        projectId: task.projectId,
        assigneeId: task.assigneeId ?? null,
        dueDate: task.dueDate ? new Date(task.dueDate).toISOString().split("T")[0] : "",
      });
    }
  }, [task, form]);

  useEffect(() => {
    if (!open) {
      setIsEditing(false);
      setConfirmDelete(false);
    }
  }, [open]);

  function invalidateAll(t: Task) {
    queryClient.invalidateQueries({ queryKey: getGetTaskQueryKey(t.id) });
    queryClient.invalidateQueries({ queryKey: getGetTaskActivityQueryKey(t.id) });
    queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
    queryClient.invalidateQueries({ queryKey: getListProjectTasksQueryKey(t.projectId) });
    if (t.assigneeId) queryClient.invalidateQueries({ queryKey: getListTasksQueryKey({ assigneeId: t.assigneeId }) });
  }

  function handleQuickStatus(newStatus: string) {
    if (!task) return;
    updateTask.mutate(
      { id: task.id, data: { status: newStatus as Task["status"] } },
      {
        onSuccess: (updated) => {
          invalidateAll(updated);
          toast({ title: "Status updated" });
        },
        onError: () => toast({ title: "Failed to update status", variant: "destructive" }),
      }
    );
  }

  function onSubmit(values: z.infer<typeof taskSchema>) {
    if (!task) return;
    updateTask.mutate(
      {
        id: task.id,
        data: {
          ...values,
          assigneeId: values.assigneeId ?? null,
          dueDate: values.dueDate || undefined,
        },
      },
      {
        onSuccess: (updated) => {
          invalidateAll(updated);
          setIsEditing(false);
          toast({ title: "Task saved" });
        },
        onError: () => toast({ title: "Failed to save task", variant: "destructive" }),
      }
    );
  }

  function handleDelete() {
    if (!task) return;
    deleteTask.mutate(
      { id: task.id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListProjectTasksQueryKey(task.projectId) });
          toast({ title: "Task deleted" });
          onClose();
        },
        onError: () => toast({ title: "Failed to delete task", variant: "destructive" }),
      }
    );
  }

  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto flex flex-col gap-0 p-0">
        {isLoading || !task ? (
          <div className="p-6 space-y-4">
            <Skeleton className="h-7 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : (
          <>
            {/* Header */}
            <SheetHeader className="px-6 pt-6 pb-4 border-b shrink-0">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  {isEditing ? (
                    <Input
                      {...form.register("title")}
                      className="text-lg font-semibold h-auto py-1 px-2 -mx-2"
                      autoFocus
                    />
                  ) : (
                    <SheetTitle className="text-lg font-semibold leading-snug text-left">
                      {task.title}
                    </SheetTitle>
                  )}
                  <div className="flex items-center gap-2 mt-2 flex-wrap">
                    <Badge className={`text-[10px] uppercase tracking-wider ${priorityColors[task.priority]}`} variant="secondary">
                      {task.priority}
                    </Badge>
                    {task.project && (
                      <span className="text-xs text-muted-foreground">{task.project.name}</span>
                    )}
                    {task.dueDate && (
                      <span className={`text-xs flex items-center gap-1 ${new Date(task.dueDate) < new Date() && task.status !== "done" ? "text-destructive" : "text-muted-foreground"}`}>
                        <Calendar className="w-3 h-3" />
                        {format(new Date(task.dueDate), "MMM d, yyyy")}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {isEditing ? (
                    <>
                      <Button size="sm" onClick={form.handleSubmit(onSubmit)} disabled={updateTask.isPending} className="h-8 gap-1.5">
                        <Save className="w-3.5 h-3.5" /> Save
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => { setIsEditing(false); form.reset(); }} className="h-8">
                        <X className="w-3.5 h-3.5" />
                      </Button>
                    </>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => setIsEditing(true)} className="h-8">
                      Edit
                    </Button>
                  )}
                </div>
              </div>
            </SheetHeader>

            {/* Body */}
            <div className="flex-1 overflow-y-auto">
              <Form {...form}>
                <form className="px-6 py-4 space-y-5">
                  {/* Status row - always visible quick action */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {(["todo", "in_progress", "in_review", "done"] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => handleQuickStatus(s)}
                        className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                          task.status === s
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-muted text-muted-foreground border-transparent hover:border-border"
                        }`}
                      >
                        {statusLabels[s]}
                      </button>
                    ))}
                  </div>

                  <Separator />

                  {/* Assignee */}
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground w-24 shrink-0">Assignee</span>
                    {isEditing ? (
                      <FormField
                        control={form.control}
                        name="assigneeId"
                        render={({ field }) => (
                          <FormItem className="flex-1">
                            <Select
                              onValueChange={(val) => field.onChange(val === "none" ? null : parseInt(val))}
                              value={field.value?.toString() ?? "none"}
                            >
                              <FormControl>
                                <SelectTrigger className="h-8 text-sm">
                                  <SelectValue placeholder="Unassigned" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="none">Unassigned</SelectItem>
                                {members?.map((m) => (
                                  <SelectItem key={m.id} value={m.id.toString()}>{m.name}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </FormItem>
                        )}
                      />
                    ) : (
                      <div className="flex items-center gap-2">
                        {task.assignee ? (
                          <>
                            <Avatar className="w-5 h-5">
                              <AvatarImage src={task.assignee.avatarUrl ?? undefined} />
                              <AvatarFallback className="text-[10px]">{task.assignee.name.substring(0, 2)}</AvatarFallback>
                            </Avatar>
                            <span className="text-sm">{task.assignee.name}</span>
                          </>
                        ) : (
                          <span className="text-sm text-muted-foreground">Unassigned</span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Priority */}
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground w-24 shrink-0">Priority</span>
                    {isEditing ? (
                      <FormField
                        control={form.control}
                        name="priority"
                        render={({ field }) => (
                          <FormItem className="flex-1">
                            <Select onValueChange={field.onChange} value={field.value}>
                              <FormControl>
                                <SelectTrigger className="h-8 text-sm">
                                  <SelectValue />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="low">Low</SelectItem>
                                <SelectItem value="medium">Medium</SelectItem>
                                <SelectItem value="high">High</SelectItem>
                                <SelectItem value="urgent">Urgent</SelectItem>
                              </SelectContent>
                            </Select>
                          </FormItem>
                        )}
                      />
                    ) : (
                      <Badge className={`text-[10px] uppercase tracking-wider ${priorityColors[task.priority]}`} variant="secondary">
                        {task.priority}
                      </Badge>
                    )}
                  </div>

                  {/* Due Date */}
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground w-24 shrink-0">Due Date</span>
                    {isEditing ? (
                      <FormField
                        control={form.control}
                        name="dueDate"
                        render={({ field }) => (
                          <FormItem className="flex-1">
                            <FormControl>
                              <Input type="date" {...field} className="h-8 text-sm" />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                    ) : (
                      <span className={`text-sm ${task.dueDate && new Date(task.dueDate) < new Date() && task.status !== "done" ? "text-destructive" : ""}`}>
                        {task.dueDate ? format(new Date(task.dueDate), "MMM d, yyyy") : <span className="text-muted-foreground">None</span>}
                      </span>
                    )}
                  </div>

                  {/* Project */}
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground w-24 shrink-0">Project</span>
                    {isEditing ? (
                      <FormField
                        control={form.control}
                        name="projectId"
                        render={({ field }) => (
                          <FormItem className="flex-1">
                            <Select onValueChange={(val) => field.onChange(parseInt(val))} value={field.value?.toString()}>
                              <FormControl>
                                <SelectTrigger className="h-8 text-sm">
                                  <SelectValue />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {projects?.map((p) => (
                                  <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </FormItem>
                        )}
                      />
                    ) : (
                      <span className="text-sm">{task.project?.name ?? `Project #${task.projectId}`}</span>
                    )}
                  </div>

                  <Separator />

                  {/* Description */}
                  <div className="space-y-2">
                    <span className="text-sm font-medium">Description</span>
                    {isEditing ? (
                      <FormField
                        control={form.control}
                        name="description"
                        render={({ field }) => (
                          <FormItem>
                            <FormControl>
                              <Textarea
                                {...field}
                                placeholder="Add a description..."
                                className="min-h-[100px] text-sm resize-none"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    ) : (
                      <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
                        {task.description || <span className="italic">No description</span>}
                      </p>
                    )}
                  </div>

                  <Separator />

                  {/* Activity */}
                  <div className="space-y-3">
                    <span className="text-sm font-medium">Activity</span>
                    <ActivityTimeline
                      items={activity}
                      isLoading={isLoadingActivity}
                      emptyMessage="No activity yet for this task."
                    />
                  </div>
                </form>
              </Form>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t shrink-0">
              {confirmDelete ? (
                <div className="flex items-center gap-3">
                  <span className="text-sm text-muted-foreground flex-1">Delete this task?</span>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={handleDelete}
                    disabled={deleteTask.isPending}
                    className="h-8"
                  >
                    {deleteTask.isPending ? "Deleting..." : "Confirm"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)} className="h-8">
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setConfirmDelete(true)}
                  className="h-8 text-muted-foreground hover:text-destructive gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete task
                </Button>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
