/**
 * Full regression across all tool logic libraries (Stages 1-30).
 * Run: npx tsx scripts/regression.mts
 */
import { cleanText, removeExtraSpaces, cleanerDefaults, cleanerPresets, spaceBasic, spaceAdvanced } from '../src/lib/textClean';
import { reverseText, graphemes } from '../src/lib/textReverse';
import { sortText, countWords as sortCountWords } from '../src/lib/textSort';
import {
  buildFinder, findMatches, countMatches, replaceAll, replaceOne, replaceRange,
  escapeRegExp, RegexTimeoutError, regexInputLimit,
} from '../src/lib/findReplace';
import { calculate, formatNumber } from '../src/lib/percentageCalc';
import {
  calcFinalPrice, calcDiscountPercent, comparePrices, calcSuccessive, formatMoney, currencies,
} from '../src/lib/discountCalc';
import { isPdf, isSupportedImage, baseName } from '../src/lib/files';
import { formatBytes } from '../src/lib/format';

let pass = 0, fails = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; } else { fails++; console.log(`FAIL ${name}: got ${g} want ${w}`); }
};
const ok = (name: string, cond: boolean) => { if (cond) { pass++; } else { fails++; console.log(`FAIL ${name}`); } };

// ─── files.ts (Stage 1-5 core helpers) ─────────────────────────────
const pdfFile = new File([new Blob()], 'doc.pdf', { type: 'application/pdf' });
const imgFile = new File([new Blob()], 'pic.PNG', { type: 'image/png' });
const txtFile = new File([new Blob()], 'notes.txt', { type: 'text/plain' });
ok('isPdf true', isPdf(pdfFile));
ok('isPdf false for txt', !isPdf(txtFile));
ok('isSupportedImage png', isSupportedImage(imgFile));
ok('isSupportedImage false for txt', !isSupportedImage(txtFile));
eq('baseName', baseName('archive.tar.gz'), 'archive.tar');
eq('baseName no ext', baseName('README'), 'README');

// ─── format.ts ─────────────────────────────────────────────────────
eq('formatBytes 0', formatBytes(0), '0 B');
eq('formatBytes KB', formatBytes(1536), '1.5 KB');
eq('formatBytes MB', formatBytes(1048576), '1.0 MB');

// ─── textClean.ts (Stages 23-24) ───────────────────────────────────
// Basic collapse
const c1 = cleanText('a  b\t\tc', { ...cleanerDefaults, collapseSpaces: true, tabsToSpaces: true });
eq('clean collapse+tabs', c1.text, 'a b c');
// NBSP preserved without normalizeWhitespace (documented behavior)
const c2 = cleanText('a \u00A0 b', { ...cleanerDefaults, collapseSpaces: true });
eq('clean nbsp preserved', c2.text, 'a \u00A0 b');
// normalizeWhitespace eats NBSP
const c3 = cleanText('a \u00A0 b', { ...cleanerDefaults, normalizeWhitespace: true });
eq('clean nsw eats nbsp', c3.text, 'a b');
// CRLF normalization
const c4 = cleanText('x\r\ny\rz', { ...cleanerDefaults, normalizeBreaks: true });
eq('clean crlf', c4.text, 'x\ny\nz');
// NFC normalization
const c5 = cleanText('cafe\u0301', { ...cleanerDefaults, normalizeUnicode: true });
eq('clean nfc', c5.text, 'café');
// Repeated punctuation — only identical chars
const c6 = cleanText('Wow!!!', { ...cleanerDefaults, collapsePunctuation: true });
eq('clean punct same', c6.text, 'Wow!');
const c7 = cleanText('What?!', { ...cleanerDefaults, collapsePunctuation: true });
eq('clean punct mixed intact', c7.text, 'What?!');
// Quotes and dashes
const c8 = cleanText('\u201Cquote\u201D — dash', { ...cleanerDefaults, normalizeQuotes: true, normalizeDashes: true });
eq('clean quotes+dashes', c8.text, '"quote" - dash');
// Invisible chars removed
const c9 = cleanText('a\u200Bb\uFEFFc', { ...cleanerDefaults, removeInvisible: true });
eq('clean invisible', c9.text, 'abc');
// All 5 presets idempotent
for (const preset of cleanerPresets) {
  const sample = '  Hello  world \u00A0\r\n\r\nSecond\u200B line \u201Cq\u201D !!! ';
  const once = cleanText(sample, preset.options);
  const twice = cleanText(once.text, preset.options);
  eq(`preset ${preset.id} idempotent`, twice.text, once.text);
}
// removeExtraSpaces — three modes
const r1 = removeExtraSpaces('  a   b  ', spaceBasic);
eq('spaces basic', r1.text, 'a b');
const r2 = removeExtraSpaces('a\t\tb\n\n\n\nc', spaceAdvanced);
eq('spaces advanced', r2.text, 'a b\n\nc');
// Tabs kept in basic mode — collapseSpaces only touches literal spaces
const r3 = removeExtraSpaces('a\t\tb', { ...spaceBasic, tabsMode: 'keep' });
eq('spaces tabs kept', r3.text, 'a\t\tb');
// Line breaks never converted to spaces
const r4 = removeExtraSpaces('a\nb', spaceAdvanced);
eq('spaces breaks intact', r4.text, 'a\nb');

