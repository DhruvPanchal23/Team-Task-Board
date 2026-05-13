import { Router } from "express";
import { db, projectsTable, tasksTable, membersTable, activityTable } from "@workspace/db";
import { eq, lt, ne } from "drizzle-orm";

const router = Router();

router.get("/dashboard/summary", async (req, res): Promise<void> => {
  const now = new Date();
  const [projects, tasks, members] = await Promise.all([
    db.select().from(projectsTable),
    db.select().from(tasksTable),
    db.select().from(membersTable),
  ]);

  const totalProjects = projects.length;
  const activeProjects = projects.filter((p) => p.status === "active").length;
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === "done").length;
  const overdueTasks = tasks.filter(
    (t) => t.dueDate && new Date(t.dueDate) < now && t.status !== "done"
  ).length;
  const memberCount = members.length;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const tasksByStatus = {
    todo: tasks.filter((t) => t.status === "todo").length,
    in_progress: tasks.filter((t) => t.status === "in_progress").length,
    in_review: tasks.filter((t) => t.status === "in_review").length,
    done: completedTasks,
  };

  res.json({
    totalProjects,
    activeProjects,
    totalTasks,
    completedTasks,
    overdueTasks,
    memberCount,
    completionRate,
    tasksByStatus,
  });
});

router.get("/dashboard/activity", async (req, res): Promise<void> => {
  const activity = await db
    .select()
    .from(activityTable)
    .orderBy(activityTable.createdAt)
    .limit(20);
  res.json(activity.reverse());
});

router.get("/dashboard/overdue", async (req, res): Promise<void> => {
  const now = new Date();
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
    .where(lt(tasksTable.dueDate, now));

  const overdue = tasks.filter((t) => t.status !== "done");
  res.json(overdue);
});

export default router;
