import { useRef, type ReactElement, type ReactNode } from 'react';
import { droppedFiles, takeInputFiles } from '@/lib/fileInput';
import { cn } from '@/lib/utils';

interface FileDropAreaProps {
  accept: string;
  multiple?: boolean;
  disabled?: boolean | undefined;
  icon: ReactNode;
  title: string;
  hint?: string | undefined;
  /** Never called with an empty list. */
  onFiles: (files: File[]) => void;
}

/** Files by a click, Enter, Space or a drop. */
export function FileDropArea({
  accept,
  multiple = false,
  disabled = false,
  icon,
  title,
  hint,
  onFiles,
}: FileDropAreaProps): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);

  const openPicker = (): void => {
    if (!disabled) inputRef.current?.click();
  };
  const handOver = (files: File[]): void => {
    if (!disabled && files.length > 0) onFiles(files);
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => handOver(takeInputFiles(e.target))}
      />
      {/* Disabled, it still takes a drop: otherwise the browser opens the file
          instead of the app. */}
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        onClick={openPicker}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openPicker();
          }
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handOver(droppedFiles(e.dataTransfer, multiple));
        }}
        className={cn(
          'flex flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed p-8 text-center transition-colors',
          disabled
            ? 'cursor-not-allowed opacity-50'
            : 'cursor-pointer hover:border-primary hover:bg-accent/30'
        )}
      >
        {icon}
        <p className="text-sm font-medium">{title}</p>
        {hint !== undefined && (
          <p className="text-xs text-muted-foreground">{hint}</p>
        )}
      </div>
    </>
  );
}