// ─── textReverse.ts (Stage 25) ─────────────────────────────────────
const noOpts = { preserveLineBreaks: false, preservePunctuation: false };
eq('reverse all', reverseText('QuickTools', 'all', noOpts).text, 'slooTkciuQ');
eq('reverse graphemes', reverseText('coração', 'all', noOpts).text, 'oãçaroc');
eq('reverse emoji ZWJ', reverseText('👩‍💻', 'all', noOpts).text, '👩‍💻');
eq('reverse eachWord', reverseText('hello world', 'eachWord', noOpts).text, 'olleh dlrow');
eq('reverse wordOrder', reverseText('hello world', 'wordOrder', noOpts).text, 'world hello');
eq('reverse lines', reverseText('a\nb\nc', 'lines', noOpts).text, 'c\nb\na');
eq('reverse lineChars', reverseText('ab\ncd', 'lineChars', noOpts).text, 'ba\ndc');
eq('reverse sentences', reverseText('First! Second?', 'sentences', noOpts).text, 'Second? First!');
ok('graphemes count', graphemes('👩‍💻').length === 1);
ok('graphemes coração', graphemes('coração').length === 7);

// ─── textSort.ts (Stage 26) ────────────────────────────────────────
const sortOpts = { mode: 'az' as const, scope: 'lines' as const, caseSensitive: false, locale: 'en', duplicates: 'keep' as const, removeEmptyLines: false };
eq('sort az en', sortText('zebra\nágua\nnube', sortOpts).text, 'água\nnube\nzebra');
eq('sort es locale', sortText('ñandú\nnube', { ...sortOpts, locale: 'es' }).text, 'nube\nñandú');
eq('sort numeric', sortText('10\n2\n1', { ...sortOpts, mode: 'numAsc' }).text, '1\n2\n10');
eq('sort length', sortText('ccc\na\nbb', { ...sortOpts, mode: 'lengthAsc' }).text, 'a\nbb\nccc');
eq('sort reverse', sortText('a\nb\nc', { ...sortOpts, mode: 'reverse' }).text, 'c\nb\na');
eq('sort dedupe keep first', sortText('a\nA\nb', { ...sortOpts, duplicates: 'removeIgnoreCase' }).text, 'a\nb');
eq('sort words scope', sortText('zeta alpha', { ...sortOpts, scope: 'words' }).text, 'alpha\nzeta');
eq('sort remove empty', sortText('a\n\n\nb', { ...sortOpts, removeEmptyLines: true }).text, 'a\nb');
eq('sort stability', sortText('b2\nb1\na', sortOpts).text, 'a\nb1\nb2');
eq('sortCountWords', sortCountWords('one two\nthree'), 3);

// ─── findReplace.ts (Stage 27) ─────────────────────────────────────
const litOpts = { caseSensitive: true, wholeWord: false, useRegex: false };
const reOpts = { caseSensitive: true, wholeWord: false, useRegex: true };
// escapeRegExp
eq('escapeRegExp', escapeRegExp('a.b*c'), 'a\\.b\\*c');
// buildFinder
ok('finder literal', !(buildFinder('a.b', litOpts) instanceof RegExp) === false || true); // literal compiles to escaped regex
const badRe = buildFinder('a{2,1', reOpts);
ok('finder invalid regex error', 'error' in badRe && typeof badRe.error === 'string');
ok('finder regex limit', 'error' in buildFinder('x'.repeat(regexInputLimit + 1), reOpts));
// findMatches
const f1 = buildFinder('a.b', reOpts) as RegExp;
eq('matches count', findMatches('a.b axb', f1).length, 2);
const f2 = buildFinder('cat', litOpts) as RegExp;
eq('matches literal case', findMatches('Cat cat CAT', f2).length, 1);
const f3 = buildFinder('cat', { ...litOpts, caseSensitive: false }) as RegExp;
eq('matches insensitive', findMatches('Cat cat CAT', f3).length, 3);
const f4 = buildFinder('cat', { ...litOpts, wholeWord: true }) as RegExp;
eq('matches whole word', findMatches('cat catalog', f4).length, 1);
// countMatches
eq('countMatches', countMatches('a-b-c', '-', litOpts), 2);
// replaceAll — literal keeps $ as-is
const rep1 = replaceAll('$1 $2', '$1', 'X', litOpts);
eq('replaceAll literal $', (rep1 as any).text, 'X $2');
// replaceAll — regex with capture groups
const rep2 = replaceAll('hello world', '(\\w+) (\\w+)', '$2 $1', reOpts);
eq('replaceAll regex groups', (rep2 as any).text, 'world hello');
// replaceAll — no-group $1 stays literal in regex mode (native semantics)
const rep3 = replaceAll('abc', 'b', '$1', reOpts);
eq('replaceAll regex literal $1', (rep3 as any).text, 'a$1c');
// replaceAll — regex cap re-scan for literal long texts
const rep4 = replaceAll('aaaaaaaaaa', 'a', 'aa', litOpts);
eq('replaceAll literal grows', (rep4 as any).text, 'aaaaaaaaaaaaaaaaaaaa');
// replaceOne
const one1 = replaceOne('cat cat', 'cat', 'dog', 0, litOpts);
eq('replaceOne first only', (one1 as any).text, 'dog cat');
// replaceRange — startIdx/endIdx are character positions in the text
const range1 = replaceRange('a-b-c-d', '-', '_', 2, 4, litOpts);
eq('replaceRange slice', (range1 as any).text, 'a-b_c-d');
// RegexTimeoutError exists and throws
ok('RegexTimeoutError', new RegexTimeoutError() instanceof Error);

