const luckydayData = require('../../utils/luckyday-data');

const KANGXI_STROKES = {
  '一': 1, '二': 2, '三': 3, '四': 5, '五': 4, '六': 6, '七': 2, '八': 2, '九': 2, '十': 2,
  '王': 4, '李': 7, '张': 11, '刘': 15, '陈': 16, '杨': 13, '赵': 14, '黄': 12, '周': 8, '吴': 7,
  '徐': 10, '孙': 10, '胡': 11, '朱': 6, '高': 10, '林': 8, '何': 7, '郭': 15, '马': 10, '罗': 20,
  '梁': 11, '宋': 7, '郑': 19, '谢': 17, '韩': 17, '唐': 10, '冯': 12, '于': 3, '董': 15, '萧': 18,
  '程': 12, '曹': 11, '袁': 10, '邓': 19, '许': 11, '傅': 12, '沈': 8, '曾': 12, '彭': 12, '吕': 7,
  '苏': 22, '卢': 16, '蒋': 17, '蔡': 17, '贾': 13, '丁': 2, '魏': 18, '薛': 19, '叶': 15, '阎': 16,
  '余': 7, '潘': 16, '杜': 7, '戴': 18, '夏': 10, '钟': 17, '汪': 8, '田': 5, '任': 6, '姜': 9,
  '范': 15, '方': 4, '石': 5, '姚': 9, '谭': 19, '廖': 14, '邹': 17, '熊': 14, '金': 8, '陆': 16,
  '郝': 14, '孔': 4, '白': 5, '崔': 11, '康': 11, '毛': 4, '邱': 12, '秦': 10, '江': 7, '史': 5,
  '顾': 21, '侯': 9, '邵': 12, '孟': 8, '龙': 16, '万': 15, '段': 9, '雷': 13, '钱': 16, '汤': 13,
  '明': 8, '文': 4, '华': 14, '志': 7, '国': 11, '建': 9, '军': 9, '伟': 11, '强': 12, '磊': 15,
  '洋': 10, '勇': 9, '艳': 24, '杰': 12, '娟': 10, '涛': 18, '超': 12, '秀': 7, '霞': 17,
  '平': 5, '刚': 10, '桂': 10, '英': 11, '慧': 15, '敏': 11, '静': 16, '丽': 19, '洁': 16, '燕': 16,
  '玲': 10, '婷': 12, '雪': 11, '琳': 13, '佳': 8, '宇': 6, '浩': 11, '鑫': 24, '博': 12, '思': 9,
  '雅': 12, '欣': 8, '瑞': 14, '天': 4, '龙': 16, '飞': 9, '云': 12, '海': 11, '山': 3, '峰': 10,
  '辉': 15, '亮': 9, '鹏': 19, '阳': 17, '旭': 6, '晨': 11, '睿': 14, '泽': 17, '昊': 8, '铭': 14,
  '子': 3, '俊': 9, '毅': 15, '轩': 10, '萱': 15, '涵': 12, '悦': 11, '瑶': 15, '颖': 16, '璐': 18
};

