// Live data service — fetches hackathons from Unstop + Devpost, internships and jobs from Unstop and Remotive

const CACHE_TTL = 3 * 60 * 60 * 1000; // 3 hours
let cache = { hackathons: [], internships: [], jobs: [], lastFetch: null };

function stripHtml(html) {
  if (!html) return '';
  return String(html)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

// ─── Unstop ────────────────────────────────────────────────────────────────
async function fetchUnstopHackathons() {
  try {
    const res = await fetch(
      'https://unstop.com/api/public/opportunity/search-result?opportunity=hackathons&page=1&per_page=15&oppstatus=open&quickApply=true'
    );
    const data = await res.json();
    return (data.data?.data || []).map((h) => ({
      id: `unstop-${h.id || h.title}`,
      title: h.title,
      link: `https://unstop.com/${h.public_url}`,
      organizer: h.organisation?.name || 'Unknown',
      logo: h.banner_mobile?.image_url || '',
      deadline: h.end_date || '',
      startDate: h.start_date ? new Date(h.start_date).toLocaleDateString() : '',
      endDate: h.end_date ? new Date(h.end_date).toLocaleDateString() : '',
      currency: h.prizes?.[0]?.currency || 'INR',
      prize: (h.prizes || []).reduce((acc, c) => acc + (c?.cash ?? 0), 0).toLocaleString(),
      location: h.region || 'Online',
      tags: (h.filters || []).map((f) => f.name),
      source: 'unstop',
      registrationCount: h.registerCount || 0,
      mode: h.region || 'Online',
      difficulty: h.difficulty || 'Beginner',
      description: stripHtml(h.details || h.seo_description || ''),
    }));
  } catch (e) {
    console.error('Unstop fetch failed:', e.message);
    return [];
  }
}

// ─── Unstop Internships ──────────────────────────────────────────────────────
async function fetchUnstopInternships() {
  try {
    const res = await fetch(
      'https://unstop.com/api/public/opportunity/search-result?opportunity=internships&page=1&per_page=18&oppstatus=open&sortBy=&orderBy=&filter_condition=&undefined=true'
    );
    const data = await res.json();
    return (data.data?.data || []).map((item) => ({
      id: `unstop-intern-${item.id}`,
      title: item.title,
      company: item.organisation?.name,
      companyId: item.organisation?.id,
      type: item.type,
      subtype: item.subtype,
      status: item.status,
      region: item.region,
      isPaid: item.isPaid,
      updatedAt: item.updated_at,
      description: stripHtml(item.details),
      link: (() => {
        const raw = item.seo_url || item.short_url || item.public_url || '';
        if (!raw) return 'https://unstop.com/internships';
        return raw.startsWith('http') ? raw : `https://unstop.com/${raw.replace(/^\/+/, '')}`;
      })(),
      logo: item.organisation?.logoUrl2 || '',
      workFunctions: item.workfunction?.map((wf) => wf.name) || [],
      eligibility: item.filters?.map((f) => f.name) || [],
      tags: item.tags?.map((t) => t.name ?? t) || [],
      address: item.address_with_country_logo,
      registrationOpen: item.regn_open === 1,
      source: 'unstop',
      // Map to frontend expected fields
      stipend: item.isPaid ? (item.stipend || 'Stipend not specified') : 'Unpaid',
      deadline: item.end_date || '',
      location: item.region || 'Online',
      mode: item.region || 'Online',
      difficulty: item.difficulty || 'Beginner',
    }));
  } catch (e) {
    console.error('Unstop internships fetch failed:', e.message);
    return [];
  }
}

// ─── Devpost ───────────────────────────────────────────────────────────────
async function fetchDevpostHackathons() {
  try {
    const res = await fetch('https://devpost.com/api/hackathons?page=1');
    const data = await res.json();
    return (data.hackathons || []).map((h) => ({
      id: `devpost-${h.id || h.title}`,
      title: h.title,
      link: h.url,
      organizer: h.organization_name || 'Unknown',
      logo: h.thumbnail_url || '',
      deadline: h.submission_period_dates?.split(' - ')[1] || '',
      startDate: h.submission_period_dates?.split(' - ')[0] || '',
      endDate: h.submission_period_dates?.split(' - ')[1] || '',
      prize: stripHtml(h.prize_amount),
      location: h.displayed_location?.location || 'Online',
      tags: (h.themes || []).map((t) => t.name),
      source: 'devpost',
      registrationCount: h.registrations_count || 0,
      mode: h.displayed_location?.location || 'Online',
      difficulty: 'Open',
    }));
  } catch (e) {
    console.error('Devpost fetch failed:', e.message);
    return [];
  }
}

// ─── Unstop Jobs ─────────────────────────────────────────────────────────────
async function fetchUnstopJobs() {
  try {
    const res = await fetch(
      'https://unstop.com/api/public/opportunity/search-result?opportunity=jobs&page=1&per_page=18&oppstatus=open'
    );
    const data = await res.json();
    const liveJobs = (data.data?.data || []).map((item) => ({
      id: `unstop-job-${item.id}`,
      title: item.title,
      company: item.organisation?.name || 'Tech Company',
      companyId: item.organisation?.id,
      type: item.type || 'Full Time',
      subtype: item.subtype,
      status: item.status,
      region: item.region || 'India',
      location: item.region || 'Pan India',
      package: item.job_detail?.ctc_breakup || item.job_detail?.salary || item.ctc || (item.isPaid ? 'Competitive CTC' : 'As per Industry Standards'),
      tags: (item.filters || item.tags || []).map((f) => f.name ?? f).slice(0, 4),
      link: item.seo_url || item.short_url || item.public_url ? (item.public_url?.startsWith('http') ? item.public_url : `https://unstop.com/${item.public_url || item.seo_url}`) : 'https://unstop.com/jobs',
      logo: item.organisation?.logoUrl2 || item.banner_mobile?.image_url || '',
      deadline: item.end_date || '',
      description: stripHtml(item.details || item.job_detail?.about || ''),
      source: 'unstop',
      difficulty: item.difficulty || 'Entry Level',
      mode: item.region || 'Full Time',
    }));

    if (liveJobs.length > 0) return liveJobs;

    // Fallback to public Remotive software-dev API before curated campus drives
    const remRes = await fetch('https://remotive.com/api/remote-jobs?category=software-dev&limit=8');
    if (remRes.ok) {
      const remData = await remRes.json();
      const remJobs = (remData?.jobs || []).slice(0, 8).map((j) => ({
        id: `remotive-${j.id}`,
        title: j.title,
        company: j.company_name || 'Tech Company',
        type: j.job_type || 'Full Time',
        location: j.candidate_required_location || 'Remote',
        package: j.salary || 'Competitive CTC',
        tags: (j.tags || ['Software', 'Engineering']).slice(0, 4),
        link: j.url || 'https://remotive.com',
        logo: j.company_logo || '💼',
        deadline: 'Rolling Open',
        description: stripHtml(j.description || '').slice(0, 260),
        source: 'remotive',
        difficulty: 'Entry Level',
        mode: 'Remote / Full Time',
      }));
      if (remJobs.length > 0) return remJobs;
    }

    return curatedCampusJobs;
  } catch (e) {
    console.error('Live jobs fetch failed:', e.message);
    return curatedCampusJobs;
  }
}

// ─── Curated campus fallback (only if all external feeds are unreachable) ─────
const curatedCampusJobs = [
  { id: 'j1', title: 'Associate Software Engineer', company: 'Zoho Corporation', location: 'Chennai, TN', type: 'Full Time', package: '₹6.5–10 LPA', tags: ['Java', 'JavaScript', 'Python'], link: 'https://careers.zoho.com', logo: '🟠', deadline: 'Rolling Open', source: 'curated_fallback', description: 'Off-campus drive for CSE batch. Build products used by millions. ZEAL test required.' },
  { id: 'j2', title: 'System Engineer', company: 'TCS', location: 'Pan India', type: 'Full Time', package: '₹3.36–7 LPA', tags: ['Java', 'SQL', 'Problem Solving'], link: 'https://ibegin.tcs.com', logo: '🔵', deadline: 'Rolling Open', source: 'curated_fallback', description: 'CSE batch campus hiring via TCS NQT / Digital / Prime tracks.' },
  { id: 'j3', title: 'Software Developer — CSE Freshers', company: 'Freshworks', location: 'Chennai, TN', type: 'Full Time', package: '₹12–15 LPA', tags: ['Ruby', 'React', 'PostgreSQL'], link: 'https://www.freshworks.com/careers/', logo: '🌿', deadline: 'Rolling Open', source: 'curated_fallback', description: 'SaaS product company hiring strong DSA and full-stack freshers.' },
  { id: 'j4', title: 'Graduate Engineer Trainee (CSE)', company: 'HCL Technologies', location: 'Coimbatore / Chennai', type: 'Full Time', package: '₹3.84–4.5 LPA', tags: ['C++', 'Java', 'Cloud'], link: 'https://careers.hcltech.com', logo: '🟢', deadline: 'Rolling Open', source: 'curated_fallback', description: 'Engineering fresher intake across Tamil Nadu & pan-India centers.' },
  { id: 'j5', title: 'SDE-1 (Frontend / Full Stack)', company: 'Chargebee', location: 'Chennai (Hybrid)', type: 'Full Time', package: '₹10–14 LPA', tags: ['React', 'TypeScript', 'REST APIs'], link: 'https://chargebee.com/careers', logo: '⚡', deadline: 'Rolling Open', source: 'curated_fallback', description: 'Global SaaS billing platform hiring CSE graduates.' },
  { id: 'j6', title: 'Programmer Analyst Trainee', company: 'Cognizant', location: 'Coimbatore / Bangalore', type: 'Full Time', package: '₹4.5–6.75 LPA', tags: ['Java', 'SQL', 'Python'], link: 'https://careers.cognizant.com', logo: '💙', deadline: 'Rolling Open', source: 'curated_fallback', description: 'GenC / GenC Next developer & analyst hiring track.' },
];

// ─── Public API ────────────────────────────────────────────────────────────
async function getLiveData() {
  const now = Date.now();
  const complete = cache.internships.length && cache.hackathons.length && cache.jobs.some(job => job.source !== 'curated_fallback');
  if (!cache.lastFetch || now - cache.lastFetch > (complete ? CACHE_TTL : 60000)) {
    const [unstop, devpost, internships, jobs] = await Promise.all([
      fetchUnstopHackathons(),
      fetchDevpostHackathons(),
      fetchUnstopInternships(),
      fetchUnstopJobs(),
    ]);
    cache.hackathons = [...unstop, ...devpost];
    cache.internships = internships;
    cache.jobs = jobs;
    cache.lastFetch = now;
  }
  return cache;
}

module.exports = { getLiveData };