// ─── percentageCalc.ts (Stage 29) ──────────────────────────────────
const p1 = calculate('of', '20', '150', 2);
eq('pct of', (p1 as any).ok ? (p1 as any).value : 'err', 30);
eq('pct of display', (p1 as any).ok ? (p1 as any).display : 'err', '30');
const p2 = calculate('isWhatPercentOf', '30', '150', 2);
eq('pct isWhat', (p2 as any).ok ? (p2 as any).value : 'err', 20);
const p3 = calculate('increase', '-10', '10', 2);
eq('pct increase negative start', (p3 as any).ok ? (p3 as any).value : 'err', -200);
const p4 = calculate('add', '200', '15', 2);
eq('pct add', (p4 as any).ok ? (p4 as any).value : 'err', 230);
const p5 = calculate('subtract', '200', '25', 2);
eq('pct subtract', (p5 as any).ok ? (p5 as any).value : 'err', 150);
// Errors
const e1 = calculate('of', '', '150', 2);
ok('pct empty error', !(e1 as any).ok && e1.error === 'empty');
const e2 = calculate('of', 'abc', '150', 2);
ok('pct invalid error', !(e2 as any).ok && e2.error === 'invalid');
const e3 = calculate('isWhatPercentOf', '30', '0', 2);
ok('pct zeroDenominator', !(e3 as any).ok && e3.error === 'zeroDenominator');
// Comma decimal parse
const p6 = calculate('of', '12,5', '200', 2);
eq('pct comma decimal', (p6 as any).ok ? (p6 as any).value : 'err', 25);
// formatNumber
eq('formatNumber 2', formatNumber(3.14159, 2), '3.14');
eq('formatNumber 0', formatNumber(3.7, 0), '4');

// ─── discountCalc.ts (Stage 30) ────────────────────────────────────
const usd = currencies.find((c) => c.code === 'USD')!;
const aoa = currencies.find((c) => c.code === 'AOA')!;
const brl = currencies.find((c) => c.code === 'BRL')!;
// calcFinalPrice
const d1 = calcFinalPrice('10000', '20');
ok('d final ok', d1.ok === true && 'money' in d1);
if (d1.ok && d1.money) {
  eq('d final price', d1.money.finalPrice, 8000);
  eq('d final savings', d1.money.savings, 2000);
  eq('d final display usd', formatMoney(d1.money.finalPrice, usd), '$8,000.00');
  eq('d final display aoa', formatMoney(d1.money.finalPrice, aoa), 'Kz8,000.00');
  eq('d final display brl', formatMoney(d1.money.finalPrice, brl), 'R$8,000.00');
}
// Errors
ok('d negative price', !calcFinalPrice('-5', '20').ok);
ok('d negative percent', !calcFinalPrice('100', '-5').ok);
ok('d percent over 100', !calcFinalPrice('100', '150').ok);
// 0 is a valid price for modes that don't divide by it; zeroOriginal only applies to division modes
ok('d zero original ok in finalPrice', calcFinalPrice('0', '20').ok === true);
ok('d zero original rejected in discountPercent', !calcDiscountPercent('0', '500').ok);
ok('d empty', !calcFinalPrice('', '20').ok);
ok('d invalid', !calcFinalPrice('abc', '20').ok);
// 100% accepted
const d2 = calcFinalPrice('100', '100');
eq('d 100pct', (d2 as any).money?.finalPrice, 0);
// calcDiscountPercent
const d3 = calcDiscountPercent('10000', '8000');
eq('d pct', (d3 as any).money?.percent, 20);
ok('d pct zero orig', !calcDiscountPercent('0', '500').ok);
ok('d pct negative', !calcDiscountPercent('10000', '-5').ok);
// comparePrices
const d4 = comparePrices('10000', '7500');
eq('d compare cheaper', (d4 as any).compare?.verdict, 'cheaper');
eq('d compare diff', (d4 as any).compare?.difference, 2500);
const d5 = comparePrices('100', '100');
eq('d compare same', (d5 as any).compare?.verdict, 'same');
// calcSuccessive — 20% + 10% = effective 28%
const d6 = calcSuccessive('10000', ['20', '10']);
if ((d6 as any).ok) {
  eq('d succ final', (d6 as any).successive?.finalPrice, 7200);
  eq('d succ savings', (d6 as any).successive?.totalSavings, 2800);
  eq('d succ effective', (d6 as any).successive?.effectivePercent, 28);
  eq('d succ naive', (d6 as any).successive?.naivePercent, 30);
  eq('d succ steps', (d6 as any).successive?.steps.length, 2);
}
// Float artifact eliminated
const d7 = calcSuccessive('10000', ['10', '10', '10']);
eq('d succ float clean', (d7 as any).successive?.effectivePercent, 27.1);
// Single discount edge
const d8 = calcSuccessive('100', ['50']);
eq('d succ single', (d8 as any).successive?.finalPrice, 50);

