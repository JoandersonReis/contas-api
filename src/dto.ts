import { Transform, Type } from "class-transformer";
import {
  IsDateString,
  IsEmail,
  IsInt,
  IsNumber,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
  IsArray,
  ArrayMaxSize,
} from "class-validator";

const trim = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim() : value;

export class LoginDto {
  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @Length(3, 254)
  email!: string;
  @IsString() @Length(10, 128) password!: string;
}

export class RegisterDto extends LoginDto {
  @Transform(trim) @IsString() @Length(2, 80) name!: string;
}

export class FolderDto {
  @Transform(trim) @IsString() @Length(1, 80) name!: string;
  @IsInt() @Min(1) @Max(1000000000) budgetCents!: number;
  @ValidateIf((_, value) => value !== undefined)
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  date?: string;
}

export class FolderListDto {
  @ValidateIf((_, value) => value !== undefined)
  @Matches(/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/)
  month?: string;
}

export class EntryItemDto {
  @Transform(trim) @IsString() @Length(1, 160) name!: string;
  @IsInt() @Min(0) @Max(1000000000) amountCents!: number;
  @ValidateIf((_, value) => value !== undefined)
  @IsNumber({ maxDecimalPlaces: 6 })
  @Min(0.000001)
  @Max(1000000000)
  quantity?: number;
}

export class EntryDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => EntryItemDto)
  items?: EntryItemDto[];
  @Transform(trim) @IsString() @Length(1, 160) description!: string;
  @IsInt() @Min(1) @Max(1000000000) amountCents!: number;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({ strict: true }) date!: string;
}
