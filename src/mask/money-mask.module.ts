import {NgModule} from '@angular/core';
import {MoneyMaskDirective} from './money-mask.directive';

@NgModule({
  imports: [MoneyMaskDirective],
  exports: [MoneyMaskDirective]
})
export class MoneyMaskModule {}
