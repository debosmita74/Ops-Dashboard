
/**
 * InterviewSurge Ops Control Center
 *
 * Prototype dashboard with isolated demo approvals and a read-only live approval feed.
 * Login, Ops progress, profiles, CVs and draft tools remain the existing local prototype.
 * Optional Gmail drafts require explicit authorization.
 *
 * Sections
 *   1. Constants & static data
 *   2. State
 *   3. Helpers (formatting, DOM, icons, toasts)
 *   4. Data (seeding + filtering)
 *   5. Views (overview, queues, client panel)
 *   6. Sidebar behaviour
 *   7. Event handling
 *   8. Init
 */
(() => {
  'use strict';

  /* ======================================================================
   * 1. Constants & static data
   * ==================================================================== */

  const PAGE_SIZE = 7;
  const DESKTOP_MIN_WIDTH = 900;
  const TOAST_DURATION_MS = 2800;

  const CLIENTS = [
    { id: 'sk', name: 'Saranya Krishnan', roles: ['Sales Operations Manager', 'Revenue Operations Director'], failed: 2, applied: 1, submitting: 0, pending: 11 },
    { id: 'mc', name: 'Michael Chen', roles: ['Staff Software Engineer', 'Technical Product Manager'], failed: 0, applied: 0, submitting: 1, pending: 5 },
    { id: 'er', name: 'Emily Rodriguez', roles: ['Senior Product Designer', 'Frontend Engineer'], failed: 0, applied: 0, submitting: 1, pending: 4 },
    { id: 'dk', name: 'David Kojo', roles: ['Growth Marketing Lead', 'Marketing Data Analyst'], failed: 0, applied: 0, submitting: 0, pending: 4 },
    { id: 'sa', name: 'Sophia Al-Jamil', roles: ['AI/ML Research Scientist', 'Platform/DevOps Engineer'], failed: 0, applied: 0, submitting: 0, pending: 4 },
  ];

  const APPLICATION_TYPE_OPTIONS = [['easy_apply', 'LinkedIn Easy Apply'], ['company_website', 'Company website'], ['not_specified', 'Not specified']];

  // Original sample catalog, used only in the explicitly configured demo mode.
  const COMPANIES = ['Stripe', 'Salesforce', 'Snowflake', 'Datadog', 'GitLab', 'ServiceNow', 'Box', 'Google', 'Amazon', 'Meta', 'Microsoft', 'Deloitte', 'PwC', 'EY', 'KPMG', 'Netflix', 'Apple', 'NVIDIA', 'Atlassian', 'Shopify'];
  const LOCATIONS = ['San Francisco, CA (HQ)', 'Chicago, IL', 'Bozeman, MT', 'New York, NY', 'Austin, TX', 'Seattle, WA', 'Redwood City, CA'];
  const TAGS = ['', 'Cross-functional Role', 'Enterprise Customers', 'Scale-up Team', 'High-ownership Seat', 'Remote-friendly Culture'];
  const WORK_MODES = ['Remote', 'Hybrid', 'Remote', 'Hybrid', 'Remote'];
  // Application method is not available from a connected job database in this standalone mock.
  // Stable illustrative values make the UI filter testable; unknown values stay Not specified.
  const DEMO_APPLICATION_TYPES = ['company_website', 'easy_apply', 'not_specified'];
  // Illustrative values for the standalone mockup, not live job compensation or verified contacts.
  const DEMO_SALARY_RANGES = [[151000, 330000], [163000, 338000], [175000, 219000], [142000, 228000], [null, null], [192000, 285000]];
  const TITLE_TEMPLATES = ['{role}', 'Senior {role}', '{role} - GTM', 'Lead {role}', 'Principal {role}', '{role} - Pipeline Ops'];

  const SOURCES = ['Daily tracker', 'Social tracker', 'Browser extension', 'Daily tracker'];
  const SEED_STATE = { pending: 'unclaimed', submitting: 'in_progress', applied: 'submitted', failed: 'link_issue' };

  const ASSIGNEES = { sk: 'Alex', mc: 'Michael', er: 'Alex', dk: 'Jordan', sa: 'Alex' };
  const CLIENT_SUBTITLES = {
    sk: 'Sales & RevOps',
    mc: 'Staff SWE \u2022 Tech Infra',
    er: 'Product Design / FE',
    dk: 'Data Platform Lead',
    sa: 'Growth Mktg / AI Ops',
  };

  const OPS = { sunny: 'Sunny', nivedita: 'Nivedita', rashmita: 'Rashmita' };
  const CLIENT_META = { sk: [1999, 'signed'], mc: [499, 'signed'], er: [199, 'signed'], dk: [499, 'pending'], sa: [1999, 'signed'] }; // [plan $, consent]
  const ATTENTION = ['waiting_client', 'tech_issue', 'link_issue', 'otp_pending', 'other'];
  // State machine: unclaimed -> in_progress -> intermediate states -> submitted | closed (end states, locked)
  const STATE_META = {
    unclaimed: ['Unclaimed', ''], in_progress: ['In progress', 'warn'], waiting_client: ['Awaiting client', 'warn'],
    tech_issue: ['Technical issue', 'bad'], link_issue: ['Inaccessible link', 'bad'], otp_pending: ['OTP / info pending', 'warn'],
    other: ['Other issue', 'bad'], submitted: ['Successfully applied', 'ok'], closed: ['Closed', 'bad'],
  };
  const FINAL = ['submitted', 'closed'];
  const NEEDS_EVIDENCE = ['tech_issue', 'link_issue', 'other', 'closed'];
  // The Progress filter uses the very same canonical values and labels as the Tracker cell.
  function progressFilterOptions() {
    return [['all', 'Progress: All'],
      ...Object.entries(STATE_META).map(([key, meta]) => [key, `Progress: ${escapeHtml(meta[0])}`]),
      ['attention', 'Progress: Needs attention (all issues)']];
  }
  const matchesProgressFilter = (app, progress) => progress === 'all' ||
    (progress === 'attention' ? ATTENTION.includes(app.status) : app.status === progress);
  const SCREENSHOT_Q = [
    "Willing to relocate?",
    "Willing to work on-site the required days/week?",
    "Address — line 2",
    "County",
    "City",
    "Date of birth (DD/MM/YYYY)",
    "Full legal name — First",
    "Last name / Surname",
    "Nationality / Citizenship",
    "Phone type",
    "Zip / Postal code",
    "LinkedIn URL",
    "Countries you require sponsorship for (comma separated, or N/A)",
    "Pending or approved immigration process?",
    "Unrestricted right to work (no expiring visa)?",
    "Valid work permit in the job country?",
    "Open to contract roles?",
    "Have a Bachelor's degree?",
    "Highest level of education completed",
    "Current / most recent company",
    "Current / most recent job title",
    "Current employment status",
    "Total years of relevant experience",
    "Consent to a background check?",
    "Consent to SMS / text updates?",
    "Current or former government employee (Federal/State/Local)?",
    "Do you consent to AI-assisted technology to help evaluate your application?",
    "Ever debarred / suspended / ineligible for a federal contract?",
    "Government employment in the last 5 years?",
    "Understand I-9 / right-to-work proof required on hire?",
    "Country of residence",
    "Email address",
    "Phone number (with country code)",
    "State / Province",
    "Acceptable relocation locations",
    "Are you at this time subject to any internal investigations (such as an ongoing Employee Relations (ER) review) with your present employment?",
    "Authorized to work in the US full-time without restriction?",
    "Citizen/national/permanent resident of Iran, Cuba, North Korea or Syria? (export control)",
    "Currently on a visa? (H-1B, E-3, OPT, CPT, etc.)",
    "Do you NOW require visa sponsorship?",
    "If yes — visa type and expiry date",
    "Legally authorized to work in the country of the job?",
    "Most recent citizenship"
];
  const EXISTING_SCREENING_Q = ['Are you 18 years or older?', 'How did you hear about us?', 'Do you hold an active security clearance?'];
  const PENDING_ANSWER = 'Pending client answer';
  const ONBOARDED = { sk: 'Sep 12', mc: 'Sep 30', er: 'Oct 8', dk: 'Oct 21', sa: 'Nov 2' };
  const BASE_QA = [['Authorized to work in the US?', 'Yes'], ['Require visa sponsorship?', 'No'], ['Earliest start date', '2 weeks after offer'], ['Phone number (with country code)', '+1 (415) 555-0142'], ['Current location', 'San Francisco, CA'], ['Willing to relocate?', 'Yes'], ['Previous employer address', '1 Market St, San Francisco, CA']];

  const ICON_PATHS = {
    flag: '<path d="M5 21V3"/><path class="flag-cloth" d="M5 4h14l-3 5 3 5H5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    book: '<path d="M4 19.5A3.5 3.5 0 0 1 7.5 16H20M7.5 3H20v18H7.5A3.5 3.5 0 0 1 4 17.5v-11A3.5 3.5 0 0 1 7.5 3z"/><path d="M8 7h8M8 11h6"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
    chart: '<path d="M4 20v-6h3v6zM10.5 20V9h3v11zM17 20V4h3v16z"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4M12 17h.01"/>',
    sliders: '<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="white"/><circle cx="15" cy="12" r="2" fill="white"/><circle cx="10" cy="17" r="2" fill="white"/>',
    shield: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z"/><path d="m9 12 2 2 4-4"/>',

    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6"/><path d="M16 4.5a3.5 3.5 0 010 7M18 14.5c2.5.7 4 2.7 4 5.5"/>',
    pin: '<path d="M12 17v5M9 3h6l-1 6 4 4v2H6v-2l4-4z"/>',
    left: '<path d="M15 5l-7 7 7 7"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    sync: '<path d="M20 11a8 8 0 00-14-4M4 5v4h4M4 13a8 8 0 0014 4M20 19v-4h-4"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
    warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
    chev: '<path d="M9 5l7 7-7 7"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    out: '<path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/>',
    clipboard: '<rect x="8" y="3" width="8" height="4" rx="1"/><path d="M8 5H6a2 2 0 0 0-2 2v13a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V7a2 2 0 0 0-2-2h-2"/>',
    cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.5 3.5 0 100-7 3.5 3.5 0 000 7z"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h6"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    download: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>',
    upload: '<path d="M12 16V4m-4 4 4-4 4 4M4 16v4h16v-4"/>',
  };

  /* ======================================================================
   * 2. State
   * ==================================================================== */

  const createFilters = (clientId = 'all') => ({
    clientId,
    search: '',
    clientSearch: '',
    personaIndex: 0,
    date: 'all', // 'all' | 'recent' | 'YYYY-MM-DD'
    progress: 'all',
    matchStrength: 'all',
    recruiter: 'all',
    company: 'all',
    applicationType: 'all',
    minBaseScore: '',
    minSalaryK: '',
    section: 'tracker', // 'tracker' | 'profile' | 'account' | 'info' | 'feedback'
    sort: 'new',
    page: 1,
    signature: '', // detects filter changes so we can reset to page 1
  });


  // Standalone demo identity adapter. In production, resolve the actor on the
  // server from the authenticated session (never from a viewing-as field).
  const DEMO_APPROVAL_MODE = document.querySelector('meta[name="interviewsurge-client-approvals-mode"]')?.content?.trim() === 'demo'
    && !document.querySelector('meta[name="interviewsurge-client-approvals-endpoint"]')?.content?.trim();
  const DEMO_SESSION_KEY = 'interviewSurge.ops.demoSession.v1';
  // Keep test records separate from any actual approval feed records.
  const DEMO_CLAIMS_KEY = DEMO_APPROVAL_MODE ? 'interviewSurge.ops.demoClaims.v1' : 'interviewSurge.ops.clientFeedClaims.v1';
  const DEMO_JOB_FEEDBACK_KEY = DEMO_APPROVAL_MODE ? 'interviewSurge.ops.jobFeedback.v1' : 'interviewSurge.ops.clientFeedJobFeedback.v1';
  const DEMO_ORIGINAL_POST_KEY = DEMO_APPROVAL_MODE ? 'interviewSurge.ops.originalPostLinks.v1' : 'interviewSurge.ops.clientFeedOriginalPostLinks.v1';
  const JOB_FEEDBACK_MAX = 2000;
  const userDirectory = Object.freeze(Object.fromEntries([...Object.entries(OPS), ['admin', 'Admin']]
    .map(([id, name]) => [id, Object.freeze({ id, name, role: id === 'admin' ? 'admin' : 'ops' })])));
  const knownUser = id => typeof id === 'string' && Object.prototype.hasOwnProperty.call(userDirectory, id);
  const sessionRead = key => { try { return window.sessionStorage.getItem(key); } catch (_) { return null; } };
  const sessionWrite = (key, value) => { try { window.sessionStorage.setItem(key, value); return true; } catch (_) { return false; } };
  function makeDemoSession(id) {
    const user = knownUser(id) ? userDirectory[id] : userDirectory.sunny;
    return Object.freeze({ user, mode: 'demo' });
  }
  let authenticatedSession = makeDemoSession(sessionRead(DEMO_SESSION_KEY) || 'sunny');
  const authenticatedUser = () => authenticatedSession.user;
  const isAuthenticatedAdmin = () => authenticatedUser().role === 'admin';
  const canViewAs = id => knownUser(id) && (id !== 'admin' || isAuthenticatedAdmin());
  const viewOptions = () => [...Object.entries(OPS), ...(isAuthenticatedAdmin() ? [['admin', 'Admin']] : [])];

  const state = {
    applications: [],
    approvalSync: { status: 'disconnected', lastSuccess: 0 },
    view: 'overview',
    filters: createFilters(),
    sidebarPinned: window.innerWidth >= DESKTOP_MIN_WIDTH,
    drawerOpen: false,
    viewingAs: authenticatedUser().id, // view-only filter; not the authenticated actor
    assign: { sk: ['sunny'], mc: ['sunny'], er: ['nivedita'], dk: ['nivedita'], sa: ['rashmita'] },
    audit: [],
    jobId: null,
    qa: {},
    feedback: [], // existing agent-to-client questions/issues and their replies
    clientJobFeedback: [], // incoming, job-specific client messages
    opsJobFeedback: [], // manually saved job-specific feedback from logged-in Ops users
    bankClient: '',
    cover: {},
    qaSearch: '',
    settings: { assign: true, blocked: true, client: true, outreach: true },
    outreach: [],
    preview: {},
    customStatuses: [], // user-typed statuses: { key, label }
  };

  /* ======================================================================
   * 3. Helpers
   * ==================================================================== */

  const $ = (id) => document.getElementById(id);
  const pad2 = (n) => String(n).padStart(2, '0');

  // Live records and demonstration records are held separately. Neither Ops
  // progress nor claim ownership, notes or tab handoffs can grant approval.
  const clientApprovals = new Map();
  const demoApprovals = new Map();
  const APPROVAL_POLL_MS = 15000;
  const APPROVAL_MAX_AGE_MS = 30000;
  function currentClientApproval(app) {
    if (!app) return null;
    if (DEMO_APPROVAL_MODE && state.approvalSync.status === 'demo') {
      const entry = demoApprovals.get(app.id);
      return entry?.app === app ? entry.decision : null;
    }
    if (DEMO_APPROVAL_MODE || state.approvalSync.status !== 'ready' ||
        Date.now() - state.approvalSync.lastSuccess > APPROVAL_MAX_AGE_MS) return null;
    const entry = clientApprovals.get(app.id);
    return entry?.app === app ? entry.decision : null;
  }
  const isClientApproved = app => currentClientApproval(app)?.status === 'APPROVED';
  const visibleClients = () => CLIENTS.filter((c) => state.viewingAs === 'admin' || state.assign[c.id].includes(state.viewingAs));
  const visibleApps = () => {
    const ids = new Set(visibleClients().map((c) => c.id));
    return state.applications.filter((a) => isClientApproved(a) && ids.has(a.clientId));
  };
  const roleName = () => authenticatedUser().name;
  const log = (app, msg) => state.audit.unshift({
    t: new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
    who: roleName(), whoId: authenticatedUser().id, msg, appId: app ? app.id : null,
  });
  const assigneesHtml = (c) => {
    const names = state.assign[c.id].map((id) => OPS[id]);
    return names.length ? names.map((n, i) => `<span class="as"><i class="${i ? 'lt' : ''}">${n[0]}</i>${n}</span>`).join('') : '<span class="as">Unassigned</span>';
  };
  const card = (title, body) => `<div class="card pad"><h2 class="ct2">${title}</h2>${body}</div>`;
  const kv = (k, v) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
  const stamp = () => new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const ownerName = (id) => knownUser(id) ? userDirectory[id].name : '—';
  const claimantName = app => app.claimRecord?.claimed_by_name || app.claimedByName || ownerName(app.claimedBy);
  const ageText = (ms) => { const h = Math.max(0, Math.round(ms / 3.6e6)); return h < 48 ? `${h}h` : `${Math.floor(h / 24)}d`; };
  const claimAge = (a) => (a.claimedAt ? ageText((a.doneAt || Date.now()) - a.claimedAt) : '\u2014');
  const avg = (list) => (list.length ? list.reduce((x, y) => x + y, 0) / list.length : 0);
  const pct = (n, d) => (d ? `${Math.round((n / d) * 100)}%` : '\u2014');
  const nIn = (list, st) => list.filter((a) => [].concat(st).includes(a.status)).length;
  const statusBadge = (st) => `<span class="b ${STATE_META[st][1]}">${escapeHtml(STATE_META[st][0])}</span>`;
  const consentBadge = (c) => `<span class="b ${CLIENT_META[c.id][1] === 'signed' ? 'ok' : 'bad'}">${CLIENT_META[c.id][1]}</span>`;
  const tbl = (heads, rows) => `<div class="tw"><table><thead><tr>${heads.map((h, i) => `<th${i ? '' : ' class="tl"'}>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td${i ? '' : ' class="tl"'}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const openFeedback = () => state.feedback.filter((f) => !f.reply && visibleClients().some((c) => c.id === f.clientId));
  const activeApps = () => visibleApps().filter((a) => a.claimedAt && !FINAL.includes(a.status));
  const avgClaimText = () => { const l = activeApps(); return l.length ? ageText(avg(l.map((a) => Date.now() - a.claimedAt))) : '\u2014'; };
  const oldestText = () => { const u = visibleApps().filter((a) => a.status === 'unclaimed'); return u.length ? `Avg claim age \u2022 oldest unclaimed ${dayToLabel(Math.min(...u.map((a) => a.day)))}` : 'Avg claim age \u2022 queue clear'; };
  const initials = (name) => name.split(' ').map((word) => word[0]).join('');
  const findClient = (id) => CLIENTS.find((client) => client.id === id);
  const findApplication = (id) => state.applications.find((app) => app.id === Number(id));

  const escapeHtml = (value) =>
    String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  /** Day index 1 = October 1, 2026; supports later pipeline dates. */
  const dayToIso = day => new Date(Date.UTC(2026, 9, day)).toISOString().slice(0, 10);
  const dayToLabel = day => new Date(Date.UTC(2026, 9, day)).toLocaleDateString('en-US', {month:'short', day:'numeric', timeZone:'UTC'});

  const icon = (name) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON_PATHS[name]}</svg>`;

  const optionsHtml = (pairs, selected) =>
    pairs.map(([value, label]) => `<option value="${value}"${value === selected ? ' selected' : ''}>${label}</option>`).join('');

  function showToast(message, isError = false) {
    const toast = document.createElement('div');
    toast.className = isError ? 'toast err' : 'toast';
    toast.textContent = message;
    $('toasts').appendChild(toast);
    setTimeout(() => toast.remove(), isError ? TOAST_DURATION_MS * 2 : TOAST_DURATION_MS);
  }

  /** Keeps the caret at the end of a text input after the DOM was re-rendered. */
  function restoreInputFocus(id) {
    const input = $(id);
    if (!input) return;
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }

  /* ======================================================================
   * 4. Data
   * ==================================================================== */


  // The canonical claimant ID and name are immutable at claim time.
  function setClaimRecord(app, user, time, demoClaim = false) {
    app.claimRecord = Object.freeze({ claimed_by: user.id, claimed_by_name: user.name, claimed_at: time });
    // Keep legacy fields synchronized for analytics and existing workflows.
    app.claimedBy = app.claimRecord.claimed_by;
    app.claimedByName = app.claimRecord.claimed_by_name;
    app.claimedAt = app.claimRecord.claimed_at;
    app.claimedInDemoSession = demoClaim;
  }

  const demoClaimRecords = new Map();
  function persistDemoClaim(app) {
    if (!app.claimedInDemoSession || !app.claimRecord) return;
    demoClaimRecords.set(app.id, {
      jobId: app.id, clientId: app.clientId, company: app.company, title: app.title,
      claim: app.claimRecord, status: app.status, statusLabel: STATE_META[app.status]?.[0],
      reason: app.reason || '', doneAt: app.doneAt || null,
    });
    sessionWrite(DEMO_CLAIMS_KEY, JSON.stringify([...demoClaimRecords.values()]));
  }

  function restoreDemoClaims() {
    let saved;
    try { saved = JSON.parse(sessionRead(DEMO_CLAIMS_KEY) || '[]'); } catch (_) { return; }
    if (!Array.isArray(saved)) return;
    for (const entry of saved) {
      if (!entry || !entry.claim || !knownUser(entry.claim.claimed_by)) continue;
      const app = findApplication(entry.jobId);
      if (!app || !isClientApproved(app) || app.status !== 'unclaimed' ||
          app.clientId !== entry.clientId || app.company !== entry.company || app.title !== entry.title) continue;
      const user = userDirectory[entry.claim.claimed_by];
      const time = Number(entry.claim.claimed_at);
      if (!Number.isFinite(time) || time <= 0 || entry.claim.claimed_by_name !== user.name) continue;
      setClaimRecord(app, user, time, true);
      let status = entry.status;
      if (typeof status === 'string' && status.startsWith('custom:') && typeof entry.statusLabel === 'string') {
        const opt = customStatusOption(entry.statusLabel);
        if (!opt || opt.st !== status) status = 'in_progress';
      }
      app.status = typeof status === 'string' && status !== 'unclaimed' && Object.prototype.hasOwnProperty.call(STATE_META, status) ? status : 'in_progress';
      app.reason = typeof entry.reason === 'string' ? entry.reason : '';
      if (FINAL.includes(app.status)) app.doneAt = Number(entry.doneAt) || time;
      persistDemoClaim(app);
    }
  }

  function claimJob(id) {
    // Display permissions derive from the selected view, but claim attribution
    // never does. Real deployment must validate both against its server session.
    const app = visibleApps().find(a => a.id === Number(id));
    if (!app) { showToast('This job is not available in the current client queue.', true); return false; }
    if (app.status !== 'unclaimed' || app.claimRecord || app.claimedBy) {
      showToast('Already claimed by ' + claimantName(app), true);
      return false;
    }
    const actor = authenticatedUser();
    if (!actor) { showToast('Sign in before claiming a job.', true); return false; }
    const now = Date.now();
    setClaimRecord(app, actor, now, true);
    app.status = 'in_progress';
    persistDemoClaim(app);
    log(app, 'Claimed job');
    showToast(`Claimed ${app.company} as ${actor.name}`);
    render();
    return true;
  }

  function syncIdentityUI() {
    $('logged-in-name').textContent = authenticatedUser().name;
    $('role-select').innerHTML = optionsHtml(viewOptions(), state.viewingAs);
    $('role-select').value = state.viewingAs;
  }

  function resetViewFilters() {
    state.filters = createFilters('all');
    state.bankClient = '';
    state.qaSearch = '';
  }

  function setViewingAs(id) {
    if (!canViewAs(id)) { syncIdentityUI(); return false; }
    if (state.viewingAs === id) return true;
    state.viewingAs = id;
    resetViewFilters();
    syncIdentityUI();
    route();
    return true;
  }

  function openDemoLogin() {
    $('demo-login-select').innerHTML = optionsHtml([...Object.entries(OPS), ['admin', 'Admin']], authenticatedUser().id);
    $('demo-login-dialog').showModal();
  }

  function closeDemoLogin() {
    const dialog = $('demo-login-dialog');
    if (dialog.open) dialog.close();
  }

  function switchDemoLogin(id) {
    if (!knownUser(id)) return false;
    if (id !== authenticatedUser().id) {
      closeRecruiterEmail();
      resetGmailConnection();
      authenticatedSession = makeDemoSession(id);
      sessionWrite(DEMO_SESSION_KEY, id);
      state.viewingAs = id;
      resetViewFilters();
      syncIdentityUI();
      route();
      showToast('Demo login switched to ' + authenticatedUser().name);
    }
    closeDemoLogin();
    return true;
  }

  /** Adds the fields shown in the queue table to a freshly seeded application. */
  function enrichDemoJob(app) {
    const k = app.id;
    app.day = 24 - ((k * 7) % 12);
    app.title = TITLE_TEMPLATES[k % 6].replace('{role}', app.role);
    app.location = LOCATIONS[k % 7];
    app.workMode = WORK_MODES[k % 5];
    app.tag = TAGS[(k * 3) % 6];
    app.source = SOURCES[k % 4];
    app.applicationType = DEMO_APPLICATION_TYPES[k % DEMO_APPLICATION_TYPES.length];
    // A single nullable contact field drives both availability and outreach.
    // Reserved .example addresses are non-deliverable placeholders in this demo.
    app.recruiterEmail = k % 7 !== 6 ? `jlee@${app.company.toLowerCase().replace(/\W/g, '')}.example` : null;
    [app.minSalary, app.maxSalary] = DEMO_SALARY_RANGES[k % DEMO_SALARY_RANGES.length];
    // Sample score and description, never client decision data.
    app.baseCvScore = app.match - 18;
    app.demoFixture = true;
    app.description = app.company + ' is hiring a ' + app.title + ' (' + app.location + ', ' + app.workMode + '). ' +
      (app.tag ? 'Focus: ' + app.tag + '. ' : '') + 'Demo job; the full posting is not connected.';
    app.evidence = [];
    if (app.status !== 'unclaimed') {
      const seedOwner = userDirectory[state.assign[app.clientId][0]];
      setClaimRecord(app, seedOwner, Date.now() - (6 + (k % 7) * 5) * 3.6e6);
      if (FINAL.includes(app.status)) app.doneAt = app.claimedAt + (2 + (k % 5)) * 3.6e6;
    }
    if (app.status === 'link_issue') app.evidence.push({ name: 'link-error.png', t: 'Seeded', by: claimantName(app) });
    return app;
  }

  function seedDemoApplications() {
    const applications = [];
    let id = 0;

    CLIENTS.forEach((client) => {
      ['failed', 'applied', 'submitting', 'pending'].forEach((status) => {
        for (let i = 0; i < client[status]; i += 1) {
          const k = id++;
          applications.push(enrichDemoJob({
            id: k,
            clientId: client.id,
            company: COMPANIES[(k * 3 + client.id.charCodeAt(0)) % COMPANIES.length],
            role: client.roles[k % 2],
            match: 70 + ((k * 7 + client.id.charCodeAt(1)) % 29),
            status: SEED_STATE[status],
            appliedToday: status === 'applied',
          }));
        }
      });
    });

    // The previously inspected external posting is included only for demo workflow testing.
    applications.push({
      id: 73897, clientId: 'sk', role: 'Sales Operations Manager',
      company: 'RECEX', title: 'AGM/DGM Sales – Operations',
      day: 66, location: 'Kolkata, India', workMode: 'Not specified',
      tag: 'Live posting · Demo workflow', source: 'CVViZ',
      applicationType: 'company_website', recruiterEmail: null,
      minSalary: null, maxSalary: null, match: null,
      status: 'unclaimed', evidence: [], appliedToday: false, demoFixture: true, baseCvScore: null,
      realPostingDemo: true,
      originalPostUrl: 'https://jobs.cvviz.com/recex/job_73897_AGM_DGM_Sales_?Operations_at_RECEX?utm_source=Linkedin',
      experience: '10–15 years', employmentType: 'Full-time',
      qualification: 'MBA; 10–15 years in residential real-estate sales',
      postingVerifiedOn: 'Dec 5, 2026',
      description: 'RECEX is recruiting for a senior sales operations position in Kolkata, focused on residential real estate.\n\nLocation: Kolkata, India\nEmployment: Full-time\nExperience: 10–15 years\n\nWhat the role involves\n• Develop sales plans and lead teams toward targets.\n• Review sales performance, market trends and reporting.\n• Manage client relationships, negotiations and sales processes.\n• Support training, promotional planning and compliance.\n\nRequirements\nMBA and 10–15 years of residential real-estate sales experience. Leadership, CRM, sales analytics, planning and communication skills are important.\n\nSalary, work arrangement and recruiter contact were not listed. Posting inspected Dec 5, 2026. This posting is included for demo workflow testing only.',
    });
    // Restore the same formerly visible sample rows; the RECEX row is shown too.
    // The excluded mock pending rows never appear in this demo queue.
    return applications.filter(app => app.id === 73897 || !(app.status === 'unclaimed' && app.id % 5 === 4));
  }

  function installDemoApprovalSnapshot() {
    if (!DEMO_APPROVAL_MODE || state.approvalSync.status === 'demo') return false;
    clientApprovals.clear();
    demoApprovals.clear();
    state.applications = seedDemoApplications();
    for (const app of state.applications) {
      demoApprovals.set(app.id, { app, decision: Object.freeze({
        status: 'APPROVED', source: 'demo_fixture', jobId: app.id, clientId: app.clientId, decidedAt: null
      }) });
    }
    state.approvalSync = { status: 'demo', lastSuccess: 0 };
    restoreDemoClaims();
    hydrateOriginalPostLinks();
    restoreOpsJobFeedback();
    const sampleApp = state.applications.find(a => a.clientId === 'sk' && a.status === 'link_issue');
    if (sampleApp) state.clientJobFeedback = [{
      clientId: sampleApp.clientId, appId: sampleApp.id,
      text: 'The application link is not opening for me. Please check the original posting before proceeding.',
      receivedAt: dayToLabel(sampleApp.day) + ', 10:30 AM', demo: true
    }];
    return true;
  }

  /* Client approval feed contract (read-only, same origin).
   *
   * In live mode, set the meta endpoint in <head> to an authenticated backend route which reads
   * the actual Client Dashboard's persisted approval records. The server must use
   * its authenticated Ops session for access control, map canonical job/client IDs
   * to these existing numeric job IDs and client/persona IDs, and return a COMPLETE
   * current snapshot (not a page, not an append-only event stream).
   *
   * GET -> JSON { jobs: [...] }
   * Each job: { id: <stable numeric Ops row id>, clientId, role, company, title,
   *   delegatedAt: <ISO date/time>, clientDecision: {
   *     jobId: <same id>, clientId: <same id>, actorType: "client",
   *     actorId: <same mapped client ID>, source: "client_dashboard",
   *     status: <actual latest decision enum; APPROVED is the only accepted value>,
   *     decidedAt: <ISO date/time>
   *   }, location?, workMode?, tag?, source?, originalPostUrl?, applicationType?,
   *   recruiterEmail?, minSalary?, maxSalary?, baseCvScore?, match?,
   *   description?, status?, claimedBy?, claimedAt?, doneAt? }
   *
   * The server (not the Ops browser) must establish the decision's provenance,
   * resolve the latest persisted record and enforce client/job ownership.
   * Omitted jobs, non-APPROVED statuses, uncertain/duplicate records, failed
   * requests and stale snapshots are excluded. There is NO approval write API.
   * In production, the backend must also verify approval transactionally for
   * every Ops mutation; the existing prototype Ops actions are local-only.
   */
  let approvalRequest = null;
  let approvalFingerprint = '';
  const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value) && value.length <= 64 && Number.isFinite(Date.parse(value));
  const safeString = (value, fallback = '', max = 500) => typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : fallback;
  const finiteScore = value => Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
  const validPositive = value => Number.isFinite(value) && value >= 0 ? value : null;

  function approvalEndpoint() {
    const configured = document.querySelector('meta[name="interviewsurge-client-approvals-endpoint"]')?.content?.trim();
    if (!configured || !['https:', 'http:'].includes(location.protocol)) return '';
    try {
      const url = new URL(configured, location.href);
      return url.origin === location.origin && !url.username && !url.password ? url.href : '';
    } catch (_) { return ''; }
  }

  function normalizeApprovedJob(raw) {
    if (!raw || typeof raw !== 'object' || !Number.isSafeInteger(raw.id) || raw.id < 0) return null;
    const client = findClient(raw.clientId);
    const d = raw.clientDecision;
    if (!client || !client.roles.includes(raw.role) || !d || d.status !== 'APPROVED' ||
        d.source !== 'client_dashboard' || d.actorType !== 'client' ||
        d.actorId !== raw.clientId || d.clientId !== raw.clientId || d.jobId !== raw.id ||
        !validDate(d.decidedAt) || !validDate(raw.delegatedAt)) return null;
    const company = safeString(raw.company), title = safeString(raw.title);
    if (!company || !title) return null;
    const day = Math.floor((Date.parse(new Date(raw.delegatedAt).toISOString().slice(0,10)) - Date.UTC(2026,9,1)) / 86400000) + 1;
    const app = {
      id: raw.id, clientId: client.id, role: raw.role, company, title, day,
      location: safeString(raw.location, 'Not specified'), workMode: safeString(raw.workMode, 'Not specified'),
      tag: safeString(raw.tag), source: safeString(raw.source, 'Not specified'),
      applicationType: APPLICATION_TYPE_OPTIONS.some(([key]) => key === raw.applicationType) ? raw.applicationType : 'not_specified',
      recruiterEmail: safeString(raw.recruiterEmail) || null,
      minSalary: validPositive(raw.minSalary), maxSalary: validPositive(raw.maxSalary),
      match: finiteScore(raw.match), baseCvScore: finiteScore(raw.baseCvScore),
      originalPostUrl: validOriginalPostUrl(raw.originalPostUrl),
      description: safeString(raw.description, '', 40000),
      status: 'unclaimed', evidence: [], appliedToday: false,
    };
    if (knownUser(raw.claimedBy) && validDate(raw.claimedAt) &&
        Object.prototype.hasOwnProperty.call(STATE_META, raw.status) && raw.status !== 'unclaimed') {
      setClaimRecord(app, userDirectory[raw.claimedBy], Date.parse(raw.claimedAt));
      app.status = raw.status;
      if (validDate(raw.doneAt)) app.doneAt = Date.parse(raw.doneAt);
    }
    return { app, decision: Object.freeze({
      status: d.status, jobId: raw.id, clientId: client.id, decidedAt: d.decidedAt,
      source: d.source, actorId: d.actorId, actorType: d.actorType
    }) };
  }

  function installApprovalSnapshot(payload) {
    if (DEMO_APPROVAL_MODE) throw Error('Live approvals cannot be installed in demo mode');
    if (!payload || !Array.isArray(payload.jobs)) throw Error('Invalid client approval snapshot');
    const counts = new Map();
    for (const raw of payload.jobs) {
      if (raw && Number.isSafeInteger(raw.id)) counts.set(raw.id, (counts.get(raw.id) || 0) + 1);
    }
    // Ambiguous/duplicate job IDs are excluded even when one copy says approved.
    const entries = payload.jobs.filter(raw => raw && counts.get(raw.id) === 1)
      .map(normalizeApprovedJob).filter(Boolean);
    const fingerprint = JSON.stringify(entries);
    const changed = state.approvalSync.status !== 'ready' || approvalFingerprint !== fingerprint;
    state.approvalSync = { status: 'ready', lastSuccess: Date.now() };
    if (!changed) return false;
    const previous = new Map(state.applications.map(app => [app.id, app]));
    clientApprovals.clear();
    for (const entry of entries) {
      const app = entry.app;
      const old = previous.get(app.id);
      if (old && old.clientId === app.clientId && old.company === app.company && old.title === app.title) {
        // Retain local Ops state without touching the client approval decision.
        app.evidence = old.evidence;
        if (app.status === 'unclaimed' && old.claimedInDemoSession && old.claimRecord) {
          setClaimRecord(app, userDirectory[old.claimRecord.claimed_by], old.claimedAt, true);
          app.status = old.status;
          app.reason = old.reason;
          if (old.doneAt) app.doneAt = old.doneAt;
        }
      }
      clientApprovals.set(app.id, entry);
    }
    state.applications = entries.map(entry => entry.app);
    approvalFingerprint = fingerprint;
    restoreDemoClaims();
    hydrateOriginalPostLinks();
    restoreOpsJobFeedback();
    for (const [id, doc] of cvDocuments) {
      const before = previous.get(id);
      const after = clientApprovals.get(id)?.app;
      if (!before || !after || before.company !== after.company || before.title !== after.title ||
          before.match !== after.match || before.baseCvScore !== after.baseCvScore ||
          before.location !== after.location || before.role !== after.role || before.day !== after.day) {
        try { URL.revokeObjectURL(doc.previewUrl); } catch (_) {}
        cvDocuments.delete(id);
      }
    }
    return true;
  }

  function clearApprovalSnapshot(status) {
    const changed = state.approvalSync.status !== status || state.applications.length > 0;
    clientApprovals.clear();
    demoApprovals.clear();
    state.applications = [];
    for (const doc of cvDocuments.values()) { try { URL.revokeObjectURL(doc.previewUrl); } catch (_) {} }
    cvDocuments.clear();
    approvalFingerprint = '';
    state.approvalSync = { status, lastSuccess: 0 };
    return changed;
  }

  function repaintApprovals() {
    // A withdrawn approval also invalidates an already-open detail page or job modal.
    const current = state.view === 'job' ? viewableApp(state.jobId) : null;
    if (state.view === 'job' && !current) {
      state.jobId = null;
      history.replaceState(null, '', '#queues');
      route();
      showToast('This job is no longer available in the client-approved queue.', true);
      return;
    }
    if (activeJobFeedback && !viewableApp(activeJobFeedback.appId)) closeJobFeedback();
    if (originalPostEdit && !viewableApp(originalPostEdit.appId)) closeOriginalPostEditor();
    if (recruiterEmailAppId !== null && !viewableApp(recruiterEmailAppId)) closeRecruiterEmail();
    closeCustomCVs();
    render();
  }

  function refreshClientApprovals(repaint = true) {
    if (DEMO_APPROVAL_MODE) {
      if (installDemoApprovalSnapshot() && repaint) {
        repaintApprovals();
        restoreEvidence();
      }
      return Promise.resolve(true);
    }
    if (approvalRequest) return approvalRequest;
    const endpoint = approvalEndpoint();
    if (!endpoint) {
      if (clearApprovalSnapshot('disconnected') && repaint) repaintApprovals();
      return Promise.resolve(false);
    }
    // On resume, do not retain a snapshot whose freshness window has expired.
    if (state.approvalSync.status === 'ready' && Date.now() - state.approvalSync.lastSuccess > APPROVAL_MAX_AGE_MS) {
      if (clearApprovalSnapshot('unavailable') && repaint) repaintApprovals();
    }
    const priorStatus = state.approvalSync.status;
    if (priorStatus === 'disconnected') state.approvalSync.status = 'loading';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    approvalRequest = (async () => {
      let changed;
      try {
        const response = await fetch(endpoint, {
          method: 'GET', credentials: 'same-origin', cache: 'no-store',
          redirect: 'error', headers: {'Accept': 'application/json'}, signal: controller.signal,
        });
        if (!response.ok || navigator.onLine === false) throw Error('Approval source unavailable');
        const payload = await response.json();
        if (navigator.onLine === false) throw Error('Approval source offline');
        changed = installApprovalSnapshot(payload);
      } catch (_) {
        changed = clearApprovalSnapshot('unavailable');
      } finally {
        clearTimeout(timer);
      }
      if (changed && repaint) {
        repaintApprovals();
        restoreEvidence();
      }
      return state.approvalSync.status === 'ready';
    })().finally(() => { approvalRequest = null; });
    return approvalRequest;
  }

  function approvalEmptyMessage() {
    if (DEMO_APPROVAL_MODE) return 'No demo jobs match these filters. Select All in a filter or adjust your search.';
    if (state.approvalSync.status === 'disconnected') return 'Client approval source is not connected. Only actual client-approved jobs can appear here.';
    if (state.approvalSync.status === 'loading') return 'Checking the Client Dashboard for approved jobs…';
    if (state.approvalSync.status !== 'ready' || Date.now() - state.approvalSync.lastSuccess > APPROVAL_MAX_AGE_MS) return 'Client approval data is unavailable or out of date. Jobs are hidden until approval can be confirmed.';
    if (!getTrackerPersonaJobs().length) return 'No jobs are currently approved by this client for this persona.';
    return 'No jobs match these filters. Select All in a filter or adjust your search.';
  }

  const countByStatus = (status, clientId) =>
    visibleApps().filter((app) => [].concat(status).includes(app.status) && (!clientId || app.clientId === clientId)).length;

  /** Approved rows for the active client/persona, restricted to the viewing scope. */
  function getTrackerPersonaJobs() {
    const { clientId, personaIndex } = state.filters;
    const client = visibleClients().find(c => c.id === clientId);
    if (!client || !client.roles[personaIndex]) return [];
    const role = client.roles[personaIndex];
    return state.applications.filter(app => isClientApproved(app) && app.clientId === client.id && app.role === role);
  }

  function getAvailableCompanies() {
    return [...new Set(getTrackerPersonaJobs().map(app => app.company).filter(Boolean))].sort((a,b) => a.localeCompare(b));
  }

  const applicationTypeFor = app => APPLICATION_TYPE_OPTIONS.some(([value]) => value === app.applicationType) ? app.applicationType : 'not_specified';

  // Blank/zero means no lower bound. A salary value is expressed in USD thousands.
  function numericFilterMinimum(value, maximum = Infinity) {
    if (value === '' || value === null || value === undefined) return 0;
    const number = Number(value);
    return Number.isFinite(number) && number >= 0 && number <= maximum ? number : 0;
  }

  /** Compose every tracker filter; the same result powers pagination and CSV export. */
  function getFilteredJobs() {
    const { search, date, progress, matchStrength = 'all', recruiter = 'all', company = 'all', applicationType = 'all',
      minBaseScore = '', minSalaryK = '' } = state.filters;
    const minBase = numericFilterMinimum(minBaseScore, 100);
    const minSalary = numericFilterMinimum(minSalaryK, Number.MAX_VALUE / 1000) * 1000;
    const query = search.trim().toLowerCase();

    const matchesDate = (app) =>
      date === 'all' || (date === 'recent' ? app.day >= Math.max(...getTrackerPersonaJobs().map(a => a.day - 2)) : dayToIso(app.day) === date);
    const matchesQuery = (app) =>
      !query || `${app.company} ${app.title} ${app.location} ${app.tag}`.toLowerCase().includes(query);

    return getTrackerPersonaJobs()
      .filter((app) =>
        (matchStrength === 'all' || matchStrength === getJobMatchStrength(app)) &&
        (recruiter === 'all' || (recruiter === 'available' && hasRecruiterContact(app)) || (recruiter === 'unavailable' && !hasRecruiterContact(app))) &&
        (company === 'all' || company === app.company) &&
        (applicationType === 'all' || applicationType === applicationTypeFor(app)) &&
        (!minBase || (Number.isFinite(getBaseCvScore(app)) && getBaseCvScore(app) >= minBase)) &&
        (!minSalary || (Number.isFinite(app.minSalary) && app.minSalary >= minSalary)) &&
        matchesDate(app) &&
        matchesProgressFilter(app, progress) &&
        matchesQuery(app))
      .sort((a, b) => ({ new: b.day - a.day, old: a.day - b.day, match: b.match - a.match }[state.filters.sort]) || a.id - b.id);
  }

  /** Distinct run dates available for the active client + persona (newest first). */
  function getAvailableDates() {
    const days = new Set(getTrackerPersonaJobs().map(app => app.day));
    return [...days].sort((a, b) => b - a).map(dayToIso);
  }

  /* ======================================================================
   * 5. Views
   * ==================================================================== */

  const KPI_ICONS = {
    'Awaiting claim': ['clock', ''],
    'In progress': ['sync', ''],
    'Submitted': ['check', 'ok'],
    'Needs attention': ['warn', 'bad'],
    'Assigned clients': ['users', ''],
    'Completed': ['check', 'ok'],
    'Client replies pending': ['clock', ''],
    'Queue health': ['trend', ''],
  };

  function kpiCard(label, value, description, extra = '') {
    const [iconName, tone] = KPI_ICONS[label];
    return `
      <div class="card kpi">
        <div class="kh"><div class="lab">${label}</div><div class="kic ${tone}">${icon(iconName)}</div></div>
        <div class="n">${value}${extra}</div>
        <div class="d">${description}</div>
      </div>`;
  }

  function renderPageHeader(title = 'Operational Control Center', sub = 'Manage client application pipelines, sync submissions, and monitor execution state') {
    return `
      <div class="head">
        <button class="mb" type="button" data-action="sidebar" data-mode="menu" aria-label="Toggle navigation">${icon('menu')}</button>
        <div>
          <h1>${title}</h1>
          <p>${sub}</p>
        </div>
      </div>`;
  }

  /** Aggregate sample pipeline records for the assigned clients; never expose individually unapproved jobs. */
  function renderOverviewProgress() {
    const ids = new Set(visibleClients().map((c) => c.id));
    const scoped = state.applications.filter((a) => isClientApproved(a) && ids.has(a.clientId));
    const approved = visibleApps();
    const submitted = approved.filter((a) => a.status === 'submitted');
    // The prototype does not track an independent CV generation event. Approved
    // records are the client-unlocked CVs represented in the existing data.
    const cvRecords = approved;
    const DAY = 86400000;
    const pipelineTime = (a) => Date.parse(dayToIso(a.day) + 'T00:00:00Z');
    // Anchor the sample window to its latest recorded pipeline run, not today's
    // calendar date, since the prototype contains historical demo records.
    const allTimes = state.applications.map(pipelineTime).filter(Number.isFinite);
    const end = allTimes.length ? Math.max(...allTimes) : Date.now();
    const start = end - 29 * DAY;
    const priorStart = start - 30 * DAY;
    const priorCovered = allTimes.some((t) => t >= priorStart && t < start);
    const countBetween = (rows, from, to) => rows.filter((a) => pipelineTime(a) >= from && pipelineTime(a) <= to).length;
    const dailySeries = (rows) => Array.from({length: 30}, (_, i) => rows.filter((a) => pipelineTime(a) === start + i * DAY).length);
    const dateLabel = (t) => new Date(t).toLocaleDateString('en-US', {month: 'short', day: 'numeric', timeZone: 'UTC'});
    const period = `${dateLabel(start)} – ${dateLabel(end)}`;
    const maxTotal = Math.max(1, scoped.length, submitted.length);
    const totalBar = (label, value, cls) => `
      <div class="progress-bar-row ${cls}">
        <div class="progress-rail" aria-hidden="true"><span class="progress-fill" style="width:${100 * value / maxTotal}%"></span></div>
        <span class="progress-bar-label">${label}</span>
        <strong class="progress-bar-value">${value.toLocaleString('en-US')}</strong>
      </div>`;
    const trends = [
      [DEMO_APPROVAL_MODE ? 'Curated' : 'In approved feed', scoped, 'progress-curated'],
      ['CVs', cvRecords, 'progress-cv'],
      ['Approved', approved, 'progress-approved'],
    ];
    const series = trends.map(([, rows]) => dailySeries(rows));
    const sharedMax = Math.max(1, ...series.flat());
    const trendCard = ([label, rows, cls], i) => {
      const values = series[i];
      const total = values.reduce((sum, n) => sum + n, 0);
      const before = countBetween(rows, priorStart, start - DAY);
      const diff = total - before;
      const comparison = priorCovered ? `${diff > 0 ? '+' : ''}${diff} vs prior` : 'No prior data';
      const points = values.map((n, j) => `${(2 + j * 316 / 29).toFixed(2)},${(40 - n * 34 / sharedMax).toFixed(2)}`).join(' ');
      const detail = values.map((n, j) => `${dateLabel(start + j * DAY)}: ${n}`).join(', ');
      return `
        <div class="progress-trend ${cls}">
          <div class="progress-trend-label"><span class="progress-dot" aria-hidden="true"></span>${label}</div>
          <div class="progress-trend-values">
            <strong class="progress-trend-value">${total.toLocaleString('en-US')}</strong>
            <span class="progress-comparison ${priorCovered ? (diff > 0 ? 'up' : diff < 0 ? 'down' : '') : ''}">${comparison}</span>
          </div>
          <svg class="progress-spark" viewBox="0 0 320 44" preserveAspectRatio="none" role="img" aria-label="${label} daily trend, ${total} records during ${period}">
            <title>${label} daily totals: ${detail}</title>
            <path class="baseline" d="M2 40H318"/>
            <polyline class="trend-line" points="${points}"/>
          </svg>
        </div>`;
    };
    return `
      <section class="card progress-panel" aria-labelledby="overview-progress-title">
        <div class="sech">
          <h2 id="overview-progress-title">Your progress</h2>
          <a class="linkb" href="#reports">Analytics ${icon('arrow')}</a>
        </div>
        <div class="progress-body">
          <div class="progress-group">
            <h3 class="progress-caption">Since you started</h3>
            <div class="progress-bars">
              ${totalBar(DEMO_APPROVAL_MODE ? 'Jobs curated' : 'Jobs in approved feed', scoped.length, 'progress-curated')}
              ${totalBar('Marked applied', submitted.length, 'progress-applied')}
            </div>
            <p class="progress-note">Totals for your assigned client workspaces. Each job is counted once; marked applied means successfully submitted.</p>
          </div>
          <div class="progress-group">
            <div class="progress-period-head">
              <h3 class="progress-caption">Last 30 days</h3>
              <span class="progress-date-range">${period} · ${DEMO_APPROVAL_MODE ? 'demo' : 'feed'} pipeline dates</span>
            </div>
            <div class="progress-trends">${trends.map(trendCard).join('')}</div>
            <p class="progress-note">Daily counts are based on pipeline run dates. CV totals represent the approved job records in the feed, not verified CV-generation events.</p>
          </div>
          <div class="progress-foot">
            <span class="progress-pill">${countBetween(scoped, end, end)} approved jobs on latest run</span>
            <span class="progress-pill">${approved.length} client-approved jobs</span>
            <span class="progress-pill">${submitted.length} application${submitted.length === 1 ? '' : 's'} submitted</span>
          </div>
        </div>
      </section>`;
  }

  function renderOverview() {
    const clientRows = visibleClients().map((client) => {
      const submitting = countByStatus('in_progress', client.id);
      return `
        <button class="row" type="button" data-action="open-client" data-id="${client.id}" title="Open queue for ${client.name}">
          <div class="av">${initials(client.name)}</div>
          <div class="who"><div class="nm">${client.name}</div><div class="rl">${client.roles.join(' \u2022 ')}</div></div>
          <div class="bd">
            <span class="b">${countByStatus('unclaimed', client.id)} unclaimed</span>
            ${submitting ? `<span class="b warn">${submitting} in progress</span>` : ''}
            <span class="b ok">${countByStatus('submitted', client.id)} submitted</span>
            <span class="b bad">${countByStatus(ATTENTION, client.id)} attention</span>
          </div>
          <span class="chev">${icon('chev')}</span>
        </button>`;
    }).join('');

    return `
      ${renderOverviewProgress()}
      <div class="card sec">
        <div class="sech">
          <h2>Active Client Workspaces <span class="tag">${visibleClients().length} Active</span></h2>
          <button class="linkb" type="button" data-action="go-queues">View all queues ${icon('arrow')}</button>
        </div>
        <div class="rows">${clientRows}</div>
      </div>`;
  }

  // Incoming client comments, plus client replies to existing job-specific questions.
  // Outbound messages never masquerade as received client feedback.
  const jobFeedback = (app) => [
    ...state.clientJobFeedback.filter((f) => f.clientId === app.clientId && f.appId === app.id),
    ...state.feedback.filter((f) => f.clientId === app.clientId && f.appId === app.id && f.reply)
      .map((f) => ({ text: f.reply, receivedAt: f.replyAt || '', demo: true })),
  ];

  const savedJobFeedback = app => state.opsJobFeedback.filter(f => f.clientId === app.clientId && f.appId === app.id);

  function renderFeedbackFlag(app) {
    const hasFeedback = jobFeedback(app).length > 0;
    const hasSavedFeedback = savedJobFeedback(app).length > 0;
    const label = hasFeedback ? (hasSavedFeedback ? 'Client feedback received and Ops feedback saved' : 'Client feedback received') : hasSavedFeedback ? 'Ops feedback saved' : 'No feedback — add feedback';
    const flagClass = hasFeedback ? ' has-feedback' : hasSavedFeedback ? ' has-ops-feedback' : '';
    return `<button class="job-feedback-flag${flagClass}" type="button" data-action="open-job-feedback" data-id="${app.id}" title="${label}" aria-label="${label} for ${escapeHtml(app.company)}" aria-haspopup="dialog">${icon('flag')}</button>`;
  }

  // Strong/Possible uses the source's supplied base CV score; missing is not assessed.
  const getBaseCvScore = app => Number.isFinite(app.baseCvScore) ? app.baseCvScore : null;
  const getJobMatchStrength = app => !Number.isFinite(getBaseCvScore(app)) ? 'not_assessed' : getBaseCvScore(app) >= 70 ? 'strong' : 'possible';

  function queueMatchStrength(app) {
    if (!Number.isFinite(getBaseCvScore(app))) return '<span class="queue-field-missing" title="No base CV score available">Not assessed</span>';
    return getJobMatchStrength(app) === 'strong'
      ? '<span class="queue-match-badge strong" title="Match strength: base ATS score 70 or above">Strong</span>'
      : '<span class="queue-match-badge possible" title="Match strength: base ATS score below 70">Possible</span>';
  }

  function queueATSScore(app) {
    if (!Number.isFinite(app.match) || !Number.isFinite(getBaseCvScore(app))) return '<span class="queue-field-missing" title="No verified base or tailored CV score">—</span>';
    const tailored = app.match;
    const base = getBaseCvScore(app);
    const gain = tailored - base;
    return `<span class="queue-ats-score" title="Base CV: ${base}%; tailored CV: ${tailored}%; improvement: +${gain} points" aria-label="ATS score: ${base} to ${tailored}, plus ${gain} points"><span class="ats-base">${base}</span><span class="ats-arrow" aria-hidden="true">→</span><span class="ats-tailored">${tailored}</span><span class="ats-gain">(+${gain})</span></span>`;
  }

  const hasRecruiterContact = (app) => typeof app?.recruiterEmail === 'string' && app.recruiterEmail.trim().length > 0;
  const canOpsOutreach = (app) => hasRecruiterContact(app) && CLIENT_META[app.clientId][0] === 1999
    && app.status !== 'unclaimed' && visibleApps().some((visible) => visible.id === app.id)
    && state.view === 'job' && state.jobId === app.id;

  function queueRecruiter(app) {
    return hasRecruiterContact(app)
      ? '<span class="queue-recruiter-mark" title="Recruiter contact available" aria-label="Recruiter contact available"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg></span>'
      : '<span class="queue-field-missing" title="No recruiter contact available" aria-label="No recruiter contact available">—</span>';
  }

  function queueSalary(value) {
    return Number.isFinite(value)
      ? `<span class="queue-salary" title="Reported salary: $${value.toLocaleString('en-US')} USD">$${(value / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 })}k</span>`
      : '<span class="queue-field-missing" title="Salary not available">—</span>';
  }

  function renderClientDecision(app) {
    const decision = currentClientApproval(app);
    if (decision?.status !== 'APPROVED') return '';
    const title = decision.source === 'demo_fixture' ? 'Demo approval — sample data, not a recorded client decision' : 'Approved by client · ' + jobSummaryDate(decision.decidedAt);
    return '<span class="queue-match-badge approved" title="' + escapeHtml(title) + '">Approved <svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg></span>';
  }

  function renderJobRow(app, index) {
    if (!isClientApproved(app)) return '';
    const locked = app.status === 'unclaimed';
    const lock = locked ? ' disabled title="Claim to unlock"' : '';
    return `
      <tr data-action="open-job" data-id="${app.id}">
        <td class="job-row-number"><span class="job-index-flag">${pad2(index)}${renderFeedbackFlag(app)}</span></td>
        <td>${dayToLabel(app.day)}</td>
        <td><div class="company"><strong>${escapeHtml(app.company)}</strong></div></td>
        <td class="jt"><b>${escapeHtml(app.title)}</b>${app.tag ? `<small>${escapeHtml(app.tag)}</small>` : ''}</td>
        <td class="job-location"><span class="job-location-name">${escapeHtml(app.location)}</span><span class="location-badge ${app.workMode === 'Remote' ? 'remote' : app.workMode === 'Hybrid' ? 'hybrid' : ''}">${escapeHtml(app.workMode)}</span></td>
        <td>${renderClientDecision(app)}</td>
        <td>${queueMatchStrength(app)}</td>
        <td>${queueATSScore(app)}</td>
        <td>${renderCustomCVControls(app)}</td>
        <td>${queueRecruiter(app)}</td>
        <td>${queueSalary(app.minSalary)}</td>
        <td>${queueSalary(app.maxSalary)}</td>
        <td><button class="vp" type="button" data-action="post" data-id="${app.id}"${lock}>${icon('ext')}View post</button></td>
        <td>${statusCell(app)}${app.realPostingDemo && app.status === 'submitted' ? '<small class="mt" style="display:block">Demo only</small>' : ''}</td>
        <td>${locked ? '\u2014' : escapeHtml(claimantName(app))}</td>
        <td>${claimAge(app)}</td>
        <td class="job-evidence-cell">${renderEvidenceFiles(app)}</td>
        <td>${locked
    ? `<button class="btn p" type="button" data-action="claim" data-id="${app.id}">Claim</button>`
    : `<button class="btn" type="button" data-action="open-job-tab" data-id="${app.id}" title="Open job details in a new tab">Open</button>`}</td>
      </tr>`;
  }

  const feedbackBlock = (clientId, appId) => {
    const items = state.feedback.map((f, i) => [f, i]).filter(([f]) => f.clientId === clientId && (appId === null || f.appId === appId))
      .map(([f, i]) => kv(`${f.type} \u2022 ${f.t}`, `${escapeHtml(f.text)} ${f.reply
        ? `<small class="b ok">Client replied</small> ${escapeHtml(f.reply)}`
        : `<small class="b warn">Awaiting client</small> <button class="btn" type="button" data-action="demo-reply" data-i="${i}">Demo: simulate reply</button>`}`)).join('') || '<p class="mt">No questions or issues raised yet.</p>';
    return `<div class="tb"><select id="fb-type" aria-label="Type"><option>Question</option><option>Issue</option></select><input id="fb-text" placeholder="Raise a question or report an issue..." aria-label="Message"><button class="btn p" type="button" data-action="send-feedback" data-client="${clientId}" data-app="${appId === null ? '' : appId}">Send</button></div>${items}`;
  };


  // Job-specific data drawn from the same records used by Tracker and Client info.
  const jobSummaryDate = (value, dateOnly = false) => {
    if (value === null || value === undefined || value === '') return '—';
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return '—';
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', ...(dateOnly ? { timeZone: 'UTC' } : {}) });
  };

  function renderJobSummary(app, client) {
    const [plan, consent] = CLIENT_META[client.id];
    const email = `${client.name.split(' ')[0].toLowerCase()}.career@gmail.com`;
    // Approval time comes only from the persisted client decision.
    const unlocked = jobSummaryDate(currentClientApproval(app)?.decidedAt);
    const reached = jobSummaryDate(dayToIso(app.day), true);
    const queue = app.status === 'unclaimed' ? 'queued' : app.status === 'submitted' ? 'submitted' : STATE_META[app.status][0];
    const field = (label, value, cls = '', title = '') => `<div class="job-summary-field"><dt>${escapeHtml(label)}</dt><dd${cls ? ` class="${cls}"` : ''}${title ? ` title="${escapeHtml(title)}"` : ''}>${escapeHtml(value)}</dd></div>`;
    const authorization = field('Authorization to apply', app.demoFixture ? 'Not verified — demo only' : 'Separate consent record not connected', 'consent-pending');
    return `
      <section class="card job-summary-card" aria-label="Client summary">
        <div class="job-summary-heading">
          <h2 class="ct2">${escapeHtml(client.name)}</h2>
          <span class="job-summary-email" title="Job-search email in the current dashboard">${escapeHtml(email)}</span>
        </div>
        <dl class="job-summary-fields">
          ${field('Client approved this job', app.demoFixture ? 'Approved (demo)' : unlocked)}
          ${field('Persona', app.role)}
          ${field('Routing decision', app.routingDecision || 'human', '', app.routingDecision ? '' : 'Manual ops queue; no separate routing decision is stored.')}
          ${field('Reached ops', reached)}
          ${authorization}
          ${field('Plan', '$' + plan)}
        </dl>
      </section>
      <section class="card job-summary-card" aria-labelledby="job-task-status-title">
        <div class="job-summary-heading"><h2 class="ct2" id="job-task-status-title">Task Status</h2></div>
        <dl class="job-summary-fields task-fields">
          ${field('Queue status', queue)}
          ${field('Priority', Number.isFinite(app.priority) ? app.priority : 0, '', Number.isFinite(app.priority) ? '' : 'Default priority (0) for the demo queue; no separate priority is stored.')}
          ${field('Claimed by', app.claimedBy ? claimantName(app) : '—')}
          ${field('Submitted', app.realPostingDemo && app.status === 'submitted' ? 'Demo completed — not sent' : app.status === 'submitted' ? jobSummaryDate(app.doneAt) : '—')}
        </dl>
      </section>`;
  }


  // Use the selected client's existing Question Bank, not screenshot example values.
  function renderJobClientProfile(client, app) {
    const answers = state.qa[client.id] || [];
    const normalize = (value) => String(value).trim().toLowerCase().replace(/[?]+$/, '').trim();
    const answer = (...labels) => {
      for (const label of labels) {
        const row = answers.find(([q]) => normalize(q) === normalize(label));
        if (row && hasQAAnswer(row[1])) return String(row[1]).trim();
      }
      return '';
    };
    const fallbackEmail = `${client.name.split(' ')[0].toLowerCase()}.career@gmail.com`;
    const workAuthorization = answer('Work authorization', 'Authorized to work in the US?');
    const nameParts = [answer('Full legal name — First'), answer('Last name / Surname')].filter(Boolean);
    const legalName = answer('Legal name', 'Full legal name') || nameParts.join(' ') || client.name;
    const applicationEmail = answer('Application email', 'Email address', 'Job-search email') || fallbackEmail;
    const field = (label, value, title = '') => `<div class="job-summary-field"><dt>${escapeHtml(label)}</dt><dd${title ? ` title="${escapeHtml(title)}"` : ''}>${escapeHtml(value || 'Not provided')}</dd></div>`;
    return `
      <section class="card job-summary-card" aria-labelledby="job-client-profile-title">
        <div class="job-summary-heading"><h2 class="ct2" id="job-client-profile-title">Client Profile</h2></div>
        <p class="mt">Client profile is the existing local prototype; verify details against the actual client record before applying.</p>
        <dl class="job-summary-fields">
          ${field('Legal name', legalName, 'Selected client name; legal identity is not independently verified.')}
          ${field('Application email', applicationEmail)}
          ${field('Phone', answer('Phone number (with country code)', 'Phone number', 'Phone'))}
          ${field('Work authorization', workAuthorization.toLowerCase() === 'yes' ? 'Authorized to work in the US' : workAuthorization.toLowerCase() === 'no' ? 'Not authorized to work in the US' : workAuthorization)}
          ${field('Visa type', answer('Visa type', 'Current visa type', 'If yes — visa type and expiry date'))}
          ${field('Sponsorship required', answer('Sponsorship required', 'Do you NOW require visa sponsorship?', 'Require visa sponsorship?'))}
          ${field('Available start date', answer('Earliest start date', 'Available start date'))}
        </dl>
      </section>`;
  }

  /** Job page: opens only after a claim. Shows CVs, scores, client context, status flow and activity. */
  function renderJob() {
    const a = viewableApp(state.jobId);
    if (!a || a.status === 'unclaimed') return '<div class="card pad"><p class="mt">This job is not currently available in the client-approved queue.</p><button class="btn" data-action="back">Back to queue</button></div>';
    const c = findClient(a.clientId);
    const [plan] = CLIENT_META[c.id];
    const [label, tone] = STATE_META[a.status];
    const btn = (action, text) => `<button class="btn" type="button" data-action="${action}" data-id="${a.id}">${text}</button>`;

    const contactAvailable = hasRecruiterContact(a);
    const draft = contactAvailable ? recruiterEmailDraft(a) : null;
    const hist = state.outreach.filter((o) => o.appId === a.id).map((o) => kv(o.t, `${escapeHtml(o.status)} (${escapeHtml(o.by)})`)).join('') || '<p class="mt">No outreach sent yet.</p>';
    const noRecruiter = '<p class="mt">No recruiter contact available for this job. Recruiter email and outreach are unavailable.</p>';
    const recruiter = plan === 1999
      ? card('Recruiter outreach (ops-managed)', contactAvailable
        ? kv('Recruiter', escapeHtml(draft.to)) + kv('Subject', escapeHtml(draft.subject))
          + kv('Attachment', 'Custom CV (attached to email draft)')
          + `<p class="mt"><span class="pf">${btn('preview-draft', 'Preview email')}</span></p><h3 class="ct2">Outreach history</h3>${hist}`
        : noRecruiter)
      : plan === 499 ? card('Recruiter outreach', contactAvailable
        ? '<p class="mt">Contacts and drafts are ready for the client, who sends them themselves.</p>'
        : noRecruiter) : '';

    const acts = state.audit.filter((e) => e.appId === a.id).slice(0, 6).map((e) => kv(e.t, `${e.who}: ${escapeHtml(e.msg)}`)).join('') || '<p class="mt">No activity yet.</p>';

    return `
      <div class="card ch"><div class="cht">
        <button class="mb" type="button" data-action="back" aria-label="Back to queue">${icon('left')}</button>
        <div class="cht-title"><h2>${escapeHtml(a.company)} \u2014 ${escapeHtml(a.title)}</h2><small>${c.name} \u2022 ${a.role}</small></div>
        <span class="b ${tone}">${escapeHtml(label)}</span>
      </div></div>
      ${renderJobSummary(a, c)}
      ${renderJobClientProfile(c, a)}
      <div class="g2">
        ${card('Job description', a.description ? '<p class="mt" style="white-space:pre-wrap">' + escapeHtml(a.description) + '</p>' : '<p class="mt">Job description not supplied by the connected source. See the original post.</p>')}
        ${card('Job and CV',
    kv('Location', `${escapeHtml(a.location)} / ${escapeHtml(a.workMode)}`)
    + kv('Original post', btn('post', 'View post')) + kv('Custom CV', renderCustomCVControls(a, true))
    + kv('ATS score', Number.isFinite(a.match) && Number.isFinite(getBaseCvScore(a)) ? `${getBaseCvScore(a)}% → ${a.match}%` : 'Not assessed') + kv('Keywords', 'Not supplied') + '<p class="mt">Custom CV preview is a demo file; actual CV storage is not connected.</p>'
    + kv('Base CV', `<span class="pf">${btn('basecv', 'Client')}${btn('basecv', 'Persona')}</span>`)
    + kv('Question Bank', `<button class="btn" type="button" data-action="goto-profile" data-id="${c.id}">Open</button>`))}
        ${recruiter}
        ${card('Evidence history', renderEvidenceFiles(a, true) + '' + '<p class="mt">Attachments are kept locally in this browser when supported; no evidence is sent to a server.</p>')}
        ${card('Client feedback', feedbackBlock(c.id, a.id))}
        ${card('Activity', acts)}
      </div>`;
  }


  const questionKey = (value) => String(value).trim().toLowerCase().replace(/[?]+$/, '').trim();
  const hasQAAnswer = (value) => !!String(value ?? '').trim() && String(value).trim() !== PENDING_ANSWER;
  function createClientQuestionBank(client) {
    const existing = new Map(BASE_QA.map(([q, a]) => [questionKey(q), a]));
    const pieces = client.name.trim().split(/\s+/);
    const known = new Map([
      [questionKey('Full legal name — First'), pieces[0]],
      [questionKey('Last name / Surname'), pieces.slice(1).join(' ')],
      [questionKey('Email address'), `${pieces[0].toLowerCase()}.career@gmail.com`],
    ]);
    const rows = [], seen = new Set();
    for (const q of [...SCREENSHOT_Q, ...BASE_QA.map(r => r[0]), ...EXISTING_SCREENING_Q]) {
      const key = questionKey(q);
      if (seen.has(key)) continue;
      seen.add(key);
      rows.push([q, existing.get(key) || known.get(key) || PENDING_ANSWER]);
    }
    return rows;
  }

  // Both entry points refer to the same per-client answer records and respect the
  // dashboard's existing demo access rules.
  function selectedQAClient() {
    const id = state.view === 'bank' ? state.bankClient : state.filters.clientId;
    return visibleClients().find(c => c.id === id);
  }

  function renderProfile(c) {
    const answers = state.qa[c.id] || [];
    const qs = state.qaSearch.toLowerCase();
    const rows = answers.map((r, i) => [r, i]).filter(([[q, a]]) => `${q} ${a}`.toLowerCase().includes(qs))
      .map(([[q, a], i]) => {
        const answered = hasQAAnswer(a);
        return `<tr><td class="tl">${escapeHtml(q)}</td><td class="tl">${answered ? `<b>${escapeHtml(a)}</b>` : '<span class="qa-pending">Pending client answer</span>'}</td><td><div class="pf"><button class="btn" type="button" data-action="qa-copy" data-i="${i}"${answered ? '' : ' disabled title="No client answer yet"'}>Copy</button><button class="btn" type="button" data-action="qa-edit" data-i="${i}">Edit</button></div></td></tr>`;
      }).join('') || '<tr><td colspan="3" class="tl">No matching questions.</td></tr>';
    return `
      <div class="card sec client-question-bank">
        <div class="sech"><h2>${escapeHtml(c.name)} · Question Bank <span class="tag">${answers.length} questions</span></h2><span class="qa-progress">${answers.filter(r => hasQAAnswer(r[1])).length} answered</span></div>
        <div class="tb"><input id="qa-search" type="search" placeholder="Search questions and answers..." value="${escapeHtml(state.qaSearch)}" aria-label="Search answers"></div>
        <div class="tw"><table><thead><tr><th class="tl">Question</th><th class="tl">Answer</th><th>Action</th></tr></thead><tbody>${rows}</tbody></table></div>
        <div class="tb">
          <input id="qa-q" placeholder="New client-specific question..." aria-label="Question">
          <input id="qa-a" placeholder="Answer (optional)" aria-label="Answer">
          <button class="btn p" type="button" data-action="add-qa">Add</button>
        </div>
        <p class="qa-session-note">Answers belong only to this client. This offline demo retains edits while the page is open; a connected database is required for secure permanent storage. Unanswered fields are marked pending.</p>
      </div>`;
  }

  const customCVJobs = (clientId, role) => visibleApps().filter((a) => a.clientId === clientId && a.role === role)
    .sort((a, b) => b.day - a.day || a.id - b.id);

  function renderInfo(c) {
    const [plan] = CLIENT_META[c.id];
    const first = c.name.split(' ')[0].toLowerCase();
    const total = (r) => customCVJobs(c.id, r).length;
    return `<div class="g2">
      ${card('Client and onboarding', kv('Onboarded', ONBOARDED[c.id]) + kv('Plan', `$${plan}`) + kv('Consent to apply', consentBadge(c)) + kv('Job-search email', `${first}.career@gmail.com`) + kv('Assigned to', assigneesHtml(c)) + kv('Active personas', c.roles.join(', ')))}
      ${card('CV library', c.roles.map((r, index) => kv(r, `<span class="pf"><button class="btn" type="button" data-action="basecv">Base CV</button><button class="btn cv-library-count" type="button" data-action="open-custom-cvs" data-client="${c.id}" data-persona="${index}" aria-haspopup="dialog" aria-label="Open ${total(r)} custom CVs for ${escapeHtml(r)}">${total(r)} custom CVs ${icon('ext')}</button></span>`)).join(''))}
    </div>`;
  }

  function renderFeedbackTab(c) {
    const ids = new Set(state.applications.filter((a) => a.clientId === c.id).map((a) => a.id));
    const acts = state.audit.filter((e) => e.appId !== null && ids.has(e.appId)).slice(0, 10).map((e) => kv(e.t, `${e.who}: ${escapeHtml(e.msg)}`)).join('') || '<p class="mt">No activity yet.</p>';
    return card('Activity history', acts);
  }

  function renderAccount(c) {
    const [plan, consent] = CLIENT_META[c.id];
    const access = state.audit.filter((e) => e.msg.includes('ATS password') && e.msg.includes(c.name)).slice(0, 4).map((e) => kv(e.t, `${e.who}: ${escapeHtml(e.msg)}`)).join('') || '<p class="mt">No access attempts yet.</p>';
    const first = c.name.split(' ')[0].toLowerCase();
    return `<div class="g2">
      ${card('Career mailbox', kv('Mailbox', `${first}.career@interviewsurge.com`) + kv('Auto-forwarding', '<span class="b ok">Active</span>') + '<p class="mt"><button class="btn" type="button" data-action="webmail">Open webmail</button></p>')}
      ${card('ATS sign-in', kv('Username', `${first}.career@gmail.com`) + kv('Password', '\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022') + '<p class="mt"><button class="btn" type="button" data-action="reveal">Reveal and copy</button></p>' + kv('Credential vault', '<span class="b bad">Not connected</span>') + `<h3 class="ct2">Credential access log</h3>${access}`)}
      ${card('Client details', kv('Plan', `$${plan}`) + kv('Consent to apply', `<span class="b ${consent === 'signed' ? 'ok' : 'bad'}">${consent}</span>`) + kv('Personas', c.roles.join(', ')))}
    </div>`;
  }

  function renderAccess() {
    const apps = state.applications.filter((a) => isClientApproved(a));
    const rows = CLIENTS.map((c) => {
      const cover = state.cover[c.id] || [];
      const btns = Object.entries(OPS).map(([id, n]) =>
        `<button class="btn${state.assign[c.id].includes(id) ? ' p' : ''}" type="button" data-action="toggle-assign" data-client="${c.id}" data-ops="${id}">${n}</button>`).join('');
      const covers = `<select class="pg" data-cover="${c.id}" aria-label="Add cover">${optionsHtml([['', 'Add cover...'], ...Object.entries(OPS)], '')}</select>${cover.length ? ` <button class="btn" type="button" data-action="end-cover" data-client="${c.id}">End cover (${cover.map((id) => OPS[id]).join(', ')})</button>` : ''}`;
      return [`<b>${c.name}</b>`, `$${CLIENT_META[c.id][0]}`, consentBadge(c), `<div class="pf">${btns}</div>`, covers];
    });
    const load = Object.entries(OPS).map(([id, name]) => {
      const own = apps.filter((a) => state.assign[a.clientId].includes(id));
      return [name, CLIENTS.filter((c) => state.assign[c.id].includes(id)).length, nIn(own, 'unclaimed'), nIn(own, 'in_progress'), nIn(own, ATTENTION), nIn(own, 'submitted')];
    });
    const logs = state.audit.slice(0, 8).map((e) => kv(e.t, `${e.who}: ${escapeHtml(e.msg)}`)).join('') || '<p class="mt">No activity yet.</p>';
    return `
      ${renderPageHeader('Access Management', 'One click assigns or unassigns an ops person. To transfer a client, unassign one and assign another; for absences add temporary cover.')}
      <div class="card sec">${tbl(['Client', 'Plan', 'Consent', 'Assigned ops', 'Temporary cover'], rows)}</div>
      ${card('Ops workload', tbl(['Agent', 'Clients', 'Unclaimed', 'In progress', 'Needs attention', 'Submitted'], load))}
      ${card('Audit log', logs)}`;
  }

  function renderBank() {
    const vc = visibleClients();
    if (!vc.some(c => c.id === state.bankClient)) {
      state.bankClient = vc.some(c => c.id === state.filters.clientId) ? state.filters.clientId : (vc[0]?.id || '');
    }
    const client = vc.find(c => c.id === state.bankClient);
    return `
      ${renderPageHeader('Question Bank', 'Select a client to view and manage their screening questions and profile answers.')}
      ${client ? card('Client', `<div class="tb"><select id="bank-client" aria-label="Select client">${optionsHtml(vc.map(c => [c.id, escapeHtml(c.name)]), state.bankClient)}</select></div>`) + renderProfile(client) : card('Client', '<p class="mt">No clients are assigned to this user.</p>')}
      ${card('Job-specific questions', '<p class="mt">Questions such as "Why do you want to work here?" depend on the job. Answer them from the custom CV and job description; they do not belong in the Question Bank.</p>')}`;
  }

  function notifications() {
    const out = [];
    visibleClients().forEach((c) => {
      const apps = visibleApps().filter((a) => a.clientId === c.id);
      const un = apps.filter((a) => a.status === 'unclaimed').length;
      if (un) out.push(['', `${un} new approved job${un > 1 ? 's' : ''} awaiting claim for ${c.name}`, undefined, 'assign']);
      if (CLIENT_META[c.id][1] !== 'signed') out.push(['bad', `Authorization to apply has not been recorded for ${c.name}`, undefined, 'assign']);
      apps.filter((a) => ATTENTION.includes(a.status)).forEach((a) => out.push(['bad', `${STATE_META[a.status][0]}: ${a.company} (${c.name})`, a.id, 'blocked']));
      if (CLIENT_META[c.id][0] === 1999) apps.filter((a) => a.status === 'in_progress' && hasRecruiterContact(a)).forEach((a) => out.push(['warn', `Recruiter outreach to send for ${a.company} (${c.name})`, a.id, 'outreach']));
    });
    const mine = state.feedback.filter((f) => visibleClients().some((c) => c.id === f.clientId));
    mine.filter((f) => !f.reply).forEach((f) => out.push(['warn', `Awaiting client response: "${f.text}" (${findClient(f.clientId).name})`, undefined, 'client']));
    mine.filter((f) => f.reply && !f.read).forEach((f) => out.push(['', `Client replied to "${f.text}" (${findClient(f.clientId).name})`, undefined, 'client']));
    return out.filter((x) => state.settings[x[3]]);
  }

  function renderNotifications() {
    const list = notifications();
    const items = list.map(([tone, text, id]) => `<div class="kv"${id !== undefined ? ` data-action="open-job" data-id="${id}"` : ''}><small class="b ${tone}">${tone === 'bad' ? 'Blocked' : tone === 'warn' ? 'Action' : 'New'}</small><b>${escapeHtml(text)}</b></div>`).join('');
    state.feedback.forEach((f) => { if (f.reply) f.read = true; }); // replies count as seen once listed
    return renderPageHeader('Notifications', 'New assignments, client responses, blocked applications and missing requirements') + card('Alerts', items || '<p class="mt">No notifications.</p>');
  }

  function renderSettings() {
    const toggles = [['assign', 'New assignments and missing consent'], ['blocked', 'Blocked or pending applications'], ['client', 'Client responses'], ['outreach', 'Recruiter outreach alerts']];
    const name = roleName();
    return `${renderPageHeader('Profile & Settings', 'Your agent profile and notification preferences')}
      <div class="g2">
        ${card('Agent profile', kv('Name', name) + kv('Role', isAuthenticatedAdmin() ? 'Admin' : 'Ops agent') + kv('Viewing as', ownerName(state.viewingAs)) + kv('Clients', CLIENTS.filter(c => isAuthenticatedAdmin() || state.assign[c.id].includes(authenticatedUser().id)).length) + kv('Email', `${name.toLowerCase()}@interviewsurge.com`))}
        ${card('Notifications', toggles.map(([k, l]) => kv(l, `<button class="btn${state.settings[k] ? ' p' : ''}" type="button" data-action="toggle-setting" data-key="${k}">${state.settings[k] ? 'On' : 'Off'}</button>`)).join(''))}
      </div>`;
  }

  /** Charts share the existing Analytics metrics and role-filtered applications. */
  function renderAnalyticsSummary(apps, done, ok, closed, att) {
    const completed = ok + closed;
    const outcomes = completed + att;
    const unclaimed = nIn(apps, 'unclaimed');
    const number = (v) => v.toLocaleString('en-US');
    const rail = (value, total, label, unit = '%') => {
      const ratio = total ? Math.max(0, Math.min(100, value / total * 100)) : 0;
      return `
        <div class="analytics-summary-chart" role="img" aria-label="${label}: ${number(value)} of ${number(total)}">
          <div class="analytics-summary-rail"><span style="width:${ratio}%"></span></div>
          <div class="analytics-summary-axis"><span>${unit === '%' ? '0%' : '0'}</span><span>${unit === '%' ? '100%' : number(total)}</span></div>
        </div>`;
    };
    const durations = done.slice().sort((a, b) => a.doneAt - b.doneAt).map((a) => Math.max(0, a.doneAt - a.claimedAt));
    const mean = durations.length ? avg(durations) : 0;
    const max = Math.max(3.6e6, ...durations);
    const xStep = 220 / Math.max(1, durations.length);
    const barW = Math.min(30, xStep * .72);
    const scaleY = (v) => 40 - 34 * v / max;
    const durationChart = durations.length ? `
      <div class="analytics-summary-chart">
        <svg class="analytics-summary-duration" viewBox="0 0 220 44" preserveAspectRatio="none" role="img" aria-label="Completion duration for ${durations.length} completed jobs; average ${ageText(mean)}">
          <title>Individual completion times: ${durations.map(ageText).join(', ')}. Dashed line is the average.</title>
          <path d="M0 40H220" class="duration-grid"/>
          ${durations.map((v, i) => `<rect class="duration-bar" x="${(i * xStep + (xStep - barW) / 2).toFixed(2)}" y="${scaleY(v).toFixed(2)}" width="${barW.toFixed(2)}" height="${Math.max(1, 40 - scaleY(v)).toFixed(2)}" rx="2"><title>${ageText(v)}</title></rect>`).join('')}
          <path class="duration-mean" d="M0 ${scaleY(mean).toFixed(2)}H220"/>
        </svg>
        <div class="analytics-summary-axis"><span>0h</span><span>Max ${ageText(max)}</span></div>
      </div>` : '<div class="analytics-summary-chart"><span class="analytics-summary-note">No completed jobs to chart.</span></div>';
    const item = (label, value, accent, graph, note) => `
      <div class="analytics-summary-item ${accent}">
        <div class="analytics-summary-label">${label}</div>
        <strong class="analytics-summary-value">${value}</strong>
        ${graph}
        <div class="analytics-summary-note">${note}</div>
      </div>`;
    return card('Summary', `
      <div class="analytics-summary-grid">
        ${item('Success rate (of completed)', pct(ok, completed), 'analytics-summary-success', rail(ok, completed, 'Successfully submitted jobs'), completed ? `${number(ok)} of ${number(completed)} completed` : 'No completed jobs yet')}
        ${item('Failure rate (closed or blocked)', pct(closed + att, outcomes), 'analytics-summary-failure', rail(closed + att, outcomes, 'Closed or blocked jobs'), outcomes ? `${number(closed + att)} of ${number(outcomes)} outcomes` : 'No outcomes yet')}
        ${item('Avg completion time', durations.length ? ageText(mean) : '\u2014', 'analytics-summary-time', durationChart, durations.length ? `${durations.length} completed job${durations.length === 1 ? '' : 's'} · dashed line = avg` : 'Awaiting completion data')}
        ${item('Queue depth (unclaimed)', number(unclaimed), 'analytics-summary-queue', rail(unclaimed, apps.length, 'Unclaimed jobs', 'count'), apps.length ? `${number(unclaimed)} of ${number(apps.length)} approved jobs` : 'No approved jobs yet')}
      </div>`);
  }

  function renderReports() {
    const apps = visibleApps();
    const done = apps.filter((a) => a.doneAt);
    const ok = nIn(apps, 'submitted');
    const closed = nIn(apps, 'closed');
    const att = nIn(apps, ATTENTION);
    const byClient = [];
    visibleClients().forEach((c) => c.roles.forEach((r) => {
      const l = apps.filter((a) => a.clientId === c.id && a.role === r);
      byClient.push([`${c.name} \u2022 ${r}`, l.length, nIn(l, 'unclaimed'), nIn(l, 'in_progress'), nIn(l, 'submitted'), nIn(l, ATTENTION), nIn(l, 'closed')]);
    }));
    const agents = Object.entries(OPS).map(([id, name]) => {
      const own = apps.filter((a) => state.assign[a.clientId].includes(id));
      const mine = apps.filter((a) => a.claimedBy === id);
      return [name, own.length, nIn(own, 'unclaimed'), nIn(mine, ['in_progress', ...ATTENTION]), nIn(mine, 'submitted'), mine.length ? ageText(avg(mine.map((a) => (a.doneAt || Date.now()) - a.claimedAt))) : '\u2014'];
    });
    const reasons = {};
    apps.filter((a) => ATTENTION.includes(a.status) || a.status === 'closed').forEach((a) => {
      const k = `${STATE_META[a.status][0]}${a.reason ? `: ${a.reason}` : ''}`;
      reasons[k] = (reasons[k] || 0) + 1;
    });
    return `
      ${renderPageHeader('Analytics', 'Success and failure rates, completion time, queue depth and workload')}
      <div class="g2">
        ${renderAnalyticsSummary(apps, done, ok, closed, att)}
        ${card('Failure reasons', Object.entries(reasons).map(([k, v]) => kv(escapeHtml(k), v)).join('') || '<p class="mt">No failures recorded.</p>')}
      </div>
      ${card('By client and persona', tbl(['Client and persona', 'Total', 'Unclaimed', 'In progress', 'Applied', 'Needs attention', 'Closed'], byClient))}
      ${card('By agent', tbl(['Agent', 'Jobs', 'Unclaimed', 'Open', 'Applied', 'Avg handling time'], agents))}`;
  }

  function renderGuide() {
    const list = (items) => `<ol class="mt">${items.map((i) => `<li>${i}</li>`).join('')}</ol>`;
    return `
      ${renderPageHeader('Help & SOPs', 'Onboarding for new ops agents')}
      <div class="g2">
        ${card('Dashboard walkthrough', list(['Overview shows your queue and claim ages.', 'Client Queues lists only your clients; open one to see its tracker.', 'Claim a job to unlock its CV, post and details.', 'Use Notifications for blocked jobs and client replies.']))}
        ${card('Standard operating procedure', list(['Check the client authorization status before submitting an application.', 'Claim, apply, then set the final status the same day.', 'Pick a status from the list; use Other only when nothing fits.', 'Use the client Question Bank for answers; never use job-specific answers across jobs.']))}
        ${card('Evidence guidelines', list(['Successful applications need no upload: the confirmation email is the proof.', 'Upload a screenshot for any technical issue, inaccessible link, other issue or closure.', 'Closed is final, so include the reason and evidence.']))}
        ${card('Troubleshooting', list(['Link will not open: check your VPN region, retry, then upload a screenshot and mark Inaccessible link.', 'OTP needed: open the client webmail.', 'Missing answer: raise a question to the client from the job page.']))}
      </div>`;
  }

  function renderPagination(page, pages) {
    const numbered = Array.from({ length: pages }, (_, i) =>
      `<button type="button" class="${i + 1 === page ? 'on' : ''}" data-action="page" data-page="${i + 1}">${i + 1}</button>`).join('');
    return `
      <div class="pgn">
        <button type="button" data-action="page" data-page="${page - 1}" ${page < 2 ? 'disabled' : ''}>Prev</button>
        ${numbered}
        <button type="button" data-action="page" data-page="${page + 1}" ${page >= pages ? 'disabled' : ''}>Next</button>
      </div>`;
  }

  function renderTrackerResults() {
    const f = state.filters;
    // Any filter change sends the user back to the first page.
    const signature = JSON.stringify([f.clientId, f.personaIndex, f.search, f.date, f.progress, f.sort,
      f.matchStrength, f.recruiter, f.company, f.applicationType, f.minBaseScore, f.minSalaryK]);
    if (f.signature !== signature) {
      f.signature = signature;
      f.page = 1;
    }

    const jobs = getFilteredJobs();
    const pages = Math.max(1, Math.ceil(jobs.length / PAGE_SIZE));
    f.page = Math.min(f.page, pages);
    const offset = (f.page - 1) * PAGE_SIZE;
    const visible = jobs.slice(offset, offset + PAGE_SIZE);

    const table = `<div class="tw"><table>
          <thead><tr><th class="job-row-number"># <span class="job-feedback-hint" title="Orange flag: client feedback received. Filled dark flag: Ops feedback saved. Outline gray flag: no feedback. Select a flag to view or add feedback." aria-label="Client feedback status">${icon('info')}</span></th><th>Delegated</th><th>Company</th><th>Job title</th><th>Job location</th><th>Your decision</th><th>Match strength</th><th>ATS score</th><th>Custom CV</th><th title="Reported recruiter contact availability">Recruiter</th><th title="Reported minimum annual salary (USD)">Min salary</th><th title="Reported maximum annual salary (USD)">Max salary</th><th>Original post</th><th>Progress</th><th>Claimed by</th><th>Claim age</th><th>Evidence</th><th>Action</th></tr></thead>
          <tbody>${visible.map((app, i) => renderJobRow(app, offset + i + 1)).join('')}</tbody>
        </table></div>${visible.length ? '' : '<div class="empty" role="status">' + escapeHtml(approvalEmptyMessage()) + '</div>'}`;

    return `
        ${table}
        <div class="ft">
          <span>Showing ${visible.length} of ${jobs.length} approved applications</span>
          ${renderPagination(f.page, pages)}
        </div>
    `;
  }

  function renderQueues() {
    const f = state.filters;
    const vc = visibleClients();
    if (!vc.length) return '<div class="card"><div class="empty">No clients are assigned to you. Ask an admin for access.</div></div>';
    if (!vc.some((c) => c.id === f.clientId)) f.clientId = vc[0].id;
    const sec = f.section;

    const client = findClient(f.clientId);

    // A company selected for a different persona must not leave this queue stuck empty.
    const availableCompanies = getAvailableCompanies();
    if (f.company !== 'all' && !availableCompanies.includes(f.company)) f.company = 'all';
    const personaTabs = client.roles.map((role, i) => {
      const active = i === f.personaIndex;
      const total = state.applications.filter((app) => isClientApproved(app) && app.clientId === client.id && app.role === role).length;
      return `<button class="ptab ${active ? 'on' : ''}" type="button" data-action="persona" data-index="${i}">${active ? icon('check') : ''}${role}<small>${total} jobs</small></button>`;
    }).join('');

    const dateOptions = [['all', 'All dates'], ...getAvailableDates().map((d) => [d, d])];
    const companyOptions = [['all', 'All'], ...availableCompanies.map(company => [company, company])].map(([value,label]) =>
      `<option value="${escapeHtml(value)}"${value === f.company ? ' selected' : ''}>${escapeHtml(label)}</option>`).join('');


    return `
      <div class="card ch">
        <div class="cht">
          <button class="mb mb2" type="button" data-action="sidebar" data-mode="menu" aria-label="Toggle navigation">${icon('menu')}</button>
          <div class="cht-title"><h2>${client.name}</h2></div>
          <div class="asg"><span>Assigned to</span>${assigneesHtml(client)}</div>
        </div>
        <div class="per"><span class="l">Client page:</span>${[['tracker', 'Tracker'], ['info', 'Client info'], ['account', 'Mailbox & ATS'], ['profile', 'Question Bank'], ['feedback', 'Activity']].map(([k, l]) => `<button class="ptab ${sec === k ? 'on' : ''}" type="button" data-action="section" data-id="${k}">${l}</button>`).join('')}</div>
        ${sec === 'tracker' ? `<div class="per"><span class="l">Active persona:</span>${personaTabs}</div>` : ''}
      </div>
      ${sec !== 'tracker' ? { profile: renderProfile, account: renderAccount, info: renderInfo, feedback: renderFeedbackTab }[sec](client) : `<div class="card sec">
        <div class="tb">
          <input id="job-search" type="search" placeholder="Search company, title, keywords..." value="${escapeHtml(f.search)}" aria-label="Search jobs">
          <select id="progress-filter" aria-label="Progress">${optionsHtml(progressFilterOptions(), f.progress)}</select>
          <select id="sort-filter" aria-label="Sort">${optionsHtml([['new', 'Sort: Newest'], ['old', 'Sort: Oldest'], ['match', 'Sort: ATS match']], f.sort)}</select>
          <span class="spacer"></span>
          <label class="dl"><select id="date-filter" aria-label="Pipeline run date">${optionsHtml(dateOptions, f.date)}</select></label>
          <button class="btn${f.date === 'recent' ? ' p' : ''}" type="button" data-action="date-shortcut" data-value="recent">Last 3 days</button>
          ${f.date !== 'all' ? '<button class="btn" type="button" data-action="date-shortcut" data-value="all">Clear</button>' : ''}
          <button class="btn" type="button" data-action="export">Export</button>
        </div>
        <div class="tb tracker-extra-filters" role="group" aria-label="Job filters">
          <label class="dl" for="match-strength-filter">Match strength
            <select id="match-strength-filter">${optionsHtml([['all', 'All'], ['strong', 'Strong'], ['possible', 'Possible'], ['not_assessed', 'Not assessed']], f.matchStrength)}</select>
          </label>
          <label class="dl" for="recruiter-filter">Recruiter
            <select id="recruiter-filter">${optionsHtml([['all', 'All'], ['available', 'Available'], ['unavailable', 'Not available']], f.recruiter)}</select>
          </label>
          <label class="dl" for="company-filter">Company list
            <select id="company-filter">${companyOptions}</select>
          </label>
          <label class="dl" for="application-type-filter" title="Application type supplied by the connected job source.">Application type
            <select id="application-type-filter">${optionsHtml([['all', 'All'], ...APPLICATION_TYPE_OPTIONS], f.applicationType)}</select>
          </label>
          <label class="dl" for="min-base-score-filter" title="Minimum original Base CV score before tailoring (0–100)">Minimum base CV score
            <input class="tracker-minimum" id="min-base-score-filter" type="number" inputmode="decimal" min="0" max="100" step="any" placeholder="0" value="${escapeHtml(f.minBaseScore ?? '')}">
          </label>
          <label class="dl" for="min-salary-filter" title="Minimum annual salary in USD thousands. For example, 150 means $150,000.">Minimum salary ($k)
            <input class="tracker-minimum" id="min-salary-filter" type="number" inputmode="decimal" min="0" step="any" placeholder="0" value="${escapeHtml(f.minSalaryK ?? '')}">
          </label>
        </div>
        <p class="mt" style="margin:0 14px 10px" role="status">${DEMO_APPROVAL_MODE ? 'Demo mode · Approved decisions are sample data. Live client approval sync is not connected.' : state.approvalSync.status === 'ready' ? 'Showing only jobs explicitly approved by the client. Approval sync refreshes automatically.' : 'Waiting for verified client approvals.'} ${DEMO_APPROVAL_MODE ? '' : '<button class="btn" type="button" data-action="refresh-approvals">Refresh</button>'}</p>
        <div id="tracker-results">${renderTrackerResults()}</div>
      </div>`}`;
  }

  /** Client list shown in the sidebar while the Client Queues view is active. */
  function renderClientPanel(restoreFocus = false) {
    const panel = $('client-panel');
    if (state.view !== 'queues') {
      panel.innerHTML = '';
      return;
    }

    const f = state.filters;
    const query = f.clientSearch.toLowerCase();
    const items = visibleClients().filter((client) => client.name.toLowerCase().includes(query)).map((client) => {
      const active = client.id === f.clientId;
      const total = state.applications.filter((app) => isClientApproved(app) && app.clientId === client.id).length;
      return `
        <button class="cr ${active ? 'on' : ''}" type="button" data-action="open-client" data-id="${client.id}">
          <span class="av2">${initials(client.name)}</span>
          <span class="cn"><b>${client.name}${active ? '<i class="gd"></i>' : ''}</b><small>${CLIENT_SUBTITLES[client.id]} \u2022 $${CLIENT_META[client.id][0]}</small></span>
          <span class="jb">${active ? total + icon('chev') : `${total} jobs`}</span>
        </button>`;
    }).join('');

    panel.innerHTML = `<div class="qp"><input id="client-search" placeholder="Search clients..." value="${escapeHtml(f.clientSearch)}" aria-label="Search clients">${items}</div>`;
    if (restoreFocus) restoreInputFocus('client-search');
  }

  function render(restoreSearchFocus = false) {
    closeStatusPop();
    $('app').innerHTML = ({ queues: renderQueues, job: renderJob, access: renderAccess, bank: renderBank, notifications: renderNotifications, settings: renderSettings, reports: renderReports, guide: renderGuide }[state.view] || (() => renderPageHeader() + renderOverview()))();
    $('nav-access').hidden = !isAuthenticatedAdmin();

    ['overview', 'queues', 'bank', 'notifications', 'reports', 'guide', 'settings', 'access'].forEach((v) =>
      $(`nav-${v}`).classList.toggle('on', state.view === v || (v === 'queues' && state.view === 'job')));
    $('nav-queues').classList.toggle('lt', state.view === 'queues');
    $('nav-pending-count').textContent = countByStatus('unclaimed');
    $('nav-notif-count').textContent = notifications().length;

    renderClientPanel();
    if (restoreSearchFocus) restoreInputFocus('job-search');
  }

  /* ======================================================================
   * 6. Sidebar behaviour
   * ==================================================================== */

  function syncSidebar() {
    const { sidebarPinned: pinned, drawerOpen: open } = state;
    const visible = pinned || open;

    $('sidebar').classList.toggle('show', visible);
    $('sidebar').classList.toggle('float', visible && !pinned);
    $('shell').classList.toggle('pinned', pinned);
    $('backdrop').classList.toggle('on', open && !pinned);
    $('pin-button').classList.toggle('active', pinned);
    $('sidebar-mode').textContent = pinned ? 'Pinned' : open ? 'Drawer open' : 'Floating';
  }

  function handleSidebarAction(mode) {
    if (mode === 'pin') {
      state.sidebarPinned = !state.sidebarPinned;
      state.drawerOpen = !state.sidebarPinned;
    } else if (mode === 'close') {
      state.sidebarPinned = false;
      state.drawerOpen = false;
    } else if (mode === 'menu') {
      if (state.sidebarPinned) {
        state.sidebarPinned = false;
        state.drawerOpen = true;
      } else {
        state.drawerOpen = !state.drawerOpen;
      }
    }
    syncSidebar();
  }

  /* ======================================================================
   * 7. Event handling
   * ==================================================================== */


  // The standalone demo has no shared server session. Hand the exact dashboard
  // data to the new tab so new claims and cross-view identities get preserved.
  // A private MessageChannel carries the data only to the tab created by this
  // specific click; no credentials or Gmail access tokens are included.
  const jobTabRequests = new Map();
  const jobTabStateKeys = ['assign', 'audit', 'qa', 'feedback',
    'clientJobFeedback', 'opsJobFeedback', 'cover', 'settings', 'outreach', 'preview', 'customStatuses', 'filters', 'bankClient', 'qaSearch'];

  function parseJobHash(hash = location.hash) {
    const match = /^#job\/(\d+)(?:\?(.*))?$/.exec(hash);
    if (!match) return null;
    const params = new URLSearchParams(match[2] || '');
    return { id: Number(match[1]), handoff: params.get('handoff') || '', view: params.get('view') || '' };
  }

  function jobTabOrigin() { return location.protocol === 'file:' || location.origin === 'null' ? '*' : location.origin; }
  function jobTabToken() {
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, b => b.toString(16).padStart(2,'0')).join('');
  }

  function jobTabSnapshot(app) {
    const data = Object.fromEntries(jobTabStateKeys.map(key => [key, state[key]]));
    const localClaim = app.claimedInDemoSession ? {
      claim: app.claimRecord, status: app.status, reason: app.reason || '', doneAt: app.doneAt || null,
      company: app.company, title: app.title,
    } : null;
    return structuredClone({ jobId: app.id, clientId: app.clientId, userId: authenticatedUser().id, viewingAs: state.viewingAs, data, localClaim });
  }

  function openJobNewTab(id) {
    const app = visibleApps().find(a => a.id === Number(id));
    if (!app || app.status === 'unclaimed') {
      showToast('Claim this job to unlock its details', true);
      return false;
    }
    try {
      const token = jobTabToken();
      const context = jobTabSnapshot(app);
      const url = new URL(location.href);
      url.hash = `job/${app.id}?handoff=${token}`;
      // Must retain the opener temporarily for the private one-time handshake.
      // The child removes its opener immediately after receiving the data.
      const child = window.open(url.href, '_blank');
      if (!child) { showToast('Your browser blocked the new tab. Allow pop-ups for this dashboard and click Open again.', true); return false; }
      jobTabRequests.set(token, { child, context });
      setTimeout(() => jobTabRequests.delete(token), 30000);
      return true;
    } catch (_) {
      showToast('Could not open the job details in a new tab. The Tracker is still open.', true);
      return false;
    }
  }

  function handleJobTabRequest(event) {
    const request = event.data;
    if (!request || request.type !== 'interviewSurge:request-job-context' || typeof request.token !== 'string') return;
    if (event.origin !== location.origin && !(location.protocol === 'file:' && event.origin === 'null')) return;
    const entry = jobTabRequests.get(request.token);
    const port = event.ports?.[0];
    if (!entry || event.source !== entry.child || Number(request.jobId) !== entry.context.jobId || !port) return;
    jobTabRequests.delete(request.token);
    if (!viewableApp(request.jobId)) { port.close(); return; }
    // The transferred port belongs to the requesting document, even on file://.
    port.postMessage({ type: 'interviewSurge:job-context', token: request.token, context: entry.context });
    port.close();
  }

  function requestJobTabContext(request) {
    return new Promise(resolve => {
      if (!window.opener || !request?.handoff) { resolve(null); return; }
      let channel;
      try { channel = new MessageChannel(); } catch (_) { resolve(null); return; }
      let finished = false;
      let timer;
      const finish = context => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        channel.port1.close();
        try { window.opener = null; } catch (_) {}
        resolve(context);
      };
      channel.port1.onmessage = event => {
        const reply = event.data;
        if (reply?.type === 'interviewSurge:job-context' && reply.token === request.handoff && reply.context?.jobId === request.id) finish(reply.context);
      };
      timer = setTimeout(() => finish(null), 5000);
      try {
        window.opener.postMessage({ type: 'interviewSurge:request-job-context', token: request.handoff, jobId: request.id }, jobTabOrigin(), [channel.port2]);
      } catch (_) { finish(null); }
    });
  }

  function applyJobTabContext(request, context) {
    if (!context || context.jobId !== request.id || !knownUser(context.userId) || !knownUser(context.viewingAs)) return false;
    if (context.viewingAs === 'admin' && context.userId !== 'admin') return false;
    const data = context.data;
    if (!data || !data.assign) return false;
    const job = findApplication(request.id);
    if (job?.clientId !== context.clientId) return false;
    if (!job || !isClientApproved(job) ||
        (context.viewingAs !== 'admin' && !data.assign[job.clientId]?.includes(context.viewingAs))) return false;
    // A parent tab never supplies approval; only local Ops data can be handed off.
    const local = context.localClaim;
    if (job.status === 'unclaimed' && local && local.company === job.company && local.title === job.title &&
        knownUser(local.claim?.claimed_by) && Number.isFinite(local.claim.claimed_at) && local.claim.claimed_at > 0 &&
        local.claim.claimed_by_name === userDirectory[local.claim.claimed_by].name) {
      setClaimRecord(job, userDirectory[local.claim.claimed_by], local.claim.claimed_at, true);
      job.status = 'in_progress';
      if (Object.prototype.hasOwnProperty.call(STATE_META, local.status) && local.status !== 'unclaimed') job.status = local.status;
      job.reason = typeof local.reason === 'string' ? local.reason : '';
      if (FINAL.includes(job.status) && Number.isFinite(local.doneAt)) job.doneAt = local.doneAt;
      persistDemoClaim(job);
    }
    if (job.status === 'unclaimed') return false;
    // Install custom progress labels before rendering hydrated applications.
    for (const item of data.customStatuses || []) {
      if (item?.key?.startsWith('custom:') && typeof item.label === 'string') STATE_META[item.key] = [item.label, ''];
    }
    for (const key of jobTabStateKeys) if (Object.prototype.hasOwnProperty.call(data, key)) state[key] = data[key];
    hydrateOriginalPostLinks();
    state.opsJobFeedback = normalizeOpsJobFeedback(state.opsJobFeedback);
    persistOpsJobFeedback();
    authenticatedSession = makeDemoSession(context.userId);
    sessionWrite(DEMO_SESSION_KEY, context.userId);
    state.viewingAs = context.viewingAs;
    state.jobId = request.id;
    // Structured cloning removes Object.freeze; restore canonical claim records.
    for (const app of state.applications) {
      if (!app.claimRecord || !knownUser(app.claimRecord.claimed_by)) continue;
      setClaimRecord(app, userDirectory[app.claimRecord.claimed_by], app.claimRecord.claimed_at, !!app.claimedInDemoSession);
      persistDemoClaim(app);
    }
    return true;
  }

  function route() {
    closeOriginalPostEditor();
    closeJobFeedback();
    closeCustomCVs();
    closeRecruiterEmail();
    const h = location.hash;
    const requestedJob = parseJobHash(h);
    const job = requestedJob ? findApplication(requestedJob.id) : null;
    const jobOk = job && isClientApproved(job) && job.status !== 'unclaimed' && visibleClients().some((c) => c.id === job.clientId);
    if (jobOk) state.jobId = job.id;
    const v = h.slice(1);
    state.view = jobOk ? 'job' : requestedJob ? 'queues' : ['queues', 'bank', 'notifications', 'reports', 'guide', 'settings'].includes(v) ? v : v === 'access' && isAuthenticatedAdmin() ? 'access' : 'overview';
    window.scrollTo(0, 0);
    if (!state.sidebarPinned && state.drawerOpen) state.drawerOpen = false;
    syncSidebar();
    render();
  }

  /** Switches to the queues view, forcing a re-render if the hash is already `#queues`. */
  function openQueues() {
    if (location.hash === '#queues') route();
    else location.hash = 'queues';
  }

  function exportCsv() {
    const header = 'Delegated,Company,Title,Location,Mode,Match,Status,Source,State,Client decision';
    const jobs = getFilteredJobs();
    const csvCell = value => {
      let text = String(value ?? '');
      if (/^[=+@\-\t\r]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    };
    const lines = jobs.map((app) => [
      dayToLabel(app.day), app.company, app.title, app.location, app.workMode,
      Number.isFinite(app.match) ? `${app.match}%` : 'Not assessed', STATE_META[app.status][0], app.source, app.status,
      currentClientApproval(app)?.source === 'demo_fixture' ? 'APPROVED (DEMO)' : currentClientApproval(app)?.status
    ].map(csvCell).join(','));
    const csv = [header, ...lines].join('\n');
    const blocked = () => showToast('Clipboard is blocked in this view');

    try {
      navigator.clipboard.writeText(csv).then(() => showToast(`Copied ${jobs.length} rows as CSV`), blocked);
    } catch (_) {
      blocked();
    }
  }

  const noData = (what) => showToast(`${what}. No database is connected yet, so this file or link is not available.`, true);


  /* ======================================================================
   * Editable status column (dropdown + custom text)
   * ==================================================================== */

  // Evidence-required progress changes use the attachment on the same job.
  const TABLE_STATUS_OPTIONS = [
    { st: 'in_progress', label: 'In progress' },
    { st: 'waiting_client', label: 'Awaiting client response' },
    { st: 'otp_pending', label: 'OTP / additional info pending' },
    { st: 'submitted', label: 'Successfully applied' },
    { st: 'tech_issue', label: 'Technical issue', evidence: true },
    { st: 'link_issue', label: 'Inaccessible link', evidence: true },
    { st: 'closed', reason: 'Job expired', label: 'Closed: Job expired', evidence: true },
    { st: 'closed', reason: 'Unable to apply', label: 'Closed: Unable to apply', evidence: true },
  ];
  const STATUS_MAX_LENGTH = 40;
  const statusUi = { id: null, items: [], hl: -1, typed: false };

  /** Table cell: an editable combobox for claimed, non-final rows; a plain badge otherwise. */
  function statusCell(app) {
    if (app.status === 'unclaimed' || FINAL.includes(app.status)) return statusBadge(app.status);
    const [label, tone] = STATE_META[app.status];
    return `<div class="sc" data-action="status-cell">
      <input class="sc-in ${tone}" type="text" maxlength="${STATUS_MAX_LENGTH}" value="${escapeHtml(label)}" data-status-id="${app.id}" autocomplete="off" spellcheck="false" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-controls="status-pop" aria-label="Progress for ${escapeHtml(app.company)}: choose or type your own" title="Choose progress or type your own, then press Enter">
      <button class="sc-btn" type="button" tabindex="-1" data-action="status-toggle" data-id="${app.id}" aria-label="Show status options">${icon('chev')}</button>
    </div>`;
  }

  function statusOptionsFor() {
    return TABLE_STATUS_OPTIONS.concat(state.customStatuses.map((c) => ({ st: c.key, label: c.label })));
  }

  function buildStatusItems(app, query) {
    const q = query.trim().toLowerCase();
    const items = statusOptionsFor().filter((o) => !q || o.label.toLowerCase().includes(q));
    const known = statusOptionsFor().some((o) => o.label.toLowerCase() === q)
      || Object.values(STATE_META).some((m) => m[0].toLowerCase() === q);
    if (q && !known) items.push({ create: true, label: query.trim().replace(/\s+/g, ' ') });
    return items;
  }

  function renderStatusPop() {
    const pop = $('status-pop');
    const app = findApplication(statusUi.id);
    if (!pop || !app) return;
    pop.innerHTML = statusUi.items.map((o, i) => {
      const selected = !o.create && o.st === app.status && (o.reason || '') === (app.reason || '');
      const note = o.evidence ? '<small>Needs evidence</small>' : '';
      const text = o.create ? `Use \u201c${escapeHtml(o.label)}\u201d` : escapeHtml(o.label);
      return `<div class="so${o.create ? ' new' : ''}${i === statusUi.hl ? ' hl' : ''}" id="so-${i}" role="option" data-action="status-pick" data-i="${i}" aria-selected="${selected}">${text}${note}</div>`;
    }).join('') || '<div class="so">No matches</div>';
  }

  function positionStatusPop(input) {
    const pop = $('status-pop');
    const r = input.getBoundingClientRect();
    pop.style.minWidth = `${Math.max(r.width, 230)}px`;
    pop.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - pop.offsetWidth - 8))}px`;
    const below = window.innerHeight - r.bottom;
    pop.style.top = below >= Math.min(pop.offsetHeight, 280) + 8 || below >= r.top ? `${r.bottom + 4}px` : `${r.top - pop.offsetHeight - 4}px`;
  }

  function openStatusPop(input, query = '') {
    const app = findApplication(input.dataset.statusId);
    if (!app) return;
    const switching = statusUi.id !== app.id;
    statusUi.id = app.id;
    statusUi.typed = query !== '';
    statusUi.items = buildStatusItems(app, query);
    if (switching || !query) statusUi.hl = -1;
    statusUi.hl = Math.min(statusUi.hl, statusUi.items.length - 1);
    const pop = $('status-pop');
    pop.hidden = false;
    renderStatusPop();
    positionStatusPop(input);
    input.setAttribute('aria-expanded', 'true');
  }

  function closeStatusPop() {
    const pop = $('status-pop');
    if (!pop || pop.hidden) { statusUi.id = null; return; }
    pop.hidden = true;
    const input = document.querySelector(`[data-status-id="${statusUi.id}"]`);
    if (input) { input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }
    statusUi.id = null;
    statusUi.hl = -1;
  }

  function highlightStatus(delta) {
    const n = statusUi.items.length;
    if (!n) return;
    statusUi.hl = (statusUi.hl + delta + n) % n;
    renderStatusPop();
    const el = $(`so-${statusUi.hl}`);
    if (el) el.scrollIntoView({ block: 'nearest' });
    const input = document.querySelector(`[data-status-id="${statusUi.id}"]`);
    if (input) input.setAttribute('aria-activedescendant', `so-${statusUi.hl}`);
  }

  /** Creates (or reuses) a custom status. Returns an option, or null if the text has no letters or digits. */
  function customStatusOption(text) {
    const slug = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
    if (!slug) return null;
    const key = `custom:${slug}`;
    if (!STATE_META[key]) {
      STATE_META[key] = [text, '']; // neutral tone, intermediate state: not final, no evidence needed
      state.customStatuses.push({ key, label: text });
    }
    return { st: key, label: STATE_META[key][0] };
  }

  function applyStatusOption(app, opt, navigate) {
    if (!app || !viewableApp(app.id) || !isClientApproved(app) || app.status === 'unclaimed' || FINAL.includes(app.status)) return false;
    let reason = opt.reason || '';
    if (opt.st === app.status && reason === (app.reason || '')) return false;
    if ((opt.evidence || NEEDS_EVIDENCE.includes(opt.st)) && !app.evidence.some(e => e.blob instanceof Blob)) {
      showToast(`${opt.label} needs evidence. Use Add file in the Evidence column, then select the progress again.`, true);
      return false;
    }
    if (opt.st === 'other') {
      if (!navigate) { showToast('Press Enter to describe the issue.', true); return false; }
      reason = (window.prompt('Describe the issue in one sentence', app.reason || '') || '').trim();
      if (!reason) return false;
    }
    app.status = opt.st;
    app.reason = reason;
    if (FINAL.includes(opt.st)) app.doneAt = Date.now();
    persistDemoClaim(app);
    log(app, `Status: ${opt.label}`);
    showToast(`${app.company} marked ${opt.label}`);
    render();
    return true;
  }

  /** Resolves typed text to an existing status or a new custom one, then applies it. */
  function applyStatusText(app, raw, navigate) {
    const text = raw.trim().replace(/\s+/g, ' ');
    if (!text) return false;
    const low = text.toLowerCase();
    let opt = low === 'other (describe)' ? { st: 'other', label: STATE_META.other[0], evidence: true } : statusOptionsFor().find((o) => o.label.toLowerCase() === low);
    if (!opt) {
      const built = Object.entries(STATE_META).find(([, m]) => m[0].toLowerCase() === low);
      if (built) {
        if (built[0] === 'unclaimed') { showToast('Use Claim to take a job. It cannot be set as a status.', true); return false; }
        opt = { st: built[0], label: built[1][0], evidence: NEEDS_EVIDENCE.includes(built[0]) };
      }
    }
    if (!opt) opt = customStatusOption(text);
    if (!opt) { showToast('Status needs at least one letter or number', true); return false; }
    return applyStatusOption(app, opt, navigate);
  }

  function pickStatusItem(i) {
    const app = findApplication(statusUi.id);
    const o = statusUi.items[i];
    if (!app || !o) return;
    const changed = o.create ? applyStatusText(app, o.label, true) : applyStatusOption(app, o, true);
    if (!changed) closeStatusPop();
  }

  function onStatusKeydown(event) {
    const input = event.target;
    const app = findApplication(input.dataset.statusId);
    const open = !$('status-pop').hidden && statusUi.id === app?.id;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) openStatusPop(input);
      highlightStatus(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (open && statusUi.hl >= 0) pickStatusItem(statusUi.hl);
      else if (!applyStatusText(app, input.value, true)) { input.value = STATE_META[app.status][0]; closeStatusPop(); }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      input.value = STATE_META[app.status][0];
      closeStatusPop();
      input.blur();
    }
  }

  function onStatusFocusOut(event) {
    const input = event.target;
    if (!input.dataset || input.dataset.statusId === undefined) return;
    const app = findApplication(input.dataset.statusId);
    closeStatusPop();
    if (!app || !input.isConnected) return;
    const text = input.value.trim();
    if (!text || text === STATE_META[app.status][0]) { input.value = STATE_META[app.status][0]; return; }
    // Leaving the field with new text saves it if all required evidence is attached.
    if (!applyStatusText(app, text, false) && input.isConnected) input.value = STATE_META[app.status][0];
  }

  // Saved local notes are distinct from incoming client feedback and never change job progress.
  let activeJobFeedback = null;

  function normalizeOpsJobFeedback(records) {
    if (!Array.isArray(records)) return [];
    return records.flatMap(record => {
      const app = record && findApplication(record.appId);
      if (!app || !isClientApproved(app) || app.clientId !== record.clientId ||
          app.company !== record.company || app.title !== record.title ||
          !knownUser(record.authorId) || typeof record.text !== 'string' ||
          !record.text.trim() || record.text.length > JOB_FEEDBACK_MAX ||
          !Number.isFinite(record.savedAt) || record.savedAt <= 0) return [];
      return [{appId: app.id, clientId: app.clientId, company: app.company, title: app.title,
        authorId: record.authorId, authorName: userDirectory[record.authorId].name,
        text: record.text, savedAt: record.savedAt}];
    });
  }

  function restoreOpsJobFeedback() {
    try { state.opsJobFeedback = normalizeOpsJobFeedback(JSON.parse(sessionRead(DEMO_JOB_FEEDBACK_KEY) || '[]')); }
    catch (_) { state.opsJobFeedback = []; }
  }

  function persistOpsJobFeedback() {
    return sessionWrite(DEMO_JOB_FEEDBACK_KEY, JSON.stringify(state.opsJobFeedback));
  }

  function renderSavedJobFeedback(app) {
    const notes = savedJobFeedback(app).slice().reverse();
    $('job-feedback-saved').innerHTML = notes.length ? `<div class="job-feedback-received"><h3>Saved Ops feedback</h3><span class="b">${notes.length} note${notes.length === 1 ? '' : 's'}</span></div>${notes.map(note => `<article class="job-feedback-message"><div class="job-feedback-message-header"><strong>${escapeHtml(note.authorName)} (Ops)</strong><small>${escapeHtml(new Date(note.savedAt).toLocaleString('en-US', {month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit'}))}</small></div><p>${escapeHtml(note.text)}</p></article>`).join('')}` : '';
  }

  function updateJobFeedbackComposer() {
    const text = $('job-feedback-text').value;
    $('job-feedback-count').textContent = Math.max(0, JOB_FEEDBACK_MAX - text.length).toLocaleString('en-US') + ' characters left';
    $('job-feedback-save').disabled = !text.trim() || text.length > JOB_FEEDBACK_MAX;
  }

  function saveJobFeedback() {
    const actor = authenticatedUser();
    const app = activeJobFeedback && actor.id === activeJobFeedback.actorId &&
      visibleApps().find(a => a.id === activeJobFeedback.appId && a.clientId === activeJobFeedback.clientId);
    const text = $('job-feedback-text').value.trim();
    if (!app || !$('job-feedback-dialog').open || !text || text.length > JOB_FEEDBACK_MAX) return false;
    state.opsJobFeedback.push({appId: app.id, clientId: app.clientId, company: app.company, title: app.title,
      authorId: actor.id, authorName: actor.name, text, savedAt: Date.now()});
    const stored = persistOpsJobFeedback();
    log(app, 'Saved Ops feedback');
    $('job-feedback-text').value = '';
    updateJobFeedbackComposer();
    renderSavedJobFeedback(app);
    render();
    $('job-feedback-save-status').textContent = stored ? 'Feedback saved' : 'Saved for this page only';
    return true;
  }

  // A flag opens received feedback and a separate local feedback composer.
  function openJobFeedback(app) {
    if (!app || !visibleApps().some((a) => a.id === app.id)) return;
    closeStatusPop();
    const client = findClient(app.clientId);
    activeJobFeedback = {appId: app.id, clientId: app.clientId, actorId: authenticatedUser().id};
    $('job-feedback-context').textContent = `${app.company} — ${app.title}`;
    $('job-feedback-description').textContent = `Feedback received from ${client.name} for this specific job.`;
    const items = jobFeedback(app);
    $('job-feedback-received').innerHTML = items.length
      ? `<div class="job-feedback-received"><h3>Received feedback</h3><span class="b warn">${items.length} message${items.length === 1 ? '' : 's'}</span></div>${items.map((f) => `<article class="job-feedback-message"><div class="job-feedback-message-header"><strong>${escapeHtml(client.name)}</strong><small>${escapeHtml(f.receivedAt || 'Date unavailable')}</small></div><p>${escapeHtml(f.text)}</p>${f.demo ? '<span class="job-feedback-demo-label">Demo feedback</span>' : ''}</article>`).join('')}`
      : `<div class="job-feedback-empty">${icon('flag')}<strong>No client feedback received</strong>There are no feedback messages for this job yet.</div>`;
    renderSavedJobFeedback(app);
    $('job-feedback-text').value = '';
    $('job-feedback-save-status').textContent = '';
    updateJobFeedbackComposer();
    if (!$('job-feedback-dialog').open) $('job-feedback-dialog').showModal();
    $('job-feedback-dialog').querySelector('.job-feedback-close').focus();
  }

  function closeJobFeedback() {
    activeJobFeedback = null;
    const dialog = $('job-feedback-dialog');
    if (dialog.open) dialog.close();
  }


  // Build a valid one-page PDF with only the data available in this offline demo.
  // The file is explicitly a placeholder, not an invented résumé.
  function buildDemoCVPdf(client, app) {
    const pdfText = (value) => String(value).normalize('NFKD').replace(/[^\x20-\x7e]/g, '-').replace(/([\\()])/g, '\\$1');
    const rows = [
      [21, 'F2', 'Custom CV - DEMO PREVIEW', 752],
      [15, 'F2', client.name, 713],
      [12, 'F1', 'Target job: ' + app.title, 679],
      [12, 'F1', 'Company: ' + app.company, 655],
      [12, 'F1', 'Location: ' + app.location + ' / ' + app.workMode, 631],
      [12, 'F1', 'Persona: ' + app.role, 607],
      [12, 'F1', Number.isFinite(app.match) && Number.isFinite(getBaseCvScore(app)) ? 'Base ATS: ' + getBaseCvScore(app) + ' | Tailored ATS: ' + app.match : 'ATS: Not assessed - genuine CV required', 583],
      [12, 'F1', 'Pipeline date: ' + dayToIso(app.day), 559],
      [12, 'F2', 'Resume content unavailable', 511],
      [11, 'F1', 'This demo contains only job and client metadata.', 487],
      [11, 'F1', 'The actual customised CV will be loaded from the CV database.', 469],
      [10, 'F1', 'Reference: job #' + app.id + ' | Not an application-ready resume', 48],
    ];
    const stream = rows.map(([size, font, line, y]) => `BT /${font} ${size} Tf 1 0 0 1 50 ${y} Tm (${pdfText(line)}) Tj ET`).join('\n') + '\n';
    const objects = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
      `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
    ];
    let pdf = '%PDF-1.4\n';
    const offsets = [0];
    objects.forEach((object, i) => {
      offsets.push(pdf.length);
      pdf += `${i + 1} 0 obj\n${object}\nendobj\n`;
    });
    const xref = pdf.length;
    pdf += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
    pdf += offsets.slice(1).map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('');
    pdf += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return pdf;
  }

  const cvDocuments = new Map();
  function demoCVDocument(client, app) {
    if (cvDocuments.has(app.id)) return cvDocuments.get(app.id);
    const slug = [client.name, app.company, app.title].join('-').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const filename = `${slug}-${app.id}-demo-cv.pdf`;
    const pdfUrl = 'data:application/pdf;base64,' + btoa(buildDemoCVPdf(client, app));
    const label = escapeHtml(`${client.name} — ${app.company} — ${app.title}`);
    // Each new tab is a standalone, offline preview with its own download link.
    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${label} | Custom CV (demo)</title><style>
      *{box-sizing:border-box}body{margin:0;background:#f7f7f7;color:#222;font:14px/1.55 Inter,system-ui,sans-serif}
      header{background:#fff;border-bottom:1px solid #e6e6e6;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px max(20px,calc((100vw - 820px)/2));flex-wrap:wrap}
      header strong{font-size:16px;font-weight:600}header small{display:block;color:#6b6b6b;font-size:11px}
      .download{display:inline-block;text-decoration:none;border-radius:7px;padding:9px 14px;background:#171717;color:#fff;font-size:12px;font-weight:500}
      main{max-width:820px;margin:24px auto;background:white;border:1px solid #e6e6e6;border-radius:10px;padding:32px;min-height:500px}
      h1{margin:0;font-size:24px;line-height:1.3}h2{font-size:14px;margin:24px 0 8px}p{margin:6px 0;color:#555}
      .demo{display:inline-flex;background:#fcf3de;color:#a36a22;border-radius:999px;padding:3px 9px;font-size:11px;font-weight:600;margin-bottom:15px}
      dl{margin:22px 0;display:grid;grid-template-columns:130px 1fr;gap:10px 14px;border-top:1px solid #e6e6e6;padding-top:18px}
      dt{color:#6b6b6b}dd{margin:0;font-weight:500;overflow-wrap:anywhere}.notice{border:1px solid #e6e6e6;background:#fafafa;border-radius:8px;padding:14px}
      @media(max-width:600px){main{margin:12px;padding:20px}dl{grid-template-columns:1fr;gap:4px}dd{margin-bottom:12px}}
      <\/style><\/head><body><header><div><strong>interviewSurge</strong><small>Custom CV library</small></div><a class="download" href="${pdfUrl}" download="${escapeHtml(filename)}">Download demo PDF ↓</a></header>
      <main><span class="demo">Demo CV preview</span><h1>${escapeHtml(client.name)}</h1><p>${escapeHtml(app.title)} · ${escapeHtml(app.company)}</p>
      <dl><dt>Target job</dt><dd>${escapeHtml(app.title)}</dd><dt>Company</dt><dd>${escapeHtml(app.company)}</dd><dt>Location</dt><dd>${escapeHtml(app.location)} · ${escapeHtml(app.workMode)}</dd><dt>Persona</dt><dd>${escapeHtml(app.role)}</dd><dt>ATS score</dt><dd>${Number.isFinite(app.match) && Number.isFinite(getBaseCvScore(app)) ? `${getBaseCvScore(app)} → ${app.match}` : 'Not assessed — genuine CV required'}</dd><dt>Pipeline date</dt><dd>${dayToIso(app.day)}</dd></dl>
      <div class="notice"><h2 style="margin:0 0 6px">Résumé content unavailable</h2><p>This demo document contains only existing job and client information. The actual custom CV will appear when the CV database is connected.</p><p>Not an application-ready résumé.</p></div></main><\/body><\/html>`;
    const previewUrl = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
    const document = { app, filename, pdfUrl, previewUrl };
    cvDocuments.set(app.id, document);
    return document;
  }

  function closeCustomCVs() {
    const dialog = $('custom-cv-dialog');
    if (dialog.open) dialog.close();
  }

  function openCustomCVs(clientId, personaIndex) {
    const client = visibleClients().find((c) => c.id === clientId);
    if (!client || !Number.isInteger(personaIndex) || !client.roles[personaIndex]) return;
    const role = client.roles[personaIndex];
    const jobs = customCVJobs(clientId, role);
    const documents = jobs.map((app) => demoCVDocument(client, app));
    $('custom-cv-title').textContent = `Custom CVs (${jobs.length})`;
    $('custom-cv-context').textContent = `${client.name} · ${role}`;
    $('custom-cv-list').innerHTML = documents.length ? documents.map(({ app, filename, pdfUrl, previewUrl }) => `<div class="cv-library-doc"><div><strong>${escapeHtml(app.company)} — ${escapeHtml(app.title)}</strong><small>Demo CV · ${escapeHtml(dayToLabel(app.day))}</small></div><div class="cv-library-doc-actions"><a class="btn" href="${previewUrl}" target="_blank" rel="noopener">Open ${icon('ext')}</a><a class="btn" href="${pdfUrl}" download="${escapeHtml(filename)}">Download PDF</a></div></div>`).join('') : '<p class="mt">No custom CVs are available for this persona.</p>';
    // Synchronous calls keep the opens tied to this click. Browser popup limits may
    // still block extra tabs; the list always offers individually activated links.
    let opened = 0;
    for (const doc of documents) {
      try {
        const preview = window.open(doc.previewUrl, '_blank');
        if (preview) { preview.opener = null; opened += 1; }
      } catch (_) { /* Fall back to the individual Open link. */ }
    }
    $('custom-cv-message').textContent = documents.length
      ? opened === documents.length
        ? `Opened ${opened} separate CV preview tab${opened === 1 ? '' : 's'}. You can also open or download each CV below.`
        : `Opened ${opened} of ${documents.length} CV tabs. Your browser may have blocked additional tabs; use Open beside each CV, or download its PDF directly.`
      : 'No custom CVs are available.';
    $('custom-cv-dialog').showModal();
  }


  // Direct CV links reuse the exact same document as Client Info > CV library.
  // Keep the existing claim-to-unlock rule for Tracker actions.
  function renderCustomCVControls(app, detail = false) {
    const company = escapeHtml(app.company);
    if (app.status === 'unclaimed') return '<span class="tracker-cv-controls"><button class="ib" type="button" disabled title="Claim to unlock" aria-label="Claim to unlock custom CV">'+icon('eye')+'</button><button class="ib" type="button" disabled title="Claim to unlock" aria-label="Claim to download custom CV">'+icon('download')+'</button></span>';
    const doc = demoCVDocument(findClient(app.clientId), app);
    return `<span class="tracker-cv-controls"><a class="tracker-doc-link ${detail ? 'btn' : 'ib'}" data-doc-link href="${doc.previewUrl}" target="_blank" rel="noopener" title="View custom CV (demo)" aria-label="View custom CV for ${company}">${icon('eye')}${detail ? 'Open custom CV' : ''}</a><a class="tracker-doc-link ${detail ? 'btn' : 'ib'}" data-doc-link href="${doc.pdfUrl}" download="${escapeHtml(doc.filename)}" title="Download custom CV PDF (demo)" aria-label="Download custom CV for ${company}">${icon('download')}${detail ? 'Download PDF' : ''}</a></span>`;
  }

  // Uploaded evidence has real file bytes, not just a filename. Seeded records
  // lack file bytes and are never represented as genuine proof.
  const EVIDENCE_TYPES = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', bmp: 'image/bmp', avif: 'image/avif' };
  const EVIDENCE_LIMIT = 25 * 1024 * 1024;
  let evidenceTarget = null;
  let evidenceDbPromise;
  let evidenceSerial = 0;
  const evidenceUrls = new WeakMap();
  const viewableApp = (id) => visibleApps().find((app) => app.id === Number(id));
  const fileSize = (size) => size < 1024 * 1024 ? `${Math.max(1, Math.round(size/1024))} KB` : `${(size/(1024*1024)).toFixed(1)} MB`;

  function evidenceDocumentUrl(record) {
    if (!evidenceUrls.has(record.blob)) evidenceUrls.set(record.blob, URL.createObjectURL(record.blob));
    return evidenceUrls.get(record.blob);
  }

  function renderEvidenceFiles(app, detail = false) {
    if (app.status === 'unclaimed') return '<span class="queue-field-missing" title="Claim to attach or view evidence">—</span>';
    const items = app.evidence.map((e) => {
      const name = escapeHtml(e.name);
      if (!(e.blob instanceof Blob)) return `<div class="evidence-unavailable" title="Only the filename was present in the original demo. Attach the real file."><strong>${name}</strong>File unavailable</div>`;
      const url = evidenceDocumentUrl(e);
      return `<div><div class="evidence-file-line"><a class="tracker-doc-link evidence-filename" data-doc-link href="${url}" target="_blank" rel="noopener" title="Open ${name}" aria-label="Open evidence file ${name}">${icon('file')}<span>${name}</span></a><a class="tracker-doc-link ib" data-doc-link href="${url}" download="${name}" title="Download ${name}" aria-label="Download evidence file ${name}">${icon('download')}</a></div>${detail ? `<div class="evidence-file-meta">${escapeHtml(e.t)} · ${escapeHtml(e.by)} · ${fileSize(e.blob.size)}</div>` : ''}</div>`;
    }).join('');
    return `<div class="${detail ? 'evidence-detail' : ''}"><div class="evidence-file-list">${items || '<span class="queue-field-missing">No evidence</span>'}<button type="button" class="tracker-evidence-upload" data-action="attach-evidence" data-id="${app.id}" aria-label="Attach evidence for ${escapeHtml(app.company)}">${icon('upload')}Add file</button></div></div>`;
  }

  function evidenceDB() {
    if (!evidenceDbPromise) evidenceDbPromise = new Promise((resolve, reject) => {
      try {
        const req = indexedDB.open(DEMO_APPROVAL_MODE ? 'InterviewSurgeOpsEvidenceFilesV1' : 'InterviewSurgeOpsClientFeedEvidenceFilesV1', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('files', { keyPath: 'key' });
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
        req.onblocked = () => reject(new Error('Local storage blocked'));
      } catch (error) { reject(error); }
    });
    return evidenceDbPromise;
  }

  async function persistEvidence(record) {
    const db = await evidenceDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('files','readwrite');
      tx.objectStore('files').put(record);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  async function restoreEvidence() {
    try {
      const db = await evidenceDB();
      const records = await new Promise((resolve, reject) => {
        const req = db.transaction('files','readonly').objectStore('files').getAll();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      let changed = false;
      for (const record of records) {
        const app = findApplication(record.appId);
        if (!app || app.clientId !== record.clientId || app.company !== record.company || app.title !== record.title || !(record.blob instanceof Blob) || app.evidence.some(e => e.key === record.key)) continue;
        app.evidence = app.evidence.filter(e => e.blob instanceof Blob);
        app.evidence.push(record);
        changed = true;
      }
      if (changed && (state.view === 'queues' || state.view === 'job')) render();
    } catch (_) { /* In restricted origins, attachments still work for the current session. */ }
  }

  function makeEvidenceRecord(app, file) {
    const extension = file.name.split('.').pop().toLowerCase();
    const type = EVIDENCE_TYPES[extension];
    if (!type || !file.size || file.size > EVIDENCE_LIMIT || (file.type && file.type !== type && !(extension === 'jpg' && file.type === 'image/jpeg'))) {
      showToast('Choose a supported, non-empty PDF or image up to 25 MB.', true);
      return null;
    }
    const key = `${app.clientId}/${app.id}/${Date.now()}/${++evidenceSerial}/${Math.random().toString(36).slice(2)}`;
    return {key, appId: app.id, clientId: app.clientId, company: app.company, title: app.title, name: file.name, t: stamp(), by: roleName(), blob: new Blob([file], {type})};
  }

  function attachEvidence(app, record) {
    // Replace unavailable seeded metadata with the actual uploaded attachment.
    app.evidence = app.evidence.filter(e => e.blob instanceof Blob);
    app.evidence.push(record);
    persistEvidence(record).catch(() => showToast('Evidence is available in this session, but browser storage is unavailable. Keep your original file.', true));
  }

  function chooseEvidence(app) {
    if (!app || app.status === 'unclaimed') return showToast('Claim this job before adding evidence.', true);
    const input = $('tracker-evidence-input');
    evidenceTarget = app.id;
    input.value = '';
    input.click();
  }

  function receiveEvidence(input) {
    const app = viewableApp(evidenceTarget);
    const files = Array.from(input.files || []);
    input.value = '';
    evidenceTarget = null;
    if (!app || app.status === 'unclaimed' || !files.length) return;
    let added = 0;
    for (const file of files) {
      const record = makeEvidenceRecord(app, file);
      if (!record) continue;
      attachEvidence(app, record);
      log(app, `Evidence attached: ${record.name}`);
      added += 1;
    }
    if (added) {
      showToast(`Attached ${added} evidence file${added === 1 ? '' : 's'} for ${app.company}`);
      render();
    }
  }


  // The Original post action and the email resolve the same job-specific URL.
  // Missing demo URLs are supplied by the user; no job URL is guessed.
  let originalPostEdit = null;

  function validOriginalPostUrl(value) {
    if (typeof value !== 'string') return '';
    const url = value.trim();
    if (!url || /\s/.test(url)) return '';
    try {
      const parsed = new URL(url);
      return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && parsed.hostname && !parsed.username && !parsed.password ? url : '';
    } catch (_) { return ''; }
  }

  function readOriginalPostLinks() {
    const parse = value => {
      try { const records = JSON.parse(value || '{}'); return records && typeof records === 'object' && !Array.isArray(records) ? records : {}; }
      catch (_) { return {}; }
    };
    const session = parse(sessionRead(DEMO_ORIGINAL_POST_KEY));
    try { return {...session, ...parse(window.localStorage.getItem(DEMO_ORIGINAL_POST_KEY))}; }
    catch (_) { return session; }
  }

  function originalPostUrlFor(app) {
    if (!app) return '';
    const record = readOriginalPostLinks()[String(app.id)];
    const saved = record && record.clientId === app.clientId && record.company === app.company && record.title === app.title
      ? validOriginalPostUrl(record.url) : '';
    return saved || [app.originalPostUrl, app.jobUrl, app.postingUrl].map(validOriginalPostUrl).find(Boolean) || '';
  }

  function rememberOriginalPostUrl(app, url) {
    app.originalPostUrl = url;
    const records = readOriginalPostLinks();
    records[String(app.id)] = {clientId: app.clientId, company: app.company, title: app.title, url};
    const data = JSON.stringify(records);
    const inSession = sessionWrite(DEMO_ORIGINAL_POST_KEY, data);
    try { window.localStorage.setItem(DEMO_ORIGINAL_POST_KEY, data); return true; }
    catch (_) { return inSession; }
  }

  function hydrateOriginalPostLinks() {
    for (const app of state.applications) {
      const url = originalPostUrlFor(app);
      if (url) app.originalPostUrl = url;
    }
  }

  function updateOriginalPostEditor() {
    const input = $('original-post-url'), url = validOriginalPostUrl(input.value);
    $('original-post-save').disabled = !url;
    input.setAttribute('aria-invalid', input.value.trim() && !url ? 'true' : 'false');
    $('original-post-error').textContent = input.value.trim() && !url ? 'Enter a valid full http or https job posting URL.' : '';
    return url;
  }

  function openOriginalPostEditor(app) {
    if (!app || !viewableApp(app.id) || app.status === 'unclaimed') return false;
    originalPostEdit = {appId: app.id, clientId: app.clientId, actorId: authenticatedUser().id};
    $('original-post-context').textContent = app.company + ' — ' + app.title;
    $('original-post-url').value = originalPostUrlFor(app);
    updateOriginalPostEditor();
    if (!$('original-post-dialog').open) $('original-post-dialog').showModal();
    $('original-post-url').focus();
    return true;
  }

  function closeOriginalPostEditor() {
    originalPostEdit = null;
    const dialog = $('original-post-dialog');
    if (dialog.open) dialog.close();
  }

  function saveOriginalPostEditor() {
    const editing = originalPostEdit;
    const app = editing && editing.actorId === authenticatedUser().id && viewableApp(editing.appId);
    const url = updateOriginalPostEditor();
    if (!app || app.clientId !== editing.clientId || app.status === 'unclaimed' || !url || !$('original-post-dialog').open) return false;
    const saved = rememberOriginalPostUrl(app, url);
    log(app, 'Saved original job posting link');
    closeOriginalPostEditor();
    // Preserve the existing email body edits, replacing only the job-posting line.
    if (recruiterEmailAppId === app.id && $('recruiter-email-dialog').open) {
      syncRecruiterOriginalPost(app, true);
      $('recruiter-email-status').textContent = saved ? 'Original job link added to email.' : 'Original job link added for this page only.';
    } else {
      render();
      showToast(saved ? 'Original post link saved. Click View post to open it.' : 'Original post link saved for this page only.');
    }
    return true;
  }

  function openOriginalPost(id) {
    const app = viewableApp(id);
    if (!app || app.status === 'unclaimed') return false;
    const url = originalPostUrlFor(app);
    if (!url) return openOriginalPostEditor(app);
    // Open the exact URL with no opener relationship to the external site.
    window.open(url, '_blank', 'noopener,noreferrer');
    return true;
  }

  function withOriginalPost(body, app) {
    const url = originalPostUrlFor(app);
    const text = String(body ?? '').replace(/^[ \t]*Job posting:[^\r\n]*(?:\r?\n)?/gmi, '').trimEnd();
    return url ? text + (text ? '\n\n' : '') + 'Job posting: ' + url : text;
  }

  function syncRecruiterOriginalPost(app, updateBody = false) {
    $('recruiter-original-post-missing').hidden = !!originalPostUrlFor(app);
    if (updateBody) {
      const body = $('recruiter-email-body');
      body.value = withOriginalPost(body.value, app);
      updateRecruiterEmail();
    }
  }

  // Email compose state is scoped to the currently selected job.
  let recruiterEmailAppId = null;
  // Compose the role-specific outreach template from the selected job and client.
  // Unknown recruiter names, experience details and posting URLs must not be invented.
  function recruiterEmailDraft(app) {
    const client = findClient(app.clientId);
    const edited = state.preview[app.id];
    const answer = label => {
      const row = (state.qa[client.id] || []).find(([question]) => questionKey(question) === questionKey(label));
      const value = row && hasQAAnswer(row[1]) ? String(row[1]).trim() : '';
      return /^(?:n\/?a|none|unknown|not available|not provided|not applicable|pending)$/i.test(value) ? '' : value;
    };
    const years = answer('Total years of relevant experience');
    const employer = answer('Current / most recent company');
    const recentTitle = answer('Current / most recent job title');
    const highlights = [];
    if (/^\d+(?:\.\d+)?\+?$/.test(years)) highlights.push(`I have ${years} ${years === '1' ? 'year' : 'years'} of relevant experience.`);
    else if (/^(?:(?:more than|over|approximately|about)\s+)?\d+(?:\.\d+)?\+?\s*(?:years?|yrs?\.?)$/i.test(years)) highlights.push(`I have ${years.replace(/\.$/, '')} of relevant experience.`);
    if (recentTitle && employer) highlights.push(`My recent experience includes working as ${recentTitle} at ${employer}.`);
    else if (recentTitle) highlights.push(`My background includes experience as ${recentTitle}.`);
    else if (employer) highlights.push(`My professional experience includes work at ${employer}.`);
    const background = highlights.length
      ? `${highlights.join(' ')} I would welcome the opportunity to discuss how my experience aligns with the role's requirements.`
      : 'I would welcome the opportunity to discuss how my background and skills align with the requirements and how I could contribute to your team.';
    const recruiterName = typeof app.recruiterName === 'string' ? app.recruiterName.trim() : '';
    const greeting = recruiterName ? `Hi ${recruiterName},` : 'Hi there,';
    const body = [
      greeting,
      `I’m reaching out regarding the ${app.title} role at ${app.company}. ${background}`,
      'Could you forward this message to the recruiter responsible for this role, or point me to whoever owns this req? I would appreciate the help.',
      "I've attached my CV for this role.",
      `Best regards,\n${client.name}`,
    ].join('\n\n');
    return {
      to: app.recruiterEmail,
      subject: edited?.subject ?? `${app.title} role at ${app.company}`,
      body: withOriginalPost(edited?.body ?? body, app),
    };
  }


  // Build a multipart MIME email, embedding the exact job's PDF bytes.
  // X-Unsent marks the message as a draft for compatible email applications.
  const utf8Base64 = (value) => {
    const bytes = new TextEncoder().encode(value);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(binary);
  };
  const mimeBase64Lines = (value) => (value.match(/.{1,76}/g) || []).join('\r\n');
  function mimeSubject(value) {
    // Fold encoded words at Unicode code point boundaries; prevent header injection.
    const words = [];
    let part = '';
    for (const ch of String(value).replace(/[\r\n]/g, ' ')) {
      if (new TextEncoder().encode(part + ch).length > 42) {
        words.push('=?UTF-8?B?' + utf8Base64(part) + '?=');
        part = '';
      }
      part += ch;
    }
    if (part) words.push('=?UTF-8?B?' + utf8Base64(part) + '?=');
    return words.join('\r\n ');
  }

  function buildRecruiterEmailWithAttachment(draft, doc) {
    const expectedPrefix = 'data:application/pdf;base64,';
    if (!doc.pdfUrl.startsWith(expectedPrefix)) throw new Error('CV PDF is unavailable');
    const pdf = doc.pdfUrl.slice(expectedPrefix.length).replace(/\s/g, '');
    const filename = doc.filename.replace(/[^a-zA-Z0-9._-]/g, '-');
    const boundary = 'InterviewSurge_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2);
    return [
      'X-Unsent: 1',
      'To: ' + String(draft.to).replace(/[\r\n]/g, ''),
      'Subject: ' + mimeSubject(draft.subject),
      'MIME-Version: 1.0',
      'Content-Type: multipart/mixed;',
      ' boundary="' + boundary + '"',
      '',
      '--' + boundary,
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      mimeBase64Lines(utf8Base64(draft.body)),
      '',
      '--' + boundary,
      'Content-Type: application/pdf;',
      ' name="' + filename + '"',
      'Content-Transfer-Encoding: base64',
      'Content-Disposition: attachment;',
      ' filename="' + filename + '"',
      '',
      mimeBase64Lines(pdf),
      '',
      '--' + boundary + '--',
      ''
    ].join('\r\n');
  }

  function refreshAttachedDraft(app, draft, doc = demoCVDocument(findClient(app.clientId), app)) {
    const filename = doc.filename;
    const pdfContent = doc.pdfUrl.split(',')[1];
    const bytes = Math.floor(pdfContent.length * 3 / 4) - (pdfContent.endsWith('==') ? 2 : pdfContent.endsWith('=') ? 1 : 0);
    $('recruiter-email-filename').textContent = filename;
    $('recruiter-email-attachment-info').textContent = 'Attached to email draft · PDF · ' + fileSize(bytes);
    const email = buildRecruiterEmailWithAttachment(draft, doc);
    const link = $('recruiter-email-draft');
    link.href = 'data:message/rfc822;base64,' + utf8Base64(email);
    link.download = filename.replace(/-demo-cv\.pdf$/i, '-recruiter-email.eml');
  }


  // Real attached Gmail drafts use authorized Gmail API calls, not a compose
  // URL (which cannot convey the attachment). OAuth credentials stay in memory.
  const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.compose';
  const GMAIL_DRAFTS_URL = 'https://mail.google.com/mail/#drafts';
  const gmailConnection = { token: '', expires: 0, clientId: '', loading: null, busy: false, generation: 0 };
  const gmailCreatedDrafts = new Map();
  function gmailConnected() { return !!gmailConnection.token && Date.now() < gmailConnection.expires; }

  function resetGmailConnection() {
    gmailConnection.token = '';
    gmailConnection.expires = 0;
    gmailConnection.generation++;
    gmailCreatedDrafts.clear();
  }

  function gmailConnectionUI() {
    const connected = gmailConnected();
    $('recruiter-gmail-connection-note').textContent = connected
      ? 'Gmail connected. Open in Gmail to create a draft with the CV attached. Nothing is sent automatically.'
      : 'Connect Gmail to open the email with the CV already attached. No message will be sent automatically.';
    $('recruiter-email-gmail').disabled = gmailConnection.busy;
    if (connected) $('recruiter-gmail-connection').hidden = true;
  }

  function gmailOriginSupported() {
    return location.protocol === 'https:' ||
      (location.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname));
  }

  function loadGoogleIdentity() {
    if (window.google?.accounts?.oauth2) return Promise.resolve();
    if (gmailConnection.loading) return gmailConnection.loading;
    gmailConnection.loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.onload = () => window.google?.accounts?.oauth2 ? resolve() : reject(new Error('Google sign-in is unavailable.'));
      script.onerror = () => { script.remove(); reject(new Error('Google sign-in could not load. Check the network.')); };
      document.head.appendChild(script);
    }).catch(error => { gmailConnection.loading = null; throw error; });
    return gmailConnection.loading;
  }

  async function showGmailConnection() {
    $('recruiter-gmail-connection').hidden = false;
    $('recruiter-gmail-client-id').value = gmailConnection.clientId;
    $('recruiter-gmail-authorize').disabled = true;
    const status = $('recruiter-gmail-setup-status');
    if (!gmailOriginSupported()) {
      status.textContent = 'Serve this HTML from HTTPS or localhost and authorize that exact origin in your Google Cloud project. Google OAuth does not support this file origin.';
      return;
    }
    status.textContent = 'Loading Google authorization…';
    try {
      await loadGoogleIdentity();
      $('recruiter-gmail-authorize').disabled = false;
      status.textContent = 'Enter the OAuth web client ID, then connect the Gmail account you intend to use.';
    } catch (error) { status.textContent = error.message; }
  }

  function authorizeRecruiterGmail() {
    const status = $('recruiter-gmail-setup-status');
    const clientId = $('recruiter-gmail-client-id').value.trim();
    if (!/^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(clientId)) {
      status.textContent = 'Enter a valid Google OAuth web client ID (not a password or client secret).';
      return;
    }
    if (!gmailOriginSupported() || !window.google?.accounts?.oauth2) {
      status.textContent = 'Google authorization is not ready. Check your origin and connection.';
      return;
    }
    resetGmailConnection();
    gmailConnection.clientId = clientId;
    const generation = gmailConnection.generation;
    $('recruiter-gmail-authorize').disabled = true;
    status.textContent = 'Choose and authorize your Gmail account in the Google window.';
    try {
      const tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: GMAIL_SCOPE,
        include_granted_scopes: false,
        callback: (response) => {
          if (generation !== gmailConnection.generation) return;
          $('recruiter-gmail-authorize').disabled = false;
          if (response?.error || !response?.access_token || !window.google.accounts.oauth2.hasGrantedAllScopes(response, GMAIL_SCOPE)) {
            status.textContent = 'Gmail was not authorized for draft creation. Try again if you want to connect.';
            return;
          }
          gmailConnection.token = response.access_token;
          gmailConnection.expires = Date.now() + Math.max(0, Number(response.expires_in || 3600) - 30) * 1000;
          gmailConnectionUI();
          $('recruiter-email-status').textContent = 'Gmail connected. Click Open in Gmail to create the attached draft.';
        },
        error_callback: () => {
          if (generation !== gmailConnection.generation) return;
          $('recruiter-gmail-authorize').disabled = false;
          status.textContent = 'The authorization window was closed or blocked. Try again.';
        },
      });
      tokenClient.requestAccessToken({ prompt: 'select_account consent' });
    } catch (_) {
      $('recruiter-gmail-authorize').disabled = false;
      status.textContent = 'Unable to start Gmail authorization. Verify the OAuth client ID and allowed origin.';
    }
  }

  function gmailRawMime(draft, doc) {
    return utf8Base64(buildRecruiterEmailWithAttachment(draft, doc)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  async function createAttachedGmailDraft(draft, doc, accessToken) {
    const result = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/drafts', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: { raw: gmailRawMime(draft, doc) } }),
    });
    if (!result.ok) {
      const err = new Error('Gmail draft creation failed (HTTP ' + result.status + ').');
      err.status = result.status;
      throw err;
    }
    const created = await result.json();
    if (!created.id) throw new Error('Gmail did not confirm creation of the draft.');
    return created;
  }

  async function openAttachedGmail() {
    const app = recruiterEmailAppId === null ? null : findApplication(recruiterEmailAppId);
    if (!app || !canOpsOutreach(app)) return showToast('Recruiter outreach is unavailable for this job.', true);
    if (gmailConnection.busy) return;
    if (!gmailConnected()) { resetGmailConnection(); gmailConnectionUI(); return showGmailConnection(); }
    updateRecruiterEmail();
    const draft = recruiterEmailDraft(app);
    const doc = demoCVDocument(findClient(app.clientId), app);
    const signature = JSON.stringify([draft.to, draft.subject, draft.body, doc.filename, doc.pdfUrl]);
    const existing = gmailCreatedDrafts.get(app.id);
    if (existing?.signature === signature) {
      $('recruiter-gmail-drafts-link').hidden = false;
      $('recruiter-email-status').textContent = 'This attached draft was already created. Open Gmail Drafts rather than creating a duplicate.';
      window.open(GMAIL_DRAFTS_URL, '_blank', 'noopener,noreferrer');
      return;
    }
    // User initiated the action, so reserve a tab before the async API request.
    let gmailTab = null;
    try { gmailTab = window.open('about:blank', '_blank'); if (gmailTab) gmailTab.opener = null; } catch (_) {}
    const generation = gmailConnection.generation;
    const token = gmailConnection.token;
    gmailConnection.busy = true;
    gmailConnectionUI();
    $('recruiter-email-status').textContent = 'Creating a Gmail draft with the PDF attached…';
    try {
      const created = await createAttachedGmailDraft(draft, doc, token);
      if (generation === gmailConnection.generation) gmailCreatedDrafts.set(app.id, { signature, id: created.id });
      if (recruiterEmailAppId === app.id) {
        $('recruiter-gmail-drafts-link').hidden = false;
        $('recruiter-email-status').textContent = 'Gmail draft created with the CV attached. Review the newest draft in the authorized Gmail account. Nothing was sent.';
      } else showToast('The recruiter email was saved as an attached Gmail draft.');
      if (gmailTab && !gmailTab.closed) gmailTab.location.href = GMAIL_DRAFTS_URL;
    } catch (error) {
      if (gmailTab && !gmailTab.closed) gmailTab.close();
      if (error.status === 401 && generation === gmailConnection.generation) resetGmailConnection();
      const message = error.status === 401 ? 'Gmail authorization expired. Reconnect Gmail and try again.' :
        error.status === 403 ? 'Gmail denied access. Check that the Gmail API is enabled and draft permission was granted.' :
        'Unable to create the attached Gmail draft. Check your connection and Gmail configuration.';
      if (recruiterEmailAppId === app.id) $('recruiter-email-status').textContent = message;
      else showToast(message, true);
    } finally {
      gmailConnection.busy = false;
      gmailConnectionUI();
    }
  }

  function openRecruiterEmail(app) {
    if (!canOpsOutreach(app)) return showToast('Recruiter outreach is unavailable for this job.', true);
    const dialog = $('recruiter-email-dialog');
    const draft = recruiterEmailDraft(app);
    const doc = demoCVDocument(findClient(app.clientId), app);
    recruiterEmailAppId = app.id;
    $('recruiter-email-to').textContent = draft.to;
    $('recruiter-email-subject').value = draft.subject;
    $('recruiter-email-body').value = draft.body;
    syncRecruiterOriginalPost(app);
    $('recruiter-email-download').href = doc.pdfUrl;
    $('recruiter-email-download').download = doc.filename;
    refreshAttachedDraft(app, draft, doc);
    $('recruiter-gmail-connection').hidden = true;
    $('recruiter-gmail-drafts-link').hidden = !gmailCreatedDrafts.has(app.id);
    gmailConnectionUI();
    $('recruiter-email-status').textContent = '';
    $('recruiter-email-demo-note').textContent = draft.to.endsWith('.example')
      ? 'Demo only: the recruiter address is a placeholder and the PDF is a sample, not a real résumé.'
      : 'The downloaded CV is a demo PDF until the actual résumé database is connected.';
    dialog.showModal();
    dialog.querySelector('.recruiter-email-close').focus();
  }

  function updateRecruiterEmail() {
    const app = findApplication(recruiterEmailAppId);
    if (recruiterEmailAppId === null || !canOpsOutreach(app)) return;
    state.preview[app.id] = {
      subject: $('recruiter-email-subject').value,
      body: $('recruiter-email-body').value,
    };
    const draft = recruiterEmailDraft(app);
    syncRecruiterOriginalPost(app);
    refreshAttachedDraft(app, draft);
    $('recruiter-email-status').textContent = '';
  }

  function closeRecruiterEmail(refresh = false) {
    const dialog = $('recruiter-email-dialog');
    if (!dialog.open) return;
    updateRecruiterEmail();
    dialog.close();
    recruiterEmailAppId = null;
    $('recruiter-email-download').removeAttribute('href');
    $('recruiter-email-draft').removeAttribute('href');
    if (refresh && state.view === 'job') {
      render();
      document.querySelector('[data-action="preview-draft"]')?.focus();
    }
  }

  async function copyRecruiterEmail() {
    const app = recruiterEmailAppId === null ? null : findApplication(recruiterEmailAppId);
    if (!app || !canOpsOutreach(app)) return;
    updateRecruiterEmail();
    const draft = recruiterEmailDraft(app);
    const text = `To: ${draft.to}\nSubject: ${draft.subject}\n\n${draft.body}`;
    const status = $('recruiter-email-status');
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(text);
      status.textContent = 'Email copied.';
    } catch (_) {
      // Native file/browser previews sometimes deny the async clipboard API.
      const temp = document.createElement('textarea');
      temp.value = text;
      temp.setAttribute('readonly', '');
      temp.style.position = 'fixed'; temp.style.opacity = '0';
      $('recruiter-email-dialog').appendChild(temp);
      temp.select();
      let copied = false;
      try { copied = document.execCommand('copy'); } catch (_) {}
      temp.remove();
      status.textContent = copied ? 'Email copied.' : 'Clipboard is blocked. Select and copy the subject or message manually.';
    }
  }

  const clickActions = {
    'open-demo-login'() { openDemoLogin(); },
    'close-demo-login'() { closeDemoLogin(); },
    'switch-demo-login'() { switchDemoLogin($('demo-login-select').value); },
    'open-attached-gmail'() { openAttachedGmail(); },
    'authorize-gmail'() { authorizeRecruiterGmail(); },
    'close-recruiter-email'() { closeRecruiterEmail(true); },
    'copy-recruiter-email'() { copyRecruiterEmail(); },
    'attach-evidence'(el) { chooseEvidence(viewableApp(el.dataset.id)); },
    'open-custom-cvs'(el) { openCustomCVs(el.dataset.client, Number(el.dataset.persona)); },
    'close-custom-cvs'() { closeCustomCVs(); },
    'open-job-feedback'(el) { openJobFeedback(findApplication(el.dataset.id)); },
    'close-job-feedback'() { closeJobFeedback(); },
    'save-job-feedback'() { saveJobFeedback(); },
    'open-client'(el) {
      state.filters = createFilters(el.dataset.id);
      showToast(`Opening queue for ${findClient(el.dataset.id).name}`);
      openQueues();
    },
    'go-queues'() {
      state.filters = createFilters('all');
      openQueues();
    },
    sidebar(el) {
      handleSidebarAction(el.dataset.mode);
    },
    page(el) {
      state.filters.page = Number(el.dataset.page);
      render();
    },
    persona(el) {
      state.filters.personaIndex = Number(el.dataset.index);
      render();
    },
    // No database is connected yet, so anything that needs a stored document, URL or post fails with a clear error.
    cv(el) {
      const app = viewableApp(el.dataset.id);
      if (!app || app.status === 'unclaimed') return showToast('Claim this job to unlock its custom CV.', true);
      const doc = demoCVDocument(findClient(app.clientId), app);
      const opened = window.open(doc.previewUrl, '_blank');
      if (opened) opened.opener = null;
      else showToast('Allow pop-ups or use the Custom CV view link.', true);
    },
    post(el) { openOriginalPost(el.dataset.id); },
    'add-recruiter-post-link'() {
      const app = recruiterEmailAppId === null ? null : viewableApp(recruiterEmailAppId);
      if (canOpsOutreach(app)) openOriginalPostEditor(app);
    },
    'close-original-post'() { closeOriginalPostEditor(); },
    'save-original-post'() { saveOriginalPostEditor(); },
    proof(el) {
      const a = viewableApp(el.dataset.id); if (a) noData(`The proof screenshot for ${a.company} could not be loaded`);
    },
    'date-shortcut'(el) {
      const { value } = el.dataset;
      state.filters.date = value === 'recent' && state.filters.date === 'recent' ? 'all' : value;
      render();
    },
    export: exportCsv,
    section(el) {
      state.filters.section = el.dataset.id;
      render();
    },
    'status-toggle'(el) {
      const input = document.querySelector(`[data-status-id="${el.dataset.id}"]`);
      if (!input) return;
      if (statusUi.id === Number(el.dataset.id) && !$('status-pop').hidden) { closeStatusPop(); return; }
      input.focus();
      openStatusPop(input);
    },
    'status-pick'(el) { pickStatusItem(Number(el.dataset.i)); },
    'open-job-tab'(el) { openJobNewTab(el.dataset.id); },
    'open-job'(el) {
      const a = viewableApp(el.dataset.id);
      if (!a) return showToast('Client approval is no longer available.', true);
      if (a.status === 'unclaimed') return showToast('Claim this job to unlock its details');
      location.hash = `job/${a.id}`;
    },
    back: openQueues,
    'refresh-approvals'() { refreshClientApprovals().then(ok => showToast(ok ? 'Client approvals refreshed' : 'Client approval source is not available', !ok)); },
    claim(el) {
      const id = el.dataset.id;
      refreshClientApprovals().then(ok => {
        if (ok) claimJob(id);
        else showToast('Cannot claim: current client approval could not be confirmed.', true);
      });
    },
    'send-gmail'(el) { openRecruiterEmail(findApplication(el.dataset.id)); },
    basecv() { noData('The base CV could not be loaded'); },
    'goto-profile'(el) {
      state.filters = createFilters(el.dataset.id);
      state.filters.section = 'profile';
      state.bankClient = el.dataset.id;
      state.qaSearch = '';
      openQueues();
    },
    'add-qa'() {
      const client = selectedQAClient();
      if (!client) return showToast('Choose an assigned client first', true);
      const q = $('qa-q').value.trim();
      const a = $('qa-a').value.trim() || PENDING_ANSWER;
      if (!q) return showToast('Enter a question');
      if (/why|interested|this (role|job|company|position)|motivat/i.test(q)) return showToast('Job-specific questions do not belong in the Question Bank');
      if (state.qa[client.id].some(r => questionKey(r[0]) === questionKey(q))) return showToast('This client already has that question', true);
      state.qa[client.id].push([q, a]);
      log(null, `Added profile question for ${client.name}`);
      state.qaSearch = '';
      render();
    },
    webmail() { noData('The webmail link for this mailbox could not be opened'); },
    reveal() { log(null, `Attempted to view ATS password for ${findClient(state.filters.clientId).name}`); noData('The ATS password could not be retrieved'); },
    'qa-copy'(el) {
      const client = selectedQAClient();
      const row = client && state.qa[client.id]?.[Number(el.dataset.i)];
      if (!row || !hasQAAnswer(row[1])) return;
      const blocked = () => showToast('Clipboard is blocked in this view', true);
      try { navigator.clipboard.writeText(row[1]).then(() => showToast('Answer copied'), blocked); } catch (_) { blocked(); }
    },
    'qa-edit'(el) {
      const client = selectedQAClient();
      const row = client && state.qa[client.id]?.[Number(el.dataset.i)];
      if (!row) return;
      const v = window.prompt(`Update answer — ${client.name}`, hasQAAnswer(row[1]) ? row[1] : '');
      if (v === null) return;
      row[1] = v.trim() || PENDING_ANSWER;
      log(null, `Updated profile answer for ${client.name}`);
      render();
    },
    'send-feedback'(el) {
      if (el.dataset.app !== '' && !viewableApp(el.dataset.app)) return showToast('Client approval is no longer available.', true);
      const text = $('fb-text').value.trim();
      if (!text) return showToast('Write a message first');
      state.feedback.unshift({ clientId: el.dataset.client, appId: el.dataset.app === '' ? null : Number(el.dataset.app), type: $('fb-type').value, text, t: stamp(), by: roleName(), reply: null });
      log(el.dataset.app === '' ? null : findApplication(el.dataset.app), `${$('fb-type').value} raised for the client`);
      showToast('Recorded. It will sync to the client dashboard once a database is connected.');
      render();
    },
    'end-cover'(el) {
      if (!isAuthenticatedAdmin()) return showToast('Admin access is required.', true);
      const cid = el.dataset.client;
      (state.cover[cid] || []).forEach((id) => { state.assign[cid] = state.assign[cid].filter((x) => x !== id); });
      log(null, `Ended temporary cover for ${findClient(cid).name}`);
      state.cover[cid] = [];
      render();
    },
    'preview-draft'(el) { openRecruiterEmail(findApplication(el.dataset.id)); },
    'demo-reply'(el) {
      const f = state.feedback[Number(el.dataset.i)];
      f.reply = 'Thanks, I have added the answer to my profile.';
      f.replyAt = stamp();
      log(f.appId === null ? null : findApplication(f.appId), 'Client replied (demo)');
      render();
    },
    'toggle-setting'(el) {
      state.settings[el.dataset.key] = !state.settings[el.dataset.key];
      render();
    },
    'toggle-assign'(el) {
      if (!isAuthenticatedAdmin()) return showToast('Admin access is required.', true);
      const list = state.assign[el.dataset.client];
      const i = list.indexOf(el.dataset.ops);
      if (i < 0) list.push(el.dataset.ops); else list.splice(i, 1);
      log(null, `${i < 0 ? 'Assigned' : 'Unassigned'} ${OPS[el.dataset.ops]} ${i < 0 ? 'to' : 'from'} ${findClient(el.dataset.client).name}`);
      render();
    },
  };

  function onClick(event) {
    // Native document links should open/download rather than trigger the row's job action.
    if (event.target.closest('a[data-doc-link]')) return;
    const el = event.target.closest('[data-action]');
    if (!el || el.disabled) return;
    clickActions[el.dataset.action]?.(el);
  }

  function updateTrackerMinimum(input, report = false) {
    const key = input.id === 'min-base-score-filter' ? 'minBaseScore' : 'minSalaryK';
    const number = input.value === '' ? 0 : Number(input.value);
    const maximum = key === 'minBaseScore' ? 100 : Number.MAX_VALUE / 1000;
    const valid = !input.validity.badInput && Number.isFinite(number) && number >= 0 && number <= maximum;
    input.setAttribute('aria-invalid', valid ? 'false' : 'true');
    input.setCustomValidity(valid ? '' : key === 'minBaseScore' ? 'Enter a score from 0 to 100.' : 'Enter a non-negative salary in thousands of dollars.');
    if (!valid) {
      if (report) input.reportValidity();
      return false;
    }
    if (state.filters[key] === input.value) return true;
    state.filters[key] = input.value;
    // Only replace the results so the user's cursor stays in the number field.
    const results = $('tracker-results');
    if (results) {
      closeStatusPop();
      const oldScroll = results.querySelector('.tw')?.scrollLeft || 0;
      results.innerHTML = renderTrackerResults();
      const newScroll = results.querySelector('.tw');
      if (newScroll) newScroll.scrollLeft = oldScroll;
    }
    return true;
  }

  function onInput(event) {
    const { id, value } = event.target;
    if (id === 'original-post-url') {
      updateOriginalPostEditor();
    } else if (id === 'min-base-score-filter' || id === 'min-salary-filter') {
      updateTrackerMinimum(event.target);
    } else if (id === 'job-feedback-text') {
      $('job-feedback-save-status').textContent = '';
      updateJobFeedbackComposer();
    } else if (id === 'recruiter-email-subject' || id === 'recruiter-email-body') {
      updateRecruiterEmail();
    } else if (id === 'job-search') {
      state.filters.search = value;
      render(true);
    } else if (id === 'qa-search') {
      state.qaSearch = value;
      render();
      restoreInputFocus('qa-search');
    } else if (id === 'client-search') {
      state.filters.clientSearch = value;
      renderClientPanel(true);
    } else if (event.target.dataset.statusId !== undefined) {
      openStatusPop(event.target, value);
    }
  }

  function onChange(event) {
    const { target } = event;

    if (target.id === 'min-base-score-filter' || target.id === 'min-salary-filter') {
      updateTrackerMinimum(target, true);
    } else if (target.id === 'tracker-evidence-input') {
      receiveEvidence(target);
    } else if (target.id === 'role-select') {
      setViewingAs(target.value);
    } else if (target.id === 'progress-filter') {
      if (!progressFilterOptions().some(([key]) => key === target.value)) return;
      state.filters.progress = target.value;
      render();
    } else if (target.id === 'match-strength-filter') {
      state.filters.matchStrength = target.value;
      render();
    } else if (target.id === 'recruiter-filter') {
      state.filters.recruiter = target.value;
      render();
    } else if (target.id === 'company-filter') {
      state.filters.company = target.value;
      render();
    } else if (target.id === 'application-type-filter') {
      state.filters.applicationType = target.value;
      render();
    } else if (target.id === 'date-filter') {
      state.filters.date = target.value;
      render();
    } else if (target.id === 'sort-filter') {
      state.filters.sort = target.value;
      render();
    } else if (target.id === 'bank-client') {
      if (!visibleClients().some(c => c.id === target.value)) return;
      state.bankClient = target.value;
      state.qaSearch = '';
      render();
    } else if (target.dataset.cover) {
      if (!isAuthenticatedAdmin()) return showToast('Admin access is required.', true);
      const cid = target.dataset.cover;
      const id = target.value;
      if (!id) return;
      if (!state.assign[cid].includes(id)) {
        state.assign[cid].push(id);
        (state.cover[cid] = state.cover[cid] || []).push(id);
      }
      log(null, `Temporary cover: ${OPS[id]} for ${findClient(cid).name}`);
      render();
    } else if (target.dataset.progressId !== undefined) {
      const app = findApplication(target.dataset.progressId);
      if (!app) return;
      app.progress = target.value;
      target.dataset.v = target.value; // drives the colour of the select via CSS
      showToast(`Progress for ${app.company} set to ${target.value}`);
    }
  }

  function onKeydown(event) {
    if (event.target.id === 'original-post-url' && event.key === 'Enter') { event.preventDefault(); saveOriginalPostEditor(); return; }
    if (event.target.dataset && event.target.dataset.statusId !== undefined) { onStatusKeydown(event); return; }
    if (event.key === 'Escape' && state.drawerOpen && !state.sidebarPinned) {
      state.drawerOpen = false;
      syncSidebar();
    }
  }

  function onResize() {
    if (window.innerWidth < DESKTOP_MIN_WIDTH && state.sidebarPinned) {
      state.sidebarPinned = false;
      state.drawerOpen = false;
      syncSidebar();
    }
  }

  /* ======================================================================
   * 8. Init
   * ==================================================================== */

  async function init() {
    document.querySelectorAll('[data-icon]').forEach((el) => {
      el.innerHTML = icon(el.dataset.icon);
    });

    await refreshClientApprovals(false);
    CLIENTS.forEach((c) => { state.qa[c.id] = createClientQuestionBank(c); });
    const requestedJob = parseJobHash();
    let handoffFailed = false;
    if (requestedJob?.handoff) {
      $('app').innerHTML = '<div class="card pad"><p class="mt">Loading the selected job details…</p></div>';
      const context = await requestJobTabContext(requestedJob);
      if (applyJobTabContext(requestedJob, context)) {
        // Remove the one-time token; retain the view so a reload can resolve the
        // same job from the cloned demo session.
        const clean = new URL(location.href);
        clean.hash = `job/${requestedJob.id}?view=${encodeURIComponent(state.viewingAs)}`;
        history.replaceState(null, '', clean.href);
      } else {
        // Do not silently show stale or unrelated details when the handshake failed.
        handoffFailed = true;
        const fallback = new URL(location.href);
        fallback.hash = 'queues';
        history.replaceState(null, '', fallback.href);
      }
    } else if (requestedJob?.view && canViewAs(requestedJob.view)) {
      state.viewingAs = requestedJob.view;
    }
    syncIdentityUI();

    $('original-post-dialog').addEventListener('cancel', event => { event.preventDefault(); closeOriginalPostEditor(); });
    $('job-feedback-dialog').addEventListener('cancel', closeJobFeedback);
    $('recruiter-email-dialog').addEventListener('cancel', (event) => { event.preventDefault(); closeRecruiterEmail(true); });
    document.addEventListener('click', onClick);
    document.addEventListener('input', onInput);
    document.addEventListener('change', onChange);
    document.addEventListener('keydown', onKeydown);
    const pop = document.createElement('div');
    pop.id = 'status-pop';
    pop.className = 'sp';
    pop.setAttribute('role', 'listbox');
    pop.hidden = true;
    document.body.appendChild(pop);
    // Keep the input focused while clicking the list or the arrow button.
    document.addEventListener('mousedown', (e) => { if (e.target.closest('#status-pop, .sc-btn')) e.preventDefault(); });
    document.addEventListener('focusin', (e) => { if (e.target.dataset && e.target.dataset.statusId !== undefined) { e.target.select(); openStatusPop(e.target); } });
    document.addEventListener('focusout', onStatusFocusOut);
    // Follow the input while the page or table scrolls; close only once it leaves the screen.
    const followStatusInput = (e) => {
      if (pop.hidden || pop.contains(e.target)) return;
      const input = document.querySelector(`[data-status-id="${statusUi.id}"]`);
      const r = input && input.getBoundingClientRect();
      if (!r || r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) closeStatusPop();
      else positionStatusPop(input);
    };
    window.addEventListener('scroll', followStatusInput, true);
    window.addEventListener('resize', followStatusInput);
    window.addEventListener('resize', onResize);
    window.addEventListener('hashchange', route);
    window.addEventListener('focus', () => { refreshClientApprovals(); restoreEvidence(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshClientApprovals(); });
    window.addEventListener('offline', () => {
      if (!DEMO_APPROVAL_MODE && clearApprovalSnapshot('unavailable')) repaintApprovals();
    });
    window.addEventListener('online', () => refreshClientApprovals());
    setInterval(() => refreshClientApprovals(), APPROVAL_POLL_MS);
    // Timer throttling or an indefinitely suspended tab must not expose stale approvals.
    setInterval(() => {
      if (state.approvalSync.status === 'ready' && Date.now() - state.approvalSync.lastSuccess > APPROVAL_MAX_AGE_MS) {
        if (clearApprovalSnapshot('unavailable')) repaintApprovals();
      }
    }, 1000);
    window.addEventListener('message', handleJobTabRequest);
    window.addEventListener('storage', event => {
      if (event.key !== DEMO_ORIGINAL_POST_KEY) return;
      hydrateOriginalPostLinks();
      const app = recruiterEmailAppId === null ? null : viewableApp(recruiterEmailAppId);
      if (app && $('recruiter-email-dialog').open && canOpsOutreach(app)) syncRecruiterOriginalPost(app, true);
    });

    route();
    restoreEvidence();
    if (handoffFailed) showToast('Job unavailable or approval could not be confirmed. Return to the Tracker.', true);
  }

  init();
})();

