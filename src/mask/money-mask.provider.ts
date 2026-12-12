export interface MoneyMaskOptions {
  allowNegative: boolean;
  precision: number;
  thousands: string;
  decimal: string;
  prefix: string;
  suffix: string;
  allowZero: boolean;
  affixesStay: boolean;
}

export class MoneyMaskProvider {
  options: MoneyMaskOptions;

  constructor(options: Partial<MoneyMaskOptions> = {}) {
    this.options = {
      allowNegative: true, precision: 2, thousands: '.', decimal: ',',
      prefix: 'R$ ', suffix: '', allowZero: true, affixesStay: true,
      ...options
    };
    if (!Number.isInteger(this.options.precision) || this.options.precision < 0 || this.options.precision > 100) {
      throw new RangeError('Money mask precision must be an integer between 0 and 100.');
    }
    if (!this.options.decimal || this.options.decimal === this.options.thousands) {
      throw new Error('Money mask decimal and thousands separators must be distinct.');
    }
  }

  get defaultMask(): string {
    return (0).toFixed(this.options.precision).replace('.', this.options.decimal);
  }

  fromNumber(value: number | null | undefined): string {
    const {allowNegative, precision, thousands, decimal} = this.options;
    const number = Number.isFinite(value) ? Number(value) : 0;
    const [integer, fraction] = Math.abs(number).toFixed(precision).split('.');
    const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, () => thousands);
    return this.setSymbol((number < 0 && allowNegative ? '-' : '') + grouped +
      (precision ? decimal + fraction : ''));
  }

  clear(textValue: string, hasAffixes = true): number {
    const {thousands, decimal, allowNegative} = this.options;
    let text = hasAffixes ? this.withoutAffixes(textValue || '') : textValue || '';
    if (thousands) {
      text = text.split(thousands).join('');
    }
    text = text.split(decimal).join('.').replace(/[^0-9.\-]/g, '');
    const value = Number(text);
    return Number.isFinite(value) ? (allowNegative ? value : Math.abs(value)) : 0;
  }

  applyMask(value: string, hasAffixes = true): string {
    const {allowNegative, precision, thousands, decimal} = this.options;
    const text = hasAffixes ? this.withoutAffixes(value) : value;
    const digits = text.replace(/\D/g, '').padStart(precision + 1, '0');
    const integer = (precision ? digits.slice(0, -precision) : digits).replace(/^0+(?=\d)/, '');
    const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, () => thousands);
    return this.setSymbol((allowNegative && text.includes('-') ? '-' : '') + grouped +
      (precision ? decimal + digits.slice(-precision) : ''));
  }

  apply(value: string, hasAffixes = true): string {
    return this.fromNumber(this.clear(value, hasAffixes));
  }

  applyInput(value: string): string {
    let numeric = value.trim();
    for (const separator of [this.options.thousands, this.options.decimal]) {
      if (separator) { numeric = numeric.split(separator).join(''); }
    }
    return this.apply(value, !/^[+-]?\d*$/.test(numeric));
  }

  setSymbol(value: string): string {
    const {prefix, suffix} = this.options;
    const negative = value.startsWith('-');
    return (negative ? '-' : '') + prefix + (negative ? value.slice(1) : value) + suffix;
  }

  changeSign(value: string, hasAffixes = true): string {
    if (!this.options.allowNegative) {
      return value;
    }
    const text = hasAffixes ? this.withoutAffixes(value) : value;
    return text.startsWith('-') ? value.slice(1) : '-' + value;
  }

  withoutAffixes(value: string): string {
    const {prefix, suffix} = this.options;
    const negative = value.startsWith('-') && !(prefix && value.startsWith(prefix));
    let text = negative ? value.slice(1) : value;
    if (prefix && text.startsWith(prefix)) {
      text = text.slice(prefix.length);
    }
    if (suffix && text.endsWith(suffix)) {
      text = text.slice(0, -suffix.length);
    }
    return (negative ? '-' : '') + text;
  }
}
