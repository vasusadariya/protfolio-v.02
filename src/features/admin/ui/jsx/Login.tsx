'use client';

import { useActionState } from 'react';
import { login } from '../../actions';
import styles from '../css/Admin.module.css';

export default function Login() {
  const [error, action, busy] = useActionState(login, undefined);
  return (
    <form action={action} className={styles.login}>
      <h1>Admin</h1>
      <label>
        Password
        <input type="password" name="password" autoComplete="current-password" required autoFocus />
      </label>
      <button className={styles.main} disabled={busy}>
        {busy ? 'Checking' : 'Sign in'}
      </button>
      <p role="alert" className={styles.error}>
        {error}
      </p>
    </form>
  );
}
