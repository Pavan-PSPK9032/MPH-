/**
 * Load Google Identity Services once and render the official button.
 * No Google script is loaded when the server has no GOOGLE_CLIENT_ID.
 */
let scriptPromise = null;

export function loadGoogleScript() {
  if (typeof window === 'undefined') return Promise.reject(new Error('Browser only'));
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => resolve(window.google);
      script.onerror = () => reject(new Error('Google sign-in could not load. Check your connection.'));
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

/** Render the standard Google button into an element. */
export async function renderGoogleButton(element, clientId, onCredential, options = {}) {
  const google = await loadGoogleScript();
  google.accounts.id.initialize({
    client_id: clientId,
    callback: (response) => {
      if (response?.credential) onCredential(response.credential);
    },
    ux_mode: 'popup',
    auto_select: false
  });
  google.accounts.id.renderButton(element, {
    type: 'standard',
    theme: 'outline',
    size: 'large',
    text: 'continue_with',
    shape: 'pill',
    logo_alignment: 'left',
    width: 320,
    ...options
  });
}
