import { useState } from "react";
import { TaskDrawer } from "@/components/task-drawer";
import { useParams, Link } from "wouter";
import { 
  useGetSprint, getGetSprintQueryKey,
  useListSprintTasks, getListSprintTasksQueryKey,
  useGetSprintBurndown, getGetSprintBurndownQueryKey,
  useGetSprintActivity, getGetSprintActivityQueryKey,
  useListTasks, getListTasksQueryKey,
  useUpdateTask,
  useAddTaskToSprint,
  useRemoveTaskFromSprint,
  useGetProject, getGetProjectQueryKey,
  getGetProjectStatsQueryKey
} from "@workspace/api-client-react";
import { ActivityTimeline } from "@/components/activity-timeline";
import { format, differenceInDays } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EditSprintDialog } from "@/components/forms/edit-sprint-dialog";
import { useToast } from "@/hooks/use-toast";
import { ChevronRight, Calendar, Timer, Trash2, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";

function AssignTaskDialog({ sprintId, projectId, existingTaskIds }: { sprintId: number; projectId: number; existingTaskIds: number[] }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const { data: projectTasks, isLoading } = useListTasks({ projectId }, {
    query: { enabled: open, queryKey: getListTasksQueryKey({ projectId }) }
  });
  
  const addTaskToSprint = useAddTaskToSprint();

  const handleAssign = (taskId: number) => {
    addTaskToSprint.mutate(
      { id: sprintId, taskId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListSprintTasksQueryKey(sprintId) });
          queryClient.invalidateQueries({ queryKey: getGetSprintBurndownQueryKey(sprintId) });
          queryClient.invalidateQueries({ queryKey: getGetSprintQueryKey(sprintId) });
          toast({ title: "Task added to sprint" });
        },
        onError: () => {
          toast({ title: "Failed to add task", variant: "destructive" });
        }
      }
    );
  };

  const availableTasks = projectTasks?.filter(t => !existingTaskIds.includes(t.id) && t.title.toLowerCase().includes(search.toLowerCase())) || [];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Plus className="w-4 h-4" /> Add Task
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add existing task to sprint</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Input 
            placeholder="Search tasks..." 
            value={search} 
            onChange={(e) => setSearch(e.target.value)} 
          />
          <div className="max-h-[300px] overflow-y-auto space-y-2">
            {isLoading ? (
              <div className="text-center py-4 text-sm text-muted-foreground">Loading tasks...</div>
            ) : availableTasks.length === 0 ? (
              <div className="text-center py-4 text-sm text-muted-foreground">No available tasks found.</div>
            ) : (
              availableTasks.map(task => (
                <div key={task.id} className="flex items-center justify-between p-3 border rounded-md">
                  <div className="pr-4">
                    <p className="text-sm font-medium">{task.title}</p>
                    <Badge variant="outline" className="mt-1 text-[10px]">{task.status}</Badge>
                  </div>
                  <Button 
                    size="sm" 
                    variant="secondary" 
                    onClick={() => handleAssign(task.id)}
                    disabled={addTaskToSprint.isPending}
                  >
                    Add
                  </Button>
                </div>
              ))
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function SprintDetail() {
  const params = useParams();
  const id = parseInt(params.id || "0");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);

  const { data: sprint, isLoading: isLoadingSprint } = useGetSprint(id, { query: { enabled: !!id, queryKey: getGetSprintQueryKey(id) } });
  const { data: tasks, isLoading: isLoadingTasks } = useListSprintTasks(id, { query: { enabled: !!id, queryKey: getListSprintTasksQueryKey(id) } });
  const { data: burndown, isLoading: isLoadingBurndown } = useGetSprintBurndown(id, { query: { enabled: !!id, queryKey: getGetSprintBurndownQueryKey(id) } });
  const { data: activity, isLoading: isLoadingActivity } = useGetSprintActivity(id, { query: { enabled: !!id, queryKey: getGetSprintActivityQueryKey(id) } });
  
  const projectId = sprint?.projectId;
  const { data: project } = useGetProject(projectId ?? 0, { query: { enabled: !!projectId, queryKey: getGetProjectQueryKey(projectId ?? 0) } });

  const updateTask = useUpdateTask();
  const removeTaskFromSprint = useRemoveTaskFromSprint();

  const handleStatusChange = (taskId: number, newStatus: string) => {
    updateTask.mutate(
      { id: taskId, data: { status: newStatus as any } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListSprintTasksQueryKey(id) });
          queryClient.invalidateQueries({ queryKey: getGetSprintBurndownQueryKey(id) });
          queryClient.invalidateQueries({ queryKey: getGetSprintQueryKey(id) });
          if (projectId) queryClient.invalidateQueries({ queryKey: getGetProjectStatsQueryKey(projectId) });
          toast({ title: "Task updated" });
        },
        onError: () => {
          toast({ title: "Failed to update task", variant: "destructive" });
        }
      }
    );
  };

  const handleRemoveFromSprint = (taskId: number) => {
    removeTaskFromSprint.mutate(
      { id, taskId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListSprintTasksQueryKey(id) });
          queryClient.invalidateQueries({ queryKey: getGetSprintBurndownQueryKey(id) });
          queryClient.invalidateQueries({ queryKey: getGetSprintQueryKey(id) });
          toast({ title: "Task removed from sprint" });
        },
        onError: () => {
          toast({ title: "Failed to remove task", variant: "destructive" });
        }
      }
    );
  };

  if (isLoadingSprint) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96" />
        <div className="flex gap-6">
          <Skeleton className="h-96 w-3/5" />
          <Skeleton className="h-96 w-2/5" />
        </div>
      </div>
    );
  }

  if (!sprint) return <div>Sprint not found</div>;

  const totalTasks = tasks?.length || 0;
  const completedTasks = tasks?.filter(t => t.status === "done").length || 0;
  const overdueTasks = tasks?.filter(t => new Date(t.dueDate || "9999-12-31") < new Date() && t.status !== "done").length || 0;
  const remainingTasks = totalTasks - completedTasks;
  const velocity = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
  
  let daysRemaining = null;
  if (sprint.endDate && sprint.status !== "completed") {
    daysRemaining = differenceInDays(new Date(sprint.endDate), new Date());
  }

  const tasksByStatus = {
    todo: tasks?.filter(t => t.status === "todo") || [],
    in_progress: tasks?.filter(t => t.status === "in_progress") || [],
    in_review: tasks?.filter(t => t.status === "in_review") || [],
    done: tasks?.filter(t => t.status === "done") || [],
  };

  return (
    <div className="space-y-6">
      <TaskDrawer taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} />
      <div className="flex items-center text-sm text-muted-foreground gap-2">
        {project ? (
          <>
            <Link href="/projects" className="hover:text-foreground transition-colors">Projects</Link>
            <ChevronRight className="w-3 h-3" />
            <Link href={`/projects/${project.id}`} className="hover:text-foreground transition-colors">{project.name}</Link>
            <ChevronRight className="w-3 h-3" />
            <span className="text-foreground">{sprint.name}</span>
          </>
        ) : (
          <Skeleton className="h-4 w-48" />
        )}
      </div>

      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">{sprint.name}</h1>
            <Badge variant="secondary" className="capitalize">
              {sprint.status}
            </Badge>
          </div>
          {sprint.goal && (
            <p className="text-base text-muted-foreground mt-2 max-w-3xl">{sprint.goal}</p>
          )}
          
          <div className="flex items-center gap-6 mt-4 text-sm text-muted-foreground">
            {(sprint.startDate || sprint.endDate) && (
              <div className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4" />
                {sprint.startDate ? format(new Date(sprint.startDate), "MMM d, yyyy") : "TBD"}
                <span className="mx-1">→</span>
                {sprint.endDate ? format(new Date(sprint.endDate), "MMM d, yyyy") : "TBD"}
              </div>
            )}
            
            {sprint.status === "completed" ? (
              <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                <Timer className="w-4 h-4" /> Completed
              </div>
            ) : daysRemaining !== null && daysRemaining >= 0 ? (
              <div className="flex items-center gap-1.5">
                <Timer className="w-4 h-4" /> {daysRemaining} days remaining
              </div>
            ) : daysRemaining !== null && daysRemaining < 0 ? (
              <div className="flex items-center gap-1.5 text-destructive">
                <Timer className="w-4 h-4" /> {-daysRemaining} days overdue
              </div>
            ) : null}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={() => setIsEditOpen(true)}>Edit Sprint</Button>
          <EditSprintDialog sprint={sprint as any} open={isEditOpen} onOpenChange={setIsEditOpen} />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        {/* Left Column: Tasks */}
        <div className="xl:col-span-3 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-medium tracking-tight">Sprint Tasks</h2>
            <AssignTaskDialog sprintId={sprint.id} projectId={sprint.projectId} existingTaskIds={tasks?.map(t => t.id) ?? []} />
          </div>

          {isLoadingTasks ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => <Skeleton key={i} className="h-16 w-full" />)}
            </div>
          ) : tasks && tasks.length > 0 ? (
            <div className="space-y-6">
              {Object.entries(tasksByStatus).map(([status, statusTasks]) => {
                if (statusTasks.length === 0) return null;
                const statusLabels: Record<string, string> = {
                  todo: "To Do",
                  in_progress: "In Progress",
                  in_review: "In Review",
                  done: "Done"
                };

                return (
                  <div key={status} className="space-y-3">
                    <h3 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                      {statusLabels[status]} 
                      <Badge variant="secondary" className="px-1.5 h-5 text-[10px]">{statusTasks.length}</Badge>
                    </h3>
                    <div className="space-y-2">
                      {statusTasks.map(task => (
                        <Card
                          key={task.id}
                          className="shadow-sm cursor-pointer hover:border-primary/40 transition-colors"
                          onClick={() => setSelectedTaskId(task.id)}
                        >
                          <CardContent className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-sm truncate">{task.title}</p>
                              <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                                <Badge variant="outline" className="text-[10px] uppercase tracking-wider h-4">{task.priority}</Badge>
                                {task.dueDate && (
                                  <span className={new Date(task.dueDate) < new Date() && task.status !== "done" ? "text-destructive" : ""}>
                                    Due {format(new Date(task.dueDate), "MMM d")}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-3 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                              <div className="w-6 flex justify-center">
                                {task.assignee ? (
                                  <Avatar className="w-6 h-6 border" title={task.assignee.name}>
                                    <AvatarImage src={task.assignee.avatarUrl || undefined} />
                                    <AvatarFallback className="text-[10px]">{task.assignee.name.substring(0, 2)}</AvatarFallback>
                                  </Avatar>
                                ) : (
                                  <div className="w-6 h-6 rounded-full border border-dashed flex items-center justify-center text-[10px] text-muted-foreground">?</div>
                                )}
                              </div>
                              <Select value={task.status} onValueChange={(val) => handleStatusChange(task.id, val)}>
                                <SelectTrigger className="w-[120px] h-8 text-xs">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="todo">To Do</SelectItem>
                                  <SelectItem value="in_progress">In Progress</SelectItem>
                                  <SelectItem value="in_review">In Review</SelectItem>
                                  <SelectItem value="done">Done</SelectItem>
                                </SelectContent>
                              </Select>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                onClick={() => handleRemoveFromSprint(task.id)}
                                title="Remove from sprint"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-12 border rounded-lg border-dashed bg-card/50">
              <h3 className="text-base font-medium">No tasks in this sprint</h3>
              <p className="text-sm text-muted-foreground mt-1 mb-4">Add tasks from the project backlog to get started.</p>
              <AssignTaskDialog sprintId={sprint.id} projectId={sprint.projectId} existingTaskIds={tasks?.map(t => t.id) ?? []} />
            </div>
          )}
        </div>

        {/* Right Column: Chart & Stats */}
        <div className="xl:col-span-2 space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground font-medium mb-1 uppercase tracking-wider">Velocity</p>
                <div className="text-2xl font-bold">{Math.round(velocity)}%</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground font-medium mb-1 uppercase tracking-wider">Remaining</p>
                <div className="text-2xl font-bold">{remainingTasks}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground font-medium mb-1 uppercase tracking-wider">Done</p>
                <div className="text-2xl font-bold">{completedTasks}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-destructive font-medium mb-1 uppercase tracking-wider">Overdue</p>
                <div className="text-2xl font-bold text-destructive">{overdueTasks}</div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Burndown Chart</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoadingBurndown ? (
                <Skeleton className="h-[280px] w-full" />
              ) : burndown && burndown.points.length > 0 ? (
                <div className="h-[280px] mt-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={burndown.points} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(d) => format(new Date(d), "MMM d")} />
                      <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                      <Tooltip
                        labelFormatter={(label) => format(new Date(label), "MMM d, yyyy")}
                        formatter={(value, name) => [value, name === "remaining" ? "Actual Remaining" : "Ideal Remaining"]}
                      />
                      <Legend />
                      <Line type="monotone" dataKey="ideal" stroke="#94a3b8" strokeDasharray="5 5" dot={false} name="Ideal" />
                      <Line type="monotone" dataKey="remaining" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 3 }} name="Actual" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[280px] flex items-center justify-center text-sm text-muted-foreground border border-dashed rounded-md mt-4">
                  Not enough data for burndown chart
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Activity</CardTitle>
            </CardHeader>
            <CardContent className="pt-2">
              <ActivityTimeline
                items={activity}
                isLoading={isLoadingActivity}
                emptyMessage="No sprint activity yet. Changes will appear here as the sprint progresses."
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
