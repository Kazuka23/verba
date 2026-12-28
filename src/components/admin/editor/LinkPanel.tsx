import type { Editor } from '@tiptap/core';
import { useId, useState, type SubmitEvent } from 'react';
import { normalizeTypedLink } from '../../../lib/safe-url';
import button from '../../ui/button.module.css';
import field from '../../ui/field.module.css';
import { leaveImage } from './blocks';
import styles from './panel.module.css';

interface Props {
  editor: Editor;
  onClose: () => void;
}

/** Memasang tautan pada teks terpilih, atau menyisipkan alamatnya bila tidak ada pilihan. */
export function LinkPanel({ editor, onClose }: Props) {
  const [current] = useState(() => editor.getAttributes('link').href as string | undefined);
  const [address, setAddress] = useState(current ?? '');
  const [invalid, setInvalid] = useState(false);
  const errorId = useId();

  function close() {
    onClose();
    editor.commands.focus();
  }

  function apply(event: SubmitEvent) {
    event.preventDefault();
    const href = normalizeTypedLink(address);
    if (!href) {
      setInvalid(true);
      return;
    }
    leaveImage(editor);
    const chain = editor.chain().focus();
    if (current || !editor.state.selection.empty) {
      chain.extendMarkRange('link').setLink({ href });
    } else {
      const marks = [{ type: 'link', attrs: { href } }];
      chain.insertContent({ type: 'text', text: address.trim(), marks }).unsetMark('link');
    }
    chain.run();
    onClose();
  }

  return (
    <form className={styles.panel} noValidate onSubmit={apply}>
      <label>
        Alamat tautan
        <input
          className={field.field}
          type="url"
          placeholder="https://contoh.com"
          // Panel ini baru muncul setelah tombol Tautan ditekan.
          // eslint-disable-next-line jsx-a11y-x/no-autofocus
          autoFocus
          value={address}
          aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
          onChange={(event) => {
            setAddress(event.target.value);
            setInvalid(false);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') close();
          }}
        />
      </label>
      {invalid && (
        <p id={errorId} role="alert" className={styles.error}>
          Alamat ini belum lengkap. Contoh: https://contoh.com
        </p>
      )}
      <div className={styles.actions}>
        <button type="submit" className={button.main}>
          Pasang
        </button>
        {current && (
          <button
            type="button"
            className={button.button}
            onClick={() => {
              editor.chain().focus().extendMarkRange('link').unsetLink().run();
              onClose();
            }}
          >
            Lepas tautan
          </button>
        )}
        <button type="button" className={button.button} onClick={close}>
          Batal
        </button>
      </div>
    </form>
  );
}
