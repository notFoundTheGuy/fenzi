const CHINESE_NUMBER_MAP = {
  零: 0,
  一: 1,
  二: 2,
  两: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9
};

const CHINESE_UNIT_MAP = {
  十: 10,
  百: 100,
  千: 1000,
  万: 10000
};

const AMOUNT_SUFFIX_MULTIPLIER = {
  k: 1000,
  w: 10000,
  十: 10,
  百: 100,
  千: 1000,
  万: 10000,
  萬: 10000
};

function sanitizeText(text = '') {
  return String(text)
    .replace(/[：:]/g, ' ')
    .replace(/[，,；;]/g, '\n')
    .replace(/[、]/g, '\n')
    .replace(/[。！？!?]/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[块圓圆]/g, '元');
}

function normalizeLineText(line = '') {
  return String(line)
    .replace(/\s+/g, ' ')
    .replace(/^\d+[.)、]\s*/, '')
    .replace(/^(姓名|名字)\s+/i, '')
    .replace(/[。！？!?]+$/g, '')
    .trim();
}

function parseChineseInteger(text = '') {
  const cleaned = text.replace(/元/g, '').trim();

  if (!cleaned) {
    return 0;
  }

  if (/^\d+(\.\d+)?$/.test(cleaned)) {
    return Number(cleaned);
  }

  let section = 0;
  let total = 0;
  let number = 0;

  cleaned.split('').forEach((char) => {
    if (CHINESE_NUMBER_MAP[char] !== undefined) {
      number = CHINESE_NUMBER_MAP[char];
      return;
    }

    const unit = CHINESE_UNIT_MAP[char];

    if (!unit) {
      return;
    }

    if (unit === 10000) {
      section = (section + (number || 0)) * unit;
      total += section;
      section = 0;
      number = 0;
      return;
    }

    section += (number || 1) * unit;
    number = 0;
  });

  return total + section + number;
}

function parseAmountToken(token = '') {
  const cleaned = token
    .replace(/人民币|礼金|礼钱|随礼|收礼/g, '')
    .replace(/[¥￥]/g, '')
    .replace(/元整/g, '元')
    .replace(/[Ｋｋ]/g, 'k')
    .replace(/[Ｗｗ]/g, 'w')
    .replace(/[,，\s]/g, '')
    .replace(/元/g, '')
    .trim();

  if (!cleaned) {
    return 0;
  }

  const compactAmount = cleaned.match(/^(\d+(?:\.\d+)?)([kKwW十百千万萬])$/);

  if (compactAmount) {
    const value = Number(compactAmount[1]);
    const unit = compactAmount[2].toLowerCase();
    const multiplier = AMOUNT_SUFFIX_MULTIPLIER[unit] || AMOUNT_SUFFIX_MULTIPLIER[compactAmount[2]] || 1;

    return value * multiplier;
  }

  const segmentedPattern = /(\d+(?:\.\d+)?)([kKwW十百千万萬])/g;
  let segmentedMatched = false;
  let segmentedTotal = 0;
  let match = segmentedPattern.exec(cleaned);

  while (match) {
    const value = Number(match[1]);
    const unit = match[2].toLowerCase();
    const multiplier = AMOUNT_SUFFIX_MULTIPLIER[unit] || AMOUNT_SUFFIX_MULTIPLIER[match[2]] || 1;
    segmentedTotal += value * multiplier;
    segmentedMatched = true;
    match = segmentedPattern.exec(cleaned);
  }

  if (segmentedMatched && cleaned.replace(segmentedPattern, '') === '') {
    return segmentedTotal;
  }

  const digitValue = cleaned.match(/^\d+(?:\.\d+)?$/);

  if (digitValue) {
    return Number(digitValue[0]);
  }

  const decimalParts = cleaned.split('点');

  if (decimalParts.length === 2) {
    const integerPart = parseChineseInteger(decimalParts[0]);
    const decimalPart = decimalParts[1]
      .split('')
      .map((char) => CHINESE_NUMBER_MAP[char] ?? '')
      .join('');

    return Number(`${integerPart}.${decimalPart}`);
  }

  return parseChineseInteger(cleaned);
}

