const fs = require('fs');
const path = require('path');

const iconsDir = path.join(__dirname, 'miniprogram/images/icons');

const svgBase = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`;

const icons = {
  'arrow-right.svg': `${svgBase} stroke="#CCC"><polyline points="9 18 15 12 9 6"></polyline></svg>`
};

for (const [name, content] of Object.entries(icons)) {
  fs.writeFileSync(path.join(iconsDir, name), content);
}
console.log('arrow-right.svg generated successfully.');