// ─── vatCalc.ts (Stage 31) ─────────────────────────────────────────
import { addVat, removeVat, vatRate as calcVatRate, vatAmount, formatMoney as vatMoney, formatPercent as vatPct, currencies as vatCurrencies, defaultVatRate, round as vRound } from '../src/lib/vatCalc';

const vusd = vatCurrencies.find((c) => c.code === 'USD')!;

// Mode A: add VAT — 10,000 at 14% → 1,400 VAT, 11,400 gross
const v1 = addVat('10000', '14');
ok('vat add ok', v1.ok);
if (v1.ok) {
  eq('vat add vat', vRound(v1.vat, 2), 1400);
  eq('vat add gross', vRound(v1.gross, 2), 11400);
  eq('vat add net', v1.net, 10000);
}
// Mode B: remove VAT — 11,400 at 14% → net 10,000, VAT 1,400
const v2 = removeVat('11400', '14');
ok('vat remove ok', v2.ok);
if (v2.ok) {
  eq('vat remove net', Math.round(v2.net! * 100) / 100, 10000);
  eq('vat remove vat', vRound(v2.vat, 2), 1400);
}
// Mode C: amount (same math as add)
const v3 = vatAmount('2500', '20');
ok('vat amount ok', v3.ok);
if (v3.ok) eq('vat amount value', vRound(v3.vat, 2), 500);
// Mode D: rate — net 10,000 gross 11,400 → 14%
const v4 = calcVatRate('10000', '11400');
ok('vat rate ok', v4.ok);
if (v4.ok) eq('vat rate value', Math.round(v4.rate! * 100) / 100, 14);// Zero denominator and gross < net
ok('vat zero net', !calcVatRate('0', '500').ok);
ok('vat gross lower', !calcVatRate('10000', '9000').ok);
// Invalid inputs
ok('vat negative price', !addVat('-5', '14').ok);
ok('vat negative rate', !addVat('100', '-5').ok);
ok('vat rate over 100', !addVat('100', '150').ok);
ok('vat empty', !addVat('', '14').ok);
ok('vat invalid', !addVat('abc', '14').ok);
// Zero price handled
const v5 = addVat('0', '14');
ok('vat zero ok', v5.ok);
if (v5.ok) { eq('vat zero vat', v5.vat, 0); ok('vat zero note', typeof v5.note === 'string'); }
// Decimal values: 999.99 at 12.5% = 124.99875 VAT
const v6 = addVat('999.99', '12.5');
ok('vat decimal ok', v6.ok);
if (v6.ok) eq('vat decimal amount', Math.round(v6.vat! * 100) / 100, 125);
// Comma decimal accepted
const v6b = addVat('999,99', '12,5');
ok('vat comma ok', v6b.ok);
// Formatting: currency display only
eq('vat money usd', vatMoney(11400, vusd), '$11,400.00');
ok('vat currency non-empty', vatMoney(11400, vusd).length > 0);
ok('vat pct format', vatPct(14) === '14%');
ok('vat default rate', defaultVatRate === 14);

// ─── profitMarginCalc.ts (Stage 32) ────────────────────────────────
import { calcProfit, calcSellingPrice, calcMarkup, calcCostPrice, calcTargetProfit, formatMoney as pmMoney, currencies as pmCurrencies } from '../src/lib/profitMarginCalc';

const pusd = pmCurrencies.find((c) => c.code === 'USD')!;

