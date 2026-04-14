const luckydayData = require('../../utils/luckyday-data');
const { info } = require('../../utils/feedback');

Page({
  data: {
    sceneOptions: luckydayData.SCENE_OPTIONS,
    currentScene: '结婚',
    currentYear: new Date().getFullYear(),
    currentMonth: new Date().getMonth() + 1,
    calendarDays: [],
    monthDays: 30,
    descriptions: {},
    showCustom: false,
    birthYear: '',
    customAdvice: '',
    zodiacFortune: null,
    disclaimerVisible: true,
    selectedDay: null,
    selectedDayStatus: '',
    selectedDateStr: '',
    dayDetail: null,
    guaXiang: null,
    shichenExpanded: true,
    guaExpanded: true,
    guaDateStr: ''
  },

  onLoad(options) {
    if (options.scene) {
      const rawScene = decodeURIComponent(options.scene);
      if (luckydayData.SCENE_OPTIONS.includes(rawScene)) {
        this.setData({ currentScene: rawScene });
      }
    }
    this.generateCalendar();
    this.loadGuaXiang(new Date());
  },

  loadGuaXiang(date) {
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const gua = luckydayData.getGuaXiang(year, month, day);
    const guaDateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    this.setData({ guaXiang: gua, guaDateStr });
  },

  generateCalendar() {
    const { currentScene, currentYear, currentMonth } = this.data;
    const days = luckydayData.generateMonthCalendar(currentScene, currentYear, currentMonth);
    const data = luckydayData.getLuckyDays(currentScene, currentMonth);

    const firstDayOfWeek = new Date(currentYear, currentMonth - 1, 1).getDay();
    const padding = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      padding.push({ day: 0, status: 'empty' });
    }

    this.setData({
      calendarDays: [...padding, ...days],
      monthDays: luckydayData.getMonthDays(currentYear, currentMonth),
      descriptions: data ? data.descriptions : {},
      selectedDay: null,
      dayDetail: null
    });
  },

  onSceneTap(e) {
    const scene = e.currentTarget.dataset.scene;
    this.setData({ currentScene: scene });
    this.generateCalendar();
  },

  onMonthChange(e) {
    const direction = e.currentTarget.dataset.dir;
    let { currentYear, currentMonth } = this.data;
    if (direction === 'prev') {
      currentMonth -= 1;
      if (currentMonth < 1) {
        currentMonth = 12;
        currentYear -= 1;
      }
    } else {
      currentMonth += 1;
      if (currentMonth > 12) {
        currentMonth = 1;
        currentYear += 1;
      }
    }
    this.setData({ currentYear, currentMonth });
    this.generateCalendar();
  },

  onDayTap(e) {
    const { day, status } = e.currentTarget.dataset;
    if (!day || status === 'empty') return;
    const { currentScene, currentYear, currentMonth } = this.data;
    const dateStr = `${currentYear}-${String(currentMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

    const dayDetail = luckydayData.getDayDetail(currentScene, currentYear, currentMonth, day);

    this.setData({
      selectedDay: day,
      selectedDayStatus: status,
      selectedDateStr: dateStr,
      dayDetail
    });

    this.loadGuaXiang(new Date(currentYear, currentMonth - 1, day));
  },

  linkToAdd() {
    const { currentScene, selectedDateStr } = this.data;
    wx.navigateTo({
      url: `/pages/add/index?scene=${encodeURIComponent(currentScene)}&date=${encodeURIComponent(selectedDateStr)}`
    });
  },

  linkToMemo() {
    const { currentScene, selectedDateStr } = this.data;
    wx.navigateTo({
      url: `/pages/memo/edit?title=${encodeURIComponent(currentScene + '准备')}&remindTime=${encodeURIComponent(selectedDateStr + ' 10:00')}`
    });
  },

  toggleCustom() {
    const nextShow = !this.data.showCustom;
    this.setData({ showCustom: nextShow });
    if (nextShow && !this.data.zodiacFortune && this.data.birthYear) {
      this.computeFortune();
    }
  },

  onBirthYearInput(e) {
    this.setData({ birthYear: e.detail.value });
  },

  computeFortune() {
    const { birthYear, currentScene } = this.data;
    const year = parseInt(birthYear);
    if (!year || year < 1900 || year > new Date().getFullYear()) {
      info('请输入有效的出生年份');
      return;
    }
    const advice = luckydayData.getCustomAdvice(currentScene, year);
    const fortune = luckydayData.getZodiacFortune(year);
    const zodiacIdx = (year - 4) % 12;
    const zodiac = luckydayData.ZODIAC_ANIMALS[zodiacIdx >= 0 ? zodiacIdx : zodiacIdx + 12];

    const chongInfo = luckydayData.CHONG_SHA_DATA[zodiacIdx >= 0 ? zodiacIdx : zodiacIdx + 12];
    const conflictZodiac = chongInfo ? chongInfo.chong : '';

    this.setData({
      customAdvice: advice || '暂无该生肖的择吉建议',
      zodiacFortune: fortune,
      customZodiac: zodiac,
      customConflict: conflictZodiac
    });
  },

  toggleShichen() {
    this.setData({ shichenExpanded: !this.data.shichenExpanded });
  },

  toggleGua() {
    this.setData({ guaExpanded: !this.data.guaExpanded });
  },

  closeDisclaimer() {
    this.setData({ disclaimerVisible: false });
  },

  onShareAppMessage() {
    const { currentScene } = this.data;
    return {
      title: `${currentScene}择吉推荐，随礼记账更省心～`,
      path: '/pages/index/index'
    };
  }
});
