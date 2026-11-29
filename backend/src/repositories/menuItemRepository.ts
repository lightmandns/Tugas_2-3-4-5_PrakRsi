import { eq } from 'drizzle-orm';
import { getDb } from '../db/index.ts';
import { auditLogs, menuItems, stalls } from '../db/schema.ts';

export interface CreateMenuItemInput {
  stallId: number;
  name: string;
  price: number;
  isAvailable: boolean;
}

export class MenuItemRepository {
  async findAll() {
    const db = await getDb();
    return db
      .select({
        id: menuItems.id,
        stallId: menuItems.stallId,
        name: menuItems.name,
        price: menuItems.price,
        isAvailable: menuItems.isAvailable,
        stallName: stalls.name,
      })
      .from(menuItems)
      .innerJoin(stalls, eq(menuItems.stallId, stalls.id))
      .orderBy(menuItems.id);
  }

  async findById(id: number) {
    const db = await getDb();
    const rows = await db
      .select({
        id: menuItems.id,
        stallId: menuItems.stallId,
        name: menuItems.name,
        price: menuItems.price,
        isAvailable: menuItems.isAvailable,
        stallName: stalls.name,
      })
      .from(menuItems)
      .innerJoin(stalls, eq(menuItems.stallId, stalls.id))
      .where(eq(menuItems.id, id));
    return rows[0];
  }

  async create(input: CreateMenuItemInput, actorUserId: number) {
    const db = await getDb();
    const createdId = await db.transaction(async (tx) => {
      const rows = await tx
        .insert(menuItems)
        .output()
        .values({
          stallId: input.stallId,
          name: input.name,
          price: input.price,
          isAvailable: input.isAvailable,
        });

      const created = rows[0];
      if (!created) return undefined;

      await tx.insert(auditLogs).values({
        userId: actorUserId,
        action: 'CREATE_MENU',
        targetTable: 'MENU_ITEMS',
        targetId: created.id,
        metadata: JSON.stringify({
          stallId: created.stallId,
          name: created.name,
          price: created.price,
          isAvailable: created.isAvailable,
        }),
        createdAt: new Date(),
      });

      return created.id;
    });

    return createdId ? this.findById(createdId) : undefined;
  }

  async update(id: number, input: Partial<CreateMenuItemInput>, actorUserId: number) {
    const db = await getDb();
    const updated = await db.transaction(async (tx) => {
      const updateData = {
        ...(input.stallId !== undefined ? { stallId: input.stallId } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.price !== undefined ? { price: input.price } : {}),
        ...(input.isAvailable !== undefined ? { isAvailable: input.isAvailable } : {}),
      };

      const rows = await tx
        .update(menuItems)
        .set(updateData)
        .where(eq(menuItems.id, id))
        .output();

      const row = rows[0];
      if (!row) return undefined;

      await tx.insert(auditLogs).values({
        userId: actorUserId,
        action: 'UPDATE_MENU',
        targetTable: 'MENU_ITEMS',
        targetId: row.id,
        metadata: JSON.stringify({
          changes: updateData,
        }),
        createdAt: new Date(),
      });

      return row;
    });

    return updated ? this.findById(id) : undefined;
  }

  async remove(id: number, actorUserId: number) {
    const db = await getDb();
    return db.transaction(async (tx) => {
      const rows = await tx.delete(menuItems).where(eq(menuItems.id, id)).output();
      const deleted = rows[0];
      if (!deleted) return undefined;

      await tx.insert(auditLogs).values({
        userId: actorUserId,
        action: 'DELETE_MENU',
        targetTable: 'MENU_ITEMS',
        targetId: deleted.id,
        metadata: JSON.stringify({
          stallId: deleted.stallId,
          name: deleted.name,
          price: deleted.price,
        }),
        createdAt: new Date(),
      });

      return deleted;
    });
  }

  async findByStallId(stallId: number) {
    const db = await getDb();
    return db.select().from(menuItems).where(eq(menuItems.stallId, stallId));
  }
}
