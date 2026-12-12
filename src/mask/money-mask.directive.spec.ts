import {Component, signal, Type} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {FormsModule, NgModel} from '@angular/forms';
import {By} from '@angular/platform-browser';
import {MoneyMaskDirective} from './money-mask.directive';
import {MoneyMaskModule} from './money-mask.module';
import {MoneyMaskOptions} from './money-mask.provider';

@Component({
  imports: [FormsModule, MoneyMaskDirective],
  template: `<input appMoneyMask [(ngModel)]="text" [(moneyModel)]="value"
    [moneyMaskOptions]="options()" (moneyModelChange)="emissions.push($event)" [disabled]="disabled()">`
})
class StandaloneHost {
  text = signal('');
  value = signal<number | undefined>(1234.56);
  options = signal<Partial<MoneyMaskOptions>>({});
  emissions: number[] = [];
  disabled = signal(false);
}

@Component({
  imports: [FormsModule, MoneyMaskModule],
  template: `<input mask-money [(ngModel)]="text" [(moneyModel)]="value"
    [money-mask-options]="options()" (moneyModelChange)="emissions.push($event)" [disabled]="disabled()">`
})
class ModuleHost extends StandaloneHost {}

async function createHost(type: Type<StandaloneHost> = StandaloneHost) {
  TestBed.configureTestingModule({imports: [type]});
  const fixture = TestBed.createComponent(type);
  fixture.detectChanges();
  await fixture.whenStable();
  const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
  const control = fixture.debugElement.query(By.directive(NgModel)).injector.get(NgModel).control;
  return {fixture, host: fixture.componentInstance, input, control};
}

function key(input: HTMLInputElement, type: string, value: string): void {
  input.dispatchEvent(new KeyboardEvent(type, {key: value, bubbles: true, cancelable: true}));
}

