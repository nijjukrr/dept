const samples = {
  hackathons: [{ id: 'sample-campus-build', title: 'Campus Build Weekend', organizer: 'Demo Computing Society', mode: 'In-person', difficulty: 'Beginner', description: 'Build a tool that helps students find available study spaces.', tags: ['Web', 'Teams'] }],
  internships: [{ id: 'sample-frontend-intern', title: 'Frontend Engineering Internship', company: 'Demo Campus Labs', location: 'Remote', duration: '8 weeks', description: 'Help improve the accessibility of a student timetable.', tags: ['React', 'Accessibility'] }],
  jobs: [{ id: 'sample-graduate-engineer', title: 'Graduate Software Engineer', company: 'Demo Campus Labs', type: 'Full Time', location: 'Hybrid', description: 'Develop and test scheduling software with the campus tools team.', tags: ['JavaScript', 'SQL'] }],
};

export function demoUpdates(config) {
  if (config.url === '/updates' && config.method === 'get') return samples;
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
