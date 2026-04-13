const fs = require('fs');
const path = require('path');

const iconsDir = path.join(__dirname, 'miniprogram/images/icons');

const svgBase = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">`;

// 生成一个手绘卡通风格的默认用户头像
const avatarSvg = `${svgBase}
  <!-- 柔和的浅黄色背景 -->
  <circle cx="50" cy="50" r="50" fill="#FFEAA7"/>
  
  <!-- 身体 (蓝色连帽衫) -->
  <path d="M20 90c0-20 10-30 30-30s30 10 30 30" fill="#409EFF" stroke="#2c3e50" stroke-width="3" stroke-linecap="round"/>
  
  <!-- 脸部轮廓 -->
  <path d="M35 50c0 15 5 20 15 20s15-5 15-20c0-10-5-25-15-25s-15 15-15 25z" fill="#FFDCB6" stroke="#2c3e50" stroke-width="3"/>
  
  <!-- 头发 (凌乱手绘风) -->
  <path d="M30 35c-5-5-2-15 10-20 10-5 25 0 30 10 5 10 2 20-5 25-5-5-10-10-20-10-5 0-10 5-15-5z" fill="#2C3E50"/>
  <path d="M30 35c-5-5-2-15 10-20 10-5 25 0 30 10 5 10 2 20-5 25-5-5-10-10-20-10-5 0-10 5-15-5z" fill="none" stroke="#2c3e50" stroke-width="3" stroke-linejoin="round"/>
  
  <!-- 眼睛 (豆豆眼) -->
  <circle cx="43" cy="45" r="2.5" fill="#2C3E50"/>
  <circle cx="57" cy="45" r="2.5" fill="#2C3E50"/>
  
  <!-- 腮红 -->
  <ellipse cx="38" cy="52" rx="4" ry="2" fill="#FF7675" opacity="0.5"/>
  <ellipse cx="62" cy="52" rx="4" ry="2" fill="#FF7675" opacity="0.5"/>
  
  <!-- 嘴巴 (开心的笑) -->
  <path d="M45 55c2 4 8 4 10 0" fill="none" stroke="#2c3e50" stroke-width="3" stroke-linecap="round"/>
</svg>`;

fs.writeFileSync(path.join(iconsDir, 'default-avatar.svg'), avatarSvg);
console.log('Cartoon default-avatar.svg generated successfully.');