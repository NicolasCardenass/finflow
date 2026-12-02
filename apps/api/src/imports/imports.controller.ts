import {
  importStatementSchema,
  type ImportResultDto,
  type ImportStatementInput,
} from "@finflow/shared";
import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator.js";
import { ApiZodBody } from "../common/openapi.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { ImportsService } from "./imports.service.js";

@ApiTags("Imports")
@Controller("imports")
export class ImportsController {
  constructor(private readonly imports: ImportsService) {}

  @Post("statement")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Preview or import a bank statement (CSV)",
    description:
      "Send `dryRun: true` (default) to preview rows, duplicates and guessed categories, then " +
      "`dryRun: false` to save the rows that are not duplicates.",
  })
  @ApiZodBody(importStatementSchema)
  importStatement(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(importStatementSchema)) body: ImportStatementInput,
  ): Promise<ImportResultDto> {
    return this.imports.importStatement(user.id, body as Required<ImportStatementInput>);
  }
}
