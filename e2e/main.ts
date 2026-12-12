import {Component, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {bootstrapApplication} from '@angular/platform-browser';
import {MoneyMaskDirective, MoneyMaskOptions} from 'ng2-money-mask';

@Component({
  selector: 'native-fixture',
  imports: [FormsModule, MoneyMaskDirective],
  template: `@for (field of fields; track field.id) {
    <label [for]="field.id">{{field.id}}</label>
    <input [id]="field.id" appMoneyMask [(ngModel)]="field.text"
      [(moneyModel)]="field.value" [moneyMaskOptions]="field.options"
      [attr.data-value]="field.value()" [attr.data-input]="field.lastInput()"
      (input)="record(field.id, $event)">
  }
  <button id="reset-amount" (click)="fields[0].value.set(1234.56)">Reset amount</button>
  <button id="update-plain" (click)="fields[1].text.set('2,35')">Update text</button>`
})
class NativeFixture {
  readonly fields = [
    this.field('amount', 1234.56, {prefix: '2 USD ', suffix: ' /3'}),
    this.field('plain', 2.34, {prefix: '2', affixesStay: false}),
    this.field('paste', 0, {prefix: '2', suffix: '4'})
  ];

  private field(id: string, value: number, options: Partial<MoneyMaskOptions>) {
    return {id, value: signal(value), text: signal(''), options, lastInput: signal('')};
  }

  record(id: string, event: Event): void {
    this.fields.find(field => field.id === id)?.lastInput.set((event as InputEvent).inputType);
  }
}

bootstrapApplication(NativeFixture).catch(error => { console.error(error); });
