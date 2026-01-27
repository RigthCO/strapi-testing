# Strapi v5 Testing Setup

A package for [Strapi v5](https://github.com/strapi/strapi) that automates the setup of a Strapi instance connected to a testing database being a clone of the original. Making sure that you never lose data from it.

## How it works

The package export two functions. The `start()` should be called before all your tests and `stop()` should be after all.

It uses the data collected by Strapi about your database (the original) and changes it before Strapi itself even knows about it, making the testing database being the one to be created (cloned from the original) and connected to.

### start()

Here is where the clone of the original database happens and after that the start of the Strapi instance itself.
- If using SQLite as the database the function will get your original `.db` file and clone it on the same folder, that cloned file will be the one used in the testing.
- If using MySQL the function (executing cmd commands just like you would do in your console) will also clone the original database and use the cloned for the testing.
- No support to other type of databases

With the start of the Strapi you have access to the `strapi` variable itself just like when programming inside Strapi itself.

### stop()

After all tests this function must be called to **destroy** the Strapi instance and delete the cloned database.

## Compatibility

This package will only work on Strapis with a version [^5.12.2](https://github.com/strapi/strapi/releases/tag/v5.12.2).
This happens because it was only there that the [rollup was refactored](https://github.com/strapi/strapi/commit/4bd7b4e8f5) by **alexandrebodin** allowing to intercept the `createConnection` function and change the database settings before the connection to it was made.