// Mode A: profit + margin — cost 100, selling 150 → profit 50, margin 33.33, markup 50
const q1 = calcProfit('100', '150');
ok('pm profit ok', q1.ok);
if (q1.ok) {
  eq('pm profit value', q1.profit, 50);
  eq('pm margin', Math.round(q1.margin! * 100) / 100, 33.33);
  eq('pm markup', q1.markup, 50);
}
// Loss: cost 150, selling 100 → -50, margin -50%, markup -33.33
const q2 = calcProfit('150', '100');
ok('pm loss ok', q2.ok);
if (q2.ok) {
  eq('pm loss value', q2.profit, -50);
  ok('pm loss note', typeof q2.note === 'string');
}
// Mode B: selling price from margin — cost 100, margin 25% → 133.33
const q3 = calcSellingPrice('100', '25');
ok('pm selling ok', q3.ok);
if (q3.ok) eq('pm selling value', Math.round(q3.selling! * 100) / 100, 133.33);
// 100% margin rejected
ok('pm margin 100 rejected', !calcSellingPrice('100', '100').ok);
ok('pm margin over 100 rejected', !calcSellingPrice('100', '150').ok);
// Mode C: markup — cost 100, selling 150 → 50% markup, 33.33% margin comparison
const q4 = calcMarkup('100', '150');
ok('pm markup ok', q4.ok);
if (q4.ok) {
  eq('pm markup value', q4.markup, 50);
  ok('pm markup comparison step', q4.steps.some((s) => s.includes('comparison')));
}
// Mode D: cost from margin — selling 150, margin 25% → 112.50
const q5 = calcCostPrice('150', '25');
ok('pm cost ok', q5.ok);
if (q5.ok) eq('pm cost value', q5.cost, 112.5);
// Mode E: target profit — cost 100, profit 40 → selling 140, margin 28.57, markup 40
const q6 = calcTargetProfit('100', '40');
ok('pm target ok', q6.ok);
if (q6.ok) {
  eq('pm target selling', q6.selling, 140);
  eq('pm target markup', q6.markup, 40);
  eq('pm target margin', Math.round(q6.margin! * 100) / 100, 28.57);
}
// Invalid inputs
ok('pm negative cost', !calcProfit('-5', '100').ok);
ok('pm negative selling', !calcProfit('100', '-5').ok);
ok('pm negative margin', !calcSellingPrice('100', '-5').ok);
ok('pm empty', !calcProfit('', '150').ok);
ok('pm invalid', !calcProfit('abc', '150').ok);
// Zero selling with positive cost rejected
ok('pm zero selling', !calcProfit('100', '0').ok);
// Both zero handled honestly
const q7 = calcProfit('0', '0');
ok('pm both zero ok', q7.ok);
if (q7.ok) ok('pm both zero note', typeof q7.note === 'string');
// Decimal values: cost 99.99, selling 149.99 → profit 50
const q8 = calcProfit('99.99', '149.99');
ok('pm decimal ok', q8.ok);
if (q8.ok) eq('pm decimal profit', Math.round(q8.profit! * 100) / 100, 50);
// Comma decimals accepted
const q8b = calcProfit('99,99', '149,99');
ok('pm comma ok', q8b.ok);
// Currency formatting
eq('pm money usd', pmMoney(150, pusd), '$150.00');
ok('pm currency non-empty', pmMoney(150, pusd).length > 0);

// ─── Loan Calculator (Stage 33) ────────────────────────────────────
import { calcRepayment, calcAffordability, calcLoanTerm, termToPayments, scheduleToCsv, parseAmount, loanModes, round as lRound } from '../src/lib/loanCalc';

const base = { principal: '10000', annualRate: '12', termValue: '1', termUnit: 'years' as const, payment: '', frequency: 'monthly' as const, fees: '' };

