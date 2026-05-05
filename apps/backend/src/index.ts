import { Elysia } from "elysia";

import { apiDocs } from "./docs";
import { createRepositories } from "./modules/container";
import { createFileModule } from "./modules/file/file.module";
import { createFolderModule } from "./modules/folder/folder.module";

const allowedOrigin = process.env.CORS_ORIGIN ?? "http://localhost:5173";
const port = Number(process.env.PORT ?? 3000);

const repositories = await createRepositories();

const app = new Elysia()
  .onAfterHandle(({ request, set }) => {
    set.headers["Access-Control-Allow-Origin"] = allowedOrigin;
    set.headers["Vary"] = "Origin";
    set.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization, X-Request-Id";
    set.headers["Access-Control-Allow-Methods"] = "GET, POST, PATCH, DELETE, OPTIONS";
    set.headers["X-Request-Id"] = request.headers.get("X-Request-Id") ?? crypto.randomUUID();
  })
  .options("*", ({ set }) => {
    set.headers["Access-Control-Allow-Origin"] = allowedOrigin;
    set.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization, X-Request-Id";
    set.headers["Access-Control-Allow-Methods"] = "GET, POST, PATCH, DELETE, OPTIONS";

    return null;
  })
  .get("/api/v1/health", () => ({
    status: "ok",
  }))
  .get("/api/docs", () => apiDocs)
  .use(createFolderModule(repositories.folderRepository, repositories.fileRepository))
  .use(createFileModule(repositories.fileRepository, repositories.folderRepository))
  .listen(port);

console.log(
  `Elysia is running at ${app.server?.hostname}:${app.server?.port}`,
);
