import { Router } from "express";
import { db, sprintsTable, tasksTable, projectsTable, activityTable, membersTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { CreateSprintBody, UpdateSprintBody, GetSprintParams, UpdateSprintParams, DeleteSprintParams, ListSprintsQueryParams } from "@workspace/api-zod";

const router = Router();

const taskSelectShape = {
  id: tasksTable.id,
  title: tasksTable.title,
  description: tasksTable.description,
  status: tasksTable.status,
  priority: tasksTable.priority,
  projectId: tasksTable.projectId,
  assigneeId: tasksTable.assigneeId,
  sprintId: tasksTable.sprintId,
  dueDate: tasksTable.dueDate,
  createdAt: tasksTable.createdAt,
  updatedAt: tasksTable.updatedAt,
  assignee: {
    id: membersTable.id,
    name: membersTable.name,
    email: membersTable.email,
    avatarUrl: membersTable.avatarUrl,
    role: membersTable.role,
    createdAt: membersTable.createdAt,
  },
  project: {
    id: projectsTable.id,
    name: projectsTable.name,
    description: projectsTable.description,
    status: projectsTable.status,
    color: projectsTable.color,
    createdAt: projectsTable.createdAt,
    updatedAt: projectsTable.updatedAt,
  },
};

const enrichSprint = async (sprint: typeof sprintsTable.$inferSelect) => {
  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, sprint.projectId));
  const tasks = await db.select({ status: tasksTable.status }).from(tasksTable).where(eq(tasksTable.sprintId, sprint.id));
  return {
    ...sprint,
    project: project ?? null,
    taskCount: tasks.length,
    completedCount: tasks.filter((t) => t.status === "done").length,
  };
};

