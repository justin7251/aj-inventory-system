// Karma 6 and its rimraf dependency still use glob 7's callback and sync APIs.
const { glob, globSync, hasMagic } = require('glob');
const { statSync } = require('node:fs');
const { resolve } = require('node:path');

const optionsFor = options => ({
  ...options,
  windowsPathsNoEscape: process.platform === 'win32',
});

function match(pattern, options, callback) {
  glob(pattern, optionsFor(options)).then(files => callback(null, files), callback);
}

match.hasMagic = pattern => hasMagic(pattern, optionsFor({ magicalBraces: true }));
match.sync = (pattern, options) => globSync(pattern, optionsFor(options));

// Karma's file list reads both properties immediately after construction.
match.Glob = class {
  constructor(pattern, options) {
    this.found = match.sync(pattern, options).map(file => file.replaceAll('\\', '/')).sort();
    this.statCache = Object.create(null);
    for (const file of this.found) {
      this.statCache[file] = statSync(resolve(options.cwd, file));
    }
  }
};

module.exports = match;
