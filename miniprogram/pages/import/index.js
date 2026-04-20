const {
  formatCompactAmount,
  formatDate
} = require('../../utils/record-store');
const {
  recognizePhoto,
  saveBatchRecords,
  transcribeAudio,
  isValidationError
} = require('../../utils/record-service');
const {
  parseTabularText,
  parseVoiceText
} = require('../../utils/import-parser');
const XLSX = require('../../utils/xlsx.mini.min');
const {
  hideLoading,
  info,
  showLoading,
  success,
  updateLoading
} = require('../../utils/feedback');

let recordManager = null;

function createEmptyImportedRecord() {
  return {
    key: `draft_${Date.now()}_${Math.random().toString(16).slice(2, 6)}`,
    name: '',
    amount: '',
    remark: ''
  };
}

function compressImageFile(filePath) {
  return new Promise((resolve) => {
    if (!filePath) {
      resolve('');
      return;
    }
    wx.compressImage({
      src: filePath,
      quality: 72,
      success: (res) => {
        resolve(res.tempFilePath || filePath);
      },
      fail: () => {
        resolve(filePath);
      }
    });
  });
}

function isRecognizeTimeoutError(error) {
  const message = String((error && error.message) || error || '');
  return message.includes('-504003')
    || message.includes('timed out')
    || message.includes('识别超时');
}

function normalizeServiceText(result) {
  if (typeof result === 'string') {
    return result.trim();
  }
  if (!result || typeof result !== 'object') {
    return String(result || '').trim();
  }
  const text = result.data || result.text || result.content || '';
  return String(text).trim();
}

const PAGE_SIZE = 50;

