#!/usr/bin/env node
// Explicit private paired Coach + local body tracking; server credentials stay in Python.
const { main } = require("./start-analysis.cjs");
main({ coach: true }).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
