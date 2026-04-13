const fs = require('fs');
const path = require('path');

const iconsDir = path.join(__dirname, 'miniprogram/images/icons');

const svgBase = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">`;

// 生成一个最简单、最基础的通用灰色默认头像 (类似微信默认)
const avatarSvg = `${svgBase}
  <!-- 极简浅灰背景 -->
  <circle cx="50" cy="50" r="50" fill="#F0F2F5"/>
  
  <!-- 极简人像剪影 (深灰色) -->
  <path d="M50 48c-9.9 0-18-8.1-18-18S40.1 12 50 12s18 8.1 18 18-8.1 18-18 18zM76.9 88c-1.3-15.3-12.7-27.4-26.9-27.4-14.2 0-25.6 12.1-26.9 27.4H76.9z" fill="#C0C4CC"/>
</svg>`;

fs.writeFileSync(path.join(iconsDir, 'default-avatar.svg'), avatarSvg);
console.log('Simple default-avatar.svg generated successfully.');