export function demoNotifications(config) {
  const role = sessionStorage.getItem('SIET_demo_role');
  const key = 'demo-inbox-'+role;
  const entries = JSON.parse(sessionStorage.getItem(key) || '[]').filter(n=>(!n.expires || n.expires>Date.now()) && !(role==='hod' && n.title==='New OD request'));
  if (config.url === '/notifications' && config.method === 'get') {
    return {success:true,data:entries,unread_count:entries.filter(n=>!n.is_read).length};
  }
  if (!config.url.startsWith('/notifications/')) return;
  const id = config.url.split('/')[2];
  const next = config.method === 'delete'
    ? entries.filter(n=>id === 'clear-seen' ? !n.is_read : n.id !== id)
    : entries.map(n=>id === 'read-all' || n.id === id ? {...n,is_read:true} : n);
  sessionStorage.setItem(key,JSON.stringify(next));
  window.dispatchEvent(new Event('inbox-change'));
  return {success:true};
}

export function notify(roles,title,message,id,expires,kind) {
  for (const role of roles) {
    const key = 'demo-inbox-'+role;
    const entries = JSON.parse(sessionStorage.getItem(key) || '[]');
    entries.unshift({id:crypto.randomUUID(),title,message,expires,type:kind||(expires?'achievement':'od_update'),
      related_id:id,is_read:false,created_at:new Date().toISOString()});
    sessionStorage.setItem(key,JSON.stringify(entries.slice(0,50)));
  }
  window.dispatchEvent(new Event('inbox-change'));
}
