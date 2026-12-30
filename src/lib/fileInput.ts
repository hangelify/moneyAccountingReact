/** The files just chosen. Clears the input, so the same file can be chosen again. */
export function takeInputFiles(input: HTMLInputElement): File[] {
  const files = Array.from(input.files ?? []);
  input.value = '';
  return files;
}

/** The dropped files; only the first one unless `multiple`. */
export function droppedFiles(data: DataTransfer, multiple: boolean): File[] {
  const files = Array.from(data.files);
  return multiple ? files : files.slice(0, 1);
}
