import { levels, match, reserve } from './math.js';

/** @typedef {'buy' | 'sell'} Side */
/** @typedef {'limit' | 'market'} OrderType */
/** @typedef {'room' | 'even' | 'gap'} Forecast */
/** @typedef {{months?: number, forecast?: Forecast, verified?: boolean}} ReserveState */
/** @typedef {{side: Side, type: OrderType, price: number, qty: number}} Order */
/** @typedef {{order?: Partial<Order>, step?: number | null}} BookState */
/** @typedef {{price: number, size: number, amount: number}} Fill */

const formatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 });
const num = (number) => formatter.format(number);
const yuan = (number) => num(number) + ' 元';
const shares = (number) => num(number) + ' 份';
let widgetCount = 0;

/**
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} tag
 * @param {string} [className]
 * @param {string} [content]
 * @returns {HTMLElementTagNameMap[K]}
 */
function node(tag, className, content) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (content) element.textContent = content;
  return element;
}

function button(text, className = 'button-secondary') {
  const control = node('button', className, text);
  control.type = 'button';
  return control;
}

function title(section, id, name, note) {
  const header = node('header', 'lab-header');
  const heading = node('h2', '', name);
  heading.id = id;
  section.setAttribute('aria-labelledby', id);
  header.append(heading, node('span', 'lab-sample', note));
  return header;
}

/**
 * @template {string} T
 * @param {string} name
 * @param {string} caption
 * @param {Array<[T, string]>} options
 * @param {T} current
 * @param {(value: T) => void} change
 */
function choiceGroup(name, caption, options, current, change) {
  const field = node('fieldset', 'lab-choice-group');
  field.append(node('legend', '', caption));
  const choices = node('div', 'lab-choices');
  const controls = options.map(([value, label]) => {
    const wrapper = node('label', 'lab-choice');
    const radio = node('input');
    radio.type = 'radio';
    radio.name = name;
    radio.value = value;
    radio.checked = value === current;
    radio.addEventListener('change', () => change(value));
    wrapper.append(radio, node('span', '', label));
    choices.append(wrapper);
    return radio;
  });
  field.append(choices);
  return { field, controls };
}

function reserveLegend(label, tone) {
  const entry = node('div', 'reserve-legend-entry');
  entry.dataset.tone = tone;
  const name = node('dt', '', label);
  const value = node('dd');
  entry.append(name, value);
  return { entry, name, value };
}

function allocationBand(label, tone) {
  const item = node('span', 'reserve-band', label);
  item.dataset.tone = tone;
  return item;
}

/**
 * @param {HTMLElement} root
 * @param {ReserveState} initial
 * @param {(state: ReserveState) => void} save
 */
