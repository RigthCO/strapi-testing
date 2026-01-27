import type { Knex } from "knex/types"
import { SQLiteClient } from "./sqlite"
import { MySQLClient } from "./mysql"

export interface DBClient {
    /**
     * Middleman to change the original database Knex settings into the testing ones, so strapi is aware of the database being created in the future.
     */
    createConnection<KC extends Knex.Config>(uConfig: KC, sConfig: Partial<KC>): void

    /**
     * Executed before Strapi starts. Creates a testing database being a clone of the original database configured to connect to.
     */
    clone(config: Knex.Config): Promise<void>

    /**
     * Executed after strapi is destroyed. Cleans up the testing database and deletes it.
     */
    destroy(config: Knex.Config): Promise<void>
}

export class DBClientFactory {
    static create(client: string): DBClient {
        switch( client ) {
            case "mysql": return new MySQLClient()
            case "sqlite": return new SQLiteClient()
            default: throw new Error("Unknown db client is being used")
        }
    }
}
