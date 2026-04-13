const fs = require('fs');
const path = require('path');

const iconsDir = path.join(__dirname, 'miniprogram/images/icons');

const svgBase = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">`;

// 生成一个帅气、清爽短发(类似杨洋三七分/碎发)的男生头像
const avatarSvg = `${svgBase}
  <!-- 清新薄荷绿背景 -->
  <circle cx="50" cy="50" r="50" fill="#E0F7FA"/>
  
  <!-- 身体 (白色T恤，清爽干净) -->
  <path d="M22 95c0-25 10-35 28-35s28 10 28 35" fill="#FFFFFF" stroke="#2C3E50" stroke-width="2.5" stroke-linecap="round"/>
  
  <!-- 脖子 -->
  <path d="M42 55v12h16V55z" fill="#FFE0C2" stroke="#2C3E50" stroke-width="2.5"/>
  <path d="M42 62c4 3 12 3 16 0" fill="none" stroke="#E6C8AB" stroke-width="1.5"/>

  <!-- 脸部轮廓 (棱角分明一点的瓜子脸) -->
  <path d="M34 45c0 15 4 22 16 22s16-7 16-22c0-10-5-20-16-20s-16 10-16 20z" fill="#FFE0C2" stroke="#2C3E50" stroke-width="2.5"/>
  
  <!-- 帅气三七分/碎发发型 (深棕色) -->
  <!-- 后脑勺基础轮廓 -->
  <path d="M31 38c-3-8-1-20 12-25 15-5 28 0 31 15 2 10-1 18-3 20" fill="#3E2723" stroke="#2C3E50" stroke-width="2.5" stroke-linejoin="round"/>
  <!-- 刘海：三七分，有层次感的碎发 -->
  <!-- 左边碎发 -->
  <path d="M34 25c-5 10-3 20 2 22-2-8 2-15 8-20-8 0-10-2-10-2z" fill="#3E2723" stroke="#2C3E50" stroke-width="2"/>
  <path d="M38 22c-2 10 0 18 5 20-2-8 3-12 7-15-6-2-12-5-12-5z" fill="#3E2723" stroke="#2C3E50" stroke-width="2"/>
  <!-- 右边碎发 -->
  <path d="M50 18c8 5 15 15 18 25-5-10-12-15-18-18 0 0 0-7 0-7z" fill="#3E2723" stroke="#2C3E50" stroke-width="2"/>
  <path d="M60 25c5 8 7 15 6 22-3-8-7-12-12-15 3-2 6-7 6-7z" fill="#3E2723" stroke="#2C3E50" stroke-width="2"/>
  <!-- 头顶发丝纹理 -->
  <path d="M45 15c2-2 5-2 8 0M38 18c3-2 6-1 8 1" fill="none" stroke="#2C3E50" stroke-width="1.5" stroke-linecap="round"/>
  
  <!-- 眉毛 (剑眉，增加英气) -->
  <path d="M38 41l6-2M62 41l-6-2" fill="none" stroke="#3E2723" stroke-width="2" stroke-linecap="round"/>
  
  <!-- 眼睛 (深邃一点) -->
  <path d="M40 45q2-1 4 0" fill="none" stroke="#2C3E50" stroke-width="2" stroke-linecap="round"/>
  <path d="M60 45q-2-1-4 0" fill="none" stroke="#2C3E50" stroke-width="2" stroke-linecap="round"/>
  <circle cx="42" cy="46" r="1.5" fill="#2C3E50"/>
  <circle cx="58" cy="46" r="1.5" fill="#2C3E50"/>
  
  <!-- 鼻子 (挺拔的鼻梁示意) -->
  <path d="M50 46v5l1 1" fill="none" stroke="#D1BFA8" stroke-width="1.5" stroke-linecap="round"/>
  
  <!-- 嘴巴 (微微一笑，自信感) -->
  <path d="M46 56c2 1 6 1 8 0" fill="none" stroke="#2C3E50" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

fs.writeFileSync(path.join(iconsDir, 'default-avatar.svg'), avatarSvg);
console.log('Handsome default-avatar.svg generated successfully.');