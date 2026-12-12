import {MoneyMaskOptions} from './money-mask.provider';

export class InputManager {
  hasAffixes = true;
  constructor(private input: HTMLInputElement, public options: MoneyMaskOptions) {}

  get editableRange(): {start: number; end: number} {
    const prefix = this.hasAffixes ? this.options.prefix : '';
    const suffix = this.hasAffixes ? this.options.suffix : '';
    const value = this.input.value;
    let start = value.startsWith('-') && !(prefix && value.startsWith(prefix)) ? 1 : 0;
    if (prefix && value.startsWith(prefix, start)) { start += prefix.length; }
    const end = suffix && value.endsWith(suffix) ? value.length - suffix.length : value.length;
    return {start, end: Math.max(start, end)};
  }

  get inputSelection(): {start: number; end: number} {
    const {start, end} = this.editableRange;
    return {
      start: Math.max(start, Math.min(this.input.selectionStart ?? start, end)),
      end: Math.max(start, Math.min(this.input.selectionEnd ?? start, end))
    };
  }

  updateValueAndCursor(value: string, oldLength: number, startPos: number): void {
    this.input.value = value;
    this.setCursorAt(startPos + value.length - oldLength);
  }

  setCursorAt(pos: number): void {
    const {start, end} = this.editableRange;
    const cursor = Math.max(start, Math.min(pos, end));
    this.input.setSelectionRange(cursor, cursor);
  }
}