const LINGDONG_JI = {
  1: { luck: '吉', desc: '宇宙起源，万事开泰', wuxing: '木' },
  2: { luck: '凶', desc: '动摇不安，一荣一枯', wuxing: '木' },
  3: { luck: '吉', desc: '进取如意，智谋优秀', wuxing: '火' },
  4: { luck: '凶', desc: '万事休止，凶险破败', wuxing: '火' },
  5: { luck: '吉', desc: '福禄长寿，富贵荣华', wuxing: '土' },
  6: { luck: '吉', desc: '安稳余庆，吉人天相', wuxing: '土' },
  7: { luck: '吉', desc: '刚毅果断，精力旺盛', wuxing: '金' },
  8: { luck: '吉', desc: '意志坚刚，八卦调和', wuxing: '金' },
  9: { luck: '凶', desc: '兴尽凶始，穷困逆境', wuxing: '水' },
  10: { luck: '凶', desc: '万事终局，晦暗无光', wuxing: '水' },
  11: { luck: '吉', desc: '旱苗逢雨，稳健吉顺', wuxing: '木' },
  12: { luck: '凶', desc: '薄弱无力，谋事难成', wuxing: '木' },
  13: { luck: '吉', desc: '智略超群，春日牡丹', wuxing: '火' },
  14: { luck: '凶', desc: '忍得苦难，浮沉不定', wuxing: '火' },
  15: { luck: '吉', desc: '福寿圆满，富贵荣誉', wuxing: '土' },
  16: { luck: '吉', desc: '贵人相助，成就大业', wuxing: '土' },
  17: { luck: '半吉', desc: '刚柔相济，突破万难', wuxing: '金' },
  18: { luck: '吉', desc: '有志竟成，铁石之心', wuxing: '金' },
  19: { luck: '凶', desc: '遮云蔽月，多灾多难', wuxing: '水' },
  20: { luck: '凶', desc: '非业破运，灾难重重', wuxing: '水' },
  21: { luck: '吉', desc: '明月光照，独立权威', wuxing: '木' },
  22: { luck: '凶', desc: '秋草逢霜，怀才不遇', wuxing: '木' },
  23: { luck: '吉', desc: '旭日东升，壮丽壮观', wuxing: '火' },
  24: { luck: '吉', desc: '家门余庆，金钱丰盈', wuxing: '火' },
  25: { luck: '吉', desc: '资性英敏，才略兼备', wuxing: '土' },
  26: { luck: '半吉', desc: '变怪奇异，英雄豪杰', wuxing: '土' },
  27: { luck: '凶', desc: '欲望无止，中途而废', wuxing: '金' },
  28: { luck: '凶', desc: '自豪生离，浮沉不定', wuxing: '金' },
  29: { luck: '吉', desc: '智谋兼备，欲望难足', wuxing: '水' },
  30: { luck: '半吉', desc: '浮沉不定，绝处逢生', wuxing: '水' },
  31: { luck: '吉', desc: '智勇得志，大业成就', wuxing: '木' },
  32: { luck: '吉', desc: '宝马金鞍，侥幸多望', wuxing: '木' },
  33: { luck: '吉', desc: '旭日升天，家门隆昌', wuxing: '火' },
  34: { luck: '凶', desc: '破家之身，见识短小', wuxing: '火' },
  35: { luck: '吉', desc: '温良和顺，智达通畅', wuxing: '土' },
  36: { luck: '半吉', desc: '波澜壮阔，侠义之气', wuxing: '土' },
  37: { luck: '吉', desc: '权威显达，吉人天相', wuxing: '金' },
  38: { luck: '半吉', desc: '磨铁成针，意志薄弱', wuxing: '金' },
  39: { luck: '吉', desc: '富贵荣华，福寿绵长', wuxing: '水' },
  40: { luck: '半吉', desc: '退安享福，谨慎无忧', wuxing: '水' }
};

function getStroke(ch) {
  if (KANGXI_STROKES[ch]) return KANGXI_STROKES[ch];
  return (ch.charCodeAt(0) % 20) + 1;
}

function computeWuge(surname, nameChars) {
  const surnameStrokes = surname.split('').map(getStroke);
  const nameStrokes = nameChars.split('').map(getStroke);
  const surnameSum = surnameStrokes.reduce((a, b) => a + b, 0);
  const nameSum = nameStrokes.reduce((a, b) => a + b, 0);
  let tianGe, renGe, diGe, zongGe, waiGe;
  if (surnameStrokes.length === 1) { tianGe = surnameStrokes[0] + 1; } else { tianGe = surnameSum; }
  if (nameStrokes.length === 1) { diGe = nameStrokes[0] + 1; } else { diGe = nameSum; }
  renGe = surnameStrokes[surnameStrokes.length - 1] + nameStrokes[0];
  zongGe = surnameSum + nameSum;
  if (surnameStrokes.length === 1 && nameStrokes.length === 1) { waiGe = 2; }
  else if (surnameStrokes.length === 1) { waiGe = nameStrokes[nameStrokes.length - 1] + 1; }
  else if (nameStrokes.length === 1) { waiGe = surnameStrokes[0] + 1; }
  else { waiGe = surnameStrokes[0] + nameStrokes[nameStrokes.length - 1]; }
  function getLingdong(num) {
    const n = num % 80 || 80;
    return LINGDONG_JI[n] || { luck: '半吉', desc: '数理待考', wuxing: '土' };
  }
  return {
    tianGe: { num: tianGe, ...getLingdong(tianGe) },
    renGe: { num: renGe, ...getLingdong(renGe) },
    diGe: { num: diGe, ...getLingdong(diGe) },
    zongGe: { num: zongGe, ...getLingdong(zongGe) },
    waiGe: { num: waiGe, ...getLingdong(waiGe) }
  };
}

