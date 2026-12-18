/* Public, same-origin briefing snapshots. No credentials or publishing actions. */
(() => {
  'use strict';
  const views = ['today', 'content', 'prospects', 'work', 'direction', 'sources'];
  const statusNode = document.getElementById('snapshot-status');
  const maxBytes = 1000000;
  const expectedContributors = ['ChatGPT Work', 'Claude', 'SCOUT via Grok Bot'];
  let warnings = 0;
  let sourceMap = new Map();
  let toastTimer;
  let currentSnapshot = null;
  let lastFreshnessKey = null;

  function str(value, fallback = '', limit = 12000) {
    return typeof value === 'string' && value.trim() ? value.trim().slice(0, limit) : fallback;
  }
  function record(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }
  function node(tag, className, text) {
    const item = document.createElement(tag);
    if (className) item.className = className;
    if (text !== undefined) item.textContent = text;
    return item;
  }
  function validDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + 'T00:00:00Z');
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }
  function validTimestamp(value) {
    return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) && validDate(value.slice(0, 10)) && Number(value.slice(11, 13)) < 24 && Number(value.slice(14, 16)) < 60 && Number(value.slice(17, 19)) < 60 && Number.isFinite(Date.parse(value));
  }
  function dateLabel(value, includeTime = false) {
    if (!value) return 'Not supplied';
    const options = {timeZone: 'Europe/London', day: 'numeric', month: 'long', year: 'numeric'};
    if (includeTime) Object.assign(options, {hour: '2-digit', minute: '2-digit', timeZoneName: 'short'});
    return new Intl.DateTimeFormat('en-GB', options).format(new Date(includeTime ? value : value + 'T12:00:00Z'));
  }
  function londonDate(value = new Date()) {
    const parts = new Intl.DateTimeFormat('en-GB', {timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit'}).formatToParts(new Date(value));
    const part = type => parts.find(item => item.type === type).value;
    return part('year') + '-' + part('month') + '-' + part('day');
  }
  function safeUrl(value) {
    if (typeof value !== 'string' || !value.trim() || value.length > 2048) return null;
    if (/^[\\/]{2}/.test(value.trim()) || /[\u0000-\u0020]/.test(value.trim())) return null;
    try {
      const url = new URL(value, window.location.href);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
      return url;
    } catch (error) { return null; }
  }
  function link(label, value, className = '') {
    const url = safeUrl(value);
    if (!url) return null;
    const anchor = node('a', className, label);
    anchor.href = url.href;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    return anchor;
  }
  function entries(value, requiredKey) {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value)) { warnings += 1; return []; }
    if (value.length > 100) warnings += value.length - 100;
    return value.slice(0, 100).filter(item => {
      const valid = record(item) && str(item[requiredKey]);
      if (!valid) warnings += 1;
      return valid;
    });
  }
  function validate(data) {
    if (!record(data) || data.schema_version !== 1) throw new Error('Unsupported snapshot format.');
    if (data.status === 'awaiting_publication') return null;
    if (data.status !== 'published' || !validDate(data.briefing_date) || !validTimestamp(data.published_at) || data.timezone !== 'Europe/London') throw new Error('Missing or invalid publication metadata.');
    if (Date.parse(data.published_at) > Date.now() + 5 * 60 * 1000) throw new Error('Publication timestamp is too far in the future.');
    if (!record(data.publication) || !['manual', 'scheduled'].includes(data.publication.method)) throw new Error('Publication method is not recorded.');
    const verified = data.publication.scheduled_run_verified_at;
    if (verified !== undefined && verified !== null && !validTimestamp(verified)) throw new Error('Invalid scheduled verification date.');
    if (verified && Date.parse(verified) > Date.parse(data.published_at)) throw new Error('Scheduled verification is later than publication.');
    const result = {...data};
    for (const [key, requiredKey] of Object.entries({priorities: 'title', social: 'title', prospects: 'name', opportunities: 'title', direction: 'title', contributors: 'name', coverage: 'name', sources: 'id'})) result[key] = entries(data[key], requiredKey);
    result.contributors = result.contributors.map(item => {
      const validStatus = ['complete', 'not_received', 'stale', 'unverified'].includes(item.status);
      const requiresSubmission = ['complete', 'stale'].includes(item.status);
      if (!validStatus || (requiresSubmission && (!validTimestamp(item.submitted_at) || !str(item.contribution)))) {
        warnings += 1;
        return {...item, status: 'unverified', note: [str(item.note), 'The supplied status or dated submission could not be verified from this snapshot.'].filter(Boolean).join('\n')};
      }
      if (validTimestamp(item.submitted_at) && Date.parse(item.submitted_at) > Date.parse(data.published_at)) {
        warnings += 1;
        return {...item, status: 'unverified', note: [str(item.note), 'The submission timestamp is later than publication, so no contribution is attributed.'].filter(Boolean).join('\n')};
      }
      if (item.status === 'complete' && londonDate(item.submitted_at) < data.briefing_date) {
        warnings += 1;
        return {...item, status: 'stale', note: [str(item.note), 'The London submission date precedes this briefing. This is earlier context, not a fresh contribution.'].filter(Boolean).join('\n')};
      }
      return item;
    });
    const contributorsByName = new Map();
    result.contributors.forEach(item => {
      const name = str(item.name);
      if (contributorsByName.has(name)) { warnings += 1; return; }
      contributorsByName.set(name, {...item, name});
    });
    result.contributors = expectedContributors.map(name => contributorsByName.get(name) || {
      name, role: '', status: 'not_received', submitted_at: null, contribution: '',
      note: 'No record for this expected contributor was supplied in this briefing. No contribution is attributed.',
      source_ids: [], evidence_note: 'No submission was supplied in this snapshot.'
    }).concat(Array.from(contributorsByName.values()).filter(item => !expectedContributors.includes(item.name)));
    sourceMap = new Map();
    result.sources.forEach(item => {
      const id = str(item.id);
      if (sourceMap.has(id)) { warnings += 1; return; }
      sourceMap.set(id, item);
    });
    return result;
  }
  function heading(container, eyebrow, title, explanation) {
    const box = node('div', 'view-heading');
    box.append(node('p', 'eyebrow', eyebrow), node('h1', '', title), node('p', '', explanation));
    container.append(box);
  }
  function empty(container, title, detail) {
    const box = node('div', 'snapshot-empty');
    box.append(node('strong', '', title), node('p', '', detail));
    container.append(box);
  }
  function field(container, label, value, fallback = 'Not supplied in this snapshot.') {
    const box = node('div', 'snapshot-field');
    box.append(node('strong', '', label), node('p', 'snapshot-copy', str(value, fallback)));
    container.append(box);
  }
  function sourcesFor(item, container) {
    const box = node('div', 'snapshot-sources');
    box.append(node('strong', '', 'Evidence and source links'));
    const ids = Array.isArray(item.source_ids) ? item.source_ids.filter(id => typeof id === 'string').slice(0, 30) : [];
    const list = node('ul');
    let resolved = 0;
    ids.forEach(id => {
      const source = sourceMap.get(id);
      if (!source) return;
      const li = node('li');
      const title = str(source.title, 'Source ' + id);
      const anchor = link(title, source.url);
      li.append(anchor || node('span', '', title + ' (valid link not supplied)'));
      if (validDate(source.published_date)) li.append(node('span', '', ' · ' + dateLabel(source.published_date)));
      list.append(li);
      resolved += 1;
    });
    if (resolved) box.append(list);
    else box.append(node('p', 'muted', str(item.evidence_note, 'No source reference supplied. Treat this item as unverified.')));
    if (ids.length > resolved) box.append(node('p', 'snapshot-error-note', 'Some source references could not be resolved.'));
    container.append(box);
  }
  function notify(message) {
    const toast = document.getElementById('toast');
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.add('show');
    toastTimer = setTimeout(() => toast.classList.remove('show'), 5000);
  }
  async function copy(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        notify('Copied. Nothing has been sent or published.');
        return;
      }
    } catch (error) { /* Use a local clipboard fallback. */ }
    const temporary = node('textarea');
    temporary.value = text;
    temporary.setAttribute('aria-label', 'Text to copy');
    temporary.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0';
    document.body.append(temporary);
    temporary.focus(); temporary.select();
    let success = false;
    try { success = document.execCommand('copy'); } catch (error) { success = false; }
    temporary.remove();
    notify(success ? 'Copied. Nothing has been sent or published.' : 'Clipboard access was blocked. Select the draft and use Copy.');
  }
  function draft(container, label, value) {
    const text = str(value);
    if (!text) { field(container, label, '', 'No draft supplied.'); return; }
    const area = node('textarea', 'draft-text');
    area.readOnly = true; area.value = text; area.setAttribute('aria-label', label);
    const actions = node('div', 'card-actions');
    const button = node('button', 'button primary', 'Copy ' + label.toLowerCase());
    button.type = 'button'; button.addEventListener('click', () => copy(text));
    actions.append(button);
    container.append(area, actions, node('p', 'review-note', 'Review before use. This page does not send, schedule or publish messages.'));
  }
  function card(title, badge, badgeClass = 'outline') {
    const box = node('article', 'card snapshot-card');
    if (badge) box.append(node('span', 'badge ' + badgeClass, badge));
    box.append(node('h3', '', str(title)));
    return box;
  }
  function group(container, data, renderItem, emptyTitle, emptyDetail, grid = 'grid-2') {
    if (!data.length) { empty(container, emptyTitle, emptyDetail); return; }
    const gridNode = node('div', grid + ' snapshot-grid');
    data.forEach((item, index) => gridNode.append(renderItem(item, index)));
    container.append(gridNode);
  }
  function renderToday(data, container) {
    heading(container, 'Published briefing', dateLabel(data.briefing_date), str(data.summary, 'No editor summary was supplied. Review the items and source coverage before deciding what to act on.'));
    const metrics = node('div', 'metric-row');
    [[data.priorities.length, 'Priorities supplied'], [data.social.length, 'Social drafts supplied'], [data.prospects.length, 'Companies to review'], [data.opportunities.length, 'Paid opportunities supplied']].forEach(([count, label]) => {
      const metric = node('div', 'metric'); metric.append(node('strong', '', String(count)), node('span', '', label)); metrics.append(metric);
    });
    container.append(metrics, node('h2', '', 'Decisions and next actions'));
    group(container, data.priorities, (item, index) => {
      const box = card(item.title, String(index + 1).padStart(2, '0') + ' · Priority', 'teal');
      field(box, 'Why it matters', item.why); field(box, 'Next action', item.next_action); sourcesFor(item, box); return box;
    }, 'No priorities published.', 'The absence of a priority is not evidence that nothing needs attention. Check source coverage for gaps.');
  }
  function renderSocial(data, container) {
    heading(container, 'Ready to review', 'Drafts from this briefing.', 'These drafts belong to the dated snapshot. The original illustrative campaign pack remains available below as a separate reference.');
    group(container, data.social, item => {
      const approved = item.review_status === 'approved';
      const box = card(item.title, approved ? 'Approval recorded by publisher' : 'Draft awaiting review', approved ? 'teal' : 'orange');
      field(box, 'Platform', item.platform); field(box, 'Audience and purpose', [str(item.audience), str(item.purpose)].filter(Boolean).join('\n'));
      draft(box, 'Post draft', item.draft);
      if (record(item.asset)) {
        const assetUrl = safeUrl(item.asset.url);
        const assetLink = link('Open supplied image or asset', item.asset.url, 'button');
        if (assetLink) {
          if (assetUrl.origin === window.location.origin && /\.(png|jpe?g|webp)$/i.test(assetUrl.pathname)) {
            const image = node('img', 'snapshot-asset'); image.src = assetUrl.href; image.alt = str(item.asset.alt_text, 'Supplied draft asset. Alt text requires review.'); image.loading = 'lazy'; image.referrerPolicy = 'no-referrer';
            image.addEventListener('error', () => { image.hidden = true; notify('The supplied asset could not be loaded. Review its link.'); });
            box.append(image);
          }
          box.append(assetLink);
        } else field(box, 'Image', '', 'No valid image link supplied.');
        field(box, 'Alt text', item.asset.alt_text, 'Alt text is required before use.');
        field(box, 'Image notes', item.asset.note, 'Confirm ownership, accuracy and suitability before use.');
      } else field(box, 'Image', '', 'No image supplied for this draft.');
      sourcesFor(item, box); return box;
    }, 'No current social drafts published.', 'There is no daily content quota. Use the illustrative reference pack only with its example labels intact.');
  }
  function renderProspects(data, container) {
    heading(container, 'Companies to review', 'A reason for a conversation.', 'A public company signal does not establish buying need. Review the evidence, fit and previous contact before using any outreach draft.');
    group(container, data.prospects, item => {
      const labels = {candidate: 'Research candidate', qualified: 'Qualified in snapshot', needs_review: 'Needs review'};
      const box = card(item.name, labels[item.qualification] || 'Research candidate', item.qualification === 'qualified' ? 'teal' : 'outline');
      field(box, 'Location', item.location); field(box, 'Observed signal', item.signal); field(box, 'Potential fit', item.fit); field(box, 'Next action', item.next_action);
      draft(box, 'Outreach draft', item.outreach_draft); sourcesFor(item, box); return box;
    }, 'No companies published for approach.', 'No live prospect research is implied. Check coverage and await a dated company signal with a useful reason to contact.');
  }
  function renderWork(data, container) {
    heading(container, 'Paid work', 'Assignments and associate routes.', 'An invitation to discuss work, a live assignment and a confirmed commission are different stages. Verify availability and terms at the source.');
    group(container, data.opportunities, item => {
      const box = card(item.title, 'Opportunity to review');
      field(box, 'Organisation', item.organisation); field(box, 'Scope', item.scope); field(box, 'Rate or budget', item.rate, 'Not stated in this snapshot.'); field(box, 'Deadline', item.deadline, 'Not stated in this snapshot.'); field(box, 'Fit', item.fit); field(box, 'Next action', item.next_action);
      draft(box, 'Response draft', item.response_draft); sourcesFor(item, box); return box;
    }, 'No paid opportunities published.', 'This does not establish that no work is available. The source coverage view shows which channels were actually checked.');
  }
  function renderDirection(data, container) {
    heading(container, 'Direction', 'Evidence, challenge and the next test.', 'Treat strategic themes as hypotheses unless the supporting evidence demonstrates more. Keep competing explanations and reasons to stop visible.');
    group(container, data.direction, item => {
      const box = card(item.title, 'Strategic hypothesis', 'orange');
      field(box, 'Hypothesis', item.hypothesis); field(box, 'Evidence supplied', item.evidence); field(box, 'Counterargument or uncertainty', item.counterargument); field(box, 'Next test', item.next_test); sourcesFor(item, box); return box;
    }, 'No strategic update published.', 'Do not infer a strategic change from an empty section. A useful next report should connect new evidence to a specific decision.');
  }
  function renderSources(data, container) {
    heading(container, 'Contributions and sources', 'Who contributed, and what was checked.', 'Dated contributions, missing submissions and unverified participation are shown separately. Source coverage is the publisher\'s record, not a claim that every linked page was accessible.');
    container.append(node('h2', '', 'Contribution status and provenance'));
    group(container, data.contributors, item => {
      const labels = {complete: 'Dated contribution supplied', not_received: 'Not received', stale: 'Earlier contribution, not fresh', unverified: 'Contribution unverified'};
      const box = card(item.name, labels[item.status], item.status === 'complete' ? 'teal' : 'orange');
      field(box, 'Role', item.role);
      if (['complete', 'stale'].includes(item.status)) {
        field(box, 'Submitted', dateLabel(item.submitted_at, true)); field(box, 'Contribution', item.contribution);
      } else {
        box.append(node('p', 'muted', item.status === 'not_received' ? 'No contribution is attributed to this assistant for this snapshot.' : 'Participation or the submitted material has not been verified. No contribution is attributed here.'));
      }
      if (str(item.note)) field(box, 'Editor note', item.note);
      if (record(item.provenance)) {
        field(box, 'Provenance source', item.provenance.source);
        const provenanceLink = link('Open contribution provenance', item.provenance.url, 'button small-button');
        if (provenanceLink) box.append(provenanceLink);
        if (str(item.provenance.note)) field(box, 'Provenance note', item.provenance.note);
      } else field(box, 'Provenance', '', 'No separate provenance supplied.');
      if (/grok/i.test(str(item.name))) box.append(node('p', 'review-note', 'Underlying model not verified.'));
      sourcesFor(item, box); return box;
    }, 'No dated assistant contributions supplied.', 'Claude, SCOUT via Grok Bot and other assistants are not assumed to have participated. Connection history is not a fresh contribution.');
    container.append(node('h2', 'section-title', 'Source coverage'));
    const statuses = {checked: 'Checked', partial: 'Partial', unavailable: 'Unavailable', not_checked: 'Not checked'};
    group(container, data.coverage, item => {
      const label = statuses[item.status] || 'Status not supplied';
      const box = card(item.name, label, item.status === 'checked' ? 'teal' : 'orange');
      field(box, 'Coverage and limits', item.note); field(box, 'Checked at', validTimestamp(item.checked_at) ? dateLabel(item.checked_at, true) : '', 'No check time supplied.'); return box;
    }, 'No coverage record supplied.', 'Do not assume that social accounts, groups, subscription articles or other channels were read.');
    container.append(node('h2', 'section-title', 'Source register'));
    group(container, Array.from(sourceMap.values()), item => {
      const box = card(str(item.title, 'Untitled source'), 'Source supplied');
      const anchor = link('Open original source', item.url, 'button');
      if (anchor) box.append(anchor); else field(box, 'Source link', '', 'A valid HTTP or HTTPS link was not supplied.');
      field(box, 'Publication date', validDate(item.published_date) ? dateLabel(item.published_date) : '', 'Not supplied.'); field(box, 'Checked at', validTimestamp(item.checked_at) ? dateLabel(item.checked_at, true) : '', 'Not supplied.'); return box;
    }, 'No source records supplied.', 'Claims without accessible evidence should be treated as unverified.');
  }
  function exampleMode(message) {
    statusNode.replaceChildren(node('strong', '', message), node('p', '', 'Example mode is shown. Automatic publication has not been verified.'));
    statusNode.dataset.freshness = 'example';
  }
  function updateFreshness() {
    if (!currentSnapshot) return;
    const data = currentSnapshot;
    const today = londonDate();
    const key = data.briefing_date + '|' + today;
    if (key === lastFreshnessKey) return;
    lastFreshnessKey = key;
    const days = Math.round((Date.parse(today) - Date.parse(data.briefing_date)) / 86400000);
    const freshness = days === 0 ? 'Dated today' : days > 0 ? days + (days === 1 ? ' day old' : ' days old') : 'Future briefing date. Check publication metadata.';
    const manual = data.publication.method === 'manual';
    statusNode.replaceChildren(node('strong', '', (manual ? 'Manually published snapshot' : 'Scheduled publication recorded') + ' · ' + freshness), node('p', '', 'Briefing: ' + dateLabel(data.briefing_date) + '. Published: ' + dateLabel(data.published_at, true) + '.'));
    statusNode.dataset.freshness = days === 0 ? 'current' : days > 0 ? 'stale' : 'future';
    const verification = data.publication.scheduled_run_verified_at;
    statusNode.append(node('p', '', verification ? 'Publisher-recorded scheduled run verification: ' + dateLabel(verification, true) + '. This does not guarantee the next run.' : 'Unattended scheduled publication has not been verified. This is a saved snapshot, not a live feed.'));
    if (warnings) statusNode.append(node('p', 'snapshot-error-note', String(warnings) + ' data issues were flagged. Invalid or excess records may be omitted; contributor statuses may be downgraded. Review the notes below.'));
    const dateNode = document.getElementById('briefing-date'); dateNode.dateTime = data.briefing_date; dateNode.textContent = dateLabel(data.briefing_date) + ' · ' + freshness;
    document.getElementById('sidebar-freshness').textContent = 'Briefing ' + dateLabel(data.briefing_date) + '. ' + freshness + '. ' + (manual ? 'Published manually.' : 'Scheduled publication recorded.');
  }
  function publishView(data) {
    const renders = {today: renderToday, content: renderSocial, prospects: renderProspects, work: renderWork, direction: renderDirection, sources: renderSources};
    views.forEach(view => {
      const target = document.getElementById('snapshot-' + view);
      renders[view](data, target); target.hidden = false;
      if (view !== 'content') document.querySelector('[data-example-view="' + view + '"]').hidden = true;
    });
    document.getElementById('reference-example').open = false;
    currentSnapshot = data;
    lastFreshnessKey = null;
    updateFreshness();
    const bannerText = document.querySelector('#publication-banner > span');
    bannerText.replaceChildren(node('strong', '', 'Published briefing snapshot. '), document.createTextNode('Review drafts and source coverage. Sending, posting and future updates remain separate.'));
    document.getElementById('publication-footer').textContent = 'Dated snapshot · Review before use · No automatic sending or posting';
    document.title = 'Resourcefulness | Briefing ' + data.briefing_date;
  }
  async function load() {
    if (!['http:', 'https:'].includes(window.location.protocol)) { exampleMode('Open the hosted page to load a published snapshot.'); return; }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const url = new URL('daily.json', window.location.href);
      const response = await fetch(url, {mode: 'same-origin', credentials: 'omit', redirect: 'error', cache: 'no-store', signal: controller.signal});
      if (!response.ok) throw new Error('Snapshot response was not successful.');
      const length = Number(response.headers.get('content-length'));
      if (length > maxBytes) throw new Error('Snapshot is too large.');
      const raw = await response.text();
      if (new TextEncoder().encode(raw).length > maxBytes) throw new Error('Snapshot is too large.');
      const data = validate(JSON.parse(raw));
      if (!data) { exampleMode('Awaiting the first published briefing snapshot.'); return; }
      publishView(data);
    } catch (error) {
      exampleMode('A valid briefing snapshot could not be loaded.');
    } finally { clearTimeout(timer); }
  }
  setInterval(updateFreshness, 60000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') updateFreshness();
  });
  load();
})();
