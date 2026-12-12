import {MoneyMaskProvider} from './money-mask.provider';

describe('MoneyMaskProvider', () => {
  const br = new MoneyMaskProvider();

  it.each([
    [1234.56, 'R$ 1.234,56'], [-1234.56, '-R$ 1.234,56'],
    [0, 'R$ 0,00'], [0.1, 'R$ 0,10'], [12.3, 'R$ 12,30']
  ])('round-trips %s without changing its magnitude', (number, text) => {
    expect(br.fromNumber(number)).toBe(text);
    expect(br.clear(text)).toBe(number);
    expect(br.apply(text)).toBe(text);
  });

  it('uses configured decimal and thousands separators', () => {
    const usd = new MoneyMaskProvider({prefix: '$ ', decimal: '.', thousands: ','});
    expect(usd.fromNumber(1234.56)).toBe('$ 1,234.56');
    expect(usd.clear('$ 1,234.56')).toBe(1234.56);
    expect(usd.apply('$ 12.3')).toBe('$ 12.30');
  });

  it.each([
    ['BRL', {}, 1234.56, 'R$ 1.234,56'],
    ['USD', {prefix: '$ ', thousands: ',', decimal: '.'}, 1234.56, '$ 1,234.56'],
    ['EUR', {prefix: '', suffix: ' €', thousands: '\u202f', decimal: ','}, 1234.56, '1\u202f234,56 €'],
    ['JPY', {prefix: '¥ ', thousands: ',', decimal: '.', precision: 0}, 1234, '¥ 1,234'],
    ['KWD', {prefix: 'KD ', thousands: ',', decimal: '.', precision: 3}, 1234.567, 'KD 1,234.567']
  ] as const)('round-trips %s with its configured precision and affixes', (_currency, options, number, text) => {
    const mask = new MoneyMaskProvider(options);
    expect(mask.fromNumber(number)).toBe(text);
    expect(mask.clear(text)).toBe(number);
    expect(mask.apply(text)).toBe(text);
    expect(mask.applyMask(text)).toBe(text);
  });

  it('supports no grouping and affixes containing digits', () => {
    const mask = new MoneyMaskProvider({thousands: '', prefix: '2 USD ', suffix: ' /3'});
    expect(mask.fromNumber(1234.56)).toBe('2 USD 1234,56 /3');
    expect(mask.clear('2 USD 1234,56 /3')).toBe(1234.56);
    expect(mask.applyMask('2 USD 1234,56 /3')).toBe('2 USD 1234,56 /3');
  });

  it('distinguishes affixed text from unprefixed text with matching digits', () => {
    const mask = new MoneyMaskProvider({prefix: '2', suffix: '4'});
    expect(mask.clear('22,344')).toBe(2.34);
    expect(mask.clear('2,34', false)).toBe(2.34);
    expect(mask.clear('-2,34', false)).toBe(-2.34);
    expect(mask.apply('2,34', false)).toBe('22,344');
    expect(mask.applyMask('2,34', false)).toBe('22,344');
  });

  it('preserves a literal minus in a numeric prefix', () => {
    const mask = new MoneyMaskProvider({prefix: '-2 '});
    expect(mask.fromNumber(2.34)).toBe('-2 2,34');
    expect(mask.clear('-2 2,34')).toBe(2.34);
    expect(mask.clear('--2 2,34')).toBe(-2.34);
    expect(mask.changeSign('-2 2,34')).toBe('--2 2,34');
    expect(mask.changeSign('--2 2,34')).toBe('-2 2,34');
  });

  it('treats numeric-only external text as an amount, not numeric affixes', () => {
    const mask = new MoneyMaskProvider({prefix: '2', suffix: '4'});
    expect(mask.applyInput('2,34')).toBe('22,344');
    expect(mask.applyInput('-2,34')).toBe('-22,344');
    const usd = new MoneyMaskProvider({prefix: 'USD-2 '});
    expect(usd.applyInput('USD-2 1.234,56')).toBe('USD-2 1.234,56');
  });

  it('supports precision zero', () => {
    const mask = new MoneyMaskProvider({precision: 0});
    expect(mask.fromNumber(1234)).toBe('R$ 1.234');
    expect(mask.clear('R$ 1.234')).toBe(1234);
    expect(mask.applyMask('1234')).toBe('R$ 1.234');
  });

  it('does not return a negative number when negatives are disabled', () => {
    const mask = new MoneyMaskProvider({allowNegative: false});
    expect(mask.fromNumber(-12.3)).toBe('R$ 12,30');
    expect(mask.clear('-R$ 12,30')).toBe(12.3);
    expect(mask.changeSign('R$ 12,30')).toBe('R$ 12,30');
  });

  it.each(['', '-', 'invalid', 'R$ 0,00'])('normalizes empty or invalid text %s to zero', text => {
    expect(br.clear(text)).toBe(0);
    expect(br.apply(text)).toBe('R$ 0,00');
  });

  it('normalizes non-finite model values', () => {
    expect(br.fromNumber(NaN)).toBe('R$ 0,00');
    expect(br.fromNumber(Infinity)).toBe('R$ 0,00');
  });

  it('shifts cash-input digits without padding a deleted decimal place', () => {
    expect(br.applyMask('123456')).toBe('R$ 1.234,56');
    expect(br.applyMask('R$ 12,3')).toBe('R$ 1,23');
    expect(br.apply('12,3')).toBe('R$ 12,30');
  });

  it.each([-1, 1.5, 101, NaN])('rejects invalid precision %s', precision => {
    expect(() => new MoneyMaskProvider({precision})).toThrow(RangeError);
  });

  it('rejects ambiguous separators', () => {
    expect(() => new MoneyMaskProvider({decimal: '.'})).toThrow();
    expect(() => new MoneyMaskProvider({decimal: ''})).toThrow();
  });
});
