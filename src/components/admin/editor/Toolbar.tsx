import type { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { ImagePicker } from '../../ui/ImagePicker';
import { currentBlock, toggleBlock, type Block } from './blocks';
import styles from './Toolbar.module.css';

interface Props {
  editor: Editor;
  busy: boolean;
  onLink: () => void;
  onImage: (file: File) => void;
}

interface Tool {
  label: string;
  isActive: boolean;
  run: () => void;
  /** Isi tombol bila berbeda dari namanya. */
  sign?: ReactNode;
}

export function Toolbar({ editor, busy, onLink, onImage }: Props) {
  const active = useEditorState({
    editor,
    selector: () => ({
      block: currentBlock(editor),
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      link: editor.isActive('link'),
    }),
  });
  // Seperti toolbar pada umumnya: satu kali Tab untuk masuk, panah untuk berpindah.
  const [tabStop, setTabStop] = useState(0);

  const block = (label: string, name: Block): Tool => ({
    label,
    isActive: active.block === name,
    run: () => toggleBlock(editor, name),
  });
  const tools: Tool[] = [
    block('Paragraf', 'paragraph'),
    block('Subjudul', 'heading'),
    {
      label: 'Tebal',
      sign: <b>B</b>,
      isActive: active.bold,
      run: () => editor.chain().focus().toggleBold().run(),
    },
    {
      label: 'Miring',
      sign: <i>I</i>,
      isActive: active.italic,
      run: () => editor.chain().focus().toggleItalic().run(),
    },
    { label: 'Tautan', isActive: active.link, run: onLink },
    block('Kutipan', 'quote'),
    block('Daftar', 'list'),
    block('Kode', 'code'),
  ];

  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    const buttons = Array.from(event.currentTarget.querySelectorAll('button'));
    const index = buttons.findIndex((item) => item === document.activeElement);
    const target = {
      ArrowRight: index + 1,
      ArrowLeft: index - 1,
      Home: 0,
      End: buttons.length - 1,
    }[event.key];
    if (target === undefined || index < 0) return;
    event.preventDefault();
    const next = (target + buttons.length) % buttons.length;
    setTabStop(next);
    buttons[next]?.focus();
  }

  return (
    <div
      className={styles.toolbar}
      role="toolbar"
      aria-label="Format teks"
      tabIndex={-1}
      onKeyDown={moveFocus}
      // Klik mouse tidak memindahkan fokus, jadi teks yang dipilih tetap terpilih.
      onMouseDown={(event) => event.preventDefault()}
    >
      {tools.map(({ label, sign, isActive, run }, index) => (
        <button
          key={label}
          type="button"
          tabIndex={index === tabStop ? 0 : -1}
          aria-label={sign ? label : undefined}
          aria-pressed={isActive}
          onClick={run}
        >
          {sign ?? label}
        </button>
      ))}
      <ImagePicker busy={busy} tabIndex={tabStop === tools.length ? 0 : -1} onPick={onImage}>
        Gambar
      </ImagePicker>
    </div>
  );
}
