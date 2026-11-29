#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/2cda26c4f81cd435338c26dc3874fa09d39503b62e5beff2b0b982e7135fef0c/contract';
import endContract from '../../snapshots/2cda26c4f81cd435338c26dc3874fa09d39503b62e5beff2b0b982e7135fef0c/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/aa282d1a2932fb84f5773355fbfaaad0aafeae5cc866b9e2b90ff060155881e5/contract';
import startContract from '../../snapshots/aa282d1a2932fb84f5773355fbfaaad0aafeae5cc866b9e2b90ff060155881e5/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Folder',
        column: col('date', 'date', {
          notNull: true,
          default: fn(sql`now()`),
          codecRef: { codecId: 'pg/date-string@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
