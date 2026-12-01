import type { SQLiteDatabase } from 'expo-sqlite';
import { ensureLocalRowPresent, readLocalRowForWrite } from '@/lib/api-local-row';
import { getDatabase } from '@/lib/database/connection';

/**
 * 任务 category_id 外键指向 task_categories；项目分类存于 project_categories 并需镜像到 task_categories。
 * 写入/同步任务前补齐镜像，避免更新 extra_data（如青蛙状态）时因缺镜像而清空 category_id。
 */
export async function ensureTaskCategoryMirrorLocally(categoryId: string): Promise<boolean> {
  const cid = categoryId.trim();
  if (!cid) return false;

  if (await readLocalRowForWrite('task_categories', cid)) {
    return true;
  }

  let projectCat = await readLocalRowForWrite<Record<string, unknown>>('project_categories', cid);
  if (!projectCat) {
    const ready = await ensureLocalRowPresent('project_categories', cid);
    if (!ready) return false;
    projectCat = await readLocalRowForWrite<Record<string, unknown>>('project_categories', cid);
  }
  if (!projectCat) return false;

  const db = await getDatabase();
  if (!db) return false;

  const now = new Date().toISOString();
  const name =
    typeof projectCat.name === 'string' && projectCat.name.trim() ? projectCat.name : '未命名分类';
  const sortOrder = typeof projectCat.sort_order === 'number' ? projectCat.sort_order : 1000;
  const createdAt = typeof projectCat.created_at === 'string' ? projectCat.created_at : now;
  const updatedAt = typeof projectCat.updated_at === 'string' ? projectCat.updated_at : now;
  const syncStatus = typeof projectCat.sync_status === 'string' ? projectCat.sync_status : 'synced';
  const extraData = projectCat.extra_data ?? null;

  await db.runAsync(
    `UPDATE task_categories
        SET name = ?, sort_order = ?, created_at = ?, updated_at = ?, sync_status = ?, extra_data = ?
      WHERE id = ?`,
    [name, sortOrder, createdAt, updatedAt, syncStatus, extraData, cid],
  );
  await db.runAsync(
    `INSERT INTO task_categories (
      id, name, sort_order, created_at, updated_at, sync_status, extra_data
    )
    SELECT ?, ?, ?, ?, ?, ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM task_categories WHERE id = ?)`,
    [cid, name, sortOrder, createdAt, updatedAt, syncStatus, extraData, cid],
  );

  return (await readLocalRowForWrite('task_categories', cid)) != null;
}

/**
 * 项目分类镜像到 task_categories（tasks.category_id 外键）。
 * 触发器内禁止 INSERT OR REPLACE / ON CONFLICT UPSERT：Expo SQLite 在嵌套语句里仍会报
 * UNIQUE constraint failed: task_categories.id。改为先 UPDATE，没有行再 INSERT。
 */
export async function ensureProjectToTaskCategoryMirrorTriggers(
  db: SQLiteDatabase,
): Promise<void> {
  await db.execAsync(`
    DROP TRIGGER IF EXISTS trg_project_categories_ai_to_task;
    DROP TRIGGER IF EXISTS trg_project_categories_au_to_task;

    CREATE TRIGGER trg_project_categories_ai_to_task
    AFTER INSERT ON project_categories
    BEGIN
      UPDATE task_categories
        SET name = NEW.name,
            sort_order = NEW.sort_order,
            created_at = NEW.created_at,
            updated_at = NEW.updated_at,
            sync_status = NEW.sync_status,
            extra_data = NEW.extra_data
        WHERE id = NEW.id;
      INSERT INTO task_categories (
        id, name, sort_order, created_at, updated_at, sync_status, extra_data
      )
      SELECT NEW.id, NEW.name, NEW.sort_order, NEW.created_at, NEW.updated_at, NEW.sync_status, NEW.extra_data
      WHERE NOT EXISTS (SELECT 1 FROM task_categories WHERE id = NEW.id);
    END;

    CREATE TRIGGER trg_project_categories_au_to_task
    AFTER UPDATE ON project_categories
    BEGIN
      UPDATE task_categories
        SET name = NEW.name,
            sort_order = NEW.sort_order,
            created_at = NEW.created_at,
            updated_at = NEW.updated_at,
            sync_status = NEW.sync_status,
            extra_data = NEW.extra_data
        WHERE id = NEW.id;
      UPDATE task_categories
        SET id = NEW.id,
            name = NEW.name,
            sort_order = NEW.sort_order,
            created_at = NEW.created_at,
            updated_at = NEW.updated_at,
            sync_status = NEW.sync_status,
            extra_data = NEW.extra_data
        WHERE id = OLD.id
          AND OLD.id != NEW.id
          AND NOT EXISTS (SELECT 1 FROM task_categories WHERE id = NEW.id);
      DELETE FROM task_categories WHERE id = OLD.id AND OLD.id != NEW.id;
      INSERT INTO task_categories (
        id, name, sort_order, created_at, updated_at, sync_status, extra_data
      )
      SELECT NEW.id, NEW.name, NEW.sort_order, NEW.created_at, NEW.updated_at, NEW.sync_status, NEW.extra_data
      WHERE NOT EXISTS (SELECT 1 FROM task_categories WHERE id = NEW.id);
    END;
  `);
}
