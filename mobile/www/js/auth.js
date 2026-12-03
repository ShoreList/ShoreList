// Sign-in for writing reviews. iOS uses Sign in with Apple (Apple's own framework).
// Android sign-in comes with the Google client id; until then reviews are read-only there.
const cap = window.Capacitor;
const native = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
const ShoreAuth = native && cap.getPlatform() === 'ios' && cap.registerPlugin ? cap.registerPlugin('ShoreAuth') : null;

export const canSignIn = () => !!ShoreAuth;

/** Returns an ID token for the API's Authorization header, or null if the person cancels. */
export async function signIn() {
  if (!ShoreAuth) return null;
  try {
    const { identityToken } = await ShoreAuth.signInWithApple();
    return identityToken || null;
  } catch (e) {
    if (e && e.code === 'CANCELLED') return null;
    throw e;
  }
}
