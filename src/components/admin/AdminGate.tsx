import { useCallback, useEffect, useState, type ReactNode, type SubmitEvent } from 'react';
import { data, type Auth, type Member } from '../../data';
import { routes } from '../../lib/routes';
import button from '../ui/button.module.css';
import field from '../ui/field.module.css';
import { Logo } from '../ui/Logo';
import styles from './AdminGate.module.css';
import { MemberContext } from './member';
import { errorMessage } from './use-loaded';

/**
 * Meminta anggota redaksi masuk sebelum dashboard dibuka. Ini hanya kenyamanan: yang
 * benar-benar menjaga data adalah aturan di database.
 */
export function AdminGate({ children }: { children: ReactNode }) {
  return data.auth ? <Gate auth={data.auth}>{children}</Gate> : children;
}

interface State {
  kind: 'checking' | 'open' | 'closed' | 'offline';
  message: string;
  member?: Member;
}

const EXPIRED = 'Sesi Anda sudah berakhir. Masuk lagi untuk melanjutkan.';

/** Tidak pernah gagal: masalahnya ikut dalam hasilnya. */
async function look(auth: Auth): Promise<State> {
  try {
    const access = await auth.check();
    if (access === 'signed-out') return { kind: 'closed', message: '' };
    if (access !== 'not-member') return { kind: 'open', message: '', member: access };
    await auth.signOut();
    return { kind: 'closed', message: 'Akun ini belum terdaftar di redaksi Verba.' };
  } catch (error) {
    return { kind: 'offline', message: errorMessage(error) };
  }
}

function Gate({ auth, children }: { auth: Auth; children: ReactNode }) {
  const [{ kind, message }, setState] = useState<State>({ kind: 'checking', message: '' });
  /** Setelah pernah terbuka, isinya tidak dibongkar lagi supaya tulisan tidak hilang. */
  const [member, setMember] = useState<Member | null>(null);

  const check = useCallback(
    () =>
      look(auth).then((next) => {
        setState(next);
        if (next.member) setMember(next.member);
      }),
    [auth],
  );

  useEffect(() => {
    void check();
    return auth.onSignedOut(() =>
      setState((previous) => ({
        kind: 'closed',
        message: previous.kind === 'open' ? EXPIRED : previous.message,
      })),
    );
  }, [auth, check]);

  return (
    <>
      {kind !== 'open' && (
        <main className={styles.gate}>
          <a className={styles.logo} href={routes.home}>
            <Logo />
          </a>
          {kind === 'checking' && <p className={styles.waiting}>Memeriksa akun</p>}
          {kind === 'offline' && (
            <div className={styles.form}>
              <p role="alert">{message}</p>
              <button type="button" className={button.main} onClick={() => void check()}>
                Coba lagi
              </button>
            </div>
          )}
          {kind === 'closed' && <SignInForm auth={auth} message={message} onSignedIn={check} />}
        </main>
      )}
      {member && (
        <MemberContext value={member}>
          <div className={styles.content} hidden={kind !== 'open'}>
            {children}
          </div>
        </MemberContext>
      )}
    </>
  );
}

interface FormProps {
  auth: Auth;
  message: string;
  onSignedIn: () => Promise<void>;
}

function SignInForm({ auth, message, onSignedIn }: FormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await auth.signIn(email, password);
      await onSignedIn();
    } catch (cause) {
      setError(errorMessage(cause));
    }
    setPassword('');
    setBusy(false);
  }

  const shown = error || message;
  return (
    <form className={styles.form} onSubmit={(event) => void submit(event)}>
      <h1>Masuk ke dashboard</h1>
      {shown && !busy && <p role="alert">{shown}</p>}
      <label>
        Email
        <input
          className={field.field}
          type="email"
          name="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      <label>
        Password
        <input
          className={field.field}
          type="password"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      <button type="submit" className={button.main} disabled={busy}>
        {busy ? 'Memeriksa' : 'Masuk'}
      </button>
    </form>
  );
}

/** Tombol keluar di menu dashboard. Tidak ada di mode demo. */
export function SignOut() {
  const { auth } = data;
  if (!auth) return null;
  return (
    <button type="button" onClick={() => void auth.signOut().then(() => location.assign(routes.admin))}>
      Keluar
    </button>
  );
}
