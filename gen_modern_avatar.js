const fs = require('fs');
const path = require('path');

const iconsDir = path.join(__dirname, 'miniprogram/images/icons');

const svgBase = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">`;

// 生成一个带有渐变光影、精致且不浮夸的现代化默认头像
const avatarSvg = `${svgBase}
  <defs>
    <!-- 背景渐变 -->
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#E2EAF4" />
      <stop offset="100%" stop-color="#C9D6E8" />
    </linearGradient>
    <!-- 人物身体渐变 -->
    <linearGradient id="bodyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#9EADC4" />
      <stop offset="100%" stop-color="#7B8DAA" />
    </linearGradient>
    <!-- 人物头部渐变 -->
    <linearGradient id="headGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#A9B8D0" />
      <stop offset="100%" stop-color="#8C9EB9" />
    </linearGradient>
  </defs>

  <!-- 柔和质感背景 -->
  <circle cx="50" cy="50" r="50" fill="url(#bgGrad)"/>
  
  <!-- 投影增加立体感 -->
  <path d="M50 48c-9.9 0-18-8.1-18-18S40.1 12 50 12s18 8.1 18 18-8.1 18-18 18zM76.9 88c-1.3-15.3-12.7-27.4-26.9-27.4-14.2 0-25.6 12.1-26.9 27.4H76.9z" fill="#000000" opacity="0.06" transform="translate(0, 3)"/>
  
  <!-- 精致的人像轮廓 -->
  <!-- 头部 -->
  <circle cx="50" cy="30" r="18" fill="url(#headGrad)"/>
  <!-- 身体 -->
  <path d="M76.9 88c-1.3-15.3-12.7-27.4-26.9-27.4-14.2 0-25.6 12.1-26.9 27.4H76.9z" fill="url(#bodyGrad)"/>
</svg>`;

fs.writeFileSync(path.join(iconsDir, 'default-avatar.svg'), avatarSvg);
console.log('Modern elegant default-avatar.svg generated successfully.');