describe('MoneyMaskDirective', () => {
  afterEach(() => TestBed.resetTestingModule());

  it.each([['standalone', StandaloneHost], ['module', ModuleHost]] as const)('initializes text and number through %s', async (_name, type) => {
    const {input, host, fixture} = await createHost(type);
    expect(input.value).toBe('R$ 1.234,56');
    expect(host.text()).toBe('R$ 1.234,56');
    expect(host.value()).toBe(1234.56);
    expect(host.emissions).toEqual([1234.56]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(host.emissions).toEqual([1234.56]);
  });

  it('updates a number set programmatically without a delayed timer', async () => {
    const {input, host, fixture} = await createHost();
    host.value.set(98.76);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(input.value).toBe('R$ 98,76');
    expect(host.text()).toBe('R$ 98,76');
    expect(host.emissions).toEqual([1234.56, 98.76]);
  });

  it('formats text set through ngModel and updates moneyModel', async () => {
    const {input, host, fixture} = await createHost();
    host.text.set('12,3');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(input.value).toBe('R$ 12,30');
    expect(host.text()).toBe('R$ 12,30');
    expect(host.value()).toBe(12.3);
  });

  it('initializes from text when moneyModel is not supplied', async () => {
    TestBed.configureTestingModule({imports: [StandaloneHost]});
    const fixture = TestBed.createComponent(StandaloneHost);
    fixture.componentInstance.value.set(undefined);
    fixture.componentInstance.text.set('12,3');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toBe(12.3);
    expect(fixture.componentInstance.text()).toBe('R$ 12,30');
  });

  it.each([['standalone', StandaloneHost], ['module', ModuleHost]] as const)('applies options and reformats on runtime changes through %s', async (_name, type) => {
    const {input, host, fixture} = await createHost(type);
    host.options.set({prefix: '$ ', thousands: ',', decimal: '.', allowNegative: false});
    fixture.detectChanges();
    await fixture.whenStable();
    expect(input.value).toBe('$ 1,234.56');
    expect(host.text()).toBe('$ 1,234.56');
    expect(host.value()).toBe(1234.56);
  });

  it.each([
    ['BRL', {}, 1234.56, 'R$ 1.234,56'],
    ['USD', {prefix: '$ ', thousands: ',', decimal: '.'}, 1234.56, '$ 1,234.56'],
    ['EUR', {prefix: '', suffix: ' €', thousands: '\u202f', decimal: ','}, 1234.56, '1\u202f234,56 €'],
    ['JPY', {prefix: '¥ ', thousands: ',', decimal: '.', precision: 0}, 1234, '¥ 1,234'],
    ['KWD', {prefix: 'KD ', thousands: ',', decimal: '.', precision: 3}, 1234.567, 'KD 1,234.567']
  ] as const)('formats and pastes %s without changing magnitude', async (_currency, options, value, text) => {
    const {input, host, fixture} = await createHost();
    host.options.set(options);
    host.value.set(value);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(input.value).toBe(text);
    expect(host.text()).toBe(text);
    expect(host.value()).toBe(value);
    input.setSelectionRange(0, input.value.length);
    const paste = new Event('paste', {bubbles: true, cancelable: true});
    Object.defineProperty(paste, 'clipboardData', {value: {getData: () => text}});
    input.dispatchEvent(paste);
    await fixture.whenStable();
    expect(input.value).toBe(text);
    expect(host.value()).toBe(value);
  });

  it.each([
    ['number-only selection', 3, 11],
    ['no selection at the end', 11, 11],
    ['partial number selection', 4, 5]
  ] as const)('pastes a decimal amount with %s', async (_name, start, end) => {
    const {input, host, fixture} = await createHost();
    input.setSelectionRange(start, end);
    const paste = new Event('paste', {bubbles: true, cancelable: true});
    Object.defineProperty(paste, 'clipboardData', {value: {getData: () => '12,3'}});
    input.dispatchEvent(paste);
    await fixture.whenStable();
    expect(input.value).toBe('R$ 12,30');
    expect(host.text()).toBe('R$ 12,30');
    expect(host.value()).toBe(12.3);
  });

  it('pastes a whole integer amount into a zero field without selecting affixes', async () => {
    const {input, host, fixture} = await createHost();
    host.value.set(0);
    fixture.detectChanges();
    await fixture.whenStable();
    input.setSelectionRange(input.value.length, input.value.length);
    const paste = new Event('paste', {bubbles: true, cancelable: true});
    Object.defineProperty(paste, 'clipboardData', {value: {getData: () => '1234'}});
    input.dispatchEvent(paste);
    await fixture.whenStable();
    expect(input.value).toBe('R$ 1.234,00');
    expect(host.value()).toBe(1234);
  });

  it('allows a digit-only paste to replace part of an existing amount', async () => {
    const {input, host, fixture} = await createHost();
    input.setSelectionRange(9, 11);
    const paste = new Event('paste', {bubbles: true, cancelable: true});
    Object.defineProperty(paste, 'clipboardData', {value: {getData: () => '99'}});
    input.dispatchEvent(paste);
    await fixture.whenStable();
    expect(input.value).toBe('R$ 1.234,99');
    expect(host.value()).toBe(1234.99);
  });

  it.each([
    ['after the suffix', 100, '2 USD 12.345,67 /3', 12345.67],
    ['before the prefix', 0, '2 USD 71.234,56 /3', 71234.56]
  ] as const)('excludes numeric affixes when typing %s', async (_name, position, text, value) => {
    const {input, host, fixture} = await createHost();
    host.options.set({prefix: '2 USD ', suffix: ' /3'});
    fixture.detectChanges();
    await fixture.whenStable();
    input.setSelectionRange(position, position);
    key(input, 'keypress', '7');
    await fixture.whenStable();
    expect(input.value).toBe(text);
    expect(host.text()).toBe(text);
    expect(host.value()).toBe(value);
    expect(input.selectionStart).toBeGreaterThanOrEqual(6);
    expect(input.selectionStart).toBeLessThanOrEqual(text.indexOf(' /3'));
  });

  it('clamps native beforeinput editing to the amount before a numeric suffix', async () => {
    const {input, host, fixture} = await createHost();
    host.options.set({prefix: '2 USD ', suffix: ' /3'});
    fixture.detectChanges();
    await fixture.whenStable();
    input.setSelectionRange(input.value.length, input.value.length);
    const before = new InputEvent('beforeinput', {inputType: 'insertText', data: '7', bubbles: true, cancelable: true});
    input.dispatchEvent(before);
    const start = input.selectionStart!;
    const end = input.selectionEnd!;
    expect(start).toBe(input.value.indexOf(' /3'));
    if (!before.defaultPrevented) {
      input.value = input.value.slice(0, start) + '7' + input.value.slice(end);
      input.dispatchEvent(new InputEvent('input', {inputType: 'insertText', data: '7', bubbles: true}));
    }
    await fixture.whenStable();
    expect(input.value).toBe('2 USD 12.345,67 /3');
    expect(host.value()).toBe(12345.67);
  });

  it('protects numeric affixes from deletion at the amount boundaries', async () => {
    const {input, host, fixture} = await createHost();
    host.options.set({prefix: '2 USD ', suffix: ' /3'});
    fixture.detectChanges();
    await fixture.whenStable();
    input.setSelectionRange(0, 0);
    key(input, 'keydown', 'Backspace');
    input.setSelectionRange(input.value.length, input.value.length);
    key(input, 'keydown', 'Delete');
    await fixture.whenStable();
    expect(input.value).toBe('2 USD 1.234,56 /3');
    expect(host.value()).toBe(1234.56);
    input.setSelectionRange(input.value.length, input.value.length);
    const before = new InputEvent('beforeinput', {inputType: 'deleteContentBackward', bubbles: true, cancelable: true});
    input.dispatchEvent(before);
    await fixture.whenStable();
    expect(before.defaultPrevented).toBe(true);
    expect(input.value).toBe('2 USD 123,45 /3');
    expect(host.value()).toBe(123.45);
  });

  it('clamps a cut selection to the amount, preserving numeric affixes', async () => {
    const {input, host, fixture} = await createHost();
    host.options.set({prefix: '2 USD ', suffix: ' /3'});
    fixture.detectChanges();
    await fixture.whenStable();
    input.setSelectionRange(0, input.value.length);
    input.dispatchEvent(new Event('cut', {bubbles: true}));
    expect(input.selectionStart).toBe(6);
    expect(input.selectionEnd).toBe(input.value.indexOf(' /3'));
    input.value = input.value.slice(0, input.selectionStart!) + input.value.slice(input.selectionEnd!);
    input.dispatchEvent(new InputEvent('input', {inputType: 'deleteByCut', bubbles: true}));
    await Promise.resolve();
    await fixture.whenStable();
    expect(input.value).toBe('2 USD 0,00 /3');
    expect(host.value()).toBe(0);
  });

  it.each([['standalone', StandaloneHost], ['module', ModuleHost]] as const)('preserves pristine during initialization and external updates through %s', async (_name, type) => {
    const {host, fixture, input, control} = await createHost(type);
    expect(control.pristine).toBe(true);
    expect(control.touched).toBe(false);
    expect(control.value).toBe('R$ 1.234,56');
    host.text.set('12,3');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(host.text()).toBe('R$ 12,30');
    expect(host.value()).toBe(12.3);
    expect(control.value).toBe('R$ 12,30');
    expect(control.pristine).toBe(true);
    expect(control.touched).toBe(false);
    host.value.set(98.76);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(control.value).toBe('R$ 98,76');
    expect(host.text()).toBe('R$ 98,76');
    expect(control.pristine).toBe(true);
    input.setSelectionRange(0, input.value.length);
    key(input, 'keypress', '1');
    await fixture.whenStable();
    expect(control.dirty).toBe(true);
    expect(control.value).toBe('R$ 0,01');
    host.value.set(12.34);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(control.dirty).toBe(true);
    expect(control.value).toBe('R$ 12,34');
  });

  it.each([
    ['numeric prefix', {prefix: '2', affixesStay: false}, 2.34, '22,34', '2,34'],
    ['negative numeric prefix', {prefix: '2', affixesStay: false}, -2.34, '-22,34', '-2,34'],
    ['numeric suffix', {prefix: '', suffix: '4', affixesStay: false}, 2.34, '2,344', '2,34'],
    ['negative numeric suffix', {prefix: '', suffix: '4', affixesStay: false}, -2.34, '-2,344', '-2,34']
  ] as const)('preserves the amount through blur/focus with %s', async (_name, options, value, visible, hidden) => {
    const {input, host, fixture, control} = await createHost();
    host.options.set(options);
    host.value.set(value);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(input.value).toBe(visible);
    for (let cycle = 0; cycle < 2; cycle++) {
      input.dispatchEvent(new Event('blur'));
      await fixture.whenStable();
      expect(input.value).toBe(hidden);
      expect(host.text()).toBe(hidden);
      expect(host.value()).toBe(value);
      expect(control.value).toBe(hidden);
      input.dispatchEvent(new Event('blur'));
      await fixture.whenStable();
      expect(input.value).toBe(hidden);
      expect(host.value()).toBe(value);
      input.dispatchEvent(new Event('focus'));
      await fixture.whenStable();
      expect(input.value).toBe(visible);
      expect(host.value()).toBe(value);
    }
  });

  it.each(['USD-2 ', '-2 '] as const)('preserves literal hyphens and digits in prefix %s when changing sign', async prefix => {
    const {input, host, fixture} = await createHost();
    host.options.set({prefix, suffix: ' /3'});
    fixture.detectChanges();
    await fixture.whenStable();
    const positive = prefix + '1.234,56 /3';
    expect(input.value).toBe(positive);
    key(input, 'keypress', '+');
    await fixture.whenStable();
    expect(input.value).toBe(positive);
    expect(host.value()).toBe(1234.56);
    key(input, 'keypress', '-');
    await fixture.whenStable();
    expect(input.value).toBe('-' + positive);
    expect(host.value()).toBe(-1234.56);
    key(input, 'keypress', '+');
    await fixture.whenStable();
    expect(input.value).toBe(positive);
    expect(host.value()).toBe(1234.56);
  });

  it.each(['keypress', 'beforeinput'] as const)('checks formatted maxlength for %s insertion', async type => {
    const {input, host, fixture} = await createHost();
    host.options.set({prefix: ''});
    host.value.set(0);
    fixture.detectChanges();
    await fixture.whenStable();
    input.maxLength = 4;
    const insert = (digit: string) => {
      if (type === 'keypress') { key(input, type, digit); }
      else {
        const event = new InputEvent('beforeinput', {inputType: 'insertText', data: digit, bubbles: true, cancelable: true});
        input.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(true);
      }
    };
    input.setSelectionRange(4, 4);
    insert('1');
    await fixture.whenStable();
    expect(input.value).toBe('0,01');
    expect(host.value()).toBe(0.01);
    insert('2');
    insert('3');
    await fixture.whenStable();
    expect(input.value).toBe('1,23');
    expect(host.value()).toBe(1.23);
    insert('4');
    await fixture.whenStable();
    expect(input.value).toBe('1,23');
    expect(host.value()).toBe(1.23);
    input.setSelectionRange(0, input.value.length);
    insert('9');
    await fixture.whenStable();
    expect(input.value).toBe('0,09');
    expect(host.value()).toBe(0.09);
    input.setSelectionRange(0, 0);
    insert('9');
    await fixture.whenStable();
    expect(input.value).toBe('0,09');
    expect(host.value()).toBe(0.09);
  });

  it.each([['standalone', StandaloneHost], ['module', ModuleHost]] as const)('emits each form update once through %s', async (_name, type) => {
    const {input, host, fixture, control} = await createHost(type);
    const values: string[] = [];
    const statuses: string[] = [];
    const valueSubscription = control.valueChanges.subscribe(value => values.push(value));
    const statusSubscription = control.statusChanges.subscribe(status => statuses.push(status));
    host.text.set('12,3');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(values).toEqual(['R$ 12,30']);
    expect(statuses).toEqual(['VALID']);
    expect(control.pristine).toBe(true);
    expect(host.value()).toBe(12.3);
    expect(host.text()).toBe('R$ 12,30');
    host.value.set(98.76);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(values).toEqual(['R$ 12,30', 'R$ 98,76']);
    expect(statuses).toEqual(['VALID', 'VALID']);
    expect(control.pristine).toBe(true);
    input.setSelectionRange(0, input.value.length);
    key(input, 'keypress', '1');
    await fixture.whenStable();
    expect(values).toEqual(['R$ 12,30', 'R$ 98,76', 'R$ 0,01']);
    expect(statuses).toEqual(['VALID', 'VALID', 'VALID']);
    expect(control.dirty).toBe(true);
    valueSubscription.unsubscribe();
    statusSubscription.unsubscribe();
  });

  it('preserves an unprefixed external value after blur', async () => {
    const {input, host, fixture} = await createHost();
    host.options.set({prefix: '2', affixesStay: false});
    host.value.set(2.34);
    fixture.detectChanges();
    await fixture.whenStable();
    input.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    host.text.set('2,35');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(host.value()).toBe(2.35);
    expect(input.value).toBe('22,35');
  });

  it('pastes an unprefixed amount without stripping numeric affixes', async () => {
    const {input, host, fixture} = await createHost();
    host.options.set({prefix: '2', suffix: '4'});
    fixture.detectChanges();
    await fixture.whenStable();
    input.setSelectionRange(0, input.value.length);
    const paste = new Event('paste', {bubbles: true, cancelable: true});
    Object.defineProperty(paste, 'clipboardData', {value: {getData: () => '2,34'}});
    input.dispatchEvent(paste);
    await fixture.whenStable();
    expect(input.value).toBe('22,344');
    expect(host.value()).toBe(2.34);
  });

  it.each(['deleteWordBackward', 'deleteSoftLineBackward', 'deleteHardLineBackward'])('protects the prefix during %s', async inputType => {
    const {input, host, fixture} = await createHost();
    host.options.set({prefix: '2 USD ', suffix: ' /3'});
    fixture.detectChanges();
    await fixture.whenStable();
    input.setSelectionRange(6, 6);
    const event = new InputEvent('beforeinput', {inputType, bubbles: true, cancelable: true});
    input.dispatchEvent(event);
    await fixture.whenStable();
    expect(event.defaultPrevented).toBe(true);
    expect(input.value).toBe('2 USD 1.234,56 /3');
    expect(host.value()).toBe(1234.56);
  });

  it('waits for native input before reformatting a cut', async () => {
    const {input, host, fixture} = await createHost();
    input.setSelectionRange(0, input.value.length);
    input.dispatchEvent(new Event('cut', {bubbles: true}));
    const selection = [input.selectionStart, input.selectionEnd];
    await Promise.resolve();
    expect([input.selectionStart, input.selectionEnd]).toEqual(selection);
    expect(input.value).toBe('R$ 1.234,56');
    input.value = 'R$ ';
    input.dispatchEvent(new InputEvent('input', {inputType: 'deleteByCut', bubbles: true}));
    await fixture.whenStable();
    expect(host.value()).toBe(0);
    expect(input.value).toBe('R$ 0,00');
  });

  it('handles digit entry and deletion while keeping numeric and text models distinct', async () => {
    const {input, host, fixture} = await createHost();
    input.setSelectionRange(0, input.value.length);
    key(input, 'keypress', '1');
    await fixture.whenStable();
    expect(input.value).toBe('R$ 0,01');
    expect(host.text()).toBe('R$ 0,01');
    expect(host.value()).toBe(0.01);
    input.setSelectionRange(input.value.length, input.value.length);
    key(input, 'keypress', '2');
    await fixture.whenStable();
    expect(host.value()).toBe(0.12);
    key(input, 'keydown', 'Backspace');
    await fixture.whenStable();
    expect(host.value()).toBe(0.01);
  });

  it('deletes at the cursor instead of always removing the last digit', async () => {
    const {input, host, fixture} = await createHost();
    input.setSelectionRange(5, 5);
    key(input, 'keydown', 'Backspace');
    await fixture.whenStable();
    expect(input.value).toBe('R$ 234,56');
    expect(host.value()).toBe(234.56);
  });

  it('handles native input events from non-keyboard editing', async () => {
    const {input, host, fixture} = await createHost();
    input.value = '123456';
    input.dispatchEvent(new InputEvent('input', {bubbles: true, inputType: 'insertText'}));
    await fixture.whenStable();
    expect(input.value).toBe('R$ 1.234,56');
    expect(host.value()).toBe(1234.56);
  });

  it('formats a pasted amount with fewer fractional digits', async () => {
    const {input, host, fixture} = await createHost();
    input.setSelectionRange(0, input.value.length);
    const paste = new Event('paste', {bubbles: true, cancelable: true});
    Object.defineProperty(paste, 'clipboardData', {value: {getData: () => '12,3'}});
    input.dispatchEvent(paste);
    await fixture.whenStable();
    expect(paste.defaultPrevented).toBe(true);
    expect(input.value).toBe('R$ 12,30');
    expect(host.text()).toBe('R$ 12,30');
    expect(host.value()).toBe(12.3);
  });

  it('updates after the native cut action and restores empty formatting', async () => {
    const {input, host, fixture} = await createHost();
    input.dispatchEvent(new Event('cut', {bubbles: true}));
    input.value = '';
    input.dispatchEvent(new InputEvent('input', {inputType: 'deleteByCut', bubbles: true}));
    await Promise.resolve();
    await fixture.whenStable();
    expect(input.value).toBe('R$ 0,00');
    expect(host.value()).toBe(0);
  });

  it('preserves maxlength and permits replacement of a selection', async () => {
    const {input, host, fixture} = await createHost();
    input.maxLength = input.value.length;
    input.setSelectionRange(input.value.length, input.value.length);
    key(input, 'keypress', '9');
    await fixture.whenStable();
    expect(host.value()).toBe(1234.56);
    input.setSelectionRange(0, input.value.length);
    key(input, 'keypress', '9');
    await fixture.whenStable();
    expect(host.value()).toBe(0.09);
  });

  it('preserves keyboard shortcuts and handles sign changes', async () => {
    const {input, host, fixture} = await createHost();
    const shortcut = new KeyboardEvent('keypress', {key: 'a', ctrlKey: true, bubbles: true, cancelable: true});
    input.dispatchEvent(shortcut);
    expect(shortcut.defaultPrevented).toBe(false);
    key(input, 'keypress', '-');
    await fixture.whenStable();
    expect(host.value()).toBe(-1234.56);
    expect(input.value).toBe('-R$ 1.234,56');
    key(input, 'keypress', '+');
    await fixture.whenStable();
    expect(host.value()).toBe(1234.56);
  });

  it('marks the control touched and respects allowZero and affixesStay', async () => {
    const {input, host, fixture} = await createHost();
    host.options.set({allowZero: false, affixesStay: false});
    host.value.set(0);
    fixture.detectChanges();
    await fixture.whenStable();
    input.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(input.value).toBe('');
    expect(host.text()).toBe('');
    expect(fixture.debugElement.query(By.directive(NgModel)).injector.get(NgModel).touched).toBe(true);
    host.value.set(12.3);
    fixture.detectChanges();
    await fixture.whenStable();
    input.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(input.value).toBe('12,30');
    input.dispatchEvent(new Event('focus'));
    await fixture.whenStable();
    expect(input.value).toBe('R$ 12,30');
  });

  it('reflects the disabled state', async () => {
    const {input, host, fixture} = await createHost();
    host.disabled.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(input.disabled).toBe(true);
  });

  it.each(['readOnly', 'disabled'] as const)('does not edit a %s input', async state => {
    const {input, host, fixture} = await createHost();
    input[state] = true;
    input.setSelectionRange(0, input.value.length);
    key(input, 'keypress', '9');
    key(input, 'keydown', 'Backspace');
    const paste = new Event('paste', {bubbles: true, cancelable: true});
    Object.defineProperty(paste, 'clipboardData', {value: {getData: () => '99'}});
    input.dispatchEvent(paste);
    await fixture.whenStable();
    expect(input.value).toBe('R$ 1.234,56');
    expect(host.value()).toBe(1234.56);
  });

  it('does not emit from queued work after destruction', async () => {
    const {host, fixture, input} = await createHost();
    host.value.set(1);
    fixture.detectChanges();
    input.dispatchEvent(new Event('cut'));
    const emissions = [...host.emissions];
    fixture.destroy();
    await Promise.resolve();
    expect(host.emissions).toEqual(emissions);
  });
});
