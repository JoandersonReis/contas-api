import { test } from "node:test";
import assert from "node:assert/strict";
import { validate } from "class-validator";
import { FolderDto, FolderListDto } from "../dist/dto.js";
import { FoldersService } from "../dist/folders/folders.service.js";

test("filtro usa limites do mês e calcula os totais das pastas", async () => {
  let args;
  const service = new FoldersService({
    list: async (...received) => {
      args = received;
      return [
        {
          createdAt: new Date(),
          entries: [{ amountCents: 100 }, { amountCents: 250 }],
        },
      ];
    },
  });
  const result = await service.list("user", "2024-02");
  assert.deepEqual(args, ["user", "2024-02-01", "2024-02-29"]);
  assert.equal(result[0].spentCents, 350);
  await service.list("user", "2025-12");
  assert.deepEqual(args, ["user", "2025-12-01", "2025-12-31"]);
  await service.list("user");
  assert.equal(args[1], `${new Date().toISOString().slice(0, 7)}-01`);
});

test("valida datas de pasta e meses", async () => {
  for (const date of ["2026-02-30", "2026-13-01", null]) {
    const dto = Object.assign(new FolderDto(), {
      name: "Pasta",
      budgetCents: 1,
      date,
    });
    assert.ok((await validate(dto)).length > 0);
  }
  for (const month of ["2026-00", "2026-13", "0000-01", "2026-1", ""]) {
    assert.ok(
      (await validate(Object.assign(new FolderListDto(), { month }))).length >
        0,
    );
  }
  assert.equal(
    (await validate(Object.assign(new FolderListDto(), { month: "2026-12" })))
      .length,
    0,
  );
});
