import { createContext, use } from 'react';
import type { Member } from '../../data';

/** Mode demo tidak punya login, jadi semuanya terbuka. */
export const MemberContext = createContext<Member>({ name: '', role: 'admin' });

/** Hanya untuk merapikan tampilan. Batas yang sebenarnya ada di database. */
export const useIsAdmin = () => use(MemberContext).role === 'admin';
