import type { INestApplication } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { ConfigService } from "@nestjs/config";
import type { Env } from "./config.js";
import { configureSwagger } from "./swagger.js";

/** Global HTTP settings, shared by main.ts and the end-to-end tests. */
export function configureApp(app: INestApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  // Statement imports send up to 500 KB of CSV inside the JSON body.
  (app as NestExpressApplication).useBodyParser("json", { limit: "1mb" });
  app.setGlobalPrefix("api");
  app.enableCors({ origin: config.get("CORS_ORIGINS", { infer: true }) });
  app.enableShutdownHooks();
  configureSwagger(app);
}
