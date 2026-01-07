const dbSConnection = require("@strapi/database/dist/connection")
const fs = require("fs/promises")

class DBClient {
    /** @type {string} */
    client

    /** @param {string} client Knex Client saved inside Strapi db config */
    constructor(client) {
        this.client = client
    }

    /**
     * Middleman to change the original database settings into the testing ones, so strapi is aware of the database being created in the future.
     * @param {import("knex/types").Knex.Config} uConfig
     * @returns {void}
     */
    createConnection(uConfig, sConfig) {
        switch( this.client ) {
            case "mysql": return require("./mysql").createConnection(uConfig, sConfig)
            case "sqlite": return require("./sqlite").createConnection(uConfig, sConfig)
            default: console.warn("Unknown db client is being used, executing no database changes"); break
        }
    }

    /**
     * Executed before strapi is loaded and started.
     * 
     * Creates a testing database being a clone of the original.
     * @param {import("knex/types").Knex.Config} dbConnection
     * @returns {Promise<void>}
     */
    async start(dbConnection) {
        switch( this.client ) {
            case "mysql": return require("./mysql").start(dbConnection)
            case "sqlite": return require("./sqlite").start(dbConnection)
        }
    }

    /**
     * Executed after strapi is destroyed. Deletes the testing database.
     * 
     * Since its sqlite it will just delete the `.db` file.
     * @param {import("knex/types").Knex.Config} dbConnection
     * @returns {Promise<void>}
     */
    async stop(dbConnection) {
        switch( this.client ) {
            case "mysql": return require("./mysql").stop(dbConnection)
            case "sqlite": return require("./sqlite").stop(dbConnection)
        }
    }
}

// ============================================
// 1. TEST ENVIRONMENT SETUP
// ============================================
// Configure Jest timeout and set required environment variables for testing

if (typeof jest !== 'undefined' && typeof jest.setTimeout === 'function') {
    jest.setTimeout(30000);
}



// ============================================
// 2. PATCH DATABASE TO USE cloned db
// ============================================
// Overwrite strapi create connection to access db data before the connection is made

const __old__ = dbSConnection.createConnection /* save the old create connection method (method created by strapi) */
/** @param {import("knex/types").Knex.Config} uConfig */
dbSConnection.createConnection = (uConfig, sConfig) => {
    new DBClient(uConfig.client).createConnection(uConfig, sConfig)
    return __old__(uConfig, sConfig)
}



// ============================================
// 3. STRAPI INSTANCE SETUP
// ============================================
// Functions to set up and tear down a Strapi instance used while testing

async function start() {
    const core = require("@strapi/core")

    // If strapi already defined leave
    if( global.strapi ) {
        return
    }

    // Compile strapi
    let precompile = await core.compileStrapi()
    // Before creating strapi instance, force the dist folder to be deleted
    if( precompile.distDir ) {
        await fs.rm(precompile.distDir, { force: true, recursive: true })
    }

    // re-compile and start strapi creation flow
    global.strapi = core.createStrapi(await core.compileStrapi())

    // Turn off startup log
    global.strapi.config.set("server.logger.startup.enabled", false)
    global.strapi.config.set("server.logger.updates.enabled", false)
    // Set logger to only log errors (not working)
    global.strapi.config.set("server.logger.config.level", "error")
    // Turn off crons in test scenario
    global.strapi.config.set("server.cron.enabled", false)

    // Direct access to db connection data (access has to be here because the .destroy will destroy aswell this data)
    const dbConnection = global.strapi.db.config.connection
    await new DBClient(dbConnection.client).start(dbConnection)
    await global.strapi.start()
}

async function stop() {
    if( !global.strapi ) {
        return
    }

    // Direct access to db connection data (access has to be here because the .destroy will destroy aswell this data)
    const dbConnection = global.strapi.db.config.connection
    // Stop strapi destroying it. Cannot .stop() because it will always throw "error" because of the process.exit()
    await global.strapi.destroy()
    await new DBClient(dbConnection.client).stop(dbConnection)
}

module.exports = {
    start,
    stop,
}
