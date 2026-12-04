// Sign up / sign in for the "Use Products" area, backed by Supabase Auth.
(function () {
  const client = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_PUBLISHABLE_KEY);
  window.sb = client;

  const productsUrl = () => new URL('products.html', window.location.href).href.replace(/\.html$/, '');
  const signinUrl = () => new URL('signin.html', window.location.href).href;

  // ----- Sign in page -----
  const form = document.getElementById('auth-form');
  if (form) {
    const title = document.getElementById('auth-title');
    const desc = document.getElementById('auth-desc');
    const submit = document.getElementById('auth-submit');
    const msg = document.getElementById('auth-msg');
    const switchText = document.getElementById('auth-switch-text');
    const switchBtn = document.getElementById('auth-switch');
    const forgot = document.getElementById('auth-forgot');
    const passwordField = document.getElementById('password-field');
    const password = document.getElementById('password');
    let mode = new URLSearchParams(location.search).get('mode') === 'signup' ? 'signup' : 'signin';

    const copy = {
      signin: { title: 'Sign in', desc: 'Welcome back.', submit: 'Sign in', switchText: 'New here?', switchBtn: 'Create an account', pw: true },
      signup: { title: 'Create an account', desc: 'Use your email and a password of at least 8 characters.', submit: 'Create account', switchText: 'Already have an account?', switchBtn: 'Sign in', pw: true },
      reset: { title: 'Reset password', desc: 'We will email you a link to set a new password.', submit: 'Send reset link', switchText: 'Remembered it?', switchBtn: 'Sign in', pw: false },
    };

    const render = () => {
      const c = copy[mode];
      title.textContent = c.title;
      desc.textContent = c.desc;
      submit.textContent = c.submit;
      switchText.textContent = c.switchText;
      switchBtn.textContent = c.switchBtn;
      passwordField.hidden = !c.pw;
      password.required = c.pw;
      password.autocomplete = mode === 'signup' ? 'new-password' : 'current-password';
      forgot.hidden = mode !== 'signin';
      setMsg('');
    };
    const setMsg = (text, isError) => {
      msg.textContent = text;
      msg.classList.toggle('is-error', !!isError);
    };

    switchBtn.addEventListener('click', () => { mode = mode === 'signin' ? 'signup' : 'signin'; render(); });
    forgot.addEventListener('click', () => { mode = 'reset'; render(); });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('email').value.trim();
      submit.disabled = true;
      setMsg('');
      try {
        if (mode === 'signin') {
          const { error } = await client.auth.signInWithPassword({ email, password: password.value });
          if (error) throw error;
          window.location.href = productsUrl();
        } else if (mode === 'signup') {
          if (password.value.length < 8) throw new Error('Use at least 8 characters for your password.');
          const { data, error } = await client.auth.signUp({ email, password: password.value, options: { emailRedirectTo: productsUrl() } });
          if (error) throw error;
          if (data.session) window.location.href = productsUrl();
          else setMsg('Check your email to confirm your account, then sign in.');
        } else {
          const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: signinUrl() + '?mode=update' });
          if (error) throw error;
          setMsg('If that email has an account, a reset link is on its way.');
        }
      } catch (err) {
        setMsg(err.message || 'Something went wrong. Try again.', true);
      } finally {
        submit.disabled = false;
      }
    });

    // Arriving from a password reset email: let the person set a new password.
    client.auth.onAuthStateChange(async (event) => {
      if (event === 'PASSWORD_RECOVERY') {
        const next = window.prompt('Choose a new password (at least 8 characters)');
        if (next && next.length >= 8) {
          const { error } = await client.auth.updateUser({ password: next });
          setMsg(error ? error.message : 'Password updated. You are signed in.', !!error);
          if (!error) setTimeout(() => { window.location.href = productsUrl(); }, 800);
        }
      }
    });

    render();
    client.auth.getSession().then(({ data }) => {
      if (data.session && new URLSearchParams(location.search).get('mode') !== 'update') window.location.href = productsUrl();
    });
  }

  // ----- Protected pages -----
  if (document.body.dataset.auth === 'pending') {
    client.auth.getSession().then(({ data }) => {
      if (!data.session) {
        window.location.replace(signinUrl());
        return;
      }
      document.body.dataset.auth = 'ready';
      document.querySelectorAll('[data-user-email]').forEach((el) => { el.textContent = data.session.user.email; });
    });
    client.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') window.location.replace(signinUrl());
    });
    document.querySelectorAll('[data-sign-out]').forEach((btn) => {
      btn.addEventListener('click', () => client.auth.signOut());
    });
  }
})();
