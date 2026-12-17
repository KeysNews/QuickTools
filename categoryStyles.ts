interface CategoryStyle {
  tile: string;
  glow: string;
}

const fallback: CategoryStyle = {
  tile: 'bg-gradient-to-br from-primary-600 to-accent-600',
  glow: 'group-hover:shadow-glow',
};

const styles: Record<string, CategoryStyle> = {
  pdf: { tile: 'bg-gradient-to-br from-rose-500 to-pink-600', glow: 'group-hover:shadow-glow' },
  image: { tile: 'bg-gradient-to-br from-primary-600 to-blue-600', glow: 'group-hover:shadow-glow' },
  text: { tile: 'bg-gradient-to-br from-accent-500 to-blue-600', glow: 'group-hover:shadow-glow-cyan' },
  calculators: { tile: 'bg-gradient-to-br from-emerald-500 to-teal-600', glow: 'group-hover:shadow-glow' },
  converters: { tile: 'bg-gradient-to-br from-amber-500 to-orange-600', glow: 'group-hover:shadow-glow' },
  developer: { tile: 'bg-gradient-to-br from-blue-600 to-cyan-500', glow: 'group-hover:shadow-glow-cyan' },
  security: { tile: 'bg-gradient-to-br from-emerald-600 to-green-500', glow: 'group-hover:shadow-glow' },
  'qr-barcode': { tile: 'bg-gradient-to-br from-violet-600 to-fuchsia-500', glow: 'group-hover:shadow-glow' },
  ai: { tile: 'bg-gradient-to-br from-pink-500 to-violet-600', glow: 'group-hover:shadow-glow' },
  file: { tile: 'bg-gradient-to-br from-slate-600 to-slate-400', glow: 'group-hover:shadow-glow' },
};

export function getCategoryStyle(categoryId: string): CategoryStyle {
  return styles[categoryId] ?? fallback;
}
