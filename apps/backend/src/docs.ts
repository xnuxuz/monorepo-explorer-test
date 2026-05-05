export const apiDocs = {
  name: "Infokes Explorer API",
  version: "1.0.0",
  runtime: "Bun",
  framework: "Elysia",
  dataSource: "PostgreSQL by default. Set USE_DATABASE=false to use in-memory sample data.",
  routes: [
    {
      method: "GET",
      path: "/api/v1/health",
      description: "Health check endpoint.",
    },
    {
      method: "GET",
      path: "/api/v1/folders/tree",
      description: "Returns every folder as a nested tree.",
    },
    {
      method: "GET",
      path: "/api/v1/folders/:id/children",
      description: "Returns direct subfolders and files for one folder.",
    },
    {
      method: "POST",
      path: "/api/v1/folders/:id/files",
      description: "Uploads one file into a folder.",
    },
    {
      method: "POST",
      path: "/api/v1/folders/:id/files/uploads",
      description: "Starts a Redis-backed resumable chunk upload for large files.",
    },
    {
      method: "PATCH",
      path: "/api/v1/folders/:id/move",
      description: "Moves a folder by changing parent_id.",
    },
    {
      method: "PATCH",
      path: "/api/v1/files/:id/move",
      description: "Moves a file by changing folder_id.",
    },
    {
      method: "GET",
      path: "/api/v1/folders/search?q={query}&limit={limit}",
      description: "Searches folders by name.",
    },
  ],
} as const;
