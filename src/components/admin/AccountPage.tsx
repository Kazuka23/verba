import { use, useState, type SubmitEvent } from 'react';
import { data, type Auth } from '../../data';
import button from '../ui/button.module.css';
import field from '../ui/field.module.css';
import styles from './AccountPage.module.css';
import { AdminGate } from './AdminGate';
import { AdminLayout, ErrorBox } from './AdminLayout';
import layout from './AdminLayout.module.css';
import { MemberContext } from './member';
import { errorMessage } from './use-loaded';

const MIN_LENGTH = 10;

export const AccountPage = () => (
  <AdminGate>
    <Account />
  </AdminGate>
);

function Account() {
  const { name, role } = use(MemberContext);
  return (
    <AdminLayout current="account">
      <div className={layout.top}>
        <h1>Akun</h1>
      </div>
      {data.auth ? (
        <>
          <p className={styles.who}>
            Anda masuk sebagai <strong>{name}</strong>, {role === 'admin' ? 'admin' : 'penulis'}.
          </p>
          <PasswordForm auth={data.auth} />
        </>
      ) : (
        <p className={layout.empty}>Mode demo tidak memakai akun.</p>
      )}
    </AdminLayout>
  );
}

function PasswordForm({ auth }: { auth: Auth }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    setError('');
    if (next !== repeat) {
      setState('idle');
      setError('Ulangi password baru dengan isi yang sama.');
      return;
    }
    setState('busy');
    try {
      await auth.changePassword(current, next);
      setCurrent('');
      setNext('');
      setRepeat('');
      setState('done');
    } catch (cause) {
      setError(errorMessage(cause));
      setState('idle');
    }
  }

  return (
    <form className={styles.form} onSubmit={(event) => void submit(event)}>
      <h2>Ganti password</h2>
      {error && <ErrorBox>{error}</ErrorBox>}
      <PasswordField
        label="Password sekarang"
        autoComplete="current-password"
        value={current}
        onChange={setCurrent}
      />
      <PasswordField
        label="Password baru"
        hint={`Paling sedikit ${MIN_LENGTH} huruf atau angka.`}
        autoComplete="new-password"
        minLength={MIN_LENGTH}
        value={next}
        onChange={setNext}
      />
      <PasswordField
        label="Ulangi password baru"
        autoComplete="new-password"
        value={repeat}
        onChange={setRepeat}
      />
      <button type="submit" className={button.main} disabled={state === 'busy'}>
        {state === 'busy' ? 'Mengganti' : 'Ganti password'}
      </button>
      <p role="status">{state === 'done' && 'Password sudah diganti.'}</p>
    </form>
  );
}

interface FieldProps {
  label: string;
  hint?: string;
  autoComplete: 'current-password' | 'new-password';
  minLength?: number;
  value: string;
  onChange: (value: string) => void;
}

function PasswordField({ label, hint, value, onChange, ...input }: FieldProps) {
  return (
    <label>
      {label}
      <input
        {...input}
        className={field.field}
        type="password"
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint && <small>{hint}</small>}
    </label>
  );
}
