const fs = require('fs');
const path = require('path');

const iconsDir = path.join(__dirname, 'miniprogram/images/icons');

const svgBase = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">`;

// 根据设计稿截图复刻搞怪女孩头像
const avatarSvg = `${svgBase}
  <!-- 浅灰紫背景 -->
  <circle cx="50" cy="50" r="50" fill="#E6E6EA"/>
  
  <!-- 后方长发 (深棕色) -->
  <path d="M20 50c-5 10-8 25 5 35 5 5 15 10 25 10s20-5 25-10c13-10 10-25 5-35-5-10-15-20-25-20s-20 10-30 20z" fill="#6A4B3A"/>
  
  <!-- 身体 (深色T恤) -->
  <path d="M25 95c0-15 10-25 25-25s25 10 25 25" fill="#34495E"/>
  
  <!-- 衣服上的白色对话框图案 -->
  <path d="M43 85c0-4 4-7 9-7s9 3 9 7-4 7-9 7l-3 3v-3c-4-1-6-4-6-7z" fill="#FFFFFF"/>
  <!-- 对话框里的文字乱码/点 -->
  <circle cx="48" cy="85" r="1" fill="#34495E"/>
  <circle cx="52" cy="85" r="1" fill="#34495E"/>
  <circle cx="56" cy="85" r="1" fill="#34495E"/>

  <!-- 脸部 (黄色皮肤) -->
  <rect x="35" y="35" width="30" height="35" rx="15" fill="#FDD835"/>
  
  <!-- 红色的络腮胡/下半脸 -->
  <path d="M35 55v5c0 8 7 15 15 15s15-7 15-15v-5H35z" fill="#F1828D"/>
  
  <!-- 搞怪的牙齿/嘴巴 -->
  <rect x="40" y="55" width="20" height="10" rx="4" fill="#FFFFFF"/>
  <!-- 牙缝线 -->
  <line x1="45" y1="55" x2="45" y2="65" stroke="#E0E0E0" stroke-width="1"/>
  <line x1="50" y1="55" x2="50" y2="65" stroke="#E0E0E0" stroke-width="1"/>
  <line x1="55" y1="55" x2="55" y2="65" stroke="#E0E0E0" stroke-width="1"/>
  <line x1="40" y1="60" x2="60" y2="60" stroke="#E0E0E0" stroke-width="1"/>
  <!-- 嘴巴红边 -->
  <rect x="40" y="55" width="20" height="10" rx="4" fill="none" stroke="#E74C3C" stroke-width="2"/>

  <!-- 前面的头发刘海 -->
  <path d="M30 35c0-15 10-25 20-25s20 10 20 25c0 5-5 5-5 5H35s-5 0-5-5z" fill="#6A4B3A"/>
  <!-- 刘海边缘的不规则齿状 -->
  <path d="M35 35l5 5 5-5 5 5 5-5 5 5" fill="none" stroke="#6A4B3A" stroke-width="3" stroke-linejoin="round"/>
  
  <!-- 头发上的高光 -->
  <path d="M45 15q5-2 10 0" fill="none" stroke="#8D6E5D" stroke-width="2" stroke-linecap="round"/>
  <path d="M30 60q-5 5 0 10" fill="none" stroke="#8D6E5D" stroke-width="2" stroke-linecap="round"/>
  <path d="M70 60q5 5 0 10" fill="none" stroke="#8D6E5D" stroke-width="2" stroke-linecap="round"/>
  
  <!-- 眼睛 (X 形状) -->
  <!-- 左眼 -->
  <line x1="38" y1="42" x2="46" y2="50" stroke="#333" stroke-width="2.5" stroke-linecap="round"/>
  <line x1="46" y1="42" x2="38" y2="50" stroke="#333" stroke-width="2.5" stroke-linecap="round"/>
  <!-- 右眼 -->
  <line x1="54" y1="42" x2="62" y2="50" stroke="#333" stroke-width="2.5" stroke-linecap="round"/>
  <line x1="62" y1="42" x2="54" y2="50" stroke="#333" stroke-width="2.5" stroke-linecap="round"/>
</svg>`;

fs.writeFileSync(path.join(iconsDir, 'default-avatar.svg'), avatarSvg);
console.log('Design original default-avatar.svg generated successfully.');