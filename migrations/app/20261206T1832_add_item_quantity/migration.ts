#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/cc433f28e80beb8a713628df98ee33de09a13f357ce3d4270a3b0561e25529e1/contract';
import startContract from '../../snapshots/cc433f28e80beb8a713628df98ee33de09a13f357ce3d4270a3b0561e25529e1/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/e5349b77f2fc26010cfb6c3b71712557affac6687509edc681e0bedadb5a7f12/contract';
import endContract from '../../snapshots/e5349b77f2fc26010cfb6c3b71712557affac6687509edc681e0bedadb5a7f12/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'EntryItem',
        column: col('quantity', 'float8', {
          notNull: true,
          default: lit(1),
          codecRef: { codecId: 'pg/float8@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
