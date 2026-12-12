import {
  AfterViewInit, DestroyRef, Directive, ElementRef, forwardRef, inject, Injector, input,
  OnChanges, output, SimpleChanges
} from '@angular/core';
import {ControlValueAccessor, NG_VALUE_ACCESSOR, NgControl} from '@angular/forms';
import {MoneyInputEventHandler} from './money-input-event.handler';
import {MoneyMaskOptions, MoneyMaskProvider} from './money-mask.provider';

@Directive({
  selector: 'input[appMoneyMask],input[mask-money]',
  standalone: true,
  providers: [{provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => MoneyMaskDirective), multi: true}],
  host: {
    '(keypress)': 'inputEventHandler.handleKeypress($event)',
    '(keydown)': 'inputEventHandler.handleKeydown($event)',
    '(input)': 'inputEventHandler.handleInput($event)',
    '(beforeinput)': 'inputEventHandler.handleBeforeInput($event)',
    '(paste)': 'inputEventHandler.handlePaste($event)',
    '(cut)': 'handleCut()',
    '(blur)': 'handleBlur()',
    '(focus)': 'inputEventHandler.handleFocus()',
    '[style.text-align]': '"right"'
  }
})
export class MoneyMaskDirective implements AfterViewInit, OnChanges, ControlValueAccessor {
  readonly moneyModel = input<number>();
  readonly moneyModelChange = output<number>();
  readonly moneyMaskOptions = input<Partial<MoneyMaskOptions>>();
  readonly legacyOptions = input<Partial<MoneyMaskOptions>>(undefined, {alias: 'money-mask-options'});

  private readonly el = inject<ElementRef<HTMLInputElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private ngControl: NgControl | null = null;
  readonly inputEventHandler = new MoneyInputEventHandler(this.el.nativeElement, {}, () => this.notify(true));
  private initialized = false;
  private pending = false;
  private lastText: string | undefined;
  private lastNumber: number | undefined;
  private onChange = (_value: string): void => {};
  private onTouched = (): void => {};

  ngOnChanges(changes: SimpleChanges): void {
    const service = this.inputEventHandler.inputService;
    const value = this.moneyModel() ?? service.value;
    if (changes['moneyMaskOptions'] || changes['legacyOptions']) {
      const provider = new MoneyMaskProvider(this.moneyMaskOptions() ?? this.legacyOptions());
      service.maskProvider = provider;
      service.options = provider.options;
      service.inputManager.options = provider.options;
    }
    this.inputEventHandler.setValue(value);
    if (this.initialized) { this.queueSync(); }
  }

  ngAfterViewInit(): void {
    this.ngControl = this.injector.get(NgControl, null, {self: true});
    this.queueSync();
  }

  writeValue(value: string | null): void {
    this.lastText = value ?? '';
    const service = this.inputEventHandler.inputService;
    if (this.initialized && value === service.rawValue) { return; }
    if (!this.initialized && this.moneyModel() !== undefined) {
      service.value = this.moneyModel()!;
    } else {
      service.rawValue = service.maskProvider.applyInput(value ?? '');
      service.inputManager.hasAffixes = true;
    }
    if (this.initialized) {
      const control = this.ngControl?.control;
      if (control && control.value !== service.rawValue) {
        control.setValue(service.rawValue, {emitEvent: false});
      }
      this.notify();
    }
  }

  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(disabled: boolean): void { this.el.nativeElement.disabled = disabled; }

  private queueSync(): void {
    if (this.pending) { return; }
    this.pending = true;
    queueMicrotask(() => {
      this.pending = false;
      if (this.destroyRef.destroyed) { return; }
      // NgModel queues its initial write before AfterViewInit.
      if (!this.initialized && this.moneyModel() !== undefined) {
        this.inputEventHandler.setValue(this.moneyModel()!);
      }
      this.initialized = true;
      this.notify();
    });
  }

  private notify(userInput = false): void {
    if (this.destroyRef.destroyed) { return; }
    const service = this.inputEventHandler.inputService;
    if (service.rawValue !== this.lastText) {
      this.lastText = service.rawValue;
      if (userInput) {
        this.onChange(service.rawValue);
      } else if (this.ngControl?.control && this.ngControl.control.value !== service.rawValue) {
        this.ngControl.control.setValue(service.rawValue);
      }
    }
    if (service.value !== this.lastNumber) {
      this.lastNumber = service.value;
      this.moneyModelChange.emit(service.value);
    }
  }

  handleCut(): void {
    const {start, end} = this.inputEventHandler.inputService.inputSelection;
    this.el.nativeElement.setSelectionRange(start, end);
  }

  handleBlur(): void { this.inputEventHandler.handleBlur(); this.onTouched(); }
}
