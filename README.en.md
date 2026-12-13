<div align="center">
  <h1>ng2-money-mask</h1>
  <p><strong>One Angular directive, multiple currencies, synchronized text and numbers.</strong></p>
  <p>
    <img src="https://img.shields.io/badge/Angular-22.3.3-dd0031" alt="Angular 22.3.3" />
    <img src="https://img.shields.io/badge/Node-26_LTS-339933" alt="Node 26 LTS" />
    <img src="https://img.shields.io/badge/version-3.0.0-blue" alt="Version 3.0.0" />
    <img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT" />
  </p>
</div>

[Português](readme.md)

A standalone currency mask directive for Angular. Multiple currencies are supported through configurable symbols, separators and decimal places. `MoneyMaskModule` remains available for applications using NgModules.

The project is being revived to meet a practical need in current Angular applications. Version **3.0.0** replaces the Angular 7 baseline with Angular 22. Track the revival in [Issue #41](https://github.com/rodolfocop/ng2-mask-money/issues/41).

## Overview

Use this directive when an input needs a currency display while the application needs a numeric amount. Each input has its own settings, so BRL, USD, EUR, JPY and currencies with three decimal places can coexist on one screen.

| Capability | Behavior |
| --- | --- |
| Current Angular | Standalone imports, `input()`, `output()` and forms integration. |
| NgModule applications | `MoneyMaskModule` remains available. |
| Multiple currencies | Per-input affixes, separators and precision. |
| Two models | Formatted text in `ngModel`, number in `moneyModel`. |
| Editing | Typing, selections, character/word deletion, cutting and pasting. |
| Distribution | Compiled Angular Package Format library for AOT consumers. |

### In this documentation

[Installation](#installation) · [Usage](#standalone-usage) · [Currencies](#multiple-currencies) · [How it works](#how-it-works) · [Options](#options) · [Development](#development) · [Contributing](#contributing-and-commits)

## Compatibility

| Tool | Version used for this revival |
| --- | --- |
| Angular | 22.3.3 |
| Angular CLI / build | 22.3.1 |
| TypeScript | 6.0.x |
| Node.js | 26.15.0 LTS |

The package uses Angular Package Format, ESM, TypeScript declarations and partial compilation for AOT consumers. Angular is a peer dependency shared with the consuming application.

## Installation

In an application with Angular 22.3.3 or a later release in the 22 series:

```sh
npm install ng2-money-mask@3.0.0
```

### Installation from source

Build and package the local checkout:

```sh
nvm install
nvm use
npm ci
npm test
npm run build
cd dist/ng2-money-mask
npm pack
```

In the consuming Angular application:

```sh
npm install /path/ng2-mask-money/dist/ng2-money-mask/ng2-money-mask-3.0.0.tgz
```

Use the tarball from `dist/ng2-money-mask`. The repository root contains development sources. Releases before 3.0.0 do not provide the Angular 22 support introduced in this revival.

## Standalone usage

```ts
import {Component, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {MoneyMaskDirective, MoneyMaskOptions} from 'ng2-money-mask';

@Component({
  selector: 'app-payment',
  imports: [FormsModule, MoneyMaskDirective],
  template: `
    <label for="amount">Amount (USD)</label>
    <input id="amount" type="text" inputmode="decimal"
      appMoneyMask
      [(ngModel)]="moneyText"
      [(moneyModel)]="moneyValue"
      [moneyMaskOptions]="usd" />
  `
})
export class PaymentComponent {
  readonly moneyText = signal('');
  readonly moneyValue = signal(1234.56);
  readonly usd: Partial<MoneyMaskOptions> = {
    prefix: '$ ', thousands: ',', decimal: '.', precision: 2
  };
}
```

- `ngModel` holds formatted text, such as `'$ 1,234.56'`.
- `moneyModel` holds the number, such as `1234.56`.
- Both accept programmatic updates. When both initial values are provided, `moneyModel` takes precedence.
- `moneyModel` also works without `ngModel`. Import `FormsModule` when using `ngModel`; inside a form, provide `name` or set `ngModelOptions.standalone`.
- Use `type="text"`: number inputs do not support currency symbols or the cursor selection required by this mask.

## Multiple currencies

No additional library is required. Each input receives its own options. The directive neither performs currency conversion nor infers the currency from a symbol.

| Currency | Options | Example |
| --- | --- | --- |
| BRL | `{prefix: 'R$ ', thousands: '.', decimal: ',', precision: 2}` | `R$ 1.234,56` |
| USD | `{prefix: '$ ', thousands: ',', decimal: '.', precision: 2}` | `$ 1,234.56` |
| EUR | `{prefix: '', suffix: ' €', thousands: '.', decimal: ',', precision: 2}` | `1.234,56 €` |
| JPY | `{prefix: '¥ ', thousands: ',', decimal: '.', precision: 0}` | `¥ 1,234` |
| KWD | `{prefix: 'KD ', thousands: ',', decimal: '.', precision: 3}` | `KD 1,234.567` |

Use `thousands: '\u202f'` for narrow-space grouping, or `thousands: ''` to disable grouping. Replace the options object to change the configuration at runtime.

Typing works like a currency calculator: digits enter through the smallest units. With two decimal places, typing `1234` produces `12.34`. Values assigned through `moneyModel` are whole amounts. When pasting text, use the input's configured separators; pasting `12.3` into a USD input produces `$ 12.30`. A paste containing a decimal separator, or into a zero-valued input, represents a whole amount. Selecting only the numeric part also replaces the whole amount; digit-only pastes can replace part of an existing value. Affixes remain outside the editable region.

## How it works

With two decimal places, typing `1234` produces `$ 12.34`. The text and numeric models have separate roles:

```text
Input editing → read the numeric portion → format the currency
                         ↓                         ↓
                 moneyModel: 12.34         ngModel: "$ 12.34"
```

The directive connects Angular forms to the editing service. The service uses the provider to convert values and the input manager to keep the cursor inside the editable portion. Affixes do not contribute to the amount. Programmatic updates preserve the form's pristine state; user edits mark it dirty.

For external `ngModel` values and clipboard text, strings containing only digits, a sign and the configured separators are treated as amounts **without affixes**. For example, with prefix `2` and suffix `4`, pasting `2,34` means `2.34` and displays `22,344`. When affixes consist only of numbers, formatted text and a plain amount may be indistinguishable: assign amounts through `moneyModel` to avoid ambiguity.

## Options

| Option | Default | Behavior |
| --- | --- | --- |
| `allowNegative` | `true` | Allows negative values; `-` toggles the sign and `+` removes it. |
| `precision` | `2` | Decimal places; an integer from 0 to 100, matching `Number.toFixed`. |
| `thousands` | `'.'` | Three-digit grouping separator; may be empty. |
| `decimal` | `','` | Nonempty decimal separator, distinct from `thousands`. |
| `prefix` | `'R$ '` | Text before the amount. |
| `suffix` | `''` | Text after the amount. |
| `allowZero` | `true` | When false, clears zero-valued text on blur; the numeric value remains zero. |
| `affixesStay` | `true` | When false, removes affixes on blur and restores them on focus. |

BRL is only the default retained for compatibility. Prefix and suffix are literal text, not ISO currency codes.

## NgModule usage and previous names

```ts
import {NgModule} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {MoneyMaskModule} from 'ng2-money-mask';

@NgModule({imports: [FormsModule, MoneyMaskModule]})
export class PaymentsModule {}
```

The `mask-money` selector and `money-mask-options` input remain available:

```html
<input type="text" mask-money
  [(ngModel)]="moneyText" [(moneyModel)]="moneyValue"
  [money-mask-options]="{prefix: '€ ', thousands: '.', decimal: ','}" />
```

Prefer `appMoneyMask` and `moneyMaskOptions` in new code. If both option inputs are bound on the same element, `moneyMaskOptions` takes precedence.

## Migration and limitations

Version 3 requires Angular 22.3.3 or a later release in the 22 series. Angular 7 applications must remain on the old version until their framework is upgraded. Text and numeric models remain separate; `ngModel` has not become a numeric model.

The mask uses JavaScript `number`, digits `0`–`9` and three-digit grouping. It does not provide exact decimal arithmetic for financial calculations or automatically adapt to every locale's grouping rules. The form control remains textual; `moneyModel` is the numeric interface.

## Development

```sh
npm ci
npm test
npm run test:native
npm run build
```

Tests cover parsing, formatting, currencies with 0/2/3 decimal places, standalone and module imports, programmatic updates, typing, deletion, selection, cutting, pasting and form state. Production builds generate `dist/ng2-money-mask` for validation or a separate publication step.

`npm test` runs DOM unit tests. `npm run test:native` builds an AOT consumer and uses Chrome/Chromium with a temporary profile to test real keyboard shortcuts and clipboard events. Install Chrome/Chromium or set `CHROME_BIN` to its executable; no additional testing dependency is required.

## Project structure

| Path | Responsibility |
| --- | --- |
| `src/mask/money-mask.directive.ts` | Angular API and forms integration. |
| `src/mask/money-input.service.ts` | Editing operations and input state. |
| `src/mask/money-mask.provider.ts` | Number and currency-text conversion. |
| `src/mask/input.manager.ts` | Selection, cursor and affix boundaries. |
| `src/mask/*.spec.ts` | Formatting and Angular integration regressions. |
| `e2e/` | AOT consumer and real Chrome keyboard/clipboard tests. |
| `dist/ng2-money-mask/` | Compiled package generated by the build. |

## Contributing and commits

Run the tests before submitting a change. Include a regression that reproduces the issue; validate editing and clipboard behavior with native events too. Report problems or follow the revival in [Issue #41](https://github.com/rodolfocop/ng2-mask-money/issues/41).

Commits follow Conventional Commits, with concise scopes and changes grouped by intent:

```text
fix(mask): preserve amounts when cutting selected text
test(browser): cover native word deletion
docs(readme): explain currency configuration
```

[Git Commit Agent Skill (`gcas`)](https://github.com/rodolfocop/git-commit-agent-skill) is an optional tool for organizing and validating those commits. It is not a library dependency.

```sh
npx skills add rodolfocop/git-commit-agent-skill --agent codex
```

After installation, ask your agent: `$gcas "Commit the implemented changes grouped by logical context."`. Emoji are disabled by default; use `--emoji` to opt in. The skill validates messages and creates commits only when requested.

License: MIT.
