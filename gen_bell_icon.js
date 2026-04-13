const fs = require('fs');
const path = require('path');

const iconsDir = path.join(__dirname, 'miniprogram/images/icons');

const svgBase = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`;

const icons = {
  'bell-orange.svg': `${svgBase} stroke="#E6A23C"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>`
};

for (const [name, content] of Object.entries(icons)) {
  fs.writeFileSync(path.join(iconsDir, name), content);
}
console.log('bell-orange.svg generated successfully.');