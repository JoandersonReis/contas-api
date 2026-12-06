import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";

import { AuthGuard, type AuthRequest } from "../auth/auth.guard.js";
import { ReceiptService } from "./receipt.service.js";
import { FolderDto, EntryDto, FolderListDto } from "../dto.js";
import { FoldersService } from "./folders.service.js";
@Controller("folders")
@UseGuards(AuthGuard)
export class FoldersController {
  constructor(private readonly service: FoldersService, private readonly receipts: ReceiptService) {}
  @Post("receipt") readReceipt(@Body() body: { url?: unknown }) {
    return this.receipts.read(body.url);
  }
  @Get() async list(@Req() req: AuthRequest, @Query() query: FolderListDto) {
    return this.service.list(req.userId, query.month);
  }
  @Post() create(@Req() req: AuthRequest, @Body() dto: FolderDto) {
    return this.service.create(req.userId, dto);
  }
  @Put(":id") async update(
    @Req() req: AuthRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: FolderDto,
  ) {
    return this.service.update(req.userId, id, dto);
  }
  @Delete(":id") async remove(
    @Req() req: AuthRequest,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.service.remove(req.userId, id);
  }
  @Post(":id/entries") async createEntry(
    @Req() req: AuthRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: EntryDto,
  ) {
    return this.service.createEntry(req.userId, id, dto);
  }
  @Put(":id/entries/:entryId") async updateEntry(
    @Req() req: AuthRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("entryId", ParseUUIDPipe) entryId: string,
    @Body() dto: EntryDto,
  ) {
    return this.service.updateEntry(req.userId, id, entryId, dto);
  }
  @Delete(":id/entries/:entryId") async removeEntry(
    @Req() req: AuthRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("entryId", ParseUUIDPipe) entryId: string,
  ) {
    return this.service.removeEntry(req.userId, id, entryId);
  }
}
