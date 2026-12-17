/** Shared file validation, download, and naming utilities. */

export function isPdf(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

export function isSupportedImage(file: File): boolean {
  const ext = file.name.toLowerCase().split('.').pop() ?? '';
  return ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || ['jpg', 'jpeg', 'png', 'webp'].includes(ext);
}

export function baseName(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, '');
}

export function triggerDownload(url: string, fileName: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  triggerDownload(url, fileName);
  URL.revokeObjectURL(url);
}

export function downloadTextFile(text: string, fileName: string, mime = 'text/plain'): void {
  downloadBlob(new Blob([text], { type: mime }), fileName);
}

/** Builds a background-color fill page behind a JPEG that lost its alpha channel. */
export function flattenTransparency(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  background: string
): void {
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
}
