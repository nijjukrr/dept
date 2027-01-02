const key = 'inceptron.matcher.session';
export const desktopMode = document.querySelector('meta[name="inceptron-matcher"]')?.content;

export async function desktop(action, payload = {}) {
  if (!desktopMode) throw Error('Open the desktop workspace first.');
  const headers = { 'Content-Type': 'application/json', 'X-Inceptron': 'matcher' };
  if (sessionStorage.getItem('SIET_demo_role') === 'student') {
    let session = sessionStorage.getItem(key);
    if (!session) {
      session = (crypto.randomUUID() + crypto.randomUUID()).replaceAll('-', '');
      sessionStorage.setItem(key, session);
    }
    headers['X-Demo-Session'] = session;
  } else {
    headers.Authorization = 'Bearer ' + localStorage.getItem('SIET_token');
  }
  const result = await fetch('/__matcher/' + action, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
    credentials: 'omit',
    redirect: 'error',
    keepalive: action === 'close',
  });
  const data = await result.json();
  if (!result.ok) throw Error(data.error || 'Could not open your private workspace.');
  return data;
}
export function closeMatcher() {
  if (desktopMode && (sessionStorage.getItem(key) || localStorage.getItem('SIET_token')))
    desktop('close').catch(() => {});
  sessionStorage.removeItem(key);
}
