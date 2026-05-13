import { Router } from "express";
import { db, tasksTable, projectsTable, activityTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import {
  CreateTaskBody,
  UpdateTaskBody,
  GetTaskParams,
  UpdateTaskParams,
  DeleteTaskParams,
  ListTasksQueryParams,
} from "@workspace/api-zod";
import { membersTable } from "@workspace/db";

const router = Router();

const taskWithRelations = async (taskId: number) => {
  const [task] = await db
    .select({
      id: tasksTable.id,
      title: tasksTable.title,
      description: tasksTable.description,
      status: tasksTable.status,
      priority: tasksTable.priority,
      projectId: tasksTable.projectId,
      assigneeId: tasksTable.assigneeId,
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
    })
    .from(tasksTable)
    .leftJoin(membersTable, eq(tasksTable.assigneeId, membersTable.id))
    .leftJoin(projectsTable, eq(tasksTable.projectId, projectsTable.id))
    .where(eq(tasksTable.id, taskId));
  return task;
};

router.get("/tasks", async (req, res): Promise<void> => {
  const queryParams = ListTasksQueryParams.safeParse({
    status: req.query.status,
    assigneeId: req.query.assigneeId ? Number(req.query.assigneeId) : undefined,
    projectId: req.query.projectId ? Number(req.query.projectId) : undefined,
  });

  const conditions = [];
  if (queryParams.success) {
    if (queryParams.data.status) conditions.push(eq(tasksTable.status, queryParams.data.status));
    if (queryParams.data.assigneeId) conditions.push(eq(tasksTable.assigneeId, queryParams.data.assigneeId));
    if (queryParams.data.projectId) conditions.push(eq(tasksTable.projectId, queryParams.data.projectId));
  }

  const tasks = await db
    .select({
      id: tasksTable.id,
      title: tasksTable.title,
      description: tasksTable.description,
      status: tasksTable.status,
      priority: tasksTable.priority,
      projectId: tasksTable.projectId,
      assigneeId: tasksTable.assigneeId,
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
    })
    .from(tasksTable)
    .leftJoin(membersTable, eq(tasksTable.assigneeId, membersTable.id))
    .leftJoin(projectsTable, eq(tasksTable.projectId, projectsTable.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(tasksTable.createdAt);

  res.json(tasks);
});

router.post("/tasks", async (req, res): Promise<void> => {
  const parsed = CreateTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const data = {
    ...parsed.data,
    dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
    assigneeId: parsed.data.assigneeId ?? null,
  };

  const [task] = await db.insert(tasksTable).values(data).returning();

  await db.insert(activityTable).values({
    type: "task_created",
    message: `Task "${task.title}" was created`,
    entityId: task.id,
    entityType: "task",
  });

  const full = await taskWithRelations(task.id);
  res.status(201).json(full);
});

router.get("/tasks/:id", async (req, res): Promise<void> => {
  const params = GetTaskParams.safeParse({ id: Number(req.params.id) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const task = await taskWithRelations(params.data.id);
  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  res.json(task);
});

router.patch("/tasks/:id", async (req, res): Promise<void> => {
  const params = UpdateTaskParams.safeParse({ id: Number(req.params.id) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const updateData: Record<string, unknown> = { ...parsed.data, updatedAt: new Date() };
  if (parsed.data.dueDate !== undefined) {
    updateData.dueDate = parsed.data.dueDate ? new Date(parsed.data.dueDate) : null;
  }

  const [updated] = await db
    .update(tasksTable)
    .set(updateData)
    .where(eq(tasksTable.id, params.data.id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  let activityType: string;
  let activityMessage: string;
  if (parsed.data.status === "done") {
    activityType = "task_completed";
    activityMessage = `Task "${updated.title}" was completed`;
  } else if (parsed.data.status) {
    activityType = "task_status_changed";
    const label = parsed.data.status === "in_progress" ? "In Progress" : parsed.data.status === "in_review" ? "In Review" : "To Do";
    activityMessage = `Task "${updated.title}" moved to ${label}`;
  } else if (parsed.data.assigneeId !== undefined) {
    activityType = "task_assigned";
    activityMessage = `Task "${updated.title}" was reassigned`;
  } else {
    activityType = "task_updated";
    activityMessage = `Task "${updated.title}" was updated`;
  }

  await db.insert(activityTable).values({
    type: activityType,
    message: activityMessage,
    entityId: updated.id,
    entityType: "task",
  });

  const full = await taskWithRelations(updated.id);
  res.json(full);
});

router.get("/tasks/:id/activity", async (req, res): Promise<void> => {
  const params = GetTaskParams.safeParse({ id: Number(req.params.id) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const task = await taskWithRelations(params.data.id);
  if (!task) { res.status(404).json({ error: "Task not found" }); return; }
  const items = await db
    .select()
    .from(activityTable)
    .where(and(eq(activityTable.entityType, "task"), eq(activityTable.entityId, params.data.id)))
    .orderBy(desc(activityTable.createdAt))
    .limit(50);
  res.json(items);
});

router.delete("/tasks/:id", async (req, res): Promise<void> => {
  const params = DeleteTaskParams.safeParse({ id: Number(req.params.id) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [deleted] = await db
    .delete(tasksTable)
    .where(eq(tasksTable.id, params.data.id))
    .returning();
  if (!deleted) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  res.status(204).send();
});

export default router;
