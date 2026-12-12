import {MoneyMaskOptions, MoneyMaskProvider} from './money-mask.provider';
import {InputManager} from './input.manager';

export class MoneyInputService {
  lastValidValue = '';
  maskProvider: MoneyMaskProvider;
  inputManager: InputManager;
  options: MoneyMaskOptions;

  constructor(public elementRef: HTMLInputElement, options: Partial<MoneyMaskOptions>,
              public onchange: (value: string) => void) {
    this.maskProvider = new MoneyMaskProvider(options);
    this.options = this.maskProvider.options;
    this.inputManager = new InputManager(elementRef, this.options);
  }

  get rawValue(): string { return this.elementRef.value; }
  set rawValue(value: string) { this.elementRef.value = value; }
  get value(): number { return this.maskProvider.clear(this.rawValue, this.inputManager.hasAffixes); }
  set value(value: number) {
    this.rawValue = this.maskProvider.fromNumber(value);
    this.inputManager.hasAffixes = true;
  }
  get inputSelection(): {start: number; end: number} { return this.inputManager.inputSelection; }
  get emptyValue(): string { return this.maskProvider.setSymbol(this.maskProvider.defaultMask); }

  updateFieldValue(startPos: number): void {
    const text = this.rawValue;
    const value = this.maskProvider.applyMask(text, this.inputManager.hasAffixes);
    this.inputManager.hasAffixes = true;
    this.inputManager.updateValueAndCursor(value, text.length, startPos);
    this.onchange(this.rawValue);
  }

  changeSign(): void {
    this.rawValue = this.maskProvider.changeSign(this.rawValue, this.inputManager.hasAffixes);
    this.onchange(this.rawValue);
  }

  removeSign(): void {
    this.value = Math.abs(this.value);
    this.onchange(this.rawValue);
  }

  deleteContent(inputType: string): void {
    let {start, end} = this.inputSelection;
    const bounds = this.inputManager.editableRange;
    const value = this.rawValue;
    if (start === end) {
      const backward = inputType.endsWith('Backward');
      if (inputType.includes('Entire')) {
        start = bounds.start;
        end = bounds.end;
      } else if (inputType.includes('Line')) {
        if (backward) { start = bounds.start; } else { end = bounds.end; }
      } else if (backward) {
        if (start <= bounds.start) { return; }
        while (start > bounds.start && !/\d/.test(value[start - 1])) { start--; }
        if (inputType.includes('Word')) {
          while (start > bounds.start && /\d/.test(value[start - 1])) { start--; }
        } else { start = Math.max(bounds.start, start - 1); }
      } else {
        if (end >= bounds.end) { return; }
        while (end < bounds.end && !/\d/.test(value[end])) { end++; }
        if (inputType.includes('Word')) {
          while (end < bounds.end && /\d/.test(value[end])) { end++; }
        } else { end = Math.min(bounds.end, end + 1); }
      }
    }
    this.rawValue = value.slice(0, start) + value.slice(end);
    this.updateFieldValue(start);
  }

  reformatField(): void {
    if (this.value === 0 && !this.options.allowZero) {
      this.rawValue = '';
    } else if (!this.options.affixesStay && this.inputManager.hasAffixes) {
      this.rawValue = this.maskProvider.withoutAffixes(this.rawValue);
      this.inputManager.hasAffixes = false;
    }
    this.onchange(this.rawValue);
  }

  resetSelection(): void {
    const length = this.rawValue.length;
    this.inputManager.setCursorAt(length);
  }

  saveFocusValue(): void {
    this.lastValidValue = this.rawValue;
    this.rawValue = this.maskProvider.fromNumber(this.value);
    this.inputManager.hasAffixes = true;
    this.onchange(this.rawValue);
  }

  waitAndFormat(): void {
    this.rawValue = this.maskProvider.fromNumber(this.value);
    this.inputManager.hasAffixes = true;
    this.onchange(this.rawValue);
  }

  addNumber(key: number): void {
    const {start, end} = this.inputSelection;
    const text = this.rawValue.slice(0, start) + String.fromCharCode(key) + this.rawValue.slice(end);
    const value = this.maskProvider.applyMask(text, this.inputManager.hasAffixes);
    if (this.elementRef.maxLength >= 0 && value.length > this.elementRef.maxLength) { return; }
    this.inputManager.hasAffixes = true;
    this.inputManager.updateValueAndCursor(value, text.length, start + 1);
    this.onchange(this.rawValue);
  }
}
