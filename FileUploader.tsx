import { useCallback, useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';

interface FileUploaderProps {
  accept: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  label?: string;
  hint?: string;
  disabled?: boolean;
}

export function FileUploader({ accept, multiple = false, onFiles, label = 'Choose files', hint, disabled }: FileUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFiles = useCallback(
    (list: FileList | null) => {
      setError(null);
      if (!list || list.length === 0) return;
      onFiles(Array.from(list));
    },
    [onFiles]
  );

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        aria-disabled={disabled}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!disabled) handleFiles(e.dataTransfer.files);
        }}
        className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors duration-200 ${
          disabled
            ? 'cursor-not-allowed border-line bg-surface/60 opacity-60 dark:border-night-700 dark:bg-night-800/40'
            : dragging
              ? 'border-primary-500 bg-primary-50/70 dark:bg-primary-600/10'
              : 'border-line bg-white hover:border-primary-300 hover:bg-primary-50/40 dark:border-night-700 dark:bg-night-800 dark:hover:border-primary-500/50 dark:hover:bg-primary-600/5'
        }`}
      >
        <span
          className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-colors ${
            dragging
              ? 'bg-primary-600 text-white'
              : 'bg-primary-50 text-primary-600 dark:bg-primary-600/10 dark:text-primary-400'
          }`}
        >
          <UploadCloud className="h-6 w-6" />
        </span>
        <div>
          <p className="text-sm font-semibold text-ink-900 dark:text-white">
            Drag &amp; drop files here, or <span className="text-primary-600 dark:text-primary-400">{label.toLowerCase()}</span>
          </p>
          {hint && <p className="mt-1 text-xs text-ink-400 dark:text-slate-500">{hint}</p>}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
          aria-label={label}
        />
      </div>
      {error && (
        <p className="mt-2 text-sm text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