function getConstellation(month, day) {
  const dates = [
    { name: '摩羯座', end: [1, 19] }, { name: '水瓶座', end: [2, 18] },
    { name: '双鱼座', end: [3, 20] }, { name: '白羊座', end: [4, 19] },
    { name: '金牛座', end: [5, 20] }, { name: '双子座', end: [6, 21] },
    { name: '巨蟹座', end: [7, 22] }, { name: '狮子座', end: [8, 22] },
    { name: '处女座', end: [9, 22] }, { name: '天秤座', end: [10, 23] },
    { name: '天蝎座', end: [11, 22] }, { name: '射手座', end: [12, 21] },
    { name: '摩羯座', end: [12, 31] }
  ];
  for (const item of dates) {
    if (month < item.end[0] || (month === item.end[0] && day <= item.end[1])) return item.name;
  }
  return '摩羯座';
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

const CONSTELLATION_DATA = {
  '白羊座': { date: '3.21-4.19', element: '火', ruler: '火星', trait: '热情冲动，勇往直前', today: '活力充沛，适合开拓新事物，注意控制情绪', love: '★★★★☆', career: '★★★★★', wealth: '★★★☆☆', health: '★★★★☆', luckyColor: '红色', luckyNum: '9', bestSign: '狮子座' },
  '金牛座': { date: '4.20-5.20', element: '土', ruler: '金星', trait: '稳重务实，追求安稳', today: '财运平稳，适合处理理财事务，注意饮食健康', love: '★★★☆☆', career: '★★★★☆', wealth: '★★★★☆', health: '★★★☆☆', luckyColor: '绿色', luckyNum: '6', bestSign: '处女座' },
  '双子座': { date: '5.21-6.21', element: '风', ruler: '水星', trait: '机智灵活，善于沟通', today: '社交运旺，适合沟通交流，注意专注力', love: '★★★★☆', career: '★★★☆☆', wealth: '★★★☆☆', health: '★★★★☆', luckyColor: '黄色', luckyNum: '5', bestSign: '天秤座' },
  '巨蟹座': { date: '6.22-7.22', element: '水', ruler: '月亮', trait: '温柔体贴，重视家庭', today: '家庭运佳，适合居家活动，注意情绪管理', love: '★★★★★', career: '★★★☆☆', wealth: '★★★☆☆', health: '★★★☆☆', luckyColor: '银色', luckyNum: '2', bestSign: '天蝎座' },
  '狮子座': { date: '7.23-8.22', element: '火', ruler: '太阳', trait: '自信大方，领导力强', today: '贵人运旺，适合展示才华，注意谦逊', love: '★★★★☆', career: '★★★★★', wealth: '★★★★☆', health: '★★★★☆', luckyColor: '金色', luckyNum: '1', bestSign: '射手座' },
  '处女座': { date: '8.23-9.22', element: '土', ruler: '水星', trait: '细致严谨，追求完美', today: '适合整理规划，注意放松心情', love: '★★★☆☆', career: '★★★★☆', wealth: '★★★☆☆', health: '★★★☆☆', luckyColor: '灰色', luckyNum: '7', bestSign: '金牛座' },
  '天秤座': { date: '9.23-10.23', element: '风', ruler: '金星', trait: '优雅和谐，善于平衡', today: '人际关系佳，适合合作，注意果断决策', love: '★★★★★', career: '★★★★☆', wealth: '★★★☆☆', health: '★★★★☆', luckyColor: '粉色', luckyNum: '3', bestSign: '双子座' },
  '天蝎座': { date: '10.24-11.22', element: '水', ruler: '冥王星', trait: '深沉敏锐，意志坚定', today: '洞察力强，适合深度思考，注意信任他人', love: '★★★★☆', career: '★★★★☆', wealth: '★★★★☆', health: '★★★☆☆', luckyColor: '暗红', luckyNum: '0', bestSign: '巨蟹座' },
  '射手座': { date: '11.23-12.21', element: '火', ruler: '木星', trait: '乐观开朗，热爱自由', today: '适合出行学习，注意脚踏实地', love: '★★★☆☆', career: '★★★☆☆', wealth: '★★★☆☆', health: '★★★★☆', luckyColor: '紫色', luckyNum: '4', bestSign: '白羊座' },
  '摩羯座': { date: '12.22-1.19', element: '土', ruler: '土星', trait: '踏实勤奋，目标明确', today: '事业运佳，适合长远规划，注意劳逸结合', love: '★★★☆☆', career: '★★★★★', wealth: '★★★★☆', health: '★★★☆☆', luckyColor: '棕色', luckyNum: '8', bestSign: '处女座' },
  '水瓶座': { date: '1.20-2.18', element: '风', ruler: '天王星', trait: '独立创新，思想前卫', today: '灵感涌现，适合创意工作，注意团队协作', love: '★★★★☆', career: '★★★★☆', wealth: '★★★☆☆', health: '★★★★☆', luckyColor: '蓝色', luckyNum: '4', bestSign: '双子座' },
  '双鱼座': { date: '2.19-3.20', element: '水', ruler: '海王星', trait: '浪漫多情，富有想象', today: '直觉敏锐，适合艺术创作，注意理性判断', love: '★★★★★', career: '★★★☆☆', wealth: '★★★☆☆', health: '★★★☆☆', luckyColor: '海蓝', luckyNum: '7', bestSign: '天蝎座' }
};

const WEALTH_DETAIL = {
  '鼠': { type: '正财为主', desc: '鼠年生人正财运稳健，适合通过勤勉工作积累财富。偏财运一般，不宜大额投机。', direction: '东南', month: '农历三月、十一月', advice: '宜稳健理财，积少成多；忌赌博投机，贪大求快' },
  '牛': { type: '正财旺盛', desc: '牛年生人正财运极佳，工薪收入稳步增长。偏财需耐心等待时机。', direction: '正南', month: '农历五月、九月', advice: '宜长期投资，稳中求进；忌急功近利，频繁变动' },
  '虎': { type: '偏财为主', desc: '虎年生人偏财运较旺，有意外之财的可能。但正财需防波动。', direction: '正东', month: '农历正月、七月', advice: '宜适度投资，把握机遇；忌冲动消费，过度冒险' },
  '兔': { type: '财运亨通', desc: '兔年生人财运颇佳，正偏财均有利。适合多元化理财。', direction: '正北', month: '农历二月、八月', advice: '宜多元配置，分散风险；忌过于保守，错失良机' },
  '龙': { type: '财运平稳', desc: '龙年生人财运尚可，稳中求进可获收益。需防破财风险。', direction: '西北', month: '农历四月、十月', advice: '宜稳扎稳打，量力而行；忌好大喜功，盲目扩张' },
  '蛇': { type: '暗财为主', desc: '蛇年生人暗财运佳，隐性收入增加。正财需努力争取。', direction: '西南', month: '农历六月、十二月', advice: '宜长线布局，耐心等待；忌短视近利，频繁操作' },
  '马': { type: '财运上升', desc: '马年生人财运呈上升趋势，有意外收获的可能。', direction: '正南', month: '农历三月、九月', advice: '宜积极进取，开拓财源；忌过度消费，入不敷出' },
  '羊': { type: '财运颇佳', desc: '羊年生人财运较好，贵人助力明显。适合合作求财。', direction: '正东', month: '农历五月、十一月', advice: '宜合作共赢，借力发展；忌独断专行，错失贵人' },
  '猴': { type: '财运波动', desc: '猴年生人财运起伏较大，需灵活应对。偏财运优于正财。', direction: '正西', month: '农历正月、八月', advice: '宜灵活应变，见好就收；忌贪心不足，因小失大' },
  '鸡': { type: '财运稳健', desc: '鸡年生人财运稳健，积少成多可致富。适合稳健型理财。', direction: '西北', month: '农历二月、十月', advice: '宜勤俭持家，细水长流；忌铺张浪费，大手大脚' },
  '狗': { type: '财运平稳', desc: '狗年生人财运平稳，不宜投机。适合固定收益类投资。', direction: '东北', month: '农历四月、十二月', advice: '宜保守理财，安全第一；忌盲目跟风，冒险投机' },
  '猪': { type: '财运亨通', desc: '猪年生人财运亨通，贵人提携明显。正偏财均有利。', direction: '正北', month: '农历六月、九月', advice: '宜广结善缘，顺势而为；忌懒惰懈怠，坐吃山空' }
};

Page({
  data: {
    birthYear: '',
    birthMonth: '',
    birthDay: '',
    birthGender: '',
    genderOptions: ['男', '女'],
    genderIndex: -1,
    nameInput: '',
    zodiac: '',
    fortune: null,
    constellation: '',
    constellationData: null,
    nameAnalysis: null,
    wealthData: null,
    guaXiang: null,
    constellations: Object.keys(CONSTELLATION_DATA),
    guaDateStr: '',
    showShareModal: false,
    shareType: '',
    shareImagePath: ''
  },

  onLoad() {
    const now = new Date();
    const gua = luckydayData.getGuaXiang(now.getFullYear(), now.getMonth() + 1, now.getDate());
    const guaDateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    try {
      const cached = wx.getStorageSync('fortune_form_cache');
      if (cached) {
        this.setData({
          guaXiang: gua, guaDateStr,
          birthYear: cached.birthYear || '',
          birthMonth: cached.birthMonth || '',
          birthDay: cached.birthDay || '',
          genderIndex: cached.genderIndex != null ? cached.genderIndex : -1,
          birthGender: cached.genderIndex >= 0 ? this.data.genderOptions[cached.genderIndex] : '',
          nameInput: cached.nameInput || ''
        });
        return;
      }
    } catch (e) {}
    this.setData({ guaXiang: gua, guaDateStr });
  },

  _saveFormCache() {
    try {
      wx.setStorageSync('fortune_form_cache', {
        birthYear: this.data.birthYear,
        birthMonth: this.data.birthMonth,
        birthDay: this.data.birthDay,
        genderIndex: this.data.genderIndex,
        nameInput: this.data.nameInput
      });
    } catch (e) {}
  },

  onBirthYearInput(e) { this.setData({ birthYear: e.detail.value }); this._saveFormCache(); },
  onBirthMonthInput(e) { this.setData({ birthMonth: e.detail.value }); this._saveFormCache(); },
  onBirthDayInput(e) { this.setData({ birthDay: e.detail.value }); this._saveFormCache(); },
  onGenderChange(e) { this.setData({ genderIndex: e.detail.value, birthGender: this.data.genderOptions[e.detail.value] }); this._saveFormCache(); },
  onNameInput(e) { this.setData({ nameInput: e.detail.value }); this._saveFormCache(); },

  queryAll() {
    const year = parseInt(this.data.birthYear);
    if (!year || year < 1900 || year > new Date().getFullYear()) {
      wx.showToast({ title: '请输入有效的出生年份', icon: 'none' });
      return;
    }
    const zodiacIdx = (year - 4) % 12;
    const idx = zodiacIdx >= 0 ? zodiacIdx : zodiacIdx + 12;
    const zodiac = luckydayData.ZODIAC_ANIMALS[idx];
    const fortune = luckydayData.getZodiacFortune(year);
    const detail = WEALTH_DETAIL[zodiac] || {};
    const wealthData = {
      zodiac, type: detail.type || '财运平稳',
      desc: detail.desc || '财运尚可，宜稳健理财',
      direction: detail.direction || '正东', month: detail.month || '全年',
      advice: detail.advice || '宜稳健理财，量力而行',
      wealthStar: fortune ? fortune.wealth : '财运平稳',
      lucky: fortune ? fortune.lucky : '1、6'
    };
    let constellation = '';
    let constellationData = null;
    const month = parseInt(this.data.birthMonth);
    const day = parseInt(this.data.birthDay);
    if (month && day) {
      constellation = getConstellation(month, day);
      constellationData = CONSTELLATION_DATA[constellation] || null;
    }
    this.setData({ zodiac, fortune, wealthData, constellation, constellationData });

    const fullName = this.data.nameInput.trim();
    if (fullName && fullName.length >= 2) {
      this.analyzeName();
    }
  },

  onConstellationChange(e) {
    const constellation = this.data.constellations[e.detail.value];
    this.setData({ constellation, constellationData: CONSTELLATION_DATA[constellation] || null });
  },

  analyzeName() {
    const fullName = this.data.nameInput.trim();
    if (!fullName || fullName.length < 2) {
      wx.showToast({ title: '请输入完整姓名', icon: 'none' });
      return;
    }
    let surname, nameChars;
    if (fullName.length === 2) { surname = fullName[0]; nameChars = fullName[1]; }
    else if (fullName.length === 3) { surname = fullName[0]; nameChars = fullName.slice(1); }
    else { surname = fullName.slice(0, 2); nameChars = fullName.slice(2); }
    const wuge = computeWuge(surname, nameChars);
    const geNames = {
      tianGe: { name: '天格', meaning: '先天祖业，由姓氏决定', basis: '姓氏笔画数决定，单姓加1，复姓取总和' },
      renGe: { name: '人格', meaning: '姓名核心，主一生运势', basis: '姓氏末字笔画 + 名字首字笔画' },
      diGe: { name: '地格', meaning: '前运，中年以前运势', basis: '名字笔画总和，单名加1' },
      zongGe: { name: '总格', meaning: '后运，中晚年运势', basis: '姓名全部笔画总和' },
      waiGe: { name: '外格', meaning: '人际，外部机遇', basis: '总格笔画 - 人格笔画 + 1（单姓单名特殊处理）' }
    };
    const wugeList = Object.keys(wuge).map(key => ({
      key, name: geNames[key].name, meaning: geNames[key].meaning, basis: geNames[key].basis,
      num: wuge[key].num, luck: wuge[key].luck,
      luckClass: wuge[key].luck === '吉' ? 'ji' : wuge[key].luck === '半吉' ? 'banji' : 'xiong',
      desc: wuge[key].desc, wuxing: wuge[key].wuxing
    }));
    const jiCount = wugeList.filter(g => g.luck === '吉').length;
    const totalScore = jiCount * 20 + (wugeList.filter(g => g.luck === '半吉').length * 10);
    const scoreText = totalScore >= 80 ? '★★★★★' : totalScore >= 60 ? '★★★★☆' : totalScore >= 40 ? '★★★☆☆' : totalScore >= 20 ? '★★☆☆☆' : '★☆☆☆☆';
    const renWuxing = wuge.renGe.wuxing;
    const traitMap = {
      '金': '刚毅果断，义薄云天，宜从事金融、法律、管理类工作',
      '木': '仁慈博爱，生机勃勃，宜从事教育、医疗、文化类工作',
      '水': '智慧通达，灵活变通，宜从事商业、传媒、咨询类工作',
      '火': '热情奔放，光明磊落，宜从事创意、表演、销售类工作',
      '土': '厚德载物，稳健踏实，宜从事房产、农业、建筑类工作'
    };
    this.setData({
      nameAnalysis: { name: fullName, surname, nameChars, wugeList, scoreText, trait: traitMap[renWuxing] || '性格随和，适应力强', renWuxing }
    });
  },

  openShareModal(e) {
    const type = e.currentTarget.dataset.type || 'daily';
    this.setData({ showShareModal: true, shareType: type, shareImagePath: '' });
    this._loadQrCode(() => {
      setTimeout(() => { this.drawShareImage(type); }, 300);
    });
  },

  closeShareModal() {
    this.setData({ showShareModal: false, shareImagePath: '' });
  },

  _loadQrCode(callback) {
    if (this._qrCodeImage) {
      callback && callback();
      return;
    }
    const query = wx.createSelectorQuery().in(this);
    query.select('#shareCanvas').fields({ node: true, size: true }).exec((res) => {
      if (!res || !res[0]) {
        this._qrCodeImage = null;
        callback && callback();
        return;
      }
      const canvas = res[0].node;
      const img = canvas.createImage();
      img.onload = () => {
        this._qrCodeImage = img;
        callback && callback();
      };
      img.onerror = () => {
        this._qrCodeImage = null;
        callback && callback();
      };
      img.src = '/images/qrcode.png';
    });
  },

  drawShareImage(type) {
    const { guaXiang, guaDateStr, zodiac, fortune, constellation, constellationData, nameAnalysis, wealthData } = this.data;
    const query = wx.createSelectorQuery().in(this);
    query.select('#shareCanvas').fields({ node: true, size: true }).exec((res) => {
      if (!res || !res[0]) {
        wx.showToast({ title: '生成失败', icon: 'none' });
        return;
      }
      const canvas = res[0].node;
      const ctx = canvas.getContext('2d');
      const w = 375;
      const padX = 28;
      const contentW = w - padX * 2;
      const scale = 3;
      const lineHeight = 22;
      const sectionGap = 24;

      let totalH = 80;
      if (type === 'daily') {
        totalH += 30;
        totalH += this._wrapText(ctx, guaXiang.desc, contentW).length * lineHeight + 10;
        totalH += 70;
        if (constellation && constellationData) {
          totalH += sectionGap + 30 + lineHeight * 3 + 10;
        }
      } else {
        if (nameAnalysis) {
          totalH += sectionGap + 30 + lineHeight;
          totalH += this._wrapText(ctx, nameAnalysis.trait, contentW).length * lineHeight;
          totalH += nameAnalysis.wugeList.length * 20 + 10;
        }
        if (zodiac && fortune) {
          totalH += sectionGap + 30 + lineHeight * 5 + 10;
        }
        if (wealthData) {
          totalH += sectionGap + 30;
          totalH += this._wrapText(ctx, wealthData.desc, contentW).length * lineHeight;
          totalH += lineHeight * 2 + 10;
        }
      }
      totalH += 100;

      const h = totalH;
      canvas.width = w * scale;
      canvas.height = h * scale;
      ctx.scale(scale, scale);

      ctx.fillStyle = '#FFFDF7';
      ctx.fillRect(0, 0, w, h);

      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, '#cca007');
      grad.addColorStop(0.5, '#e2b850');
      grad.addColorStop(1, '#e5cb83');
      ctx.fillStyle = grad;
      roundRect(ctx, 0, 0, w, 60, 0);
      ctx.fill();
      ctx.fillStyle = '#FFF';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('运势测算', padX, 38);
      ctx.font = '12px sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillText(guaDateStr, w - 100, 38);

      let y = 80;

      if (type === 'daily') {
        ctx.fillStyle = '#cca007';
        ctx.font = 'bold 17px sans-serif';
        const guaTitle = `${guaXiang.symbol} ${guaXiang.name}卦`;
        const titleW = ctx.measureText(guaTitle).width;
        ctx.fillText(guaTitle, padX, y);
        ctx.fillStyle = '#e5cb83';
        ctx.font = '12px sans-serif';
        ctx.fillText(guaXiang.level, padX + titleW + 12, y);
        y += 30;

        ctx.fillStyle = '#666';
        ctx.font = '13px sans-serif';
        this._wrapText(ctx, guaXiang.desc, contentW).forEach(line => {
          ctx.fillText(line, padX, y); y += lineHeight;
        });
        y += 10;

        ctx.fillStyle = '#FDF8ED';
        roundRect(ctx, padX, y, contentW, 64, 8);
        ctx.fill();
        y += 14;
        if (guaXiang.yi) {
          ctx.fillStyle = '#FFF';
          roundRect(ctx, padX + 14, y - 11, 24, 20, 4);
          ctx.fill();
          ctx.fillStyle = '#cca007';
          ctx.font = 'bold 12px sans-serif';
          ctx.fillText('宜', padX + 18, y + 3);
          ctx.fillStyle = '#555';
          ctx.font = '13px sans-serif';
          ctx.fillText(guaXiang.yi, padX + 46, y + 3);
          y += lineHeight;
        }
        if (guaXiang.ji) {
          ctx.fillStyle = '#FFF';
          roundRect(ctx, padX + 14, y - 11, 24, 20, 4);
          ctx.fill();
          ctx.fillStyle = '#F56C6C';
          ctx.font = 'bold 12px sans-serif';
          ctx.fillText('忌', padX + 18, y + 3);
          ctx.fillStyle = '#555';
          ctx.font = '13px sans-serif';
          ctx.fillText(guaXiang.ji, padX + 46, y + 3);
          y += lineHeight;
        }
        y += 10;

        if (constellation && constellationData) {
          ctx.fillStyle = '#E8E0D0';
          ctx.fillRect(padX, y, contentW, 1);
          y += sectionGap;
          ctx.fillStyle = '#cca007';
          ctx.font = 'bold 15px sans-serif';
          ctx.fillText(`${constellation}今日运势`, padX, y);
          y += 28;
          ctx.fillStyle = '#555';
          ctx.font = '13px sans-serif';
          ctx.fillText(`事业：${constellationData.career}    爱情：${constellationData.love}`, padX, y);
          y += lineHeight;
          ctx.fillText(`财运：${constellationData.wealth}    健康：${constellationData.health}`, padX, y);
          y += lineHeight;
          ctx.fillStyle = '#999';
          ctx.font = '12px sans-serif';
          ctx.fillText(`幸运色：${constellationData.luckyColor}  幸运数字：${constellationData.luckyNum}  贵人：${constellationData.bestSign}`, padX, y);
          y += 10;
        }
      } else {
        if (nameAnalysis) {
          ctx.fillStyle = '#E8E0D0';
          ctx.fillRect(padX, y, contentW, 1);
          y += sectionGap;
          ctx.fillStyle = '#cca007';
          ctx.font = 'bold 15px sans-serif';
          const nameTitle = '姓名解读';
          const nameTitleW = ctx.measureText(nameTitle).width;
          ctx.fillText(nameTitle, padX, y);
          ctx.fillStyle = '#e5cb83';
          ctx.font = '12px sans-serif';
          ctx.fillText(nameAnalysis.scoreText, padX + nameTitleW + 14, y);
          y += 28;
          ctx.fillStyle = '#333';
          ctx.font = 'bold 15px sans-serif';
          ctx.fillText(nameAnalysis.name, padX, y);
          y += lineHeight;
          ctx.fillStyle = '#666';
          ctx.font = '13px sans-serif';
          this._wrapText(ctx, nameAnalysis.trait, contentW).forEach(line => {
            ctx.fillText(line, padX, y); y += lineHeight;
          });
          y += 8;
          nameAnalysis.wugeList.forEach(item => {
            ctx.fillStyle = '#999';
            ctx.font = '12px sans-serif';
            ctx.fillText(`${item.name}(${item.num}画) ${item.luck} ${item.wuxing} - ${item.desc}`, padX, y);
            y += 20;
          });
          y += 6;
        }
        if (zodiac && fortune) {
          ctx.fillStyle = '#E8E0D0';
          ctx.fillRect(padX, y, contentW, 1);
          y += sectionGap;
          ctx.fillStyle = '#cca007';
          ctx.font = 'bold 15px sans-serif';
          const zodiacTitle = `属${zodiac}运程`;
          const zodiacTitleW = ctx.measureText(zodiacTitle).width;
          ctx.fillText(zodiacTitle, padX, y);
          ctx.fillStyle = '#e5cb83';
          ctx.font = '13px sans-serif';
          ctx.fillText(fortune.overall, padX + zodiacTitleW + 14, y);
          y += 28;
          ctx.fillStyle = '#555';
          ctx.font = '13px sans-serif';
          ctx.fillText(`事业运：${fortune.career}`, padX, y); y += lineHeight;
          ctx.fillText(`财运：${fortune.wealth}`, padX, y); y += lineHeight;
          ctx.fillText(`感情运：${fortune.love}`, padX, y); y += lineHeight;
          ctx.fillText(`健康运：${fortune.health}`, padX, y); y += lineHeight;
          ctx.fillStyle = '#999';
          ctx.font = '12px sans-serif';
          ctx.fillText(`幸运数字：${fortune.lucky}  幸运色：${fortune.color}  吉位：${fortune.direction}`, padX, y);
          y += 10;
        }
        if (wealthData) {
          ctx.fillStyle = '#E8E0D0';
          ctx.fillRect(padX, y, contentW, 1);
          y += sectionGap;
          ctx.fillStyle = '#cca007';
          ctx.font = 'bold 15px sans-serif';
          const wealthTitle = '财运测算';
          const wealthTitleW = ctx.measureText(wealthTitle).width;
          ctx.fillText(wealthTitle, padX, y);
          ctx.fillStyle = '#e5cb83';
          ctx.font = '12px sans-serif';
          ctx.fillText(wealthData.type, padX + wealthTitleW + 14, y);
          y += 28;
          ctx.fillStyle = '#555';
          ctx.font = '13px sans-serif';
          this._wrapText(ctx, wealthData.desc, contentW).forEach(line => {
            ctx.fillText(line, padX, y); y += lineHeight;
          });
          y += 8;
          ctx.fillStyle = '#999';
          ctx.font = '12px sans-serif';
          ctx.fillText(`财位：${wealthData.direction}  旺财月：${wealthData.month}`, padX, y);
          y += lineHeight;
          ctx.fillStyle = '#555';
          ctx.font = '12px sans-serif';
          ctx.fillText(`理财建议：${wealthData.advice}`, padX, y);
          y += 10;
        }
      }

      y += 20;
      ctx.fillStyle = '#E8E0D0';
      ctx.fillRect(padX, y, contentW, 1);
      y += 24;
      ctx.fillStyle = '#C0C4CC';
      ctx.font = '11px sans-serif';
      ctx.fillText('仅供传统文化娱乐参考，不构成决策依据', padX, y);
      y += 24;
      ctx.fillStyle = '#cca007';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('随礼不翻车 · 运势测算', padX, y);

      if (this._qrCodeImage) {
        const qrSize = 56;
        const qrX = w - padX - qrSize;
        const qrY = y - 36;
        ctx.drawImage(this._qrCodeImage, qrX, qrY, qrSize, qrSize);
        ctx.fillStyle = '#999';
        ctx.font = '10px sans-serif';
        ctx.fillText('长按识别', qrX + 6, qrY + qrSize + 14);
      }

      setTimeout(() => {
        wx.canvasToTempFilePath({
          canvas,
          width: w * scale,
          height: h * scale,
          destWidth: w * scale,
          destHeight: h * scale,
          success: (tempRes) => {
            this.setData({ shareImagePath: tempRes.tempFilePath });
          },
          fail: () => {
            wx.showToast({ title: '图片生成失败', icon: 'none' });
          }
        });
      }, 200);
    });
  },

  saveShareImage() {
    const { shareImagePath } = this.data;
    if (!shareImagePath) {
      wx.showToast({ title: '图片生成中，请稍候', icon: 'none' });
      return;
    }
    wx.saveImageToPhotosAlbum({
      filePath: shareImagePath,
      success: () => wx.showToast({ title: '已保存到相册', icon: 'success' }),
      fail: () => {
        wx.getSetting({
          success: (res) => {
            if (!res.authSetting['scope.writePhotosAlbum']) {
              wx.showToast({ title: '请授权相册权限后重试', icon: 'none' });
            }
          }
        });
      }
    });
  },

  _wrapText(ctx, text, maxWidth) {
    const lines = [];
    let line = '';
    for (let i = 0; i < text.length; i++) {
      const testLine = line + text[i];
      if (ctx.measureText(testLine).width > maxWidth && line) {
        lines.push(line);
        line = text[i];
      } else {
        line = testLine;
      }
    }
    if (line) lines.push(line);
    return lines;
  },

  onShareAppMessage() {
    const { guaXiang, guaDateStr, zodiac, fortune, constellation, nameAnalysis } = this.data;
    let title = `${guaDateStr}卦象：${guaXiang.name}卦`;
    if (zodiac) title += ` | 属${zodiac}${fortune.overall}`;
    if (constellation) title += ` | ${constellation}`;
    if (nameAnalysis) title += ` | ${nameAnalysis.name}评分${nameAnalysis.scoreText}`;
    return { title, path: '/pages/fortune/index', imageUrl: this.data.shareImagePath || '' };
  },

  onShareTimeline() {
    const { guaXiang, guaDateStr } = this.data;
    return { title: `${guaDateStr}卦象：${guaXiang.name}卦 - 随礼不翻车`, query: '' };
  }
});