Page({
  data: {
    mode: 'photo',
    importType: 'income',
    importTypeLabel: '收礼',
    pageTitle: '拍照导入',
    panelTitle: '',
    panelDesc: '',
    textLabel: '',
    textPlaceholder: '',
    sceneOptions: ['结婚', '生子', '乔迁', '寿宴', '升学', '生日', '其他'],
    batchForm: {
      scene: '结婚',
      date: ''
    },
    selectedImage: '',
    fileName: '',
    importText: '',
    parsedCount: 0,
    displayRecords: [],
    manualRecords: [],
    currentPage: 0,
    totalPages: 0,
    totalAmount: '0.00',
    manualCount: 0,
    manualTotalAmount: '0.00',
    voiceReady: false,
    isRecording: false,
    isTranscribing: false,
    isPhotoRecognizing: false,
    isPressingVoice: false,
    recordButtonText: '长按开始说话',
    isSaving: false
  },

  _allParsedRecords: [],

  onLoad(options) {
    const today = formatDate(new Date());
    const mode = options.mode || 'photo';
    const importType = options.type === 'expense' ? 'expense' : 'income';
    const importTypeLabel = importType === 'expense' ? '随礼' : '收礼';

    this.setData({
      'batchForm.date': today,
      importType,
      importTypeLabel
    });

    this.applyMode(mode, importTypeLabel);
  },

  onUnload() {
    this.stopRecord();
  },

  applyMode(mode, importTypeLabel = '收礼') {
    const modeConfig = {
      photo: {
        pageTitle: `拍照导入${importTypeLabel}`,
        panelTitle: `拍照上传${importTypeLabel}礼单`,
        panelDesc: `支持拍照或从相册选择${importTypeLabel}礼单照片，再结合下方文本快速整理记录。`,
        textLabel: `${importTypeLabel}礼单文本`,
        textPlaceholder: '请输入或粘贴礼单内容，例如：张三500元\n李四1000元'
      },
      voice: {
        pageTitle: `语音录入${importTypeLabel}`,
        panelTitle: `连续语音识别${importTypeLabel}`,
        panelDesc: `长按说话自动转文字；若识别失败，可直接粘贴${importTypeLabel}语音转写内容导入。`,
        textLabel: `${importTypeLabel}识别结果`,
        textPlaceholder: '例如：张三五百，李四两千'
      },
      excel: {
        pageTitle: `Excel导入${importTypeLabel}`,
        panelTitle: `表格文件导入${importTypeLabel}`,
        panelDesc: `支持 Excel (.xlsx/.xls) 和 CSV 文件直接导入，也可粘贴从 Excel 复制的${importTypeLabel}表格内容。`,
        textLabel: `${importTypeLabel}表格内容`,
        textPlaceholder: '姓名\t金额\t备注\n张三\t500\t大学室友'
      }
    }[mode] || {};

    this.setData({
      mode,
      ...modeConfig
    });

    wx.setNavigationBarTitle({
      title: modeConfig.pageTitle || '批量导入'
    });

    if (mode === 'voice') {
      this.initVoiceManager();
    }
  },

  initVoiceManager() {
    if (recordManager) {
      this.setData({ voiceReady: true });
      return;
    }

    try {
      recordManager = wx.getRecorderManager();

      recordManager.onStart(() => {
        this.recordStartPending = false;
        this.setData({
          isRecording: true,
          isTranscribing: false,
          recordButtonText: '松开结束录音'
        });
        wx.vibrateShort({
          type: 'light'
        });
      });

      recordManager.onStop((res = {}) => {
        const tempFilePath = res.tempFilePath || '';
        this.recordStartPending = false;
        this.setData({
          isRecording: false,
          recordButtonText: '长按开始说话'
        });

        if (!tempFilePath) {
          info('录音文件获取失败');
          return;
        }

        this.handleRecordedAudio(tempFilePath);
      });

      recordManager.onError((res) => {
        this.recordStartPending = false;
        this.setData({
          isRecording: false,
          isTranscribing: false,
          recordButtonText: '长按开始说话'
        });

        info(res.msg || '语音识别失败');
      });

      this.setData({
        voiceReady: true
      });
    } catch (error) {
      this.setData({
        voiceReady: false
      });
    }
  },

  startRecord() {
    if (this.data.mode !== 'voice') {
      return;
    }

    if (this.data.isRecording) {
      return;
    }

    if (this.data.isTranscribing) {
      info('正在识别上一段语音，请稍候');
      return;
    }

    if (!this.data.voiceReady || !recordManager) {
      wx.showModal({
        title: '语音能力未就绪',
        content: '当前设备暂不可录音，已保留手动粘贴语音转写内容的导入方式。',
        showCancel: false
      });
      return;
    }

    this.setData({
      isPressingVoice: true,
      recordButtonText: '准备录音...'
    });
    this.recordStartPending = true;

    wx.authorize({
      scope: 'scope.record',
      success: () => {
        if (!this.data.isPressingVoice) {
          this.recordStartPending = false;
          this.setData({
            recordButtonText: '长按开始说话'
          });
          return;
        }

        recordManager.start({
          duration: 30000,
          sampleRate: 16000,
          numberOfChannels: 1,
          encodeBitRate: 96000,
          format: 'mp3'
        });
      },
      fail: () => {
        this.recordStartPending = false;
        this.setData({
          isPressingVoice: false,
          recordButtonText: '长按开始说话'
        });
        wx.showToast({
          title: '请允许录音权限后重试',
          icon: 'none'
        });
      }
    });
  },

  async handleRecordedAudio(filePath) {
    this.setData({
      isTranscribing: true,
      recordButtonText: '语音识别中...'
    });

    try {
      const text = await transcribeAudio(filePath, { language: 'zh' });
      const transcript = normalizeServiceText(text);

      if (!transcript) {
        info('没有识别到语音内容');
        return;
      }

      const mergedText = [this.data.importText, transcript].filter(Boolean).join('\n');
      this.setData({
        importText: mergedText
      });
      this.applyTextImport(true);
    } catch (error) {
      info((error && error.message) || '语音识别失败，请改为手动粘贴转写文本');
    } finally {
      this.setData({
        isTranscribing: false,
        recordButtonText: '长按开始说话'
      });
    }
  },

  stopRecord() {
    this.setData({
      isPressingVoice: false
    });

    if (this.recordStartPending && !this.data.isRecording) {
      this.recordStartPending = false;
      this.setData({
        recordButtonText: '长按开始说话'
      });
      return;
    }

    if (recordManager && this.data.isRecording) {
      recordManager.stop();
    }
  },

  noop() {},

  choosePhoto() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['camera', 'album'],
      success: async (res) => {
        const imagePath = res.tempFiles[0].tempFilePath;
        const compressedPath = await compressImageFile(imagePath);

        this.setData({
          selectedImage: compressedPath || imagePath
        });

        this.recognizeSelectedPhoto();
      }
    });
  },

  async recognizeSelectedPhoto() {
    if (!this.data.selectedImage) {
      info('请先选择图片');
      return;
    }

    if (this.data.isPhotoRecognizing) {
      return;
    }

    this.setData({
      isPhotoRecognizing: true
    });
    showLoading('图片识别中...');

    try {
      const recognizedText = await recognizePhoto(this.data.selectedImage);
      const cleanedText = normalizeServiceText(recognizedText);

      if (!cleanedText) {
        info('未识别到有效礼单内容');
        return;
      }

      this.setData({
        importText: cleanedText
      });
      this.applyTextImport(true);
      success(`已识别 ${this.data.parsedCount} 条`);
    } catch (error) {
      const message = String((error && error.message) || '');
      if (isRecognizeTimeoutError(error)) {
        wx.showModal({
          title: '识别超时',
          content: '当前识别耗时较长，已保留图片。你可以一键重试，或先手动补录文本。',
          confirmText: '一键重试',
          cancelText: '手动补录',
          success: (res) => {
            if (res.confirm) {
              this.recognizeSelectedPhoto();
              return;
            }
            info('已保留图片，请在下方文本框手动补录后解析');
          }
        });
      } else {
        info(message || '图片识别失败，请改为手动补充文本');
      }
    } finally {
      hideLoading();
      this.setData({
        isPhotoRecognizing: false
      });
    }
  },

  previewPhoto() {
    if (!this.data.selectedImage) {
      return;
    }

    wx.previewImage({
      current: this.data.selectedImage,
      urls: [this.data.selectedImage]
    });
  },

  chooseExcelFile() {
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['csv', 'txt', 'xls', 'xlsx'],
      success: (res) => {
        const file = res.tempFiles[0];
        const fileName = file.name || '';
        const lowerName = fileName.toLowerCase();

        this.setData({ fileName });
        showLoading('正在解析文件...');

        const isExcel = lowerName.endsWith('.xls') || lowerName.endsWith('.xlsx');

        if (isExcel) {
          this.parseExcelFile(file.path);
        } else {
          this.parseTextFile(file.path);
        }
      }
    });
  },

  parseExcelFile(filePath) {
    wx.getFileSystemManager().readFile({
      filePath: filePath,
      success: (res) => {
        try {
          let data = res.data;

          if (typeof data === 'string') {
            const bytes = new Array(data.length);
            for (let i = 0; i < data.length; i++) {
              bytes[i] = data.charCodeAt(i) & 0xff;
            }
            data = new Uint8Array(bytes);
          } else if (data instanceof ArrayBuffer) {
            data = new Uint8Array(data);
          }

          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
          const csvData = XLSX.utils.sheet_to_csv(firstSheet);

          this.setData({ importText: csvData });
          this.applyTextImport(false);
          hideLoading();
        } catch (error) {
          hideLoading();
          info('Excel文件解析失败，请检查文件格式');
          console.error('Excel parse error:', error);
        }
      },
      fail: () => {
        hideLoading();
        info('文件读取失败');
      }
    });
  },

  parseTextFile(filePath) {
    wx.getFileSystemManager().readFile({
      filePath: filePath,
      encoding: 'utf8',
      success: ({ data }) => {
        this.setData({ importText: data });
        this.applyTextImport(false);
        hideLoading();
      },
      fail: () => {
        hideLoading();
        info('文件读取失败');
      }
    });
  },

  pasteFromClipboard() {
    wx.getClipboardData({
      success: (res) => {
        this.setData({
          importText: res.data || ''
        });
        this.applyTextImport(false);
      }
    });
  },

  copyTemplate() {
    const template = '姓名\t金额\t备注\n张三\t500\t大学室友\n李四\t1000\t同事';

    wx.setClipboardData({
      data: template,
      success: () => {
        wx.showToast({
          title: '模板已复制',
          icon: 'success'
        });
      }
    });
  },

  onTextInput(e) {
    this.setData({
      importText: e.detail.value
    });
  },

  applyTextImport(silent) {
    const isSilent = typeof silent === 'boolean' ? silent : false;
    const parser = this.data.mode === 'excel' ? parseTabularText : parseVoiceText;
    const parsedRecords = parser(this.data.importText);

    this.setParsedRecords(parsedRecords);

    if (!isSilent) {
      wx.showToast({
        title: parsedRecords.length ? `解析到 ${parsedRecords.length} 条记录` : '未识别到有效记录',
        icon: 'none'
      });
    }
  },

  setParsedRecords(records, options = {}) {
    const preferredPage = Number.isInteger(options.currentPage) ? options.currentPage : 0;
    this._allParsedRecords = records;
    const totalAmount = formatCompactAmount(records.reduce((sum, item) => {
      return sum + Number(item.amount || 0);
    }, 0));
    const totalPages = Math.max(1, Math.ceil(records.length / PAGE_SIZE));
    const currentPage = Math.max(0, Math.min(preferredPage, totalPages - 1));
    const start = currentPage * PAGE_SIZE;

    this.setData({
      parsedCount: records.length,
      displayRecords: records.slice(start, start + PAGE_SIZE),
      currentPage,
      totalPages,
      totalAmount
    });
  },

  setManualRecords(records, callback) {
    const manualRecords = Array.isArray(records) ? records : [];
    const manualTotalAmount = formatCompactAmount(manualRecords.reduce((sum, item) => {
      return sum + Number(item.amount || 0);
    }, 0));

    this.setData(
      {
        manualRecords,
        manualCount: manualRecords.length,
        manualTotalAmount
      },
      callback
    );
  },

  scrollToManualSection() {
    wx.pageScrollTo({
      selector: '#manual-record-section',
      duration: 240
    });
  },

  loadPrevPage() {
    if (this.data.currentPage <= 0) return;
    const page = this.data.currentPage - 1;
    const start = page * PAGE_SIZE;
    const displayRecords = this._allParsedRecords.slice(start, start + PAGE_SIZE);
    this.setData({ currentPage: page, displayRecords });
  },

  loadNextPage() {
    if (this.data.currentPage >= this.data.totalPages - 1) return;
    const page = this.data.currentPage + 1;
    const start = page * PAGE_SIZE;
    const displayRecords = this._allParsedRecords.slice(start, start + PAGE_SIZE);
    this.setData({ currentPage: page, displayRecords });
  },

  addManualRecord() {
    this.setManualRecords(
      [
        ...this.data.manualRecords,
        createEmptyImportedRecord()
      ],
      () => {
        this.scrollToManualSection();
      }
    );
  },

  removeImportedRecord(e) {
    const displayIndex = Number(e.currentTarget.dataset.index);
    const pageOffset = this.data.currentPage * PAGE_SIZE;
    const globalIndex = pageOffset + displayIndex;
    const parsedRecords = [...this._allParsedRecords];
    parsedRecords.splice(globalIndex, 1);
    this.setParsedRecords(parsedRecords, {
      currentPage: this.data.currentPage
    });
  },

  updateRecordName(e) {
    const displayIndex = Number(e.currentTarget.dataset.index);
    const pageOffset = this.data.currentPage * PAGE_SIZE;
    const globalIndex = pageOffset + displayIndex;
    this._allParsedRecords[globalIndex].name = e.detail.value;
    this.setData({
      [`displayRecords[${displayIndex}].name`]: e.detail.value
    });
  },

  updateRecordAmount(e) {
    const displayIndex = Number(e.currentTarget.dataset.index);
    const pageOffset = this.data.currentPage * PAGE_SIZE;
    const globalIndex = pageOffset + displayIndex;
    const value = String(e.detail.value || '').slice(0, 7);

    this._allParsedRecords[globalIndex].amount = value;
    this.setData({
      [`displayRecords[${displayIndex}].amount`]: value
    });

    const totalAmount = this._allParsedRecords.reduce((sum, item) => {
      return sum + Number(item.amount || 0);
    }, 0);

    this.setData({ totalAmount: formatCompactAmount(totalAmount) });
  },

  updateRecordRemark(e) {
    const displayIndex = Number(e.currentTarget.dataset.index);
    const pageOffset = this.data.currentPage * PAGE_SIZE;
    const globalIndex = pageOffset + displayIndex;
    this._allParsedRecords[globalIndex].remark = e.detail.value;
    this.setData({
      [`displayRecords[${displayIndex}].remark`]: e.detail.value
    });
  },

  removeManualRecord(e) {
    const index = Number(e.currentTarget.dataset.index);
    const manualRecords = [...this.data.manualRecords];
    manualRecords.splice(index, 1);
    this.setManualRecords(manualRecords);
  },

  updateManualRecordName(e) {
    const index = Number(e.currentTarget.dataset.index);
    const manualRecords = [...this.data.manualRecords];

    if (!manualRecords[index]) {
      return;
    }

    manualRecords[index].name = e.detail.value;
    this.setData({
      [`manualRecords[${index}].name`]: e.detail.value
    });
  },

  updateManualRecordAmount(e) {
    const index = Number(e.currentTarget.dataset.index);
    const value = String(e.detail.value || '').slice(0, 7);
    const manualRecords = [...this.data.manualRecords];

    if (!manualRecords[index]) {
      return;
    }

    manualRecords[index].amount = value;

    const manualTotalAmount = formatCompactAmount(manualRecords.reduce((sum, item) => {
      return sum + Number(item.amount || 0);
    }, 0));

    this.setData({
      [`manualRecords[${index}].amount`]: value,
      manualTotalAmount
    });
  },

  updateManualRecordRemark(e) {
    const index = Number(e.currentTarget.dataset.index);
    const manualRecords = [...this.data.manualRecords];

    if (!manualRecords[index]) {
      return;
    }

    manualRecords[index].remark = e.detail.value;
    this.setData({
      [`manualRecords[${index}].remark`]: e.detail.value
    });
  },

  onSceneChange(e) {
    const scene = this.data.sceneOptions[e.detail.value];
    this.setData({
      'batchForm.scene': scene
    });
  },

  onDateChange(e) {
    this.setData({
      'batchForm.date': e.detail.value
    });
  },

  async saveImportedRecords() {
    if (this.data.isSaving) return;

    const importedRecords = this._allParsedRecords
      .map((item) => ({
        name: String(item.name || '').trim(),
        amount: Number(item.amount || 0),
        remark: String(item.remark || '').trim()
      }))
      .filter((item) => item.name && item.amount > 0);
    const manualRecords = this.data.manualRecords
      .map((item) => ({
        name: String(item.name || '').trim(),
        amount: Number(item.amount || 0),
        remark: String(item.remark || '').trim()
      }))
      .filter((item) => item.name && item.amount > 0);
    const validRecords = importedRecords.concat(manualRecords);

    if (!validRecords.length) {
      info('请先整理至少一条有效记录');
      return;
    }

    this.setData({ isSaving: true });

    const BATCH_SIZE = 100;
    const totalBatches = Math.ceil(validRecords.length / BATCH_SIZE);
    let totalSaved = 0;
    let hasError = false;

    try {
      showLoading(`导入中 1/${totalBatches}...`);

      for (let batchIndex = 0; batchIndex < totalBatches; batchIndex += 1) {
        const batch = validRecords.slice(batchIndex * BATCH_SIZE, (batchIndex + 1) * BATCH_SIZE);
        const batchPayload = batch.map((item) => ({
          ...item,
          type: this.data.importType,
          scene: this.data.batchForm.scene,
          date: this.data.batchForm.date
        }));

        updateLoading(`导入中 ${batchIndex + 1}/${totalBatches}...`);

        try {
          await saveBatchRecords(batchPayload);
          totalSaved += batch.length;
        } catch (batchError) {
          if (isValidationError(batchError)) {
            throw batchError;
          }
          hasError = true;
          console.error(`Batch ${batchIndex + 1} failed:`, batchError);
        }
      }
    } catch (error) {
      hideLoading();
      this.setData({ isSaving: false });
      info('导入失败，请稍后重试');
      return;
    }

    hideLoading();
    this.setData({ isSaving: false });

    if (totalSaved > 0) {
      success(`已导入 ${totalSaved} 条${hasError ? '（部分失败）' : ''}`);
      setTimeout(() => {
        wx.switchTab({
          url: '/pages/list/index'
        });
      }, 1200);
    } else {
      info('导入失败，请稍后重试');
    }
  },

  onShareAppMessage() {
    return {
      title: '随礼不翻车｜人情往来记账助手',
      path: '/pages/index/index'
    };
  },

  onShareTimeline() {
    return {
      title: '随礼不翻车｜人情往来记账助手',
      query: ''
    };
  }
});
