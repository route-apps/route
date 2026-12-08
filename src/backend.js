// Real accounts, through Supabase. Without VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY the app
// keeps working as the on-device prototype, so local development needs no keys.
// The Supabase library loads only when it's first needed, to keep the first screen small.

// Accept the project URL with or without a trailing "/rest/v1/" (both get pasted from the dashboard).
const URL_ = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
const KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const hasBackend = Boolean(URL_ && KEY);

let clientPromise = null;
export function client() {
  if (!hasBackend) return Promise.resolve(null);
  clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(URL_, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }));
  return clientPromise;
}

// Kept on this device only: photos are large, and the rest live in their own columns.
const NOT_DETAILS = ['role', 'email', 'name', 'city', 'coachId', 'uid', 'since', 'newAccount', 'photo'];
const detailsOf = (s) => Object.fromEntries(Object.entries(s).filter(([k, v]) => !NOT_DETAILS.includes(k) && v !== undefined));

/** The app's session object, built from the signed-in user and their profile row. */
function sessionFrom(user, p) {
  return {
    ...(p.details ?? {}),
    role: p.role,
    email: user.email,
    name: p.name || user.email.split('@')[0],
    ...(p.city ? { city: p.city } : {}),
    ...(p.coach_id ? { coachId: p.coach_id } : {}),
    uid: user.id,
    since: p.created_at,
  };
}

async function profileSession(sb, user) {
  const { data, error } = await sb.from('profiles').select('role, name, city, coach_id, details, created_at').eq('id', user.id).single();
  if (error) throw friendly(error);
  const s = sessionFrom(user, data);
  // A business account opens its own venue's dashboard.
  if (s.role === 'business') {
    const { data: app } = await sb.from('applications').select('venue_id, data').eq('owner', user.id).maybeSingle();
    if (app?.venue_id) Object.assign(s, { businessId: app.venue_id, city: app.data?.city ?? s.city });
  }
  return s;
}

/** Plain-language versions of the errors people are likely to hit. */
function friendly(e) {
  const m = String(e?.message ?? e ?? '');
  const say = (t) => Object.assign(new Error(t), { cause: e });
  if (/invalid login credentials/i.test(m)) return say('Wrong email or password.');
  if (/email not confirmed/i.test(m)) return say('Confirm your email first: open the link we sent you, then sign in.');
  if (/already registered|already exists/i.test(m)) return say('There’s already an account with this email. Sign in instead.');
  if (/rate limit|too many/i.test(m)) return say('Too many tries. Wait a few minutes and try again.');
  if (/password/i.test(m) && /(weak|short|characters)/i.test(m)) return say('Choose a stronger password: at least 8 characters with a letter and a number.');
  if (/failed to fetch|network/i.test(m)) return say('Can’t reach RŌUTE right now. Check your connection and try again.');
  if (/no rows|PGRST116/i.test(m) || e?.code === 'PGRST116') return say('Your account is missing its profile. Contact support.');
  return say('Something went wrong. Try again in a moment.');
}

/** The signed-in person, or null. Also finishes an email-confirmation link that opened the app. */
export async function currentSession() {
  const sb = await client();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  const user = data.session?.user;
  return user ? profileSession(sb, user) : null;
}

export async function signIn(email, password) {
  const sb = await client();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw friendly(error);
  return profileSession(sb, data.user);
}

/**
 * Create an account from the sign-up form. Returns { session } when they're signed in straight
 * away, or { confirm: true } when Supabase first wants them to open a link in their email.
 */
export async function signUp(account, password) {
  const sb = await client();
  const { data, error } = await sb.auth.signUp({
    email: account.email,
    password,
    options: {
      emailRedirectTo: `${location.origin}/`,
      data: { role: account.role === 'coach' ? 'coach' : 'user', name: account.name, city: account.city, details: detailsOf(account) },
    },
  });
  if (error) throw friendly(error);
  // An email that's already registered comes back as a user with no identities (so addresses can't be probed).
  if (data.user && !data.user.identities?.length) throw friendly('already registered');
  if (!data.session) return { confirm: true };
  return { session: await profileSession(sb, data.user) };
}

/** Save profile changes made on the account page. */
export async function saveProfile(session) {
  const sb = await client();
  if (!sb || !session?.uid) return;
  const { error } = await sb.from('profiles').update({ name: session.name, city: session.city ?? null, details: detailsOf(session) }).eq('id', session.uid);
  if (error) throw friendly(error);
}

export async function signOut() {
  const sb = await client();
  if (sb) await sb.auth.signOut();
}

/** Call fn when the sign-in ends elsewhere (another tab, an expired session). Returns an unsubscribe. */
export async function onSignedOut(fn) {
  const sb = await client();
  if (!sb) return () => {};
  const { data } = sb.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') fn(); });
  return () => data.subscription.unsubscribe();
}
