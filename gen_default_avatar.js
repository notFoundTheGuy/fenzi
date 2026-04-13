const fs = require('fs');
const path = require('path');

const iconsDir = path.join(__dirname, 'miniprogram/images/icons');

const svgBase = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">`;

// 生成一个扁平化、现代感强一点的默认用户头像 (圆角底色+半身人像)
const avatarSvg = `${svgBase}
  <circle cx="50" cy="50" r="50" fill="#E8F0FE"/>
  <circle cx="50" cy="40" r="18" fill="#A0CFFF"/>
  <path d="M50 64c-16 0-28 10-32 24 6 7 15 12 25 12h14c10 0 19-5 25-12-4-14-16-24-32-24z" fill="#A0CFFF"/>
</svg>`;

fs.writeFileSync(path.join(iconsDir, 'default-avatar.svg'), avatarSvg);
console.log('default-avatar.svg generated successfully.');