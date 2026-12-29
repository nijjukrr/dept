export function demoUpdates(config) {
  const key = 'inceptron-demo-opportunity-applications';
  if (config.url === '/updates/applications' && config.method === 'get') {
    return { applications: JSON.parse(sessionStorage.getItem(key) || '[]') };
  }
  if (config.url === '/updates/apply' && config.method === 'post') {
    const body = JSON.parse(config.data);
    const applications = JSON.parse(sessionStorage.getItem(key) || '[]');
    if (!applications.some(item => item.opportunity_id === body.opportunity_id)) {
      applications.push({ opportunity_id: body.opportunity_id });
      sessionStorage.setItem(key, JSON.stringify(applications));
    }
    return { success: true };
  }
}
