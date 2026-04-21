import {
  pgTable,
  text,
  timestamp,
  uuid,
  pgEnum,
  real,
  primaryKey,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const userRoleEnum = pgEnum("user_role", [
  "super_admin",
  "hod",
  "manager",
  "executive",
]);

export const taskStatusEnum = pgEnum("task_status", [
  "open",
  "in_progress",
  "done",
  "cancelled",
]);

export const attendanceStatusEnum = pgEnum("attendance_status", [
  "open",
  "closed",
]);

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name").notNull(),
  role: userRoleEnum("role").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const allowedEmailDomains = pgTable("allowed_email_domains", {
  id: uuid("id").defaultRandom().primaryKey(),
  domain: text("domain").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const clients = pgTable("clients", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const sites = pgTable("sites", {
  id: uuid("id").defaultRandom().primaryKey(),
  clientId: uuid("client_id")
    .references(() => clients.id, { onDelete: "cascade" })
    .notNull(),
  name: text("name").notNull(),
  address: text("address"),
  latitude: real("latitude"),
  longitude: real("longitude"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const managerClients = pgTable(
  "manager_clients",
  {
    managerUserId: uuid("manager_user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    clientId: uuid("client_id")
      .references(() => clients.id, { onDelete: "cascade" })
      .notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.managerUserId, t.clientId] }),
  }),
);

export const hodManagers = pgTable(
  "hod_managers",
  {
    hodUserId: uuid("hod_user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    managerUserId: uuid("manager_user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.hodUserId, t.managerUserId] }),
  }),
);

export const userSites = pgTable(
  "user_sites",
  {
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    siteId: uuid("site_id")
      .references(() => sites.id, { onDelete: "cascade" })
      .notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.userId, t.siteId] }),
  }),
);

export const tasks = pgTable("tasks", {
  id: uuid("id").defaultRandom().primaryKey(),
  siteId: uuid("site_id")
    .references(() => sites.id, { onDelete: "cascade" })
    .notNull(),
  title: text("title").notNull(),
  description: text("description"),
  assignedToUserId: uuid("assigned_to_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  createdByUserId: uuid("created_by_user_id")
    .references(() => users.id)
    .notNull(),
  status: taskStatusEnum("status").notNull().default("open"),
  assignedAt: timestamp("assigned_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  dueAt: timestamp("due_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const attendanceSessions = pgTable("attendance_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  siteId: uuid("site_id")
    .references(() => sites.id, { onDelete: "cascade" })
    .notNull(),
  checkInAt: timestamp("check_in_at", { withTimezone: true }).notNull(),
  checkInLatitude: real("check_in_latitude"),
  checkInLongitude: real("check_in_longitude"),
  checkInAccuracyM: real("check_in_accuracy_m"),
  checkOutAt: timestamp("check_out_at", { withTimezone: true }),
  checkOutLatitude: real("check_out_latitude"),
  checkOutLongitude: real("check_out_longitude"),
  checkOutAccuracyM: real("check_out_accuracy_m"),
  status: attendanceStatusEnum("status").notNull().default("open"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const attachments = pgTable("attachments", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  siteId: uuid("site_id")
    .references(() => sites.id, { onDelete: "cascade" })
    .notNull(),
  clientId: uuid("client_id").references(() => clients.id, {
    onDelete: "set null",
  }),
  taskId: uuid("task_id").references(() => tasks.id, { onDelete: "set null" }),
  attendanceSessionId: uuid("attendance_session_id").references(
    () => attendanceSessions.id,
    { onDelete: "set null" },
  ),
  fileKey: text("file_key").notNull(),
  mimeType: text("mime_type").notNull(),
  originalName: text("original_name"),
  description: text("description"),
  capturedAt: timestamp("captured_at", { withTimezone: true }).notNull(),
  latitude: real("latitude"),
  longitude: real("longitude"),
  accuracyM: real("accuracy_m"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  actorUserId: uuid("actor_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id"),
  metadata: text("metadata"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  managerClients: many(managerClients),
  hodManagers: many(hodManagers),
  userSites: many(userSites),
  tasksAssigned: many(tasks, { relationName: "task_assignee" }),
  tasksCreated: many(tasks, { relationName: "task_creator" }),
}));

export const clientsRelations = relations(clients, ({ many }) => ({
  sites: many(sites),
  managerClients: many(managerClients),
}));

export const sitesRelations = relations(sites, ({ one, many }) => ({
  client: one(clients, {
    fields: [sites.clientId],
    references: [clients.id],
  }),
  userSites: many(userSites),
  tasks: many(tasks),
}));

export const managerClientsRelations = relations(managerClients, ({ one }) => ({
  manager: one(users, {
    fields: [managerClients.managerUserId],
    references: [users.id],
  }),
  client: one(clients, {
    fields: [managerClients.clientId],
    references: [clients.id],
  }),
}));

export const hodManagersRelations = relations(hodManagers, ({ one }) => ({
  hod: one(users, {
    fields: [hodManagers.hodUserId],
    references: [users.id],
  }),
  manager: one(users, {
    fields: [hodManagers.managerUserId],
    references: [users.id],
  }),
}));

export const userSitesRelations = relations(userSites, ({ one }) => ({
  user: one(users, {
    fields: [userSites.userId],
    references: [users.id],
  }),
  site: one(sites, {
    fields: [userSites.siteId],
    references: [sites.id],
  }),
}));

export const tasksRelations = relations(tasks, ({ one, many }) => ({
  site: one(sites, {
    fields: [tasks.siteId],
    references: [sites.id],
  }),
  assignee: one(users, {
    fields: [tasks.assignedToUserId],
    references: [users.id],
    relationName: "task_assignee",
  }),
  creator: one(users, {
    fields: [tasks.createdByUserId],
    references: [users.id],
    relationName: "task_creator",
  }),
  attachments: many(attachments),
}));

export const attendanceSessionsRelations = relations(
  attendanceSessions,
  ({ one, many }) => ({
    user: one(users, {
      fields: [attendanceSessions.userId],
      references: [users.id],
    }),
    site: one(sites, {
      fields: [attendanceSessions.siteId],
      references: [sites.id],
    }),
    attachments: many(attachments),
  }),
);

export const attachmentsRelations = relations(attachments, ({ one }) => ({
  user: one(users, {
    fields: [attachments.userId],
    references: [users.id],
  }),
  site: one(sites, {
    fields: [attachments.siteId],
    references: [sites.id],
  }),
  client: one(clients, {
    fields: [attachments.clientId],
    references: [clients.id],
  }),
  task: one(tasks, {
    fields: [attachments.taskId],
    references: [tasks.id],
  }),
}));
