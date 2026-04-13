const fs = require('fs');
const path = require('path');

const iconsDir = path.join(__dirname, 'miniprogram/images/icons');

const svgBase = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">`;

// 生成一个露出额头、更有立体感的时尚男生头像
const avatarSvg = `${svgBase}
  <!-- 清新薄荷绿背景 -->
  <circle cx="50" cy="50" r="50" fill="#E0F7FA"/>
  
  <!-- 身体 (深色夹克/西装) -->
  <path d="M22 95c0-25 10-35 28-35s28 10 28 35" fill="#2C3E50"/>
  <!-- 内搭白T -->
  <path d="M40 60l10 15 10-15z" fill="#FFFFFF"/>
  
  <!-- 脖子 -->
  <path d="M42 50v15h16V50z" fill="#FFE0C2"/>

  <!-- 脸部轮廓 (立体瓜子脸) -->
  <path d="M34 40c0 20 4 28 16 28s16-8 16-28c0-10-5-15-16-15s-16 5-16 15z" fill="#FFE0C2"/>
  
  <!-- 耳朵 -->
  <path d="M34 42c-3 0-4 4-2 8" fill="#FFE0C2" stroke="#E6C8AB" stroke-width="1.5"/>
  <path d="M66 42c3 0 4 4 2 8" fill="#FFE0C2" stroke="#E6C8AB" stroke-width="1.5"/>
  
  <!-- 帅气发型 (露额头的三七分侧背头) -->
  <!-- 两侧修剪较短的头发 -->
  <path d="M31 35c-2 5-1 15 4 15v-10c0-10 5-15 15-15s15 5 15 15v10c5 0 6-10 4-15-2-8-10-15-19-15s-17 7-19 15z" fill="#212121"/>
  <!-- 顶部向上/向后梳理的蓬松发束 -->
  <path d="M35 30c0-10 5-18 10-20 5 8 2 15 0 20z" fill="#3E2723"/>
  <path d="M42 28c0-15 8-22 15-20-2 10-8 15-10 20z" fill="#3E2723"/>
  <path d="M52 28c3-10 10-15 15-10-5 8-10 12-10 20z" fill="#3E2723"/>
  <!-- 垂下的一丝碎刘海增加苏感 -->
  <path d="M45 28c-2 5-5 10-2 12-2-5 0-10 2-12z" fill="#3E2723"/>

  <!-- 眉毛 (英挺剑眉) -->
  <path d="M38 38l6-1M62 38l-6-1" fill="none" stroke="#212121" stroke-width="2.5" stroke-linecap="round"/>
  
  <!-- 眼睛 (深邃自信) -->
  <path d="M39 44q3-2 6 0" fill="none" stroke="#2C3E50" stroke-width="2" stroke-linecap="round"/>
  <path d="M61 44q-3-2-6 0" fill="none" stroke="#2C3E50" stroke-width="2" stroke-linecap="round"/>
  <!-- 眼珠 -->
  <circle cx="42" cy="45" r="1.5" fill="#212121"/>
  <circle cx="58" cy="45" r="1.5" fill="#212121"/>
  
  <!-- 鼻子 (立体鼻影) -->
  <path d="M50 42v8l2 1" fill="none" stroke="#D1BFA8" stroke-width="1.5" stroke-linecap="round"/>
  
  <!-- 嘴巴 (自信微笑) -->
  <path d="M45 54c3 2 7 2 10 0" fill="none" stroke="#A07A65" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

fs.writeFileSync(path.join(iconsDir, 'default-avatar.svg'), avatarSvg);
console.log('Cool boy default-avatar.svg generated successfully.');