const { DBNAME_PREFIX } = require("./consts")
const { copyFile, rm } = require("fs/promises")
const { join, parse } = require("path")

/** @param {import("knex/types").Knex.Config} uConfig */
function createConnection(uConfig, sConfig) {
    const parsed = parse(uConfig.connection.filename)
    uConfig.connection.filename = join(parsed.dir, DBNAME_PREFIX + parsed.base)
}

/** @param {import("knex/types").Knex.Config} dbConnection */
async function start(dbConnection) {
    // Copy sqlite and save it with testing name. It will overwrite if for some reason there is already a testing file
    await copyFile(String(dbConnection.connection.filename).replace(DBNAME_PREFIX, ""), dbConnection.connection.filename)
}

/** @param {import("knex/types").Knex.Config} dbConnection */
async function stop(dbConnection) {
    // Delete testing db
    await rm(dbConnection.connection.filename, { force: true, recursive: true })
}

module.exports = {
    createConnection,
    start,
    stop
}
