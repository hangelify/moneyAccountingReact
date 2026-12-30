import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FileDropArea } from './FileDropArea';

const pdf = new File(['%PDF'], 'a.pdf', { type: 'application/pdf' });
const other = new File(['%PDF'], 'b.pdf', { type: 'application/pdf' });

function renderArea(
  props: { multiple?: boolean; disabled?: boolean } = {}
): ReturnType<typeof vi.fn> {
  const onFiles = vi.fn();
  render(
    <FileDropArea
      accept="application/pdf,.pdf"
      icon={<svg />}
      title="Drop a file"
      hint="One file"
      onFiles={onFiles}
      {...props}
    />
  );
  return onFiles;
}

function fileInput(): HTMLInputElement {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) throw new Error('no file input');
  return input;
}

const area = (): HTMLElement => screen.getByRole('button');

describe('FileDropArea', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('passes accept to the input and hands over the chosen file', async () => {
    const onFiles = renderArea();
    expect(fileInput()).toHaveAttribute('accept', 'application/pdf,.pdf');
    expect(area()).toHaveTextContent('Drop a fileOne file');
    await userEvent.upload(fileInput(), pdf);
    expect(onFiles).toHaveBeenCalledExactlyOnceWith([pdf]);
  });

  it('hands over the same file chosen twice', async () => {
    const onFiles = renderArea();
    await userEvent.upload(fileInput(), pdf);
    // A browser fires no change event while the input still holds the file.
    expect(fileInput().value).toBe('');
    await userEvent.upload(fileInput(), pdf);
    expect(onFiles).toHaveBeenCalledTimes(2);
  });

  it('opens the picker on a click', async () => {
    const click = vi.spyOn(HTMLInputElement.prototype, 'click');
    renderArea();
    await userEvent.click(area());
    expect(click).toHaveBeenCalledTimes(1);
  });

  it.each(['{Enter}', ' '])('opens the picker with "%s"', async (key) => {
    const click = vi.spyOn(HTMLInputElement.prototype, 'click');
    renderArea();
    area().focus();
    await userEvent.keyboard(key);
    expect(click).toHaveBeenCalledTimes(1);
  });

  it('takes only the first dropped file unless multiple', () => {
    const onFiles = renderArea();
    fireEvent.drop(area(), { dataTransfer: { files: [pdf, other] } });
    expect(onFiles).toHaveBeenCalledExactlyOnceWith([pdf]);
  });

  it('takes every dropped file when multiple', () => {
    const onFiles = renderArea({ multiple: true });
    fireEvent.drop(area(), { dataTransfer: { files: [pdf, other] } });
    expect(onFiles).toHaveBeenCalledExactlyOnceWith([pdf, other]);
  });

  it('ignores a drop without files', () => {
    const onFiles = renderArea();
    fireEvent.drop(area(), { dataTransfer: { files: [] } });
    expect(onFiles).not.toHaveBeenCalled();
  });

  it('disabled: keeps the browser from opening a dropped file', async () => {
    const click = vi.spyOn(HTMLInputElement.prototype, 'click');
    const onFiles = renderArea({ disabled: true });
    const dataTransfer = { files: [pdf] };
    // false: the default action, opening the file, was prevented.
    expect(fireEvent.dragOver(area(), { dataTransfer })).toBe(false);
    expect(fireEvent.drop(area(), { dataTransfer })).toBe(false);
    // With pointer-events off the drop would fall through to the page.
    expect(area()).not.toHaveClass('pointer-events-none');
    await userEvent.click(area());
    fireEvent.keyDown(area(), { key: 'Enter' });
    expect(click).not.toHaveBeenCalled();
    expect(onFiles).not.toHaveBeenCalled();
    expect(area()).toHaveAttribute('aria-disabled', 'true');
    expect(area()).toHaveAttribute('tabindex', '-1');
  });
});
