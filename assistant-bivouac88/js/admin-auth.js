// admin-auth.js — connexion administrateur (GitHub via le Worker Cloudflare).
// Partagé par admin-loader.js (pages du site) et atelier.html (Atelier de Niamh).
const B88_AUTH_URL = 'https://bivouac88-auth.antonista04.workers.dev';
const B88_TOKEN_KEY = 'b88_admin_session';
const B88_LOGIN_KEY = 'b88_login_started';
export function showAdminError(message) {
  const box = document.createElement('div');
  box.style.cssText = [
    'position:fixed',
    'z-index:999999',
    'top:15px',
    'left:15px',
    'right:15px',
    'padding:18px',
    'background:#54201c',
    'color:white',
    'font:14px sans-serif',
    'border-radius:8px',
    'text-align:center'
  ].join(';');
  const text = document.createElement('p');
  text.textContent = message;
  const button = document.createElement('button');
  button.textContent = 'Recommencer la connexion GitHub';
  button.style.cssText = 'padding:10px 16px;margin-top:10px;cursor:pointer;';
  button.addEventListener('click', () => {
    sessionStorage.removeItem(B88_TOKEN_KEY);
    sessionStorage.removeItem(B88_LOGIN_KEY);
    const returnUrl = new URL(window.location.href);
    returnUrl.hash = '';
    window.location.href =
      B88_AUTH_URL + '/login?return=' +
      encodeURIComponent(returnUrl.toString());
  });

  box.append(text, button);
  document.body.appendChild(box);
}

export async function authenticateAdmin() {
  const hashParams = new URLSearchParams(window.location.hash.slice(1));
  const callbackToken = hashParams.get('b88_admin_token');

  // Jeton reçu après le retour de GitHub.
  if (callbackToken) {
    sessionStorage.setItem(B88_TOKEN_KEY, callbackToken);
    sessionStorage.removeItem(B88_LOGIN_KEY);
    window.history.replaceState(
      null,
      '',
      window.location.pathname + window.location.search
    );
  }
  const token = sessionStorage.getItem(B88_TOKEN_KEY);

  // Aucun jeton : une seule tentative de connexion.
  if (!token) {
    if (sessionStorage.getItem(B88_LOGIN_KEY) === '1') {
      showAdminError(
        'Le retour de connexion GitHub ne contient pas de session valide.'
      );
      return false;
    }
    sessionStorage.setItem(B88_LOGIN_KEY, '1');
    const returnUrl = new URL(window.location.href);
    returnUrl.hash = '';
    window.location.replace(
      B88_AUTH_URL + '/login?return=' +
      encodeURIComponent(returnUrl.toString())
    );
    return false;
  }

  // Vérification auprès de Cloudflare.
  let response;
  try {
    response = await fetch(B88_AUTH_URL + '/verify', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + token
      },
      cache: 'no-store'
    });
  } catch (error) {
    showAdminError(
      'Impossible de joindre le service Cloudflare. Le panneau reste verrouillé.'
    );
    return false;
  }

if (!response.ok) {
    const errorDetails = await response.text();
    console.error('[Bivouaciste] Refus du Worker :', {
      status: response.status,
      details: errorDetails
    });

    sessionStorage.removeItem(B88_TOKEN_KEY);
    sessionStorage.removeItem(B88_LOGIN_KEY);
    showAdminError(
      'Cloudflare a refusé la session (' + response.status + '). Consulte la console.'
    );
    return false;
  }
  let result;
  try {
    result = await response.json();
  } catch {
    showAdminError('Réponse invalide du service Cloudflare.');
    return false;
  }
  if (
    result.ok !== true ||
    result.user?.id !== '341067011' ||
    // Même compte (même id) : nom bivouac88 avant le renommage, lostbutfree après
    !['bivouac88', 'lostbutfree'].includes(result.user?.login)
  ) {
    sessionStorage.removeItem(B88_TOKEN_KEY);
    sessionStorage.removeItem(B88_LOGIN_KEY);
    showAdminError('Le compte authentifié ne correspond pas au compte administrateur.');
    return false;
  }
  sessionStorage.removeItem(B88_LOGIN_KEY);
  console.info('[Bivouaciste] Administrateur authentifié.');
  return true;
}
