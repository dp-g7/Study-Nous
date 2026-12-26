import { useState, type FormEvent } from 'react';
import { ArrowRight, Brain, LockKeyhole } from 'lucide-react';
import { authClient, neonAuthUrl } from './auth';

export function AuthScreen({ onSignedIn }: { onSignedIn: () => Promise<void> }) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!authClient) return;
    setSaving(true);
    setMessage('');
    try {
      const result = isSignUp
        ? await authClient.signUp.email({ name: name.trim(), email: email.trim(), password })
        : await authClient.signIn.email({ email: email.trim(), password });
      if (result.error) throw new Error(result.error.message);
      await onSignedIn();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'StudyNous could not complete that request. Try again.');
    } finally {
      setSaving(false);
    }
  }

  return <main className="study-auth-screen">
    <div className="study-auth-paper">
      <span className="study-auth-mark"><Brain size={25}/></span>
      <span className="study-auth-kicker">A little more room to think</span>
      <h1>{neonAuthUrl ? isSignUp ? 'Begin your study space.' : 'Welcome back.' : 'Your account is getting ready.'}</h1>
      <p className="study-auth-intro">{neonAuthUrl ? 'Sign in to keep your study materials, sessions, and progress private to you.' : 'Secure sign-in is not configured yet. Add the Neon Auth URL to the app environment to open StudyNous.'}</p>
      {neonAuthUrl && <form className="study-auth-form" onSubmit={(event) => void submit(event)}>
        {isSignUp && <label>Your name<input required autoComplete="name" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="What should we call you?"/></label>}
        <label>Email<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com"/></label>
        <label>Password<input required type="password" autoComplete={isSignUp ? 'new-password' : 'current-password'} minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters"/></label>
        {message && <p className="study-auth-message" role="alert">{message}</p>}
        <button className="study-auth-submit" type="submit" disabled={saving}>{saving ? 'Opening your study space…' : isSignUp ? 'Create account' : 'Sign in'}{!saving && <ArrowRight size={17}/>}</button>
      </form>}
      {neonAuthUrl && <button type="button" className="study-auth-switch" onClick={() => { setIsSignUp((current) => !current); setMessage(''); }}>
        {isSignUp ? 'Already have an account? Sign in' : 'New to StudyNous? Create an account'}
      </button>}
      <div className="study-auth-privacy"><LockKeyhole size={14}/><span>Your study space is private to your account.</span></div>
    </div>
  </main>;
}
