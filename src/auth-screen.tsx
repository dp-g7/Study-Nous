import { useState, type FormEvent } from 'react';
import { ArrowRight, Brain, LockKeyhole } from 'lucide-react';
import { authClient, neonAuthUrl } from './auth';

type AuthStep = 'account' | 'verify-email' | 'request-reset' | 'reset-password';

export function AuthScreen({ onSignedIn }: { onSignedIn: () => Promise<void> }) {
  const [step, setStep] = useState<AuthStep>('account');
  const [isSignUp, setIsSignUp] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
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
      if (isSignUp && result.data?.user && !result.data.user.emailVerified) {
        setStep('verify-email');
        setVerificationCode('');
        setPassword('');
        setMessage('We sent a verification code to your email. Enter it below to finish creating your account.');
        return;
      }
      await onSignedIn();
    } catch {
      setMessage(isSignUp
        ? 'StudyNous could not create that account. Check the email and try again.'
        : 'That email and password could not be confirmed. Try again.');
    } finally {
      setSaving(false);
    }
  }

  async function verifyEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!authClient) return;
    setSaving(true);
    setMessage('');
    try {
      const result = await authClient.emailOtp.verifyEmail({ email: email.trim(), otp: verificationCode.trim() });
      if (result.error) throw new Error(result.error.message);
      const session = await authClient.getSession();
      if (session.data?.session?.token) {
        await onSignedIn();
        return;
      }
      setStep('account');
      setIsSignUp(false);
      setVerificationCode('');
      setMessage('Your email is verified. Sign in to open your study space.');
    } catch {
      setMessage('That code could not be verified. Check it or request a new code.');
    } finally {
      setSaving(false);
    }
  }

  async function resendVerificationCode() {
    if (!authClient) return;
    setSaving(true);
    setMessage('');
    try {
      const result = await authClient.sendVerificationEmail({ email: email.trim(), callbackURL: window.location.origin });
      if (result.error) throw new Error(result.error.message);
      setMessage('A new verification code is on its way. Check your inbox.');
    } catch {
      setMessage('StudyNous could not send a new code right now. Try again shortly.');
    } finally {
      setSaving(false);
    }
  }

  async function sendPasswordResetCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!authClient) return;
    setSaving(true);
    setMessage('');
    try {
      const result = await authClient.forgetPassword.emailOtp({ email: email.trim() });
      if (result.error) throw new Error('Reset code request failed.');
    } catch {
      // Keep the result neutral so this screen cannot be used to enumerate accounts.
    } finally {
      setVerificationCode('');
      setStep('reset-password');
      setMessage('If an account exists for this email, a reset code is on its way. Check your inbox.');
      setSaving(false);
    }
  }

  async function resetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!authClient) return;
    setSaving(true);
    setMessage('');
    try {
      const result = await authClient.emailOtp.resetPassword({
        email: email.trim(),
        otp: verificationCode.trim(),
        password,
      });
      if (result.error) throw new Error(result.error.message);
      setStep('account');
      setIsSignUp(false);
      setVerificationCode('');
      setPassword('');
      setMessage('Your password has been updated. Sign in with your new password.');
    } catch {
      setMessage('That code could not reset your password. Check it or request a new code.');
    } finally {
      setSaving(false);
    }
  }

  const heading = !neonAuthUrl
    ? 'Your account is getting ready.'
    : step === 'verify-email'
      ? 'Check your email.'
      : step === 'request-reset'
        ? 'Reset your password.'
        : step === 'reset-password'
          ? 'Choose a new password.'
          : isSignUp
            ? 'Begin your study space.'
            : 'Welcome back.';

  const intro = !neonAuthUrl
    ? 'Secure sign-in is not configured yet. Add the Neon Auth URL to the app environment to open StudyNous.'
    : step === 'verify-email'
      ? `Enter the code sent to ${email.trim()}.`
      : step === 'request-reset'
        ? 'Enter your email and we’ll send a password reset code if an account is registered there.'
        : step === 'reset-password'
          ? `Enter the reset code sent to ${email.trim()} and choose a new password.`
          : 'Sign in to keep your study materials, sessions, and progress private to you.';

  return <main className="study-auth-screen">
    <div className="study-auth-paper">
      <span className="study-auth-mark"><Brain size={25}/></span>
      <span className="study-auth-kicker">A little more room to think</span>
      <h1>{heading}</h1>
      <p className="study-auth-intro">{intro}</p>

      {neonAuthUrl && step === 'verify-email' && <form className="study-auth-form" onSubmit={(event) => void verifyEmail(event)}>
        <label>Verification code<input required type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={verificationCode} onChange={(event) => setVerificationCode(event.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="Enter the code from your email"/></label>
        {message && <p className="study-auth-message" role="status" aria-live="polite">{message}</p>}
        <button className="study-auth-submit" type="submit" disabled={saving}>{saving ? 'Checking your code…' : 'Verify email'}{!saving && <ArrowRight size={17}/>}</button>
        <div className="study-auth-secondary-actions">
          <button type="button" className="study-auth-switch" disabled={saving} onClick={() => void resendVerificationCode()}>{saving ? 'Please wait…' : 'Send a new code'}</button>
          <button type="button" className="study-auth-switch" disabled={saving} onClick={() => { setStep('account'); setVerificationCode(''); setMessage(''); }}>Use a different email</button>
        </div>
      </form>}

      {neonAuthUrl && step === 'request-reset' && <form className="study-auth-form" onSubmit={(event) => void sendPasswordResetCode(event)}>
        <label>Email<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com"/></label>
        {message && <p className="study-auth-message" role="status" aria-live="polite">{message}</p>}
        <button className="study-auth-submit" type="submit" disabled={saving}>{saving ? 'Sending a reset code…' : 'Send reset code'}{!saving && <ArrowRight size={17}/>}</button>
        <button type="button" className="study-auth-switch" disabled={saving} onClick={() => { setStep('account'); setMessage(''); }}>Back to sign in</button>
      </form>}

      {neonAuthUrl && step === 'reset-password' && <form className="study-auth-form" onSubmit={(event) => void resetPassword(event)}>
        <label>Reset code<input required type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={verificationCode} onChange={(event) => setVerificationCode(event.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="Enter the code from your email"/></label>
        <label>New password<input required type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters"/></label>
        {message && <p className="study-auth-message" role="status" aria-live="polite">{message}</p>}
        <button className="study-auth-submit" type="submit" disabled={saving}>{saving ? 'Updating your password…' : 'Update password'}{!saving && <ArrowRight size={17}/>}</button>
        <div className="study-auth-secondary-actions">
          <button type="button" className="study-auth-switch" disabled={saving} onClick={() => setStep('request-reset')}>Send a new code</button>
          <button type="button" className="study-auth-switch" disabled={saving} onClick={() => { setStep('account'); setMessage(''); setVerificationCode(''); setPassword(''); }}>Back to sign in</button>
        </div>
      </form>}

      {neonAuthUrl && step === 'account' && <form className="study-auth-form" onSubmit={(event) => void submit(event)}>
        {isSignUp && <label>Your name<input required autoComplete="name" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="What should we call you?"/></label>}
        <label>Email<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com"/></label>
        <label>Password<input required type="password" autoComplete={isSignUp ? 'new-password' : 'current-password'} minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters"/></label>
        {message && <p className="study-auth-message" role="status" aria-live="polite">{message}</p>}
        <button className="study-auth-submit" type="submit" disabled={saving}>{saving ? 'Opening your study space…' : isSignUp ? 'Create account' : 'Sign in'}{!saving && <ArrowRight size={17}/>}</button>
        {!isSignUp && <button type="button" className="study-auth-switch" onClick={() => { setStep('request-reset'); setMessage(''); }}>Forgot your password?</button>}
      </form>}

      {neonAuthUrl && step === 'account' && <button type="button" className="study-auth-switch" onClick={() => { setIsSignUp((current) => !current); setMessage(''); }}>
        {isSignUp ? 'Already have an account? Sign in' : 'New to StudyNous? Create an account'}
      </button>}
      <div className="study-auth-privacy"><LockKeyhole size={14}/><span>Your study space is private to your account.</span></div>
    </div>
  </main>;
}
