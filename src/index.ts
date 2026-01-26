import fs from "fs/promises"
import { compileStrapi, createStrapi } from "@strapi/core"

import dbSConnection from "@strapi/database/dist/connection"

import { DBClientFactory } from "./dbclient"



// ============================================
// 1. PATCH DATABASE TO USE cloned db
// ============================================
// Overwrite strapi create connection to access db data before the connection is made

const __old__ = dbSConnection.createConnection /* save the old create connection method (method created by strapi) */
// @ts-ignore
dbSConnection.createConnection = (uConfig: any, sConfig: any) => {
    DBClientFactory.create(uConfig.client).createConnection(uConfig, sConfig)
    return __old__(uConfig, sConfig)
}



// ============================================
// 2. STRAPI INSTANCE SETUP
// ============================================
// Functions to set up and tear down a Strapi instance used while testing

/**
 * Creates a clone of the defined database and starts Strapi (pretty mutch dev mode) using the cloned db.
 * 
 * Recommendation: Increase the framework timeout since starting strapi might take some time.
 */
export async function start() {
    // If strapi already defined leave
    if( global.strapi ) {
        return
    }

    // Pre-Compile strapi
    const precompile = await compileStrapi()
    // Before creating strapi instance, force the dist folder to be deleted
    if( precompile.distDir ) {
        await fs.rm(precompile.distDir, { force: true, recursive: true })
    }

    // re-compile and start strapi creation flow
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
    await DBClientFactory.create(config.client as string).start(config)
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
    // Stop strapi destroying it. Cannot .stop() because it will always throw "error" because of the process.exit()
    await global.strapi.destroy()
    await DBClientFactory.create(config.client as string).stop(config)
}
