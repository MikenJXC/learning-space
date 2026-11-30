import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const accounts = sqliteTable("accounts", {
  id: text("id").primaryKey(),
  username: text("username").notNull(),
  usernameKey: text("username_key").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ["owner", "member"] }).notNull().default("member"),
  version: integer("version").notNull().default(1),
  createdAt: integer("created_at").notNull(),
});

export const sessions = sqliteTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  accountId: text("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  expiresAt: integer("expires_at").notNull(),
}, (table) => [index("sessions_account_idx").on(table.accountId), index("sessions_expiry_idx").on(table.expiresAt)]);

export const authLimits = sqliteTable("auth_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  expiresAt: integer("expires_at").notNull(),
}, (table) => [index("auth_limits_expiry_idx").on(table.expiresAt)]);

export const courses = sqliteTable(
  "courses",
  {
    id: text("id").primaryKey(),
    ownerId: text("owner_id").notNull(),
    name: text("name").notNull(),
    progressBasis: text("progress_basis", { enum: ["slides", "study"] }).notNull().default("slides"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    deletedAt: integer("deleted_at", { mode: "timestamp_ms" }),
  },
  (table) => [uniqueIndex("courses_owner_name_uq").on(table.ownerId, table.name)],
);

export const chapters = sqliteTable(
  "chapters",
  {
    id: text("id").primaryKey(),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    chapterNumber: integer("chapter_number").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    uniqueIndex("chapters_course_number_uq").on(
      table.courseId,
      table.chapterNumber,
    ),
  ],
);

export const assets = sqliteTable(
  "assets",
  {
    id: text("id").primaryKey(),
    chapterId: text("chapter_id")
      .notNull()
      .references(() => chapters.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["slides", "study"] }).notNull(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    r2Key: text("r2_key").notNull(),
    size: integer("size").notNull(),
    readingPage: integer("reading_page"),
    readingTotal: integer("reading_total"),
    readingUpdatedAt: integer("reading_updated_at"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("assets_chapter_kind_idx").on(table.chapterId, table.kind)],
);

// A full-slide image replaces only this asset's numbered preview page.
// The uploaded courseware and reading progress remain independent.
export const slideImages = sqliteTable("slide_images", {
  assetId: text("asset_id").notNull().references(() => assets.id, { onDelete: "cascade" }),
  page: integer("page").notNull(),
  r2Key: text("r2_key").notNull(),
  mimeType: text("mime_type").notNull(),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, table => [primaryKey({ columns: [table.assetId, table.page] })]);

// Keep effort history even if a course/file is subsequently removed. Only the
// owning account is a foreign key; names and chapter numbers are snapshots.
export const studySessions = sqliteTable("study_sessions", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  courseId: text("course_id").notNull(),
  courseName: text("course_name").notNull(),
  chapterNumber: integer("chapter_number").notNull(),
  startedAt: integer("started_at").notNull(),
}, table => [index("study_sessions_account_time_idx").on(table.accountId, table.startedAt)]);

export const studyTicks = sqliteTable("study_ticks", {
  accountId: text("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  bucketStart: integer("bucket_start").notNull(),
  sessionId: text("session_id").notNull().references(() => studySessions.id, { onDelete: "cascade" }),
  courseId: text("course_id").notNull(),
  assetId: text("asset_id").notNull(),
  activeMs: integer("active_ms").notNull(),
  firstAt: integer("first_at"),
  lastAt: integer("last_at"),
}, table => [primaryKey({ columns: [table.accountId, table.bucketStart] }), index("study_ticks_session_idx").on(table.sessionId)]);

export const studySpans = sqliteTable("study_spans", {
  accountId: text("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  sessionId: text("session_id").notNull().references(() => studySessions.id, { onDelete: "cascade" }),
  number: integer("span_number").notNull(),
  assetId: text("asset_id").notNull(),
  firstAt: integer("first_at").notNull(),
  lastAt: integer("last_at").notNull(),
}, table => [primaryKey({ columns: [table.accountId, table.sessionId, table.number] }), index("study_spans_account_end_idx").on(table.accountId, table.lastAt)]);

export const notebooks = sqliteTable("notebooks", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  anchorAssetId: text("anchor_asset_id").notNull().references(() => assets.id, { onDelete: "cascade" }),
  body: text("body").notNull().default(""),
  version: integer("version").notNull().default(1),
  nextNumber: integer("next_number").notNull().default(1),
  documentIds: text("document_ids"),
  updatedAt: integer("updated_at").notNull(),
}, table => [uniqueIndex("notebooks_owner_asset_uq").on(table.accountId, table.anchorAssetId)]);

export const annotations = sqliteTable("annotations", {
  id: text("id").primaryKey(),
  notebookId: text("notebook_id").notNull().references(() => notebooks.id, { onDelete: "cascade" }),
  assetId: text("asset_id").notNull().references(() => assets.id, { onDelete: "cascade" }),
  number: integer("number").notNull(),
  kind: text("kind", { enum: ["highlight", "underline", "ink"] }).notNull(),
  color: text("color").notNull(),
  anchor: text("anchor").notNull(),
  comment: text("comment").notNull().default(""),
  createdAt: integer("created_at").notNull(),
}, table => [uniqueIndex("annotations_notebook_number_uq").on(table.notebookId, table.number), index("annotations_asset_idx").on(table.assetId)]);

export const achievementUnlocks = sqliteTable("achievement_unlocks", {
  accountId: text("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  achievementId: text("achievement_id").notNull(),
  unlockedAt: integer("unlocked_at").notNull(),
  notifiedAt: integer("notified_at"),
}, table => [primaryKey({ columns: [table.accountId, table.achievementId] })]);

export const mindMapImages = sqliteTable("mind_map_images", {
  assetId: text("asset_id").primaryKey().references(() => assets.id, { onDelete: "cascade" }),
  r2Key: text("r2_key").notNull(),
  fileName: text("file_name").notNull(),
  mimeType: text("mime_type").notNull(),
  size: integer("size").notNull(),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  updatedAt: integer("updated_at").notNull(),
});
