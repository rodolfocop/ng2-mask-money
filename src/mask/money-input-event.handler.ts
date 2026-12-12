import {MoneyInputService} from './money-input.service';
import {MoneyMaskOptions} from './money-mask.provider';

export class MoneyInputEventHandler {
  inputService: MoneyInputService;

  constructor(private input: HTMLInputElement, options: Partial<MoneyMaskOptions>, onchange: (value: string) => void) {
    this.inputService = new MoneyInputService(input, options, onchange);
  }

  setValue(value: number): void { this.inputService.value = value; }

  handleKeypress(event: KeyboardEvent): boolean {
    if (this.input.disabled || this.input.readOnly) { return true; }
    if (event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) { return true; }
    event.preventDefault();
    if (/^\d$/.test(event.key)) {
      this.inputService.addNumber(event.key.charCodeAt(0));
    } else if (event.key === '-') {
      this.inputService.changeSign();
    } else if (event.key === '+') {
      this.inputService.removeSign();
    }
    return false;
  }

  handleKeydown(event: KeyboardEvent): boolean {
    if (this.input.disabled || this.input.readOnly) { return true; }
    if (!event.ctrlKey && !event.metaKey && !event.altKey && (event.key === 'Backspace' || event.key === 'Delete')) {
      event.preventDefault();
      this.inputService.deleteContent(event.key === 'Backspace' ? 'deleteContentBackward' : 'deleteContentForward');
      return false;
    }
    return true;
  }

  handleInput(event?: InputEvent): void {
    if (event?.inputType === 'insertFromPaste') {
      this.inputService.waitAndFormat();
    } else {
      this.inputService.updateFieldValue(this.input.selectionStart ?? this.input.value.length);
    }
  }

  handleBeforeInput(event: InputEvent): void {
    if (this.input.disabled || this.input.readOnly) { return; }
    if (event.inputType === 'insertText' && event.data && /^\d$/.test(event.data)) {
      event.preventDefault();
      this.inputService.addNumber(event.data.charCodeAt(0));
    } else if (event.inputType.startsWith('delete') && event.inputType !== 'deleteByCut') {
      event.preventDefault();
      this.inputService.deleteContent(event.inputType);
    } else {
      const {start, end} = this.inputService.inputSelection;
      this.input.setSelectionRange(start, end);
    }
  }

  handlePaste(event: ClipboardEvent): void {
    if (this.input.disabled || this.input.readOnly || !event.clipboardData) { return; }
    event.preventDefault();
    const {start, end} = this.inputService.inputSelection;
    const text = event.clipboardData.getData('text');
    const provider = this.inputService.maskProvider;
    const bounds = this.inputService.inputManager.editableRange;
    const completeAmount = (start === bounds.start && end === bounds.end) ||
      this.inputService.value === 0 || text.includes(this.inputService.options.decimal);
    const value = completeAmount ? provider.applyInput(text) :
      provider.applyMask(this.input.value.slice(0, start) + text + this.input.value.slice(end), this.inputService.inputManager.hasAffixes);
    if (this.input.maxLength >= 0 && value.length > this.input.maxLength) { return; }
    this.inputService.rawValue = value;
    this.inputService.inputManager.hasAffixes = true;
    this.inputService.inputManager.setCursorAt(value.length);
    this.inputService.onchange(value);
  }

  handleBlur(): void { this.inputService.reformatField(); }
  handleFocus(): void { this.inputService.saveFocusValue(); }
}
