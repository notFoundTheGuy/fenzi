const fs = require('fs');
const path = require('path');

const iconsDir = path.join(__dirname, 'miniprogram/images/icons');

const svgBase = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`;

const icons = {
  'arrow-down.svg': `${svgBase} stroke="#999"><polyline points="6 9 12 15 18 9"></polyline></svg>`
};

for (const [name, content] of Object.entries(icons)) {
  fs.writeFileSync(path.join(iconsDir, name), content);
}
console.log('Arrow icon generated successfully.');