export function mountReserve(root, initial, save) {
  const id = 'reserve-' + ++widgetCount;
  const section = node('section', 'lab reserve-lab');
  const header = title(section, id, '分配三万元', '模拟数据');
  const controls = node('div', 'reserve-controls');
  const controlTitle = node('label', 'reserve-control-title', '应急金留几个月？');
  controlTitle.htmlFor = id + '-months';
  const monthCount = node('strong', 'reserve-month-count');
  const track = node('div', 'reserve-track');
  const decrement = button('−', 'button-secondary reserve-step');
  const increment = button('+', 'button-secondary reserve-step');
  decrement.setAttribute('aria-label', '减少一个月');
  increment.setAttribute('aria-label', '增加一个月');
  const slider = node('input', 'reserve-slider');
  slider.id = controlTitle.htmlFor;
  slider.type = 'range';
  slider.min = '1';
  slider.max = '9';
  slider.step = '1';
  slider.setAttribute('aria-describedby', id + '-rate');
  const range = node('div', 'reserve-range');
  const ticks = node('div', 'reserve-ticks');
  ticks.setAttribute('aria-hidden', 'true');
  ticks.append(node('span', '', '1 个月'), node('span', '', '9 个月'));
  range.append(slider, ticks);
  track.append(decrement, range, increment);
  const rate = node('p', 'lab-muted reserve-rate', '每增加一个月，就多留 4,000 元。');
  rate.id = id + '-rate';
  controls.append(controlTitle, monthCount, track, rate);

  const diagram = node('div', 'reserve-diagram lab-dark');
  const reading = node('div', 'reserve-reading');
  const source = node('div', 'reserve-source');
  const savings = node('strong');
  source.append(node('span', '', '手里的存款'), savings);
  const outcome = node('div', 'reserve-outcome');
  const outcomeLabel = node('span');
  const outcomeAmount = node('strong');
  outcome.append(outcomeLabel, outcomeAmount);
  reading.append(source, outcome);
  const chassis = node('div', 'reserve-chassis');
  chassis.setAttribute('aria-hidden', 'true');
  const bar = node('div', 'reserve-bar');
  const tuitionBand = allocationBand('学费', 'tuition');
  const reserveBand = allocationBand('应急金', 'reserve');
  const availableBand = allocationBand('可投资', 'available');
  bar.append(tuitionBand, reserveBand, availableBand);
  const deficitTrack = node('div', 'reserve-deficit-track');
  const deficitBand = node('div', 'reserve-deficit-band');
  deficitTrack.append(deficitBand);
  chassis.append(bar, deficitTrack);

  const figures = node('dl', 'reserve-legend');
  const tuitionFigure = reserveLegend('先留学费', 'tuition');
  const reserveFigure = reserveLegend('已留应急金', 'reserve');
  const availableFigure = reserveLegend('剩余可投资', 'available');
  figures.append(tuitionFigure.entry, reserveFigure.entry, availableFigure.entry);
  const equation = node('p', 'reserve-equation');
  diagram.append(reading, chassis, figures, equation);

  const prediction = node('div', 'reserve-prediction');
  const predictionActions = node('div', 'reserve-prediction-controls');
  const verify = button('切到 7 个月验证');
  const predictionFeedback = node('p', 'lab-feedback');
  predictionFeedback.setAttribute('role', 'status');
  const status = node('p', 'lab-feedback reserve-status');
  status.setAttribute('role', 'status');
  const previous = node('p', 'reserve-change');
  /** @type {Forecast | null} */
  let forecast = ['room', 'even', 'gap'].includes(initial?.forecast) ? initial.forecast : null;
  let verified = Boolean(initial?.verified && forecast);
  let months = Number.isInteger(initial?.months) && initial.months >= 1 && initial.months <= 9
    ? initial.months
    : 4;
  /** @type {Array<[Forecast, string]>} */
  const options = [['room', '有钱可投'], ['even', '刚好分完'], ['gap', '应急金不够']];
  const choice = choiceGroup(id + '-predict', '如果留够 7 个月，会怎样？', options, forecast, (value) => {
    forecast = value;
    verified = false;
    updatePrediction();
    saveState();
  });
  predictionActions.append(choice.field, verify);
  prediction.append(predictionActions, predictionFeedback);
  section.append(header, controls, diagram, status, previous, prediction);
  root.replaceChildren(section);
  render();

  function saveState() {
    save({ months, forecast, verified });
  }

  function updatePrediction() {
    verify.setAttribute('aria-disabled', String(!forecast));
    if (!forecast) {
      predictionFeedback.textContent = '先选一个结果，再切到 7 个月验证。';
      return;
    }
    if (!verified) {
      predictionFeedback.textContent = '预测已记录。切到 7 个月后，对照图上的结果。';
      return;
    }
    const seven = reserve(7);
    const answer = seven.gap ? 'gap' : seven.available ? 'room' : 'even';
    const verdict = forecast === answer ? '猜对了。' : '对照一下。';
    predictionFeedback.textContent = verdict + '留 7 个月需要 ' + yuan(seven.target) +
      '，学费之外只有 ' + yuan(seven.funded) + '，因此应急金还缺 ' + yuan(seven.gap) + '。';
  }

  function render(from = months) {
    const result = reserve(months);
    slider.value = String(months);
    slider.setAttribute('aria-valuetext', months + ' 个月');
    monthCount.textContent = months + ' 个月';
    decrement.setAttribute('aria-disabled', String(months === 1));
    increment.setAttribute('aria-disabled', String(months === 9));
    savings.textContent = yuan(result.savings);
    outcomeLabel.textContent = result.gap ? '应急金缺口' : '最多可投资';
    outcomeAmount.textContent = yuan(result.gap || result.available);
    outcome.dataset.gap = String(Boolean(result.gap));
    const portions = [result.tuition, result.funded, result.available];
    [tuitionBand, reserveBand, availableBand].forEach((band, index) => {
      band.style.inlineSize = 100 * portions[index] / result.savings + '%';
      band.dataset.empty = String(portions[index] === 0);
    });
    tuitionFigure.value.textContent = yuan(result.tuition);
    reserveFigure.value.textContent = yuan(result.funded);
    availableFigure.value.textContent = yuan(result.available);
    deficitTrack.dataset.visible = String(Boolean(result.gap));
    deficitBand.style.inlineSize = 100 * result.gap / result.savings + '%';
    equation.textContent = yuan(result.savings) + ' − ' + yuan(result.tuition) + ' − ' +
      yuan(result.target) + ' ＝ ' + yuan(result.savings - result.tuition - result.target);
    status.textContent = result.gap
      ? '可投资额是 0 元。现有存款先留学费，再留 ' + yuan(result.funded) +
        ' 应急金，离目标还差 ' + yuan(result.gap) + '。斜纹表示这笔缺口。'
      : '先留学费，再为 ' + months + ' 个月留出 ' + yuan(result.funded) +
        ' 应急金。现在最多可投资 ' + yuan(result.available) + '。';
    if (from !== months) {
      const difference = result.target - reserve(from).target;
      previous.textContent = '应急金目标从 ' + from + ' 个月调到 ' + months + ' 个月，' +
        (difference > 0 ? '增加 ' : '减少 ') + yuan(Math.abs(difference)) + '。';
    }
    updatePrediction();
  }

  function setMonths(next, checkForecast = next === 7) {
    if (next < 1 || next > 9) return;
    const from = months;
    months = next;
    if (checkForecast && forecast) verified = true;
    render(from);
    saveState();
  }

  slider.addEventListener('input', () => setMonths(slider.valueAsNumber));
  decrement.addEventListener('click', () => setMonths(months - 1));
  increment.addEventListener('click', () => setMonths(months + 1));
  verify.addEventListener('click', () => {
    if (forecast) setMonths(7, true);
  });
}

