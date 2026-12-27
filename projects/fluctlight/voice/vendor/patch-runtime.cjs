// Apply the two WASM-only adjustments to Transformers.js 3.8.1 after vendoring.
const fs = require('node:fs');
const path = require('node:path');
const file = path.join(__dirname, 'transformers.min.js');
let source = fs.readFileSync(file, 'utf8');
const replacements = [
  ['d="undefined"!=typeof navigator&&"gpu"in navigator,u=', 'd=!1,u='],
  ['null===n&&console.warn("Unable to determine content-length from response headers. Will expand buffer when needed.");', ''],
];
for (const [before, after] of replacements) {
  if (source.split(before).length !== 2) throw new Error('Unexpected Transformers.js version');
  source = source.replace(before, after);
}
fs.writeFileSync(file, source);
