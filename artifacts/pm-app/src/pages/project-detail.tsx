import { useState } from "react";
import { useParams } from "wouter";
import { useGetProject, useListProjectTasks, useGetProjectStats, useUpdateTask, useGetProjectActivity, getGetProjectActivityQueryKey } from "@workspace/api-client-react";
import { getGetProjectQueryKey, getListProjectTasksQueryKey, getGetProjectStatsQueryKey, getListTasksQueryKey } from "@workspace/api-client-react";
import { TaskDrawer } from "@/components/task-drawer";
import { ActivityTimeline } from "@/components/activity-timeline";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { CreateTaskDialog } from "@/components/forms/create-task-dialog";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { CheckSquare } from "lucide-react";

export default function ProjectDetail() {
  const params = useParams();
  const id = parseInt(params.id || "0");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);

  const { data: project, isLoading: isLoadingProject } = useGetProject(id, { query: { enabled: !!id, queryKey: getGetProjectQueryKey(id) } });
  const { data: tasks, isLoading: isLoadingTasks } = useListProjectTasks(id, { query: { enabled: !!id, queryKey: getListProjectTasksQueryKey(id) } });
  const { data: stats, isLoading: isLoadingStats } = useGetProjectStats(id, { query: { enabled: !!id, queryKey: getGetProjectStatsQueryKey(id) } });
  
  const { data: activity, isLoading: isLoadingActivity } = useGetProjectActivity(id, { query: { enabled: !!id, queryKey: getGetProjectActivityQueryKey(id) } });
  const updateTask = useUpdateTask();

  const handleStatusChange = (taskId: number, newStatus: any) => {
    updateTask.mutate(
      { id: taskId, data: { status: newStatus } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListProjectTasksQueryKey(id) });
          queryClient.invalidateQueries({ queryKey: getGetProjectStatsQueryKey(id) });
          queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
        },
        onError: () => {
          toast({ title: "Failed to update task", variant: "destructive" });
        }
      }
    );
  };

  if (isLoadingProject) return <div className="space-y-4"><Skeleton className="h-12 w-64" /><Skeleton className="h-32 w-full" /></div>;
  if (!project) return <div>Project not found</div>;

  const progress = stats && stats.total > 0 ? (stats.done / stats.total) * 100 : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">{project.name}</h1>
            <Badge variant={project.status === 'completed' ? 'secondary' : 'default'} className="capitalize">
              {project.status.replace('_', ' ')}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-2 max-w-3xl">{project.description}</p>
        </div>
        <CreateTaskDialog defaultProjectId={project.id} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="md:col-span-3">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between mb-2">
              <span className="text-2xl font-bold">{Math.round(progress)}%</span>
              <span className="text-sm text-muted-foreground">
                {stats?.done || 0} of {stats?.total || 0} tasks
              </span>
            </div>
            <Progress value={progress} className="h-2" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-destructive">Overdue</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{stats?.overdue || 0}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2">
      <Card>
        <CardHeader>
          <CardTitle>Tasks</CardTitle>
        </CardHeader>
        <CardContent>
          <TaskDrawer taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} />
          {isLoadingTasks ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-16 w-full" />)}
            </div>
          ) : tasks && tasks.length > 0 ? (
            <div className="space-y-1">
              {tasks.map((task) => (
                <div
                  key={task.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between p-3 hover:bg-muted/50 rounded-lg group transition-colors border border-transparent hover:border-border cursor-pointer"
                  onClick={() => setSelectedTaskId(task.id)}
                >
                  <div className="flex items-start gap-3">
                    <CheckSquare className="w-5 h-5 mt-0.5 text-muted-foreground" />
                    <div>
                      <p className="font-medium text-sm">{task.title}</p>
                      <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                         <Badge variant="outline" className="text-[10px] uppercase tracking-wider">{task.priority}</Badge>
                         {task.dueDate && (
                           <span className={new Date(task.dueDate) < new Date() && task.status !== 'done' ? 'text-destructive' : ''}>
                             Due {format(new Date(task.dueDate), 'MMM d')}
                           </span>
                         )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 mt-3 sm:mt-0" onClick={(e) => e.stopPropagation()}>
                    {task.assignee && (
                      <Avatar className="w-6 h-6 border" title={task.assignee.name}>
                        <AvatarImage src={task.assignee.avatarUrl || undefined} />
                        <AvatarFallback className="text-[10px]">{task.assignee.name.substring(0, 2)}</AvatarFallback>
                      </Avatar>
                    )}
                    <Select value={task.status} onValueChange={(val) => handleStatusChange(task.id, val)}>
                      <SelectTrigger className="w-[130px] h-8 text-xs">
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
            <div className="text-center py-10 border rounded-lg border-dashed bg-card/50">
              <h3 className="text-base font-medium">No tasks yet</h3>
              <p className="text-sm text-muted-foreground mt-1 mb-4">Add tasks to track progress on this project.</p>
              <CreateTaskDialog defaultProjectId={project.id} />
            </div>
          )}
        </CardContent>
      </Card>
      </div>

      <div>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Activity</CardTitle>
          </CardHeader>
          <CardContent className="pt-2">
            <ActivityTimeline
              items={activity}
              isLoading={isLoadingActivity}
              emptyMessage="No project activity yet."
            />
          </CardContent>
        </Card>
      </div>
      </div>
    </div>
  );
}
