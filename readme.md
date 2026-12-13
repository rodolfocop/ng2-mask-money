<div align="center">
  <h1>ng2-money-mask</h1>
  <p><strong>Uma diretiva Angular, várias moedas, texto e número sincronizados.</strong></p>
  <p>
    <img src="https://img.shields.io/badge/Angular-22.3.3-dd0031" alt="Angular 22.3.3" />
    <img src="https://img.shields.io/badge/Node-26_LTS-339933" alt="Node 26 LTS" />
    <img src="https://img.shields.io/badge/version-3.0.0-blue" alt="Version 3.0.0" />
    <img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT" />
  </p>
</div>

[English](README.en.md)

Diretiva standalone de máscara monetária para Angular. Suporta múltiplas moedas pela configuração de símbolo, separadores e casas decimais. Mantém `MoneyMaskModule` para aplicações que usam módulos.

O projeto está sendo retomado por necessidade de uso em aplicações Angular atuais. A versão **3.0.0** substitui a base Angular 7 pela base Angular 22. A retomada é acompanhada na [Issue #41](https://github.com/rodolfocop/ng2-mask-money/issues/41).

## Visão geral

Use a diretiva quando o campo precisa apresentar uma moeda e a aplicação precisa receber seu valor numérico. Cada input tem sua própria configuração; BRL, USD, EUR, JPY e moedas com três casas podem coexistir na mesma tela.

| Recurso | Como funciona |
| --- | --- |
| Angular atual | Import standalone com `input()`, `output()` e integração de formulários. |
| Aplicações com módulos | `MoneyMaskModule` continua disponível. |
| Múltiplas moedas | Prefixo, sufixo, separadores e precisão por campo. |
| Dois modelos | Texto em `ngModel`, número em `moneyModel`. |
| Edição | Digitação, seleção, exclusão por caractere/palavra, recorte e colagem. |
| Distribuição | Biblioteca compilada em Angular Package Format para AOT. |

### Nesta documentação

[Instalação](#instalação) · [Uso](#uso-standalone) · [Moedas](#múltiplas-moedas) · [Funcionamento](#como-funciona) · [Opções](#opções) · [Desenvolvimento](#desenvolvimento) · [Contribuição](#contribuição-e-commits)

## Compatibilidade

| Ferramenta | Versão desta retomada |
| --- | --- |
| Angular | 22.3.3 |
| Angular CLI / build | 22.3.1 |
| TypeScript | 6.0.x |
| Node.js | 26.15.0 LTS |

O pacote usa Angular Package Format, ESM, tipos TypeScript e compilação parcial para consumo com AOT. Angular é uma peer dependency, compartilhada com a aplicação.

## Instalação

Na aplicação com Angular 22.3.3 ou posterior da série 22:

```sh
npm install ng2-money-mask@3.0.0
```

### Instalação a partir do código-fonte

Compile e empacote o checkout local:

```sh
nvm install
nvm use
npm ci
npm test
npm run build
cd dist/ng2-money-mask
npm pack
```

Na aplicação Angular consumidora:

```sh
npm install /caminho/ng2-mask-money/dist/ng2-money-mask/ng2-money-mask-3.0.0.tgz
```

Use o tarball de `dist/ng2-money-mask`. O diretório raiz contém o código de desenvolvimento. Versões anteriores à 3.0.0 não fornecem o suporte ao Angular 22 desta retomada.

## Uso standalone

```ts
import {Component, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {MoneyMaskDirective, MoneyMaskOptions} from 'ng2-money-mask';

@Component({
  selector: 'app-payment',
  imports: [FormsModule, MoneyMaskDirective],
  template: `
    <label for="amount">Valor (USD)</label>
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

- `ngModel` contém o texto formatado, por exemplo `'$ 1,234.56'`.
- `moneyModel` contém o número, por exemplo `1234.56`.
- Ambos podem receber alterações programáticas. Se os dois valores iniciais forem informados, `moneyModel` tem prioridade.
- `moneyModel` também funciona sem `ngModel`. Para usar `ngModel`, importe `FormsModule`; dentro de um formulário, informe `name` ou configure `ngModelOptions.standalone`.
- Use `type="text"`: campos `number` não aceitam símbolos de moeda nem a seleção de cursor necessária à máscara.

## Múltiplas moedas

Não é necessário instalar outra biblioteca. Cada campo recebe suas próprias opções; a diretiva não faz conversão cambial nem deduz a moeda pelo símbolo.

| Moeda | Opções | Exemplo |
| --- | --- | --- |
| BRL | `{prefix: 'R$ ', thousands: '.', decimal: ',', precision: 2}` | `R$ 1.234,56` |
| USD | `{prefix: '$ ', thousands: ',', decimal: '.', precision: 2}` | `$ 1,234.56` |
| EUR | `{prefix: '', suffix: ' €', thousands: '.', decimal: ',', precision: 2}` | `1.234,56 €` |
| JPY | `{prefix: '¥ ', thousands: ',', decimal: '.', precision: 0}` | `¥ 1,234` |
| KWD | `{prefix: 'KD ', thousands: ',', decimal: '.', precision: 3}` | `KD 1,234.567` |

Para agrupamento por espaço estreito, use `thousands: '\u202f'`. Para não agrupar, use `thousands: ''`. Troque o objeto de opções para alterar a configuração em execução.

A digitação funciona como uma calculadora monetária: os dígitos entram pelas menores unidades. Com duas casas, digitar `1234` produz `12,34`. Valores definidos por `moneyModel` são valores completos. Ao colar texto, use os separadores da configuração do campo; colar `12,3` em um campo BRL produz `R$ 12,30`. Uma colagem com separador decimal, ou em um campo zerado, representa um valor completo. Selecionar só a parte numérica também substitui o valor completo; colagens somente de dígitos podem substituir um trecho de um valor existente. Os afixos ficam fora da região editável.

## Como funciona

Com duas casas decimais, digitar `1234` produz `R$ 12,34`. O texto e o número seguem caminhos distintos:

```text
Edição no input → leitura da parte numérica → formatação da moeda
                         ↓                         ↓
                 moneyModel: 12.34        ngModel: "R$ 12,34"
```

A diretiva conecta os formulários Angular ao serviço de edição. O serviço usa o provider para converter valores e o gerenciador de input para manter o cursor dentro da parte editável. Afixos não participam do montante. Alterações programáticas preservam o estado pristine do formulário; edições do usuário marcam dirty.

Na entrada externa por `ngModel` ou colagem, texto contendo somente dígitos, sinal e os separadores configurados é tratado como um valor **sem afixos**. Por exemplo, com prefixo `2` e sufixo `4`, colar `2,34` representa `2.34` e exibe `22,344`. Quando os próprios afixos são somente números, texto formatado e valor simples podem ser indistinguíveis: use `moneyModel` para atribuir a quantia sem ambiguidade.

## Opções

| Opção | Padrão | Comportamento |
| --- | --- | --- |
| `allowNegative` | `true` | Permite valores negativos; `-` troca o sinal e `+` remove o sinal. |
| `precision` | `2` | Casas decimais; inteiro de 0 a 100, conforme `Number.toFixed`. |
| `thousands` | `'.'` | Separador dos grupos de três dígitos; pode ser vazio. |
| `decimal` | `','` | Separador decimal não vazio e diferente de `thousands`. |
| `prefix` | `'R$ '` | Texto antes do valor. |
| `suffix` | `''` | Texto depois do valor. |
| `allowZero` | `true` | Se `false`, limpa o texto de valor zero ao perder o foco; o número permanece zero. |
| `affixesStay` | `true` | Se `false`, remove prefixo e sufixo ao perder o foco e restaura ao receber foco. |

BRL é somente o padrão preservado por compatibilidade. Prefixo e sufixo são texto literal; não são códigos ISO de moeda.

## Uso com NgModule e nomes anteriores

```ts
import {NgModule} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {MoneyMaskModule} from 'ng2-money-mask';

@NgModule({imports: [FormsModule, MoneyMaskModule]})
export class PaymentsModule {}
```

O seletor `mask-money` e a opção `money-mask-options` continuam disponíveis:

```html
<input type="text" mask-money
  [(ngModel)]="moneyText" [(moneyModel)]="moneyValue"
  [money-mask-options]="{prefix: '€ ', thousands: '.', decimal: ','}" />
```

Prefira `appMoneyMask` e `moneyMaskOptions` em código novo. Se ambos os nomes de opções forem usados no mesmo campo, `moneyMaskOptions` tem prioridade.

## Migração e limites

A versão 3 exige Angular 22.3.3 ou posterior da série 22. Aplicações Angular 7 devem permanecer na versão antiga até atualizar o framework. O contrato continua separando texto e número; não houve troca de `ngModel` para um modelo numérico.

A máscara usa `number` do JavaScript, dígitos `0`–`9` e grupos de três dígitos. Não fornece aritmética decimal exata para cálculos financeiros nem adapta automaticamente os agrupamentos de todos os locales. O campo de formulário continua textual; `moneyModel` é a interface numérica.

## Desenvolvimento

```sh
npm ci
npm test
npm run test:native
npm run build
```

Os testes cobrem parsing, formatação, moedas com 0/2/3 casas, import standalone e por módulo, atualização programática, digitação, exclusão, seleção, recorte, colagem e estado do formulário. O build de produção gera `dist/ng2-money-mask` para validação ou publicação separada.

O comando `npm test` executa os testes unitários em DOM. `npm run test:native` compila um consumidor AOT e usa Chrome/Chromium em um perfil temporário para testar atalhos de teclado e clipboard reais. Instale Chrome/Chromium ou defina `CHROME_BIN` com o caminho do executável; nenhuma dependência de teste adicional é necessária.

## Estrutura do projeto

| Caminho | Responsabilidade |
| --- | --- |
| `src/mask/money-mask.directive.ts` | API Angular e ponte com formulários. |
| `src/mask/money-input.service.ts` | Operações de edição e estado do campo. |
| `src/mask/money-mask.provider.ts` | Conversão entre número e texto monetário. |
| `src/mask/input.manager.ts` | Seleção, cursor e limites dos afixos. |
| `src/mask/*.spec.ts` | Regressões de formatação e integração Angular. |
| `e2e/` | Consumidor AOT e testes com teclado/clipboard reais do Chrome. |
| `dist/ng2-money-mask/` | Pacote compilado gerado pelo build. |

## Contribuição e commits

Execute os testes antes de enviar uma alteração. Inclua uma regressão que reproduza o problema; para edição e clipboard, valide também com os eventos nativos. Relate problemas ou acompanhe a retomada na [Issue #41](https://github.com/rodolfocop/ng2-mask-money/issues/41).

Os commits seguem Conventional Commits, com escopos curtos e mudanças agrupadas por intenção:

```text
fix(mask): preserve amounts when cutting selected text
test(browser): cover native word deletion
docs(readme): explain currency configuration
```

A [Git Commit Agent Skill (`gcas`)](https://github.com/rodolfocop/git-commit-agent-skill) é uma ferramenta opcional para organizar e validar esses commits. Não é uma dependência da biblioteca.

```sh
npx skills add rodolfocop/git-commit-agent-skill --agent codex
```

Após instalar, você pode pedir ao agente: `$gcas "Commite as alterações implementadas separando por contexto lógico."`. O padrão não inclui emoji; use `--emoji` quando desejar. A skill valida mensagens e só executa commits quando solicitados.

Licença: MIT.