const defaultOrder = { side: 'buy', type: 'limit', price: 10, qty: 100 };
const depthMax = Math.max(...levels.buy.map((level) => level.size), ...levels.sell.map((level) => level.size));

function createDepthRow(direction, level, rank) {
  const row = node('tr', 'book-row');
  row.dataset.direction = direction;
  const label = node('th', 'book-rank', (direction === 'ask' ? '卖' : '买') + (rank === 0 ? '一' : '二'));
  label.scope = 'row';
  const caption = node('span', 'book-row-caption');
  label.append(caption);
  const price = node('td', 'book-price', num(level.price));
  if (rank === 0) price.classList.add('book-best');
  const depth = node('td', 'book-depth');
  const bar = node('span', 'book-depth-bar');
  bar.setAttribute('aria-hidden', 'true');
  const amount = node('span', 'book-depth-amount');
  depth.append(bar, amount);
  row.append(label, price, depth);
  return { row, bar, amount, caption, level, direction, rank };
}

function depthTable() {
  const table = node('table', 'book-table');
  const caption = node('caption', 'sr-only', '当前盘口挂单');
  const header = node('thead');
  const columnNames = node('tr');
  for (const name of ['档位', '价／元', '余量／份']) {
    const cell = node('th', '', name);
    cell.scope = 'col';
    columnNames.append(cell);
  }
  header.append(columnNames);
  const body = node('tbody');
  const asks = levels.buy.map((item, index) => createDepthRow('ask', item, index));
  const bids = levels.sell.map((item, index) => createDepthRow('bid', item, index));
  const spreadRow = node('tr', 'book-spread-row');
  const spread = node('td', 'book-spread');
  spread.colSpan = 3;
  spreadRow.append(spread);
  body.append(...asks.map(({ row }) => row).reverse(), spreadRow, ...bids.map(({ row }) => row));
  table.append(caption, header, body);
  return { table, asks, bids, spread };
}

function bookInput(label, id, minimum, maximum, step) {
  const wrapper = node('div', 'book-input');
  const name = node('label', '', label);
  name.htmlFor = id;
  const control = node('input');
  control.id = id;
  control.type = 'number';
  control.inputMode = step === '1' ? 'numeric' : 'decimal';
  control.min = minimum;
  control.max = maximum;
  control.step = step;
  control.required = true;
  wrapper.append(name, control);
  return { wrapper, control, name };
}

/** @param {Partial<Order> | undefined} value @returns {Order} */
function restoreOrder(value) {
  return {
    side: value?.side === 'sell' ? 'sell' : 'buy',
    type: value?.type === 'market' ? 'market' : 'limit',
    price: Number.isFinite(value?.price) && value.price >= 0.01 && value.price <= 9999
      ? Math.round(value.price * 100) / 100
      : defaultOrder.price,
    qty: Number.isInteger(value?.qty) && value.qty >= 1 && value.qty <= 100000
      ? value.qty
      : defaultOrder.qty,
  };
}

