import { randomUUID } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { db } from "../prisma/db.js";
import { FolderDto, EntryDto } from "../dto.js";
@Injectable()
export class FoldersRepository {
  findOwned(userId: string, id: string) {
    return db.orm.public.Folder.where({ id, userId }).first();
  }
  list(userId: string, start: string, end: string) {
    return db.orm.public.Folder.where({ userId })
      .where((folder) => folder.date.gte(start))
      .where((folder) => folder.date.lte(end))
      .include("entries", (entries) => entries.include("items"))
      .all();
  }
  create(data: FolderDto & { id: string; userId: string }) {
    return db.orm.public.Folder.create(data);
  }
  update(userId: string, id: string, data: FolderDto) {
    return db.orm.public.Folder.where({ id, userId }).update(data);
  }
  remove(userId: string, id: string) {
    return db.orm.public.Folder.where({ id, userId }).delete();
  }
  createEntry(data: EntryDto & { id: string; folderId: string }) {
    const { items = [], ...entry } = data;
    return db.transaction(async (tx) => {
      const created = await tx.orm.public.Entry.create(entry);
      for (const [position, item] of items.entries())
        await tx.orm.public.EntryItem.create({
          id: randomUUID(),
          entryId: entry.id,
          name: item.name,
          amountCents: item.amountCents,
          quantity: item.quantity ?? 1,
          position,
        });
      return created;
    });
  }
  updateEntry(folderId: string, id: string, data: EntryDto) {
    const { items, ...entry } = data;
    return db.transaction(async (tx) => {
      const oldItems = await tx.orm.public.EntryItem.where({
        entryId: id,
      }).all();
      const amountCents =
        items === undefined && oldItems.length
          ? oldItems.reduce((sum, item) => sum + item.amountCents, 0)
          : entry.amountCents;
      const updated = await tx.orm.public.Entry.where({ id, folderId }).update({
        ...entry,
        amountCents,
      });
      if (!updated || items === undefined) return updated;
      for (const item of oldItems)
        await tx.orm.public.EntryItem.where({ id: item.id }).delete();
      for (const [position, item] of items.entries())
        await tx.orm.public.EntryItem.create({
          id: randomUUID(),
          entryId: id,
          name: item.name,
          amountCents: item.amountCents,
          quantity: item.quantity ?? 1,
          position,
        });
      return updated;
    });
  }
  removeEntry(folderId: string, id: string) {
    return db.orm.public.Entry.where({ id, folderId }).delete();
  }
}
