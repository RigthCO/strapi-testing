import { rm } from "fs/promises"
import type { Knex } from "knex"
import { compileStrapi, createStrapi } from "@strapi/core"
import tsUtils from "@strapi/typescript-utils"

import dbSConnection from "@strapi/database/dist/connection"


import { DBClientFactory } from "./dbclient"

// ============================================
// 1. PATCH DATABASE TO USE cloned db
// ============================================
// Overwrite strapi create connection to access db data before the connection is made

// save the Strapi create connection method
const oldCreateConnection = dbSConnection.createConnection
// @ts-ignore
dbSConnection.createConnection = <KC extends Knex.Config>(uConfig: KC, sConfig: Partial<KC>) => {
    // call middleman to execute needed changes
    DBClientFactory.create(uConfig.client as string).createConnection(uConfig, sConfig)
    // Call Strapi create connection to execute his logic with the new connection settings
    return oldCreateConnection(uConfig, sConfig)
}



// ============================================
// 2. STRAPI INSTANCE SETUP
// ============================================
// Functions to set up and tear down a Strapi instance used while testing

/**
 * Creates a clone of the defined database and starts Strapi (pretty mutch dev mode) using the cloned db.
 * 
 * Recommendation: Increase the framework timeout since starting strapi and cloning the database might take some time.
 */
export async function start() {
    // If strapi already defined leave
    if( global.strapi ) {
        return
    }

    // Get where will be the output directory that strapi will be compiled to (this code is from the compileStrapi())
    const appDir = process.cwd()
    const isTSProject = await tsUtils.isUsingTypeScript(appDir)
    const outDir = await tsUtils.resolveOutDir(appDir)
    // Remove old compilation
    await rm(isTSProject ? outDir : appDir, { recursive: true, force: true })

    // compile and start strapi creation flow
    const strapi = createStrapi(await compileStrapi())

    // Turn off startup log
    strapi.config.set("server.logger.startup.enabled", false)
    strapi.config.set("server.logger.updates.enabled", false)
    // Set logger to only log errors (not working)
    strapi.config.set("server.logger.config.level", "error")
    // Turn off crons in test scenario
    strapi.config.set("server.cron.enabled", false)

    // Direct access to db connection data (access has to be here because the .destroy will destroy aswell this data)
    const config = strapi.db.config.connection
    await DBClientFactory.create(config.client as string).clone(config)
    await strapi.start()

    global.strapi = strapi
}

/**
 * Shutsdown Strapi and removes the cloned database used for the tests.
 */
export async function stop() {
    if( !global.strapi ) {
        return
    }

    // Direct access to db connection data (access has to be here because the .destroy will destroy aswell this data)
    const config = global.strapi.db.config.connection
    // Stop strapi by destroying it. Cannot .stop() because it will always throw "error" because of the process.exit()
    await global.strapi.destroy()
    await DBClientFactory.create(config.client as string).destroy(config)
}