/**
 * @param {HTMLElement} root
 * @param {BookState} initial
 * @param {(state: BookState) => void} save
 */
export function mountBook(root, initial, save) {
  const id = 'book-' + ++widgetCount;
  const section = node('section', 'lab book-lab');
  const header = title(section, id, '盘口重放', '模拟数据');
  const layout = node('div', 'book-layout');
  const console = node('div', 'book-console lab-dark');
  const bookHead = node('h3', '', '挂单和剩余数量');
  const book = depthTable();
  const depthNote = node('p', 'book-depth-note', '色条长度表示该档还剩多少份。');
  console.append(bookHead, book.table, depthNote);
  const form = node('form', 'book-ticket');
  const settings = node('fieldset', 'book-settings');
  settings.append(node('legend', '', '设置你的订单'));
  let order = restoreOrder(initial?.order);
  const initialCount = match(order).fills.length;
  let step = Number.isInteger(initial?.step) && initial.step >= 0 && initial.step <= initialCount
    ? initial.step
    : null;

  /** @type {Array<[Side, string]>} */
  const sideOptions = [['buy', '买入'], ['sell', '卖出']];
  /** @type {Array<[OrderType, string]>} */
  const typeOptions = [['limit', '限价单'], ['market', '市价单']];
  const side = choiceGroup(id + '-side', '买卖方向', sideOptions, order.side, (value) => {
    order.side = value;
    saveState();
    render();
  });
  const type = choiceGroup(id + '-type', '下单方式', typeOptions, order.type, (value) => {
    order.type = value;
    saveState();
    render();
  });
  const toggles = node('div', 'book-toggles');
  toggles.append(side.field, type.field);
  const inputs = node('div', 'book-inputs');
  const price = bookInput('', id + '-price', '0.01', '9999', '0.01');
  price.control.value = String(order.price);
  const qty = bookInput('数量（份）', id + '-qty', '1', '100000', '1');
  qty.control.value = String(order.qty);
  inputs.append(qty.wrapper, price.wrapper);
  const ticketNote = node('p', 'book-ticket-note lab-muted');
  settings.append(toggles, inputs, ticketNote);

  const primary = button('提交模拟订单', 'button-primary');
  primary.type = 'submit';
  const rewind = button('上一步');
  const reset = button('重置盘口', 'button-quiet');
  const actions = node('div', 'actions book-actions');
  actions.append(primary, rewind, reset);
  form.append(settings, actions);
  layout.append(form, console);

  const log = node('div', 'book-log');
  const logHead = node('h3', '', '撮合过程');
  const tradeStatus = node('p', 'book-status');
  tradeStatus.setAttribute('role', 'status');
  const ledger = node('ol', 'book-ledger');
  const receipt = node('dl', 'book-receipt');
  const filledItem = receiptItem('已成交');
  const remainingItem = receiptItem('待撮合');
  const moneyItem = receiptItem('成交额');
  receipt.append(filledItem.entry, remainingItem.entry, moneyItem.entry);
  log.append(logHead, tradeStatus, ledger, receipt);
  section.append(header, layout, log);
  root.replaceChildren(section);
  render();

  function saveState() {
    save({ order: { ...order }, step });
  }

  function updateInput() {
    if (qty.control.validity.valid) order.qty = qty.control.valueAsNumber;
    if (price.control.validity.valid && order.type === 'limit') order.price = price.control.valueAsNumber;
    saveState();
  }

  qty.control.addEventListener('input', updateInput);
  price.control.addEventListener('input', updateInput);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const fillCount = match(order).fills.length;
    if (step === null) {
      updateInput();
      step = 0;
    } else if (step < fillCount) {
      step += 1;
    } else {
      return;
    }
    saveState();
    render();
  });

  rewind.addEventListener('click', () => {
    if (step === null) return;
    step = step < 1 ? null : step - 1;
    saveState();
    render();
  });

  reset.addEventListener('click', () => {
    if (step === null) return;
    step = null;
    price.control.value = String(order.price);
    qty.control.value = String(order.qty);
    saveState();
    render();
    primary.focus();
  });

  function render() {
    const result = match(order);
    const active = step !== null;
    const done = active && step >= result.fills.length;
    const fills = result.fills.slice(0, step ?? 0);
    const next = active ? result.fills[step] : undefined;
    const last = fills.at(-1);
    const filled = fills.reduce((total, item) => total + item.size, 0);
    const left = order.qty - filled;
    const money = fills.reduce((total, item) => total + item.amount, 0);
    const oppositeSide = order.side === 'buy' ? 'ask' : 'bid';
    const opposite = order.side === 'buy' ? book.asks : book.bids;

    settings.disabled = active;
    price.control.disabled = order.type === 'market';
    price.wrapper.hidden = order.type === 'market';
    price.name.textContent = order.side === 'buy' ? '最高买价（元）' : '最低卖价（元）';
    ticketNote.textContent = order.type === 'market'
      ? '按盘口报价依次成交，本练习只使用这两档。'
      : order.side === 'buy'
        ? '只接受等于或低于最高买价的报价。'
        : '只接受等于或高于最低卖价的报价。';

    primary.setAttribute('aria-disabled', String(done));
    primary.textContent = done ? '本次撮合已结束' : active ? '成交下一档' : '提交模拟订单';
    rewind.setAttribute('aria-disabled', String(!active));
    rewind.textContent = step === 0 ? '回到下单' : '上一步';
    reset.setAttribute('aria-disabled', String(!active));

    const nextQuote = opposite.find(({ level }) => level.size > (fills.find((fill) => fill.price === level.price)?.size ?? 0));
    for (const entry of [...book.asks, ...book.bids]) {
      const { row, bar, amount, caption, level, direction } = entry;
      const consumed = direction === oppositeSide ? fills.find((fill) => fill.price === level.price)?.size ?? 0 : 0;
      const remaining = level.size - consumed;
      const isNext = next?.price === level.price && direction === oppositeSide;
      const isLatest = last?.price === level.price && direction === oppositeSide;
      const blocked = done && left && order.type === 'limit' && entry === nextQuote;
      row.dataset.state = isLatest ? 'latest' : isNext ? 'next' : blocked ? 'blocked' : remaining === 0 ? 'empty' : '';
      caption.textContent = isLatest ? '刚成交' : isNext ? '下一档' : blocked ? '限价拦住' : remaining === 0 ? '已用完' : '';
      bar.style.inlineSize = remaining / depthMax * 100 + '%';
      amount.textContent = num(remaining);
      amount.title = '原有 ' + shares(level.size) + '，剩 ' + shares(remaining);
    }

    const bestAsk = book.asks.find(({ level }) => oppositeSide !== 'ask' ||
      level.size > (fills.find((fill) => fill.price === level.price)?.size ?? 0));
    const bestBid = book.bids.find(({ level }) => oppositeSide !== 'bid' ||
      level.size > (fills.find((fill) => fill.price === level.price)?.size ?? 0));
    book.spread.textContent = bestAsk && bestBid
      ? '最优买卖价差 ' + yuan(bestAsk.level.price - bestBid.level.price)
      : '一侧的报价已用完';

    ledger.replaceChildren(...fills.map((fill) => node('li', '', shares(fill.size) + ' × ' +
      yuan(fill.price) + ' ＝ ' + yuan(fill.amount))));
    ledger.hidden = !fills.length;
    receipt.hidden = !active;
    filledItem.value.textContent = shares(filled);
    remainingItem.name.textContent = done ? '未成交' : '待撮合';
    remainingItem.value.textContent = shares(left);
    moneyItem.name.textContent = order.side === 'buy' ? '支付' : '收到';
    moneyItem.value.textContent = yuan(money);
    logHead.textContent = done ? '成交回执' : '撮合过程';
    const filledMessage = last ? '刚以 ' + yuan(last.price) + ' 成交 ' + shares(last.size) + '。' : '';

    if (!active) {
      tradeStatus.textContent = '提交后先找对手方的最优报价，再逐档成交。';
    } else if (!done) {
      tradeStatus.textContent = filledMessage + '下一档可以用 ' + yuan(next.price) + ' 成交 ' + shares(next.size) + '。';
    } else if (!left) {
      tradeStatus.textContent = filledMessage + '全部成交。本练习未计费用。';
    } else if (order.type === 'limit' && nextQuote) {
      const relation = order.side === 'buy' ? '高于最高买价' : '低于最低卖价';
      tradeStatus.textContent = filledMessage + '下一档 ' + yuan(nextQuote.level.price) + relation + ' ' +
        yuan(order.price) + '。剩余 ' + shares(left) + ' 在本练习中不挂回盘口。';
    } else {
      tradeStatus.textContent = filledMessage + '对手方的报价已用完。剩余 ' + shares(left) + ' 未成交。';
    }
  }
}

function receiptItem(label) {
  const entry = node('div');
  const name = node('dt', '', label);
  const value = node('dd');
  entry.append(name, value);
  return { entry, name, value };
}
