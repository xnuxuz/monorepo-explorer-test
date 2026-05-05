import type { InferInsertModel, InferSelectModel } from "drizzle-orm";

import { files, folders } from "./schema";

export type Folder = InferSelectModel<typeof folders>;
export type NewFolder = InferInsertModel<typeof folders>;

export type File = InferSelectModel<typeof files>;
export type NewFile = InferInsertModel<typeof files>;
