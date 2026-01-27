import { mkdtemp, rm } from "fs/promises"
import { tmpdir } from "os"
import { join } from "path"
import type { Knex } from "knex"

const exec = require('util').promisify(require('child_process').exec)

import { DBNAME_PREFIX, TMP_FOLDER, TMP_DB } from "./consts"
import type { DBClient } from "./dbclient"

export class MySQLClient implements DBClient {
    createConnection<KC extends Knex.Config>(uConfig: KC, sConfig: Partial<KC>) {
        if( !uConfig?.connection || typeof uConfig.connection === "string" || !("database" in uConfig.connection) ) {
            throw new Error("Invalid Knex when changing original MySQL connection")
        }

        // Add to the database name the prefix
        uConfig.connection.database = DBNAME_PREFIX + uConfig.connection.database
    }

    async clone(config: Knex.Config) {
        if( !config?.connection || typeof config.connection === "string" || !("database" in config.connection) || !("user" in config.connection) ) {
            throw new Error("Invalid Knex when cloning MySQL database")
        }

        // String with the login into the mysql instance
        const usrpwd = `-u ${config.connection.user} --password=${config.connection.password}`

        // Creates testing db. Executes it inside a try because it can happen the case that a previous runs of the tests fully crashed and the stop() didnt execute to delete the db
        try {
            await exec(`mysqladmin ${usrpwd} drop ${config.connection.database} -f`) /* Deletes possible still existing testing db */
        } catch(e) {}
        try {
            await exec(`mysqladmin ${usrpwd} create ${config.connection.database}`) /* Creates testing db */
        } catch(e) {}

        // Creates temporary folder that will store the db dump
        const tmp = await mkdtemp(join(tmpdir(), TMP_FOLDER))
        // Dumps original db (without the prefix) into a temporarty .sql file
        await exec(`mysqldump ${usrpwd} ${String(config.connection.database).replace(DBNAME_PREFIX, "")} > ${tmp}\\${TMP_DB}`)
        
        // Loads dump into testing db
        await exec(`mysql ${usrpwd} ${config.connection.database} < ${tmp}\\${TMP_DB}`)

        // Remove tmp folder from the system
        await rm(tmp, { force: true, recursive: true })
    }

    async destroy(config: Knex.Config) {
        if( !config?.connection || typeof config.connection === "string" || !("database" in config.connection) || !("user" in config.connection) ) {
            throw new Error("Invalid Knex when deleting cloned MySQL database")
        }

        const usrpwd = `-u ${config.connection.user} --password=${config.connection.password}`
        // Drop testing db
        await exec(`mysqladmin ${usrpwd} drop ${config.connection.database} -f`)
    }
}
