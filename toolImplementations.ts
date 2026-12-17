import { lazy, type ComponentType } from 'react';
import type { Tool } from '@/data/tools';

const registry: Record<string, ComponentType<{ tool: Tool }>> = {
  'merge-pdf': lazy(() => import('@/pages/tools/MergePdfPage').then((m) => ({ default: m.MergePdfPage }))),
  'pdf-compressor': lazy(() =>
    import('@/pages/tools/CompressPdfPage').then((m) => ({ default: m.CompressPdfPage }))
  ),
  'split-pdf': lazy(() => import('@/pages/tools/SplitPdfPage').then((m) => ({ default: m.SplitPdfPage }))),
  'jpg-to-pdf': lazy(() => import('@/pages/tools/JpgToPdfPage').then((m) => ({ default: m.JpgToPdfPage }))),
  'pdf-to-jpg': lazy(() => import('@/pages/tools/PdfToJpgPage').then((m) => ({ default: m.PdfToJpgPage }))),
  'pdf-to-word': lazy(() => import('@/pages/tools/PdfToWordPage').then((m) => ({ default: m.PdfToWordPage }))),
  'word-to-pdf': lazy(() => import('@/pages/tools/WordToPdfPage').then((m) => ({ default: m.WordToPdfPage }))),
  'image-compressor': lazy(() =>
    import('@/pages/tools/ImageCompressorPage').then((m) => ({ default: m.ImageCompressorPage }))
  ),
  'image-resizer': lazy(() =>
    import('@/pages/tools/ImageResizerPage').then((m) => ({ default: m.ImageResizerPage }))
  ),
  'jpg-to-png': lazy(() => import('@/pages/tools/JpgToPngPage').then((m) => ({ default: m.JpgToPngPage }))),
  'png-to-jpg': lazy(() => import('@/pages/tools/PngToJpgPage').then((m) => ({ default: m.PngToJpgPage }))),
  'image-cropper': lazy(() => import('@/pages/tools/ImageCropperPage').then((m) => ({ default: m.ImageCropperPage }))),
  'image-to-webp': lazy(() => import('@/pages/tools/ImageToWebpPage').then((m) => ({ default: m.ImageToWebpPage }))),
  'webp-to-jpg': lazy(() => import('@/pages/tools/WebpToJpgPage').then((m) => ({ default: m.WebpToJpgPage }))),
  'image-rotator': lazy(() => import('@/pages/tools/ImageRotatorPage').then((m) => ({ default: m.ImageRotatorPage }))),
  'image-color-picker': lazy(() => import('@/pages/tools/ImageColorPickerPage').then((m) => ({ default: m.ImageColorPickerPage }))),
  'word-counter': lazy(() => import('@/pages/tools/WordCounterPage').then((m) => ({ default: m.WordCounterPage }))),
  'case-converter': lazy(() => import('@/pages/tools/CaseConverterPage').then((m) => ({ default: m.CaseConverterPage }))),
  'character-counter': lazy(() => import('@/pages/tools/CharacterCounterPage').then((m) => ({ default: m.CharacterCounterPage }))),
  'remove-duplicate-lines': lazy(() => import('@/pages/tools/RemoveDuplicateLinesPage').then((m) => ({ default: m.RemoveDuplicateLinesPage }))),
  'text-cleaner': lazy(() => import('@/pages/tools/TextCleanerPage').then((m) => ({ default: m.TextCleanerPage }))),
  'remove-extra-spaces': lazy(() => import('@/pages/tools/RemoveExtraSpacesPage').then((m) => ({ default: m.RemoveExtraSpacesPage }))),
  'text-reverser': lazy(() => import('@/pages/tools/TextReverserPage').then((m) => ({ default: m.TextReverserPage }))),
  'text-sorter': lazy(() => import('@/pages/tools/TextSorterPage').then((m) => ({ default: m.TextSorterPage }))),
  'find-and-replace': lazy(() => import('@/pages/tools/FindAndReplacePage').then((m) => ({ default: m.FindAndReplacePage }))),
  'percentage-calculator': lazy(() => import('@/pages/tools/PercentageCalculatorPage').then((m) => ({ default: m.PercentageCalculatorPage }))),
  'discount-calculator': lazy(() => import('@/pages/tools/DiscountCalculatorPage').then((m) => ({ default: m.DiscountCalculatorPage }))),
  'vat-calculator': lazy(() => import('@/pages/tools/VatCalculatorPage').then((m) => ({ default: m.VatCalculatorPage }))),
  'profit-margin-calculator': lazy(() => import('@/pages/tools/ProfitMarginCalculatorPage').then((m) => ({ default: m.ProfitMarginCalculatorPage }))),
  'loan-calculator': lazy(() => import('@/pages/tools/LoanCalculatorPage').then((m) => ({ default: m.LoanCalculatorPage }))),
  'compound-interest-calculator': lazy(() => import('@/pages/tools/CompoundInterestCalculatorPage').then((m) => ({ default: m.CompoundInterestCalculatorPage }))),
  'simple-interest-calculator': lazy(() => import('@/pages/tools/SimpleInterestCalculatorPage').then((m) => ({ default: m.SimpleInterestCalculatorPage }))),
  'salary-calculator': lazy(() => import('@/pages/tools/SalaryCalculatorPage').then((m) => ({ default: m.SalaryCalculatorPage }))),
};

export const implementedToolIds = new Set(Object.keys(registry));

export function getToolImplementation(slug: string) {
  return slug in registry ? registry[slug] : undefined;
}