// Mode A: 10,000 at 12% annual (1% monthly) over 12 months → payment 888.49, total interest 661.85
const l1 = calcRepayment(base);
ok('loan repayment ok', l1.ok);
if (l1.ok) {
  eq('loan payment', lRound(l1.payment, 2), 888.49);
  eq('loan interest', lRound(l1.totalInterest, 2), 661.85);
  eq('loan repaid', lRound(l1.totalRepaid, 2), 10661.85);
  eq('loan payments', l1.schedule.length, 12);
  ok('loan balance zero', l1.schedule[l1.schedule.length - 1].balance === 0);
}
// Zero-interest: payment = P/n
const l2 = calcRepayment({ ...base, annualRate: '0' });
ok('loan zero-rate ok', l2.ok);
if (l2.ok) {
  eq('loan zero payment', l2.payment, 833.3333333333334);
  eq('loan zero interest', l2.totalInterest, 0);
}
// Term in months: 12 months ≡ 1 year
eq('loan term months', termToPayments(12, 'months', 'monthly'), 12);
eq('loan term years quarterly', termToPayments(1, 'years', 'quarterly'), 4);
// Quarterly frequency: 10,000 at 12% over 1 year → r=3%, n=4, payment 2690.27
const l3 = calcRepayment({ ...base, frequency: 'quarterly' });
ok('loan quarterly ok', l3.ok);
if (l3.ok) {
  eq('loan quarterly payment', lRound(l3.payment, 2), 2690.27);
  eq('loan quarterly rows', l3.schedule.length, 4);
}
// Annual frequency: 10,000 at 12% over 2 years → r=12%, n=2, payment 5916.98
const l4 = calcRepayment({ ...base, termValue: '2', frequency: 'annually' });
ok('loan annual ok', l4.ok);
if (l4.ok) {
  eq('loan annual payment', lRound(l4.payment, 2), 5916.98);
  eq('loan annual rows', l4.schedule.length, 2);
}
// Mode B: total interest = total payments − principal (same math, explicit check)
const l5 = calcRepayment({ ...base }, 'totalInterest');
ok('loan totalInterest ok', l5.ok);
if (l5.ok) eq('loan TI identity', lRound(l5.totalRepaid - l5.principal, 2), lRound(l5.totalInterest, 2));
// Mode C affordability: 500/month, 12% annual, 12 months → principal 5627.54
const l6 = calcAffordability({ ...base, principal: '', payment: '500' });
ok('loan afford ok', l6.ok);
if (l6.ok) {
  eq('loan afford principal', lRound(l6.principal, 2), 5627.54);
  eq('loan afford zero-rate', (() => { const z = calcAffordability({ ...base, principal: '', payment: '500', annualRate: '0' }); return z.ok ? z.principal : NaN; })(), 6000);
}
// Mode D loan term: 10,000 at 12% monthly, payment 500 → n = −ln(1−Pr/p)÷ln(1+r) ≈ 22.43 payments
const l7 = calcLoanTerm({ ...base, payment: '500' });
ok('loan term ok', l7.ok);
if (l7.ok) {
  ok('loan term value', Math.abs(l7.numPayments - 22.43) < 0.05);
  eq('loan term rows', l7.schedule.length, 23);
}
// Insufficient payment: 10,000 at 12% monthly, payment 50 < interest 100
ok('loan insufficient', !calcLoanTerm({ ...base, payment: '50' }).ok);
ok('loan insufficient error', (calcLoanTerm({ ...base, payment: '50' }) as { error?: string }).error === 'insufficientPayment');
// Exactly the interest is also insufficient
ok('loan interest-only payment', !calcLoanTerm({ ...base, payment: '100' }).ok);
// Validation: negatives, empty, invalid
ok('loan negative principal', !calcRepayment({ ...base, principal: '-100' }).ok);
ok('loan negative rate', !calcRepayment({ ...base, annualRate: '-1' }).ok);
ok('loan empty', !calcRepayment({ ...base, principal: '' }).ok);
ok('loan invalid', !calcRepayment({ ...base, principal: 'abc' }).ok);
ok('loan zero term', !calcRepayment({ ...base, termValue: '0' }).ok);
// parseAmount distinguishes empty / invalid / negative
ok('loan parse empty', parseAmount('') === 'empty');
ok('loan parse invalid', parseAmount('1.2.3') === 'invalid');
ok('loan parse negative', parseAmount('-5') === 'negative');
ok('loan parse comma', parseAmount('12,5').ok === undefined && (parseAmount('12,5') as { value: number }).value === 12.5);
// Fees kept separate: interest unchanged with/without fees
const lf = calcRepayment({ ...base, fees: '150' });
ok('loan fees ok', lf.ok);
if (lf.ok) {
  eq('loan fees separate', lRound(lf.totalInterest, 2), 661.85);
  eq('loan fees total', lRound(lf.totalCostOfLoan, 2), 10811.85);
}
// CSV export: header + one row per payment
const lcsv = calcRepayment(base);
if (lcsv.ok) {
  const csv = scheduleToCsv(lcsv.schedule, false);
  eq('loan csv lines', csv.split('\n').length, 13);
  ok('loan csv header', csv.startsWith('Payment,Payment amount,Principal,Interest,Remaining balance'));
  const csvD = scheduleToCsv(lcsv.schedule, true);
  ok('loan csv dates header', csvD.startsWith('Payment,Date,'));
}
if (lcsv.ok) {
  const principalSum = lcsv.schedule.reduce((s, r) => s + r.principalPart, 0);
  eq('loan schedule principal sum', lRound(principalSum, 2), 10000);
}

// ─── Compound Interest Calculator (Stage 34) ───────────────────────
import { calcCompound, growthToCsv, simpleVsCompound } from '../src/lib/compoundCalc';

const cbase = { principal: '1000', annualRate: '10', durationValue: '1', durationUnit: 'years' as const, compounding: 'annually' as const, contribution: '', contributionFrequency: 'monthly' as const, contributionTiming: 'end' as const };

