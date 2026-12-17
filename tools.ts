import type { LucideIcon } from 'lucide-react';
import { implementedToolIds } from './toolImplementations';
import {
  FileText,
  FilePlus2,
  Combine,
  Scissors,
  Minimize2,
  Image as ImageIcon,
  FileImage,
  RotateCw,
  Lock,
  LockOpen,
  FileDown,
  Crop,
  Eraser,
  RefreshCw,
  Pipette,
  Ruler,
  Frame,
  Type,
  Hash,
  CaseSensitive,
  AlignLeft,
  ScanLine,
  ListX,
  Link2,
  FileOutput,
  ArrowLeftRight,
  ArrowDownWideNarrow,
  Search,
  Percent,
  CalendarClock,
  BadgePercent,
  Receipt,
  Landmark,
  TrendingUp,
  CalendarDays,
  HeartPulse,
  Repeat,
  Coins,
  Thermometer,
  Weight,
  Clock,
  HardDrive,
  Braces,
  ShieldCheck,
  Code2,
  Globe,
  FileCode2,
  Paintbrush,
  Fingerprint,
  KeyRound,
  ShieldAlert,
  Dices,
  QrCode,
  ScanSearch,
  Barcode,
  Sparkles,
  Bot,
  Languages,
  PenLine,
  FileSearch,
  FileCheck2,
  File as ImgIcon,
  ImagePlus,
  Wallet,
} from 'lucide-react';

export interface Category {
  id: string;
  name: string;
  shortName: string;
  description: string;
  icon: LucideIcon;
  keywords: string[];
}

export type ToolStatus = 'available' | 'coming-soon';

export interface Tool {
  id: string;
  name: string;
  slug: string;
  description: string;
  categoryId: string;
  icon: LucideIcon;
  keywords: string[];
  isFree: boolean;
  isNew: boolean;
  isAI: boolean;
  popular: boolean;
  addedAt: string;
  status: ToolStatus;
}

export const categories: Category[] = [
  { id: 'pdf', name: 'PDF Tools', shortName: 'PDF', description: 'Convert, merge, split and edit PDF files with ease.', icon: FileText, keywords: ['pdf', 'document', 'convert', 'merge', 'split'] },
  { id: 'image', name: 'Image Tools', shortName: 'Images', description: 'Compress, resize, crop and convert images instantly.', icon: ImgIcon, keywords: ['image', 'photo', 'compress', 'resize', 'convert'] },
  { id: 'text', name: 'Text Tools', shortName: 'Text', description: 'Count, analyze, clean and transform any text.', icon: Type, keywords: ['text', 'words', 'counter', 'writing', 'editor'] },
  { id: 'calculators', name: 'Calculators', shortName: 'Calculators', description: 'Quick calculators for finance, health and daily math.', icon: Percent, keywords: ['calculator', 'math', 'finance', 'loan', 'bmi', 'calculate'] },
  { id: 'converters', name: 'Converters', shortName: 'Converters', description: 'Convert units, currencies, files and formats.', icon: Repeat, keywords: ['convert', 'unit', 'currency', 'format'] },
  { id: 'developer', name: 'Developer Tools', shortName: 'Developers', description: 'Formatters, encoders and utilities for developers.', icon: Code2, keywords: ['developer', 'json', 'code', 'formatter', 'encode'] },
  { id: 'security', name: 'Security Tools', shortName: 'Security', description: 'Generate passwords, hashes and check strength.', icon: ShieldCheck, keywords: ['security', 'password', 'hash', 'encrypt', 'generator'] },
  { id: 'qr-barcode', name: 'QR & Barcode', shortName: 'QR', description: 'Generate and read QR codes and barcodes.', icon: QrCode, keywords: ['qr', 'barcode', 'scan', 'generate', 'code'] },
  { id: 'ai', name: 'AI Tools', shortName: 'AI', description: 'Smart assistance for writing, summarizing and more.', icon: Sparkles, keywords: ['ai', 'assistant', 'writing', 'smart', 'summary'] },
  { id: 'file', name: 'File Tools', shortName: 'Files', description: 'Inspect, convert and understand your files.', icon: HardDrive, keywords: ['file', 'organize', 'convert', 'inspect'] },
];

