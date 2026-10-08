import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { emptyWorkspace, type Workspace } from "./model";

export class Store {
  readonly db: Database;
  constructor(readonly directory: string) {
    mkdirSync(join(directory, "audio"), { recursive: true });
    mkdirSync(join(directory, "images"), { recursive: true });
    mkdirSync(join(directory, "originals"), { recursive: true });
    this.db = new Database(join(directory, "workspace.sqlite"), {
      create: true,
    });
    this.db.exec(
      "PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY CHECK(id=1), content TEXT NOT NULL);",
    );
    this.db
      .query("INSERT OR IGNORE INTO workspace VALUES(1,?)")
      .run(JSON.stringify(emptyWorkspace()));
  }
  read(): Workspace {
    return JSON.parse(
      (
        this.db.query("SELECT content FROM workspace WHERE id=1").get() as {
          content: string;
        }
      ).content,
    );
  }
  update<T>(change: (state: Workspace) => T): T {
    return this.db.transaction(() => {
      const state = this.read();
      const result = change(state);
      state.revision++;
      this.db
        .query("UPDATE workspace SET content=? WHERE id=1")
        .run(JSON.stringify(state));
      return result;
    })();
  }
  close() {
    this.db.close();
  }
}
