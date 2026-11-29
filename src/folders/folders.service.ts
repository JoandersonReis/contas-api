import { Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { FolderDto, EntryDto } from "../dto.js";
import { FoldersRepository } from "./folders.repository.js";
@Injectable()
export class FoldersService {
  constructor(private readonly repository: FoldersRepository) {}
  private async own(userId: string, id: string) {
    const folder = await this.repository.findOwned(userId, id);
    if (!folder) throw new NotFoundException("Pasta não encontrada.");
    return folder;
  }
  async list(userId: string, month?: string) {
    const selectedMonth = month ?? new Date().toISOString().slice(0, 7);
    const start = `${selectedMonth}-01`;
    const [year, monthNumber] = selectedMonth.split("-").map(Number);
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][
      monthNumber - 1
    ];
    const end = `${selectedMonth}-${String(days).padStart(2, "0")}`;
    const folders = await this.repository.list(userId, start, end);
    return folders
      .map((folder) => ({
        ...folder,
        spentCents: folder.entries.reduce(
          (sum, entry) => sum + entry.amountCents,
          0,
        ),
      }))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
  async create(userId: string, dto: FolderDto) {
    return this.repository.create({
      id: randomUUID(),
      userId: userId,
      ...dto,
    });
  }
  async update(userId: string, id: string, dto: FolderDto) {
    const folder = await this.repository.update(userId, id, dto);
    if (!folder) throw new NotFoundException("Pasta não encontrada.");
    return folder;
  }
  async remove(userId: string, id: string) {
    const folder = await this.repository.remove(userId, id);
    if (!folder) throw new NotFoundException("Pasta não encontrada.");
    return { ok: true };
  }
  async createEntry(userId: string, id: string, dto: EntryDto) {
    await this.own(userId, id);
    return this.repository.createEntry({
      id: randomUUID(),
      folderId: id,
      ...dto,
    });
  }
  async updateEntry(
    userId: string,
    id: string,
    entryId: string,
    dto: EntryDto,
  ) {
    await this.own(userId, id);
    const entry = await this.repository.updateEntry(id, entryId, dto);
    if (!entry) throw new NotFoundException("Lançamento não encontrado.");
    return entry;
  }
  async removeEntry(userId: string, id: string, entryId: string) {
    await this.own(userId, id);
    const entry = await this.repository.removeEntry(id, entryId);
    if (!entry) throw new NotFoundException("Lançamento não encontrado.");
    return { ok: true };
  }
}