type ToolOptions = { popular?: boolean; isNew?: boolean; isAI?: boolean; isFree?: boolean };

function makeTools(inputs: Array<{
  name: string; description: string; categoryId: string; icon: LucideIcon; keywords: string[];
} & ToolOptions>): Tool[] {
  const base = new Date('2026-12-01T00:00:00Z').getTime();
  const day = 24 * 60 * 60 * 1000;
  return inputs.map((input, index) => {
    const slug = input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return {
      id: slug,
      name: input.name,
      slug,
      description: input.description,
      categoryId: input.categoryId,
      icon: input.icon,
      keywords: input.keywords,
      isFree: input.isFree ?? true,
      isNew: input.isNew ?? false,
      isAI: input.isAI ?? false,
      popular: input.popular ?? false,
      addedAt: new Date(base - index * day).toISOString(),
      status: implementedToolIds.has(slug) ? ('available' as const) : ('coming-soon' as const),
    };
  });
}

export const tools: Tool[] = makeTools([
  // PDF Tools
  { name: 'PDF to Word', description: 'Convert PDF documents into editable Word files.', categoryId: 'pdf', icon: FileText, keywords: ['pdf', 'word', 'convert', 'docx', 'convert pdf'], popular: true },
  { name: 'Word to PDF', description: 'Turn Word documents into clean, shareable PDFs.', categoryId: 'pdf', icon: FilePlus2, keywords: ['word', 'pdf', 'convert', 'docx'] },
  { name: 'Merge PDF', description: 'Combine multiple PDF files into a single document.', categoryId: 'pdf', icon: Combine, keywords: ['merge pdf', 'pdf', 'combine', 'join'] },
  { name: 'Split PDF', description: 'Split a PDF into separate pages or sections.', categoryId: 'pdf', icon: Scissors, keywords: ['split pdf', 'pdf', 'separate', 'pages'] },
  { name: 'Compress PDF', description: 'Reduce PDF file size while keeping quality.', categoryId: 'pdf', icon: Minimize2, keywords: ['compress pdf', 'compress', 'reduce size', 'pdf', 'optimize'] },
  { name: 'PDF to JPG', description: 'Export PDF pages as high-quality JPG images.', categoryId: 'pdf', icon: ImageIcon, keywords: ['pdf to jpg', 'pdf', 'jpg', 'convert', 'image'] },
  { name: 'JPG to PDF', description: 'Bundle JPG images into a single PDF document.', categoryId: 'pdf', icon: FileImage, keywords: ['jpg to pdf', 'jpg', 'pdf', 'convert'] },
  { name: 'Rotate PDF', description: 'Rotate PDF pages to the correct orientation.', categoryId: 'pdf', icon: RotateCw, keywords: ['rotate pdf', 'pdf', 'rotate', 'orientation'] },
  { name: 'Protect PDF', description: 'Add password protection to your PDF files.', categoryId: 'pdf', icon: Lock, keywords: ['protect pdf', 'pdf', 'password', 'encrypt'] },
  { name: 'Unlock PDF', description: 'Remove password protection from PDF files you own.', categoryId: 'pdf', icon: LockOpen, keywords: ['unlock pdf', 'pdf', 'password', 'decrypt'] },

  // Image Tools
  { name: 'Image Compressor', description: 'Reduce image size without losing visible quality.', categoryId: 'image', icon: FileDown, keywords: ['compress image', 'compress', 'optimize', 'reduce size', 'image'], popular: true },
  { name: 'Image Resizer', description: 'Resize images to exact dimensions in seconds.', categoryId: 'image', icon: Ruler, keywords: ['resize image', 'resize', 'dimensions', 'scale', 'image'], popular: true },
  { name: 'JPG to PNG', description: 'Convert JPG images to high-quality PNG format.', categoryId: 'image', icon: ImgIcon, keywords: ['jpg to png', 'convert', 'image', 'png', 'jpg'], popular: true },
  { name: 'PNG to JPG', description: 'Convert PNG images to lightweight JPG files.', categoryId: 'image', icon: FileImage, keywords: ['png to jpg', 'convert', 'image', 'png', 'jpg'] },
  { name: 'Image Cropper', description: 'Crop images to the perfect frame or aspect ratio.', categoryId: 'image', icon: Crop, keywords: ['crop image', 'crop', 'image', 'cut'] },
  { name: 'Background Remover', description: 'Remove image backgrounds automatically.', categoryId: 'image', icon: Eraser, keywords: ['remove background', 'background', 'image', 'transparent'], isNew: true },
  { name: 'Image to WebP', description: 'Convert images to the efficient WebP format.', categoryId: 'image', icon: ImagePlus, keywords: ['webp', 'convert', 'image', 'optimize'] },
  { name: 'WebP to JPG', description: 'Convert WebP images back to universal JPG.', categoryId: 'image', icon: Frame, keywords: ['webp to jpg', 'webp', 'jpg', 'convert'] },
  { name: 'Image Rotator', description: 'Rotate and straighten images in any direction.', categoryId: 'image', icon: RefreshCw, keywords: ['rotate image', 'rotate', 'flip', 'image'] },
  { name: 'Image Color Picker', description: 'Pick exact colors from any image pixel.', categoryId: 'image', icon: Pipette, keywords: ['color picker', 'pick color', 'image', 'hex', 'pixel'], isNew: true },

  // Text Tools
  { name: 'Word Counter', description: 'Count words, characters, sentences and reading time.', categoryId: 'text', icon: Type, keywords: ['count words', 'word counter', 'characters', 'text', 'counter'], popular: true },
  { name: 'Character Counter', description: 'Count characters for posts, ads and meta tags.', categoryId: 'text', icon: Hash, keywords: ['count characters', 'character counter', 'text', 'counter'] },
  { name: 'Case Converter', description: 'Switch text between upper, lower and title case.', categoryId: 'text', icon: CaseSensitive, keywords: ['text case', 'case converter', 'uppercase', 'lowercase', 'convert'] },
  { name: 'Text Cleaner', description: 'Clean spacing, line breaks and hidden characters from any text.', categoryId: 'text', icon: AlignLeft, keywords: ['clean text', 'text cleaner', 'format', 'normalize', 'whitespace', 'tidy'] },
  { name: 'Remove Extra Spaces', description: 'Strip repeated, leading and trailing spaces from text.', categoryId: 'text', icon: ScanLine, keywords: ['remove spaces', 'extra spaces', 'whitespace', 'normalize spaces', 'trim', 'text'] },
  { name: 'Remove Duplicate Lines', description: 'Strip duplicate lines from any text instantly.', categoryId: 'text', icon: ListX, keywords: ['duplicate lines', 'remove duplicates', 'text', 'clean'] },
  { name: 'Text to Slug', description: 'Turn any title into a clean URL-friendly slug.', categoryId: 'text', icon: Link2, keywords: ['slug', 'url', 'text', 'convert', 'seo'] },
  { name: 'Lorem Ipsum Generator', description: 'Generate placeholder text for designs and mockups.', categoryId: 'text', icon: FileOutput, keywords: ['lorem', 'ipsum', 'placeholder', 'text', 'generate'] },
  { name: 'Text Reverser', description: 'Reverse characters, words, lines or sentences safely.', categoryId: 'text', icon: ArrowLeftRight, keywords: ['reverse text', 'text', 'reverse', 'flip', 'backwards', 'mirror'] },
  { name: 'Text Sorter', description: 'Sort lines or words alphabetically, numerically or by length.', categoryId: 'text', icon: ArrowDownWideNarrow, keywords: ['sort text', 'sort lines', 'sort words', 'alphabetize', 'alphabetical', 'order', 'shuffle'] },
  { name: 'Find and Replace', description: 'Find and replace words or patterns across any text.', categoryId: 'text', icon: Search, keywords: ['find and replace', 'search and replace', 'replace text', 'find text', 'regex', 'substitute'] },

  // Calculators
  { name: 'Percentage Calculator', description: 'Calculate percentages, increases and decreases.', categoryId: 'calculators', icon: Percent, keywords: ['calculate percentage', 'percentage', 'percent', 'math', 'calculator'] },
  { name: 'Age Calculator', description: 'Calculate exact age from any birth date.', categoryId: 'calculators', icon: CalendarClock, keywords: ['age', 'calculate age', 'birthday', 'date'] },
  { name: 'Discount Calculator', description: 'Work out sale prices and savings instantly.', categoryId: 'calculators', icon: BadgePercent, keywords: ['discount', 'sale', 'price', 'calculate', 'savings'] },
  { name: 'VAT Calculator', description: 'Add or remove VAT from any amount.', categoryId: 'calculators', icon: Receipt, keywords: ['vat', 'tax', 'calculate', 'invoice'] },
  { name: 'Loan Calculator', description: 'Estimate loan payments, terms and totals.', categoryId: 'calculators', icon: Landmark, keywords: ['loan', 'mortgage', 'payment', 'calculate', 'finance'] },
  { name: 'Interest Calculator', description: 'Compute simple and compound interest.', categoryId: 'calculators', icon: TrendingUp, keywords: ['interest', 'compound', 'simple', 'calculate', 'finance'] },
  { name: 'Compound Interest Calculator', description: 'Project compound growth with contributions.', categoryId: 'calculators', icon: TrendingUp, keywords: ['compound interest', 'interest', 'investment', 'growth', 'savings', 'calculate', 'finance'] },
  { name: 'Simple Interest Calculator', description: 'Calculate simple interest, amounts, rates and terms.', categoryId: 'calculators', icon: Percent, keywords: ['simple interest', 'interest', 'principal', 'rate', 'duration', 'calculate', 'finance'] },
  { name: 'Salary Calculator', description: 'Break down gross, net, hourly and raises.', categoryId: 'calculators', icon: Wallet, keywords: ['salary', 'gross', 'net', 'wage', 'hourly', 'payroll', 'paycheck', 'raise', 'calculate'] },
  { name: 'Profit Margin Calculator', description: 'Calculate profit, margin, markup and target prices.', categoryId: 'calculators', icon: TrendingUp, keywords: ['profit margin', 'markup', 'profit', 'margin', 'pricing', 'calculate', 'business'] },
  { name: 'Date Calculator', description: 'Add or subtract days, months and years.', categoryId: 'calculators', icon: CalendarDays, keywords: ['date', 'days between', 'calculate', 'calendar'] },
  { name: 'BMI Calculator', description: 'Check your Body Mass Index in seconds.', categoryId: 'calculators', icon: HeartPulse, keywords: ['bmi', 'body mass', 'health', 'calculate', 'weight'] },

  // Converters
  { name: 'Unit Converter', description: 'Convert length, weight, temperature and more.', categoryId: 'converters', icon: Repeat, keywords: ['unit', 'convert', 'measurement', 'convert units'] },
  { name: 'Currency Converter', description: 'Convert between world currencies quickly.', categoryId: 'converters', icon: Coins, keywords: ['currency', 'money', 'exchange', 'convert'] },
  { name: 'Temperature Converter', description: 'Switch between Celsius, Fahrenheit and Kelvin.', categoryId: 'converters', icon: Thermometer, keywords: ['temperature', 'celsius', 'fahrenheit', 'convert'] },
  { name: 'Length Converter', description: 'Convert meters, miles, inches and more.', categoryId: 'converters', icon: Ruler, keywords: ['length', 'distance', 'meters', 'convert'] },
  { name: 'Weight Converter', description: 'Convert kilograms, pounds, ounces and more.', categoryId: 'converters', icon: Weight, keywords: ['weight', 'mass', 'kilograms', 'pounds', 'convert'] },
  { name: 'Time Converter', description: 'Convert seconds, hours, days and time zones.', categoryId: 'converters', icon: Clock, keywords: ['time', 'hours', 'timezone', 'convert'] },
  { name: 'Data Storage Converter', description: 'Convert bytes, KB, MB, GB and TB.', categoryId: 'converters', icon: HardDrive, keywords: ['data storage', 'bytes', 'mb', 'gb', 'convert'], isNew: true },

  // Developer Tools
  { name: 'JSON Formatter', description: 'Format, validate and beautify JSON data instantly.', categoryId: 'developer', icon: Braces, keywords: ['format json', 'json', 'formatter', 'beautify', 'validate'], popular: true },
  { name: 'JSON Validator', description: 'Validate JSON syntax and pinpoint errors.', categoryId: 'developer', icon: ShieldCheck, keywords: ['validate json', 'json', 'validator', 'check', 'lint'] },
  { name: 'Base64 Encoder', description: 'Encode text and data to Base64 effortlessly.', categoryId: 'developer', icon: FileCode2, keywords: ['base64', 'encode', 'developer', 'text'] },
  { name: 'Base64 Decoder', description: 'Decode Base64 strings back to readable text.', categoryId: 'developer', icon: FileSearch, keywords: ['base64', 'decode', 'developer', 'text'] },
  { name: 'URL Encoder', description: 'Encode URLs and query strings safely.', categoryId: 'developer', icon: Globe, keywords: ['url', 'encode', 'query', 'developer'] },
  { name: 'URL Decoder', description: 'Decode URL-encoded strings back to plain text.', categoryId: 'developer', icon: Link2, keywords: ['url', 'decode', 'query', 'developer'] },
  { name: 'HTML Formatter', description: 'Beautify and indent messy HTML markup.', categoryId: 'developer', icon: FileCode2, keywords: ['html', 'format', 'beautify', 'markup', 'developer'] },
  { name: 'CSS Formatter', description: 'Clean and organize cascading style sheets.', categoryId: 'developer', icon: Paintbrush, keywords: ['css', 'format', 'beautify', 'styles', 'developer'] },
  { name: 'JavaScript Formatter', description: 'Format and structure JavaScript source code.', categoryId: 'developer', icon: Code2, keywords: ['javascript', 'js', 'format', 'beautify', 'developer'] },
  { name: 'UUID Generator', description: 'Generate unique identifiers (v4) in bulk.', categoryId: 'developer', icon: Fingerprint, keywords: ['uuid', 'guid', 'generate', 'identifier', 'developer'], isNew: true },

  // Security Tools
  { name: 'Password Generator', description: 'Create strong, random passwords you can trust.', categoryId: 'security', icon: KeyRound, keywords: ['password', 'generate', 'security', 'random', 'strong'], popular: true },
  { name: 'Password Strength Checker', description: 'Test how resistant your password is to attacks.', categoryId: 'security', icon: ShieldAlert, keywords: ['password strength', 'check password', 'security', 'test'] },
  { name: 'Hash Generator', description: 'Generate MD5, SHA-1 and SHA-256 hashes.', categoryId: 'security', icon: Hash, keywords: ['hash', 'md5', 'sha256', 'generate', 'security'] },
  { name: 'Random Number Generator', description: 'Generate random numbers in any range.', categoryId: 'security', icon: Dices, keywords: ['random number', 'random', 'generate', 'dice', 'range'] },

  // QR & Barcode
  { name: 'QR Code Generator', description: 'Create custom QR codes for links, text and contact info.', categoryId: 'qr-barcode', icon: QrCode, keywords: ['generate qr', 'qr', 'qr code', 'generate', 'code'], popular: true },
  { name: 'QR Code Reader', description: 'Read and decode QR codes from images.', categoryId: 'qr-barcode', icon: ScanSearch, keywords: ['qr', 'scan', 'read', 'decode'] },
  { name: 'Barcode Generator', description: 'Generate barcodes for products and inventory.', categoryId: 'qr-barcode', icon: Barcode, keywords: ['barcode', 'generate', 'product', 'inventory'] },

  // AI Tools
  { name: 'AI Text Summarizer', description: 'Summarize long texts into key points with AI.', categoryId: 'ai', icon: AlignLeft, keywords: ['summarize', 'ai', 'summary', 'text'], isAI: true, isNew: true },
  { name: 'AI Text Rewriter', description: 'Rewrite and improve any text with AI.', categoryId: 'ai', icon: RefreshCw, keywords: ['rewrite', 'ai', 'paraphrase', 'text'], isAI: true, isNew: true },
  { name: 'AI Translator', description: 'Translate text between languages with AI.', categoryId: 'ai', icon: Languages, keywords: ['translate', 'ai', 'language', 'translation'], isAI: true, isNew: true },
  { name: 'AI Writing Assistant', description: 'Draft, improve and polish writing with AI.', categoryId: 'ai', icon: Bot, keywords: ['ai', 'writing', 'assistant', 'draft', 'help'], isAI: true, isNew: true },

  // File Tools
  { name: 'File Size Converter', description: 'Understand and convert file sizes between units.', categoryId: 'file', icon: HardDrive, keywords: ['file size', 'convert', 'bytes', 'mb', 'gb'] },
  { name: 'File Extension Checker', description: 'Look up what any file extension means.', categoryId: 'file', icon: FileSearch, keywords: ['file extension', 'extension', 'check', 'file type'] },
  { name: 'MIME Type Checker', description: 'Find the MIME type for any file format.', categoryId: 'file', icon: FileCheck2, keywords: ['mime type', 'mime', 'check', 'content type', 'file'], isNew: true },
]);