function normalizeImportedRecords(records = []) {
  return records
    .filter((item) => item && item.name && item.amount > 0)
    .map((item, index) => ({
      key: `${Date.now()}_${index}_${Math.random().toString(16).slice(2, 6)}`,
      name: item.name.trim(),
      amount: Number(Number(item.amount).toFixed(2)),
      remark: (item.remark || '').trim()
    }));
}

function parseLineRecord(line = '') {
  const cleaned = normalizeLineText(line);

  if (!cleaned) {
    return null;
  }

  const directDigitMatch = cleaned.match(/([零一二两三四五六七八九十百千万萬点\d.kKwW]+)(?:\s*元)?$/);

  if (directDigitMatch) {
    const amount = parseAmountToken(directDigitMatch[1]);
    const name = cleaned
      .slice(0, directDigitMatch.index)
      .replace(/[^\u4e00-\u9fa5A-Za-z·\s]/g, '')
      .trim();

    if (name && amount > 0) {
      return {
        name,
        amount
      };
    }
  }

  let bestMatch = null;

  for (let index = 1; index < cleaned.length; index += 1) {
    const amountToken = cleaned.slice(index).trim();

    if (!/^[零一二两三四五六七八九\d][零一二两三四五六七八九十百千万萬点.kKwW\d]*(?:元)?$/.test(amountToken)) {
      continue;
    }

    if (!/[十百千万萬点.kKwW\d元]/.test(amountToken)) {
      continue;
    }

    const amount = parseAmountToken(amountToken);
    const name = cleaned
      .slice(0, index)
      .replace(/[^\u4e00-\u9fa5A-Za-z·\s]/g, '')
      .trim();

    if (/[十百千万萬点]/.test(name)) {
      continue;
    }

    if (name && amount > 0) {
      bestMatch = {
        name,
        amount
      };
    }
  }

  return bestMatch;
}

function parseLineRecords(line = '') {
  const cleaned = normalizeLineText(line);

  if (!cleaned) {
    return [];
  }

  const matches = [];
  const pattern = /([\u4e00-\u9fa5A-Za-z·]{1,20})\s*([零一二两三四五六七八九\d][零一二两三四五六七八九十百千万萬点.kKwW\d]*(?:\.\d+)?(?:[kKwW千萬万])?)(?:\s*元)?/g;
  let matched = pattern.exec(cleaned);

  while (matched) {
    const name = String(matched[1] || '').trim();
    const amount = parseAmountToken(matched[2] || '');

    if (name && !/[十百千万萬点]/.test(name) && amount > 0) {
      matches.push({
        name,
        amount
      });
    }
    matched = pattern.exec(cleaned);
  }

  if (matches.length) {
    return matches;
  }

  const single = parseLineRecord(cleaned);
  return single ? [single] : [];
}

function parseVoiceText(text = '') {
  const lines = sanitizeText(text)
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean);

  const parsed = lines.reduce((result, item) => {
    return result.concat(parseLineRecords(item));
  }, []);
  return normalizeImportedRecords(parsed);
}

function parseTabularText(text = '') {
  const lines = String(text)
    .replace(/\r/g, '\n')
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean);

  const rows = [];

  lines.forEach((line) => {
    const columns = line
      .split(/\t|,|，/)
      .map((item) => item.trim())
      .filter((item) => item !== '');

    if (!columns.length) {
      return;
    }

    if (/姓名/.test(columns[0]) && /金额/.test(columns[1] || '')) {
      return;
    }

    if (columns.length === 1) {
      rows.push(...parseLineRecords(columns[0]));
      return;
    }

    const amount = parseAmountToken(columns[1]);

    if (!columns[0] || amount <= 0) {
      return;
    }

    rows.push({
      name: columns[0],
      amount,
      remark: columns[2] || ''
    });
  });

  return normalizeImportedRecords(rows);
}

module.exports = {
  normalizeImportedRecords,
  parseAmountToken,
  parseTabularText,
  parseVoiceText
};