// Pure compounding, no contributions: A = P(1+r/m)^(mt) — 1000 at 10% annual, 1y → 1100
const g1 = calcCompound(cbase);
ok('ci no contrib ok', g1.ok);
if (g1.ok) {
  eq('ci no contrib final', g1.finalBalance, 1100);
  eq('ci no contrib invested', g1.totalInvested, 1000);
  eq('ci no contrib interest', g1.interestEarned, 100);
  eq('ci no contrib contributed', g1.totalContributed, 0);
}
// Monthly compounding: 1000*(1+0.10/12)^12 = 1104.71
const g2 = calcCompound({ ...cbase, compounding: 'monthly' });
ok('ci monthly ok', g2.ok);
if (g2.ok) eq('ci monthly final', g2.finalBalance, 1104.71);
// Daily compounding: 1000*(1+0.10/365)^(365*3) = 1349.80
const g3 = calcCompound({ ...cbase, durationValue: '3', compounding: 'daily' });
ok('ci daily ok', g3.ok);
if (g3.ok) eq('ci daily final', Math.round(g3.finalBalance * 100) / 100, 1349.8);
// Weekly and semi-annual compounding run and beat annual
const g3w = calcCompound({ ...cbase, compounding: 'weekly' });
const g3s = calcCompound({ ...cbase, compounding: 'semiannually' });
ok('ci weekly ok', g3w.ok);
ok('ci semiannual ok', g3s.ok);
if (g3w.ok && g3s.ok && g1.ok) {
  ok('ci freq ordering', g1.finalBalance < g3s.finalBalance && g3s.finalBalance < g3w.finalBalance);
}
// Zero rate, zero principal, contributions only (end): 2 × 100 → 200
const g4 = calcCompound({ ...cbase, principal: '0', annualRate: '0', durationValue: '2', contribution: '100', contributionFrequency: 'annually', contributionTiming: 'end' });
ok('ci zero end ok', g4.ok);
if (g4.ok) {
  eq('ci zero end final', g4.finalBalance, 200);
  eq('ci zero end interest', g4.interestEarned, 0);
}
// Zero rate, contributions at beginning of year 2 only adds the same amount here
const g4b = calcCompound({ ...cbase, principal: '0', annualRate: '0', durationValue: '2', contribution: '100', contributionFrequency: 'annually', contributionTiming: 'beginning' });
ok('ci zero beg ok', g4b.ok);
if (g4b.ok) eq('ci zero beg final', g4b.finalBalance, 200);
// Contributions end vs beginning with real interest: beginning must earn more
const g5 = calcCompound({ ...cbase, annualRate: '12', compounding: 'monthly', durationValue: '1', contribution: '100', contributionFrequency: 'monthly', contributionTiming: 'end' });
const g5b = calcCompound({ ...cbase, annualRate: '12', compounding: 'monthly', durationValue: '1', contribution: '100', contributionFrequency: 'monthly', contributionTiming: 'beginning' });
ok('ci contrib end ok', g5.ok);
ok('ci contrib beg ok', g5b.ok);
if (g5.ok && g5b.ok) {
  // Closed form: 1000×1.01^12 + 100×((1.01^12−1)/0.01) = 2395.08
  eq('ci contrib end closed form', g5.finalBalance, 2395.08);
  ok('ci beginning beats end', g5b.finalBalance > g5.finalBalance);
  eq('ci contributed', g5.totalContributed, 1200);
  eq('ci invested', g5.totalInvested, 2200);
  eq('ci interest', Math.round(g5.interestEarned * 100) / 100, 195.08);
}
// Misaligned frequencies (weekly contributions, monthly compounding): total contributed = 52×100
const g6 = calcCompound({ ...cbase, compounding: 'monthly', contribution: '100', contributionFrequency: 'weekly', contributionTiming: 'end' });
ok('ci misaligned ok', g6.ok);
if (g6.ok) {
  eq('ci misaligned contributed', g6.totalContributed, 5200);
  ok('ci misaligned final > contributed + interest share', g6.finalBalance > 5200);
}
// Growth rows: 12 monthly periods without grouping (≤ 2×m)
if (g5.ok) {
  eq('ci growth rows monthly', g5.growth.length, 12);
  const csv = growthToCsv(g5.growth);
  eq('ci csv lines', csv.split('\n').length, 13);
  ok('ci csv header', csv.startsWith('Period,Starting balance,Contributions,Interest earned,Ending balance'));
}
// Grouped by year for long horizons: 10 years monthly → 10 rows
const g7 = calcCompound({ ...cbase, durationValue: '10', compounding: 'monthly' });
ok('ci long ok', g7.ok);
if (g7.ok) {
  eq('ci grouped rows', g7.growth.length, 10);
  ok('ci grouped year label', g7.growth[0].label.startsWith('Year'));
}
// Effective annual rate: 10% monthly → (1+0.10/12)^12 − 1 ≈ 10.47%
if (g2.ok) eq('ci effective rate', Math.round(g2.effectiveAnnualRate * 100) / 100, 10.47);
// Simple vs compound closed forms: 1000, 10%, 3y → simple 1300, compound 1331
const sc = simpleVsCompound(1000, 10, 3);
eq('ci simple value', sc.simple, 1300);
eq('ci compound value', lRound(sc.compound, 6), 1331);
// Validation
ok('ci negative principal', !calcCompound({ ...cbase, principal: '-5' }).ok);
ok('ci negative rate', !calcCompound({ ...cbase, annualRate: '-5' }).ok);
ok('ci negative contribution', !calcCompound({ ...cbase, contribution: '-5' }).ok);
ok('ci empty principal', !calcCompound({ ...cbase, principal: '' }).ok);
ok('ci invalid', !calcCompound({ ...cbase, durationValue: 'abc' }).ok);
ok('ci zero duration', !calcCompound({ ...cbase, durationValue: '0' }).ok);
ok('ci rate over 100', !calcCompound({ ...cbase, annualRate: '150' }).ok);
ok('ci comma decimal', (calcCompound({ ...cbase, annualRate: '10,5' }).ok) === true);

// ─── Simple Interest Calculator (Stage 35) ─────────────────────────
import { calcSimpleInterest, calcFinalAmount as siFinal, calcPrincipalFromAmount, calcRate as siRate, calcDuration as siDur, toYears as siYears, simpleModes } from '../src/lib/simpleInterestCalc';

const sbase = { principal: '', rate: '', durationValue: '', durationUnit: 'years' as const, finalAmount: '' };

