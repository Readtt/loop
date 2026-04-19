import { readFileSync } from "fs";
import { join } from "path";
import Database from "better-sqlite3";

const dbPath = process.env.DATABASE_PATH ?? "./loop.db";
const schema = readFileSync(join(import.meta.dirname, "../lib/db/schema.sql"), "utf8");

const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.exec(schema);
db.close();

console.log(`Database initialised at ${dbPath}`);
