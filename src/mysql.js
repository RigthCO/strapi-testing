const { DBNAME_PREFIX, TMP_FOLDER, TMP_DB } = require("./consts")
const exec = require('util').promisify(require('child_process').exec)
const { mkdtemp, rm } = require("fs/promises")
const { tmpdir } = require("os")
const { join } = require("path")

/** @param {import("knex/types").Knex.Config} uConfig */
function createConnection(uConfig, sConfig) {
    uConfig.connection.database = DBNAME_PREFIX + uConfig.connection.database
}

/** @param {import("knex/types").Knex.Config} dbConnection */
async function start(dbConnection) {
    // String with the login into the mysql instance
    const usrpwd = `-u ${dbConnection.connection.user} --password=${dbConnection.connection.password}`

    // Creates testing db. Executes it inside a try because it can happen the case that a previous runs of the tests fully crashed and the stop() didnt execute to delete the db
    try {
        await exec(`mysqladmin ${usrpwd} drop ${dbConnection.connection.database} -f`) /* Deletes possible still existing testing db */
    } catch(e) {}
    try {
        await exec(`mysqladmin ${usrpwd} create ${dbConnection.connection.database}`) /* Creates testing db */
    } catch(e) {}

    // Creates temporary folder
    const tmp = await mkdtemp(join(tmpdir(), TMP_FOLDER))
    // Dumps original db (without the prefix) into a temporarty .sql file
    await exec(`mysqldump ${usrpwd} ${String(dbConnection.connection.database).replace(DBNAME_PREFIX, "")} > ${tmp}\\${TMP_DB}`)
    
    // Loads dump into testing db
    await exec(`mysql ${usrpwd} ${dbConnection.connection.database} < ${tmp}\\${TMP_DB}`)

    // Remove tmp folder from the system
    await rm(tmp, { force: true, recursive: true })
}

/** @param {import("knex/types").Knex.Config} dbConnection */
async function stop(dbConnection) {
    const usrpwd = `-u ${dbConnection.connection.user} --password=${dbConnection.connection.password}`
    // Drop testing db
    await exec(`mysqladmin ${usrpwd} drop ${dbConnection.connection.database} -f`)
}

module.exports = {
    createConnection,
    start,
    stop,
}
