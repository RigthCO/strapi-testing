import { copyFile, rm } from "fs/promises"
import { join, parse } from "path"
import type { Knex } from "knex"

import { DBNAME_PREFIX } from "./consts"
import type { DBClient } from "./dbclient"

export class SQLiteClient implements DBClient {
    createConnection<KC extends Knex.Config>(uConfig: KC, sConfig: Partial<KC>) {
        if( !uConfig?.connection || typeof uConfig.connection === "string" || !("filename" in uConfig.connection) ) {
            throw new Error("Invalid Knex when changing original SQLite connection")
        }

        // Add to the filename the database name prefix
        const parsed = parse(uConfig.connection.filename)
        uConfig.connection.filename = join(parsed.dir, DBNAME_PREFIX + parsed.base)
    }

    async clone(config: Knex.Config) {
        if( !config?.connection || typeof config.connection === "string" || !("filename" in config.connection) ) {
            throw new Error("Invalid Knex when cloning SQLite database")
        }

        // Copy sqlite and save it with testing name. It will overwrite if for some reason there is already a testing file
        await copyFile(String(config.connection.filename).replace(DBNAME_PREFIX, ""), config.connection.filename)
    }

    async destroy(config: Knex.Config) {
        if( !config?.connection || typeof config.connection === "string" || !("filename" in config.connection) ) {
            throw new Error("Invalid Knex when deleting cloned SQLite database")
        }

        // Delete testing db
        await rm(config.connection.filename, { force: true, recursive: true })
    } 
}
