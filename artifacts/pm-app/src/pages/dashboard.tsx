import { useGetDashboardSummary, useGetDashboardActivity, useGetOverdueTasks, useListProjects, useListTasks } from "@workspace/api-client-react";
import { getGetDashboardSummaryQueryKey, getGetDashboardActivityQueryKey, getGetOverdueTasksQueryKey, getListProjectsQueryKey, getListTasksQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { FolderKanban, CheckSquare, Clock, Users, Activity } from "lucide-react";
import { Link } from "wouter";
import { formatDistanceToNow, format } from "date-fns";

export default function Dashboard() {
  const { data: summary, isLoading: isLoadingSummary } = useGetDashboardSummary({ query: { queryKey: getGetDashboardSummaryQueryKey() }});
  const { data: activities, isLoading: isLoadingActivity } = useGetDashboardActivity({ query: { queryKey: getGetDashboardActivityQueryKey() }});
  const { data: overdueTasks, isLoading: isLoadingOverdue } = useGetOverdueTasks({ query: { queryKey: getGetOverdueTasksQueryKey() }});
  const { data: projects, isLoading: isLoadingProjects } = useListProjects({ query: { queryKey: getListProjectsQueryKey() }});

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Here's what's happening across your projects today.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active Projects</CardTitle>
            <FolderKanban className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {isLoadingSummary ? <Skeleton className="h-8 w-16" /> : summary?.activeProjects || 0}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Of {isLoadingSummary ? "-" : summary?.totalProjects || 0} total projects
            </p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Tasks</CardTitle>
            <CheckSquare className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {isLoadingSummary ? <Skeleton className="h-8 w-16" /> : summary?.totalTasks || 0}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {isLoadingSummary ? "-" : summary?.completedTasks || 0} completed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Overdue</CardTitle>
            <Clock className="w-4 h-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">
              {isLoadingSummary ? <Skeleton className="h-8 w-16" /> : summary?.overdueTasks || 0}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Tasks requiring attention
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Team</CardTitle>
            <Users className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {isLoadingSummary ? <Skeleton className="h-8 w-16" /> : summary?.memberCount || 0}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Active members
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 flex flex-col">
          <CardHeader>
            <CardTitle className="text-lg">Overdue Tasks</CardTitle>
            <CardDescription>Tasks that have passed their due date.</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto">
            {isLoadingOverdue ? (
              <div className="space-y-4">
                {[1,2,3].map(i => <Skeleton key={i} className="h-12 w-full" />)}
              </div>
            ) : overdueTasks && overdueTasks.length > 0 ? (
              <div className="space-y-4">
                {overdueTasks.slice(0, 5).map(task => (
                  <div key={task.id} className="flex items-start justify-between border-b pb-4 last:border-0 last:pb-0">
                    <div>
                      <Link href={`/tasks`} className="font-medium text-sm hover:underline">{task.title}</Link>
                      <div className="text-xs text-muted-foreground mt-1 flex items-center gap-2">
                        <span>{task.project?.name}</span>
                        <span>&bull;</span>
                        <span className="text-destructive font-medium">Due {task.dueDate ? format(new Date(task.dueDate), 'MMM d, yyyy') : 'Unknown'}</span>
                      </div>
                    </div>
                    <Badge variant="outline" className="text-xs capitalize">{task.priority}</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-muted-foreground py-8">
                No overdue tasks. Great job!
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle className="text-lg">Recent Activity</CardTitle>
            <CardDescription>Latest updates from the team</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto">
             {isLoadingActivity ? (
              <div className="space-y-4">
                {[1,2,3,4,5].map(i => <Skeleton key={i} className="h-10 w-full" />)}
              </div>
            ) : activities && activities.length > 0 ? (
              <div className="space-y-4">
                {activities.slice(0, 8).map(activity => (
                  <div key={activity.id} className="flex gap-3 text-sm">
                    <div className="mt-0.5"><Activity className="w-4 h-4 text-muted-foreground" /></div>
                    <div>
                      <p className="text-foreground">{activity.message}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{formatDistanceToNow(new Date(activity.createdAt), { addSuffix: true })}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
               <div className="h-full flex items-center justify-center text-sm text-muted-foreground py-8">
                No recent activity.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