router.get("/sprints", async (req, res): Promise<void> => {
  const projectId = req.query.projectId ? Number(req.query.projectId) : undefined;
  const conditions = projectId ? [eq(sprintsTable.projectId, projectId)] : [];
  const sprints = await db
    .select()
    .from(sprintsTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(sprintsTable.startDate);
  const enriched = await Promise.all(sprints.map(enrichSprint));
  res.json(enriched);
});

router.post("/sprints", async (req, res): Promise<void> => {
  const parsed = CreateSprintBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [sprint] = await db
    .insert(sprintsTable)
    .values({
      ...parsed.data,
      startDate: new Date(parsed.data.startDate),
      endDate: new Date(parsed.data.endDate),
    })
    .returning();

  await db.insert(activityTable).values({
    type: "sprint_created",
    message: `Sprint "${sprint.name}" was created`,
    entityId: sprint.id,
    entityType: "sprint",
  });

  res.status(201).json(await enrichSprint(sprint));
});

router.get("/sprints/:id", async (req, res): Promise<void> => {
  const params = GetSprintParams.safeParse({ id: Number(req.params.id) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const [sprint] = await db.select().from(sprintsTable).where(eq(sprintsTable.id, params.data.id));
  if (!sprint) { res.status(404).json({ error: "Sprint not found" }); return; }
  res.json(await enrichSprint(sprint));
});

router.patch("/sprints/:id", async (req, res): Promise<void> => {
  const params = UpdateSprintParams.safeParse({ id: Number(req.params.id) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const parsed = UpdateSprintBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const updateData: Record<string, unknown> = { ...parsed.data, updatedAt: new Date() };
  if (parsed.data.startDate) updateData.startDate = new Date(parsed.data.startDate);
  if (parsed.data.endDate) updateData.endDate = new Date(parsed.data.endDate);

  const [sprint] = await db
    .update(sprintsTable)
    .set(updateData)
    .where(eq(sprintsTable.id, params.data.id))
    .returning();
  if (!sprint) { res.status(404).json({ error: "Sprint not found" }); return; }

  await db.insert(activityTable).values({
    type: "sprint_updated",
    message: `Sprint "${sprint.name}" was updated`,
    entityId: sprint.id,
    entityType: "sprint",
  });

  res.json(await enrichSprint(sprint));
});

router.delete("/sprints/:id", async (req, res): Promise<void> => {
  const params = DeleteSprintParams.safeParse({ id: Number(req.params.id) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const [deleted] = await db.delete(sprintsTable).where(eq(sprintsTable.id, params.data.id)).returning();
  if (!deleted) { res.status(404).json({ error: "Sprint not found" }); return; }
  res.status(204).send();
});

router.get("/sprints/:id/tasks", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const tasks = await db
    .select(taskSelectShape)
    .from(tasksTable)
    .leftJoin(membersTable, eq(tasksTable.assigneeId, membersTable.id))
    .leftJoin(projectsTable, eq(tasksTable.projectId, projectsTable.id))
    .where(eq(tasksTable.sprintId, id))
    .orderBy(tasksTable.createdAt);
  res.json(tasks);
});

router.post("/sprints/:id/tasks/:taskId", async (req, res): Promise<void> => {
  const sprintId = Number(req.params.id);
  const taskId = Number(req.params.taskId);
  const [sprint] = await db.select().from(sprintsTable).where(eq(sprintsTable.id, sprintId));
  if (!sprint) { res.status(404).json({ error: "Sprint not found" }); return; }
  const [task] = await db
    .update(tasksTable)
    .set({ sprintId, updatedAt: new Date() })
    .where(eq(tasksTable.id, taskId))
    .returning();
  if (!task) { res.status(404).json({ error: "Task not found" }); return; }

  await db.insert(activityTable).values({
    type: "sprint_task_added",
    message: `Task "${task.title}" was added to sprint`,
    entityId: sprintId,
    entityType: "sprint",
  });

  res.json(task);
});

router.delete("/sprints/:id/tasks/:taskId", async (req, res): Promise<void> => {
  const sprintId = Number(req.params.id);
  const taskId = Number(req.params.taskId);
  const [task] = await db
    .update(tasksTable)
    .set({ sprintId: null, updatedAt: new Date() })
    .where(eq(tasksTable.id, taskId))
    .returning();
  if (!task) { res.status(404).json({ error: "Task not found" }); return; }

  await db.insert(activityTable).values({
    type: "sprint_task_removed",
    message: `Task "${task.title}" was removed from sprint`,
    entityId: sprintId,
    entityType: "sprint",
  });

  res.json(task);
});

router.get("/sprints/:id/activity", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [sprint] = await db.select().from(sprintsTable).where(eq(sprintsTable.id, id));
  if (!sprint) { res.status(404).json({ error: "Sprint not found" }); return; }
  const items = await db
    .select()
    .from(activityTable)
    .where(and(eq(activityTable.entityType, "sprint"), eq(activityTable.entityId, id)))
    .orderBy(desc(activityTable.createdAt))
    .limit(50);
  res.json(items);
});

router.get("/sprints/:id/burndown", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [sprint] = await db.select().from(sprintsTable).where(eq(sprintsTable.id, id));
  if (!sprint) { res.status(404).json({ error: "Sprint not found" }); return; }

  const tasks = await db
    .select({ id: tasksTable.id, status: tasksTable.status, updatedAt: tasksTable.updatedAt })
    .from(tasksTable)
    .where(eq(tasksTable.sprintId, id));

  const totalTasks = tasks.length;
  const start = new Date(sprint.startDate);
  const end = new Date(sprint.endDate);
  const today = new Date();
  const chartEnd = today < end ? today : end;

  // Build day-by-day array from startDate to min(today, endDate)
  const points: { date: string; remaining: number; ideal: number; completed: number }[] = [];
  const dayMs = 24 * 60 * 60 * 1000;
  const totalDays = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / dayMs));

  let dayIndex = 0;
  const current = new Date(start);
  while (current <= chartEnd) {
    const endOfDay = new Date(current);
    endOfDay.setHours(23, 59, 59, 999);
    const completedByDay = tasks.filter(
      (t) => t.status === "done" && t.updatedAt && new Date(t.updatedAt) <= endOfDay
    ).length;
    const remaining = totalTasks - completedByDay;
    const ideal = Math.max(0, totalTasks - (totalTasks * dayIndex) / totalDays);

    points.push({
      date: current.toISOString().split("T")[0],
      remaining,
      ideal: Math.round(ideal * 10) / 10,
      completed: completedByDay,
    });

    current.setTime(current.getTime() + dayMs);
    dayIndex++;
  }

  res.json({ sprintId: id, totalTasks, points });
});

export default router;
