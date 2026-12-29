import type { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import { useState, type KeyboardEvent, type ReactNode } from 'react';
import {
  ALIGNMENTS,
  COLORS,
  FONTS,
  HIGHLIGHTS,
  SIZES,
  SPACINGS,
  type Option,
} from '../../../lib/formats';
import { Icon } from '../../ui/Icon';
import { ImagePicker } from '../../ui/ImagePicker';
import { currentBlock, leaveImage, toggleBlock, type Block } from './blocks';
import {
  currentBlockFormat,
  currentFont,
  currentStyle,
  setBlockFormat,
  setFont,
  setStyle,
} from './formats';
import styles from './Toolbar.module.css';
import { ToolMenu } from './ToolMenu';

interface Props {
  editor: Editor;
  busy: boolean;
  onLink: () => void;
  onImage: (file: File) => void;
}

interface Button {
  label: string;
  run: () => void;
  /** Tidak diisi untuk tombol yang bukan sakelar, misalnya Urungkan. */
  isActive?: boolean;
  isDisabled?: boolean;
  /** Isi tombol bila berbeda dari namanya. */
  sign?: ReactNode;
}

interface Menu {
  label: string;
  sign: ReactNode;
  options: Option[];
  value: string;
  onPick: (value: string) => void;
  sample?: 'color' | 'highlight' | 'size' | 'font';
}

type Tool = Button | Menu | 'image';

export function Toolbar({ editor, busy, onLink, onImage }: Props) {
  const active = useEditorState({
    editor,
    selector: () => ({
      block: currentBlock(editor),
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      underline: editor.isActive('underline'),
      strike: editor.isActive('strike'),
      link: editor.isActive('link'),
      size: currentStyle(editor, 'size'),
      color: currentStyle(editor, 'color'),
      highlight: currentStyle(editor, 'highlight'),
      align: currentBlockFormat(editor, 'align'),
      spacing: currentBlockFormat(editor, 'spacing'),
      font: currentFont(editor),
      canUndo: editor.can().undo(),
      canRedo: editor.can().redo(),
    }),
  });
  const fontLabel = `Huruf: ${FONTS.find(({ value }) => value === active.font)?.label}`;
  // Seperti toolbar pada umumnya: satu kali Tab untuk masuk, panah untuk berpindah.
  const [tabStop, setTabStop] = useState(0);

  const block = (label: string, name: Block, sign?: ReactNode): Button => ({
    label,
    sign,
    isActive: active.block === name,
    run: () => toggleBlock(editor, name),
  });
  const chain = () => editor.chain().focus();

  const groups: Tool[][] = [
    [
      block('Paragraf', 'paragraph'),
      block('Subjudul', 'heading'),
      block('Subjudul kecil', 'subheading'),
      block('Kutipan', 'quote'),
    ],
    [
      { label: 'Tebal', sign: <b>B</b>, isActive: active.bold, run: () => chain().toggleBold().run() },
      { label: 'Miring', sign: <i>I</i>, isActive: active.italic, run: () => chain().toggleItalic().run() },
      {
        label: 'Garis bawah',
        sign: <u>U</u>,
        isActive: active.underline,
        run: () => chain().toggleUnderline().run(),
      },
      { label: 'Coret', sign: <s>S</s>, isActive: active.strike, run: () => chain().toggleStrike().run() },
    ],
    [
      {
        label: 'Ukuran teks',
        sign: <Icon name="size" />,
        options: SIZES,
        value: active.size,
        onPick: (value) => setStyle(editor, 'size', value),
        sample: 'size',
      },
      {
        label: 'Warna teks',
        sign: (
          <span className={styles.letter} data-color={active.color || undefined}>
            A
          </span>
        ),
        options: COLORS,
        value: active.color,
        onPick: (value) => setStyle(editor, 'color', value),
        sample: 'color',
      },
      {
        label: 'Stabilo',
        sign: <Icon name="marker" />,
        options: HIGHLIGHTS,
        value: active.highlight,
        onPick: (value) => setStyle(editor, 'highlight', value),
        sample: 'highlight',
      },
    ],
    [
      {
        label: 'Rata teks',
        sign: <Icon name={ALIGN_ICONS[active.align] ?? 'left'} />,
        options: ALIGNMENTS,
        value: active.align,
        onPick: (value) => setBlockFormat(editor, 'align', value),
      },
      {
        label: 'Jarak baris',
        sign: <Icon name="spacing" />,
        options: SPACINGS,
        value: active.spacing,
        onPick: (value) => setBlockFormat(editor, 'spacing', value),
      },
    ],
    [
      block('Daftar', 'list', <Icon name="list" />),
      block('Daftar bernomor', 'numbers', <Icon name="numbers" />),
      {
        label: 'Garis pemisah',
        sign: <Icon name="divider" />,
        run: () => {
          leaveImage(editor);
          chain().setHorizontalRule().run();
        },
      },
      block('Kode', 'code', <Icon name="code" />),
    ],
    [{ label: 'Tautan', isActive: active.link, run: onLink }, 'image'],
    [
      {
        label: 'Urungkan',
        sign: <Icon name="undo" />,
        isDisabled: !active.canUndo,
        run: () => chain().undo().run(),
      },
      {
        label: 'Ulangi',
        sign: <Icon name="redo" />,
        isDisabled: !active.canRedo,
        run: () => chain().redo().run(),
      },
    ],
    [
      {
        label: fontLabel,
        sign: fontLabel,
        options: FONTS,
        value: active.font,
        onPick: (value) => setFont(editor, value),
        sample: 'font',
      },
    ],
  ];

  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[data-tool]'));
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

  const starts = groups.map((_, index) => groups.slice(0, index).flat().length);

  function draw(tool: Tool, index: number) {
    const tabIndex = index === tabStop ? 0 : -1;
    if (tool === 'image') {
      return (
        <ImagePicker key="image" busy={busy} tabIndex={tabIndex} onPick={onImage}>
          Gambar
        </ImagePicker>
      );
    }
    if ('options' in tool) return <ToolMenu key={tool.label} {...tool} tabIndex={tabIndex} />;
    const { label, sign, isActive, isDisabled, run } = tool;
    return (
      <button
        key={label}
        type="button"
        data-tool
        tabIndex={tabIndex}
        aria-label={sign ? label : undefined}
        title={sign ? label : undefined}
        aria-pressed={isActive}
        // Bukan `disabled`, supaya panah di papan ketik tetap bisa melewatinya.
        aria-disabled={isDisabled}
        onClick={isDisabled ? undefined : run}
      >
        {sign ?? label}
      </button>
    );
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
      {groups.map((tools, group) => (
        <div key={group} className={styles.group}>
          {tools.map((tool, index) => draw(tool, (starts[group] ?? 0) + index))}
        </div>
      ))}
    </div>
  );
}

const ALIGN_ICONS: Record<string, 'left' | 'center' | 'right' | 'justify'> = {
  '': 'left',
  center: 'center',
  right: 'right',
  justify: 'justify',
};