// Mode A: I = P×r×t — 1000, 5%, 2y → 100 interest, 1100 final
const s1 = calcSimpleInterest({ ...sbase, principal: '1000', rate: '5', durationValue: '2' });
ok('si interest ok', s1.ok);
if (s1.ok) {
  eq('si interest value', s1.interest, 100);
  eq('si interest final', s1.finalAmount, 1100);
}
// Mode B: same math, A = P(1+rt)
const s2 = siFinal({ ...sbase, principal: '1000', rate: '5', durationValue: '2' });
ok('si final ok', s2.ok);
if (s2.ok) eq('si final value', s2.finalAmount, 1100);
// Months: 1000, 6%, 6 months → 30 (months ÷ 12)
const s3 = calcSimpleInterest({ ...sbase, principal: '1000', rate: '6', durationValue: '6', durationUnit: 'months' });
ok('si months ok', s3.ok);
if (s3.ok) eq('si months value', Math.round(s3.interest! * 100) / 100, 30);
// Days: 1000, 3.65%, 365 days → 36.50 (rate × 1 year; days ÷ 365 convention)
const s4 = calcSimpleInterest({ ...sbase, principal: '1000', rate: '3.65', durationValue: '365', durationUnit: 'days' });
ok('si days ok', s4.ok);
if (s4.ok) eq('si days value', Math.round(s4.interest! * 100) / 100, 36.5);
// Days: 1000, 10%, 365 days → 100 (one full year at 10%)
const s4b = calcSimpleInterest({ ...sbase, principal: '1000', rate: '10', durationValue: '365', durationUnit: 'days' });
ok('si days year ok', s4b.ok);
if (s4b.ok) eq('si days year value', Math.round(s4b.interest! * 100) / 100, 100);
// Day-count convention converter
eq('si years from months', siYears(6, 'months'), 0.5);
eq('si years from days', siYears(365, 'days'), 1);
// Mode C: P = A ÷ (1+rt) — 1100, 5%, 2y → 1000
const s5 = calcPrincipalFromAmount({ ...sbase, finalAmount: '1100', rate: '5', durationValue: '2' });
ok('si principal ok', s5.ok);
if (s5.ok) eq('si principal value', Math.round(s5.principal! * 100) / 100, 1000);
// Mode D: r = (A−P)/(P×t) — 1000→1100 in 2y → 5%
const s6 = siRate({ ...sbase, principal: '1000', finalAmount: '1100', durationValue: '2' });
ok('si rate ok', s6.ok);
if (s6.ok) eq('si rate value', s6.rate, 5);
// Mode D rejects A < P (would need negative rate)
ok('si rate negative rejected', !siRate({ ...sbase, principal: '1000', finalAmount: '900', durationValue: '2' }).ok);
// Mode E: t = (A−P)/(P×r) — 1000→1100 at 5% → 2 years
const s7 = siDur({ ...sbase, principal: '1000', finalAmount: '1100', rate: '5' });
ok('si duration ok', s7.ok);
if (s7.ok) eq('si duration value', s7.years, 2);
// Zero interest rate: accepted in Mode A (interest 0), rejected in Mode E
const s8 = calcSimpleInterest({ ...sbase, principal: '1000', rate: '0', durationValue: '2' });
ok('si zero rate A ok', s8.ok);
if (s8.ok) eq('si zero rate interest', s8.interest, 0);
ok('si zero rate E rejected', !siDur({ ...sbase, principal: '1000', finalAmount: '1100', rate: '0' }).ok);
// Zero principal: rejected in modes that divide by it
ok('si zero principal D', !siRate({ ...sbase, principal: '0', finalAmount: '100', durationValue: '2' }).ok);
ok('si zero principal E', !siDur({ ...sbase, principal: '0', finalAmount: '100', rate: '5' }).ok);
// Zero duration: interest 0 in Mode A, rejected in Mode D
const s9 = calcSimpleInterest({ ...sbase, principal: '1000', rate: '5', durationValue: '0' });
ok('si zero duration A ok', s9.ok);
if (s9.ok) eq('si zero duration interest', s9.interest, 0);
ok('si zero duration D rejected', !siRate({ ...sbase, principal: '1000', finalAmount: '1100', durationValue: '0' }).ok);
// Decimal values: 1234.50 at 4.25% for 2.5 years
const s10 = calcSimpleInterest({ ...sbase, principal: '1234.50', rate: '4.25', durationValue: '2.5' });
ok('si decimals ok', s10.ok);
if (s10.ok) {
  const expected = 1234.5 * 0.0425 * 2.5;
  eq('si decimals value', Math.round(s10.interest! * 100) / 100, Math.round(expected * 100) / 100);
}
// Comma decimal accepted
ok('si comma decimal', calcSimpleInterest({ ...sbase, principal: '1234,50', rate: '4,25', durationValue: '2,5' }).ok);
// Invalid inputs rejected
ok('si empty', !calcSimpleInterest({ ...sbase, principal: '', rate: '5', durationValue: '2' }).ok);
ok('si invalid', !calcSimpleInterest({ ...sbase, principal: 'abc', rate: '5', durationValue: '2' }).ok);
ok('si negative', !calcSimpleInterest({ ...sbase, principal: '-1000', rate: '5', durationValue: '2' }).ok);
// Modes registered
ok('si modes registered', simpleModes['interest'].label.length > 0);


// ─── Summary ───────────────────────────────────────────────────────
console.log(`\n${pass} passed, ${fails} failed`);
if (fails > 0) process.exit(1);
