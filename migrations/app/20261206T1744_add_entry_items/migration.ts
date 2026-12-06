#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/2cda26c4f81cd435338c26dc3874fa09d39503b62e5beff2b0b982e7135fef0c/contract';
import startContract from '../../snapshots/2cda26c4f81cd435338c26dc3874fa09d39503b62e5beff2b0b982e7135fef0c/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/cc433f28e80beb8a713628df98ee33de09a13f357ce3d4270a3b0561e25529e1/contract';
import endContract from '../../snapshots/cc433f28e80beb8a713628df98ee33de09a13f357ce3d4270a3b0561e25529e1/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'EntryItem',
        columns: [
          col('amountCents', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('entryId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('position', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'EntryItem',
        index: 'EntryItem_entryId_idx_8b42d1db',
        columns: ['entryId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'EntryItem',
        foreignKey: {
          name: 'EntryItem_entryId_fkey',
          columns: ['entryId'],
          references: { schema: 'public', table: 'Entry', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
