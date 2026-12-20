'use strict';
const fs = require('node:fs');
process.chdir(__dirname);
const read = name => fs.readFileSync('src/' + name, 'utf8');
const client = [
  read('samples.js') + read('logic.js'),
  read('kinds.js'),
  'const visionLabels=' + read('tags.json') + ';',
  read('recognition.js'),
  read('social.js'),
  read('recovery.js'),
  read('mobile.js'),
  read('cloud.js')
].join('\n');
const server = ['wardrobe.cjs', 'kinds.js', 'community.cjs'].map(read).join('\n');
for (const [file, data] of [['web/drape.js', client], ['web/api/wardrobe.js', server]]) {
  if (process.argv.includes('--check')) {
    if (fs.readFileSync(file, 'utf8') !== data) throw Error('Rebuild ' + file + ' with node build.cjs');
    console.log('Verified ' + file);
  } else {
    fs.writeFileSync(file, data);
  }
}
