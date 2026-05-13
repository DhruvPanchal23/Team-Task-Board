import { useListSprints, getListSprintsQueryKey, useListProjects } from "@workspace/api-client-react";
import { Link } from "wouter";
import { format } from "date-fns";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { CreateSprintDialog } from "@/components/forms/create-sprint-dialog";

export default function Sprints() {
  const { data: sprints, isLoading: isLoadingSprints } = useListSprints();
  const { data: projects, isLoading: isLoadingProjects } = useListProjects();

  const isLoading = isLoadingSprints || isLoadingProjects;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="space-y-4">
          <Skeleton className="h-6 w-48" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        </div>
      </div>
    );
  }

  const sprintsByProject = projects?.map(project => ({
    project,
    sprints: sprints?.filter(s => s.projectId === project.id) || []
  })).filter(group => group.sprints.length > 0) || [];

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Sprints</h1>
          <p className="text-sm text-muted-foreground">Manage your agile sprints across projects.</p>
        </div>
        <CreateSprintDialog />
      </div>

      {sprintsByProject.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 flex flex-col items-center text-center">
            <h3 className="text-lg font-medium text-foreground">No sprints yet</h3>
            <p className="text-sm text-muted-foreground mt-2 max-w-sm mb-6">
              Create a sprint to start organizing tasks into time-boxed iterations.
            </p>
            <CreateSprintDialog />
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-8">
          {sprintsByProject.map(({ project, sprints }) => (
            <div key={project.id} className="space-y-4">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: `hsl(var(--chart-${(project.id % 5) + 1}))` }} />
                <h2 className="text-lg font-medium">{project.name}</h2>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {sprints.map((sprint) => {
                  const statusColors = {
                    planning: "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300",
                    active: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300",
                    completed: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-300"
                  };
                  
                  const taskCount = typeof sprint.taskCount === 'number' ? sprint.taskCount : 0;
                  const completedCount = typeof sprint.completedCount === 'number' ? sprint.completedCount : 0;
                  
                  const progress = taskCount > 0 ? (completedCount / taskCount) * 100 : 0;

                  return (
                    <Link key={sprint.id} href={`/sprints/${sprint.id}`}>
                      <Card className="hover:border-primary/50 transition-colors cursor-pointer h-full" data-testid={`sprint-card-${sprint.id}`}>
                        <CardContent className="p-5 flex flex-col h-full">
                          <div className="flex justify-between items-start mb-2">
                            <h3 className="font-semibold text-base truncate pr-2">{sprint.name}</h3>
                            <Badge variant="secondary" className={`capitalize shrink-0 ${statusColors[sprint.status]}`}>
                              {sprint.status}
                            </Badge>
                          </div>
                          
                          {sprint.goal && (
                            <p className="text-sm text-muted-foreground line-clamp-1 mb-4" title={sprint.goal}>
                              {sprint.goal}
                            </p>
                          )}
                          
                          <div className="mt-auto space-y-4">
                            {(sprint.startDate || sprint.endDate) && (
                              <div className="text-xs text-muted-foreground flex items-center font-medium">
                                {sprint.startDate ? format(new Date(sprint.startDate), "MMM d") : "TBD"}
                                <span className="mx-1.5">→</span>
                                {sprint.endDate ? format(new Date(sprint.endDate), "MMM d") : "TBD"}
                              </div>
                            )}
                            
                            <div className="space-y-1.5">
                              <div className="flex justify-between text-xs text-muted-foreground">
                                <span>{taskCount} tasks · {completedCount} done</span>
                                <span className="font-medium text-foreground">{Math.round(progress)}%</span>
                              </div>
                              <Progress value={progress} className="h-1.5" />
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
