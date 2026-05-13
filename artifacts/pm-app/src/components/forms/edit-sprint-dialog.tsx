import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useUpdateSprint, getGetSprintQueryKey, getListSprintsQueryKey, useListProjects, type Sprint } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

const sprintSchema = z.object({
  name: z.string().min(1, "Name is required"),
  projectId: z.coerce.number().min(1, "Project is required"),
  goal: z.string().optional(),
  status: z.enum(["planning", "active", "completed"]),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

interface EditSprintDialogProps {
  sprint: Sprint | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditSprintDialog({ sprint, open, onOpenChange }: EditSprintDialogProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const updateSprint = useUpdateSprint();
  const { data: projects } = useListProjects();

  const form = useForm<z.infer<typeof sprintSchema>>({
    resolver: zodResolver(sprintSchema),
    defaultValues: {
      name: "",
      projectId: undefined,
      goal: "",
      status: "planning",
      startDate: "",
      endDate: "",
    },
  });

  useEffect(() => {
    if (sprint) {
      form.reset({
        name: sprint.name,
        projectId: sprint.projectId,
        goal: sprint.goal ?? undefined,
        status: sprint.status,
        startDate: sprint.startDate ? new Date(sprint.startDate).toISOString().split('T')[0] : "",
        endDate: sprint.endDate ? new Date(sprint.endDate).toISOString().split('T')[0] : "",
      });
    }
  }, [sprint, form]);

  function onSubmit(values: z.infer<typeof sprintSchema>) {
    if (!sprint) return;
    
    const data = {
      ...values,
      goal: values.goal ?? undefined,
      startDate: values.startDate ?? undefined,
      endDate: values.endDate ?? undefined,
    };
    updateSprint.mutate(
      { id: sprint.id, data },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetSprintQueryKey(sprint.id) });
          queryClient.invalidateQueries({ queryKey: getListSprintsQueryKey() });
          onOpenChange(false);
          toast({ title: "Sprint updated" });
        },
        onError: () => {
          toast({ title: "Failed to update sprint", variant: "destructive" });
        },
      }
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Sprint</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder="Sprint 1" {...field} data-testid="input-sprint-name" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="projectId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Project</FormLabel>
                  <Select onValueChange={(val) => field.onChange(parseInt(val))} value={field.value?.toString() || ""}>
                    <FormControl>
                      <SelectTrigger data-testid="select-sprint-project">
                        <SelectValue placeholder="Select project" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {projects?.map(p => (
                        <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="startDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Start Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} value={field.value || ""} data-testid="input-sprint-start" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="endDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>End Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} value={field.value || ""} data-testid="input-sprint-end" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Status</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-sprint-status">
                        <SelectValue placeholder="Select status" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="planning">Planning</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="goal"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Goal</FormLabel>
                  <FormControl>
                    <Textarea placeholder="Sprint goal" {...field} value={field.value || ""} data-testid="input-sprint-goal" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex justify-end pt-4">
              <Button type="submit" disabled={updateSprint.isPending} data-testid="button-submit-sprint">
                {updateSprint.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