export const getCategory = (id: string) => categories.find((c) => c.id === id);

export const popularTools = tools.filter((t) => t.popular);

export interface QuickSearch {
  label: string;
  query: string;
}

export const quickSearches: QuickSearch[] = [
  { label: 'PDF Converter', query: 'pdf' },
  { label: 'Image Compressor', query: 'compress image' },
  { label: 'QR Generator', query: 'generate qr' },
  { label: 'Word Counter', query: 'count words' },
];

export type SortOption = 'popular' | 'recent' | 'az' | 'za';

export function searchTools(query: string, pool: Tool[] = tools): Tool[] {
  const q = query.trim().toLowerCase();
  if (!q) return pool;
  const terms = q.split(/\s+/).filter(Boolean);

  const scored = pool
    .map((tool) => {
      const categoryName = getCategory(tool.categoryId)?.name.toLowerCase() ?? '';
      const haystack = [tool.name.toLowerCase(), tool.description.toLowerCase(), tool.keywords.join(' '), categoryName].join(' ');

      let score = 0;
      for (const term of terms) {
        if (tool.name.toLowerCase().includes(term)) score += 3;
        else if (tool.keywords.some((k) => k.includes(term))) score += 2;
        else if (haystack.includes(term)) score += 1;
        else return { tool, score: 0 };
      }
      return { tool, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || Number(b.tool.popular) - Number(a.tool.popular));

  return scored.map((r) => r.tool);
}

export function sortTools(list: Tool[], sort: SortOption): Tool[] {
  const copy = [...list];
  switch (sort) {
    case 'popular':
      return copy.sort((a, b) => Number(b.popular) - Number(a.popular) || a.name.localeCompare(b.name));
    case 'recent':
      return copy.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
    case 'az':
      return copy.sort((a, b) => a.name.localeCompare(b.name));
    case 'za':
      return copy.sort((a, b) => b.name.localeCompare(a.name));
  }
}
