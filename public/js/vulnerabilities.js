// Vulnerabilities page: search, filter, details popup, and saved list

const CVE_PATTERN = /^CVE-\d{4}-\d{4,}$/i;

const dialog = document.getElementById('details-dialog');
const saveForm = document.getElementById('save-form');

// CVEs currently on screen, by ID, so a click can open their details
const cveById = {};
let selectedCve = null;

// ---------- Search ----------

async function search() {
  const params = new URLSearchParams(window.location.search);
  const keyword = (params.get('keyword') || '').trim();
  const severity = params.get('severity') || '';
  const days = params.get('days') || '';
  const cveId = params.get('cveId') || '';

  // Fill the form with the current filters
  document.getElementById('keyword').value = keyword || cveId;
  document.getElementById('severity').value = severity;
  document.getElementById('days').value = days;

  // A CVE ID typed in the search box is looked up directly
  const query = new URLSearchParams();
  if (cveId || CVE_PATTERN.test(keyword)) {
    query.set('cveId', cveId || keyword);
  } else {
    if (keyword) query.set('keyword', keyword);
    if (severity) query.set('severity', severity);
    // With no filters, shows the latest CVEs
    if (days || (!keyword && !severity)) query.set('days', days || '3');
  }

  const status = document.getElementById('results-status');
  const resultsEl = document.getElementById('results');
  status.textContent = 'Searching the National Vulnerability Database…';
  status.classList.remove('error');
  status.hidden = false;
  resultsEl.innerHTML = '';

  document.getElementById('results-title').textContent =
    keyword || cveId ? `Results for "${keyword || cveId}"` : 'Latest Vulnerabilities';

  try {
    const { total, results } = await getJson(`/api/cves?${query}`);

    if (results.length === 0) {
      status.textContent = 'No vulnerabilities found. Try a different keyword or filter.';
      document.getElementById('results-count').textContent = '';
      return;
    }

    status.hidden = true;
    document.getElementById('results-count').textContent =
      `Showing ${results.length} of ${total.toLocaleString()}`;

    results.forEach((cve) => (cveById[cve.id] = cve));
    resultsEl.innerHTML = results.map(resultCard).join('');

    // Coming from a link with ?cveId= opens the details right away
    if (query.has('cveId')) {
      openDetails(results[0]);
    }
  } catch (error) {
    status.textContent = error.message;
    status.classList.add('error');
  }
}

function resultCard(cve) {
  const products = cve.products.length
    ? cve.products.slice(0, 3).join(', ') + (cve.products.length > 3 ? ` +${cve.products.length - 3} more` : '')
    : 'Not listed';

  return `
    <button type="button" class="card cve-card" data-cve-id="${escapeHtml(cve.id)}">
      <div class="cve-card-top">
        <strong>${escapeHtml(cve.id)}</strong>
        ${severityBadge(cve.severity)}
      </div>
      <p>${escapeHtml(truncate(cve.description, 200))}</p>
      <span class="muted small"><strong>Affects:</strong> ${escapeHtml(products)}</span>
      <span class="muted small">Published ${formatDate(cve.published)}</span>
    </button>`;
}

document.getElementById('results').addEventListener('click', (event) => {
  const card = event.target.closest('[data-cve-id]');
  if (card) {
    openDetails(cveById[card.dataset.cveId]);
  }
});

// ---------- Details popup ----------

function openDetails(cve) {
  selectedCve = cve;
  document.getElementById('details-title').textContent = cve.id;

  const products = cve.products.length
    ? `<ul class="tag-list">${cve.products.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul>`
    : '<p class="muted">No affected products listed.</p>';

  const references = cve.references.length
    ? `<ul>${cve.references
        .map((url) => `<li><a href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(url)}</a></li>`)
        .join('')}</ul>`
    : '<p class="muted">No references listed.</p>';

  document.getElementById('details-body').innerHTML = `
    <dl class="details-grid">
      <div><dt>Severity</dt><dd>${severityBadge(cve.severity)}</dd></div>
      <div><dt>CVSS Score</dt><dd>${cve.score ?? 'N/A'}</dd></div>
      <div><dt>Status</dt><dd>${escapeHtml(cve.status)}</dd></div>
      <div><dt>Published</dt><dd>${formatDate(cve.published)}</dd></div>
      <div><dt>Last Modified</dt><dd>${formatDate(cve.lastModified)}</dd></div>
    </dl>
    <h3>Description</h3>
    <p>${escapeHtml(cve.description)}</p>
    <h3>Affected Products</h3>
    ${products}
    <h3>References</h3>
    ${references}
    <p><a href="https://nvd.nist.gov/vuln/detail/${encodeURIComponent(cve.id)}" target="_blank" rel="noopener">View on NVD →</a></p>`;

  document.getElementById('save-note').value = '';
  document.getElementById('save-status').textContent = '';
  dialog.showModal();
}

document.getElementById('details-close').addEventListener('click', () => dialog.close());

// Clicking the dark area outside the popup closes it
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close();
});

// ---------- Saving ----------

saveForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const saveStatus = document.getElementById('save-status');
  saveStatus.classList.remove('error');
  saveStatus.textContent = 'Saving…';

  try {
    await getJson('/api/saved', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cve_id: selectedCve.id,
        description: selectedCve.description,
        severity: selectedCve.severity,
        published: selectedCve.published,
        note: document.getElementById('save-note').value.trim(),
      }),
    });
    saveStatus.textContent = 'Saved!';
    loadSaved();
  } catch (error) {
    saveStatus.textContent = error.message;
    saveStatus.classList.add('error');
  }
});

async function loadSaved() {
  const status = document.getElementById('saved-status');
  const list = document.getElementById('saved-list');

  try {
    const saved = await getJson('/api/saved');
    document.getElementById('saved-count').textContent = saved.length ? `${saved.length} saved` : '';

    if (saved.length === 0) {
      status.textContent = 'Nothing saved yet. Open a vulnerability and click Save.';
      status.hidden = false;
      list.innerHTML = '';
      return;
    }

    status.hidden = true;
    list.innerHTML = saved
      .map(
        (item) => `
        <article class="card cve-card">
          <div class="cve-card-top">
            <a href="vulnerabilities.html?cveId=${encodeURIComponent(item.cve_id)}"><strong>${escapeHtml(item.cve_id)}</strong></a>
            ${severityBadge(item.severity)}
          </div>
          <p>${escapeHtml(truncate(item.description || '', 160))}</p>
          ${item.note ? `<p class="note"><strong>Note:</strong> ${escapeHtml(item.note)}</p>` : ''}
          <div class="saved-footer">
            <span class="muted small">Saved ${formatDate(item.created_at)}</span>
            <button type="button" class="btn btn-secondary btn-small" data-delete-id="${item.id}">Remove</button>
          </div>
        </article>`
      )
      .join('');
  } catch (error) {
    status.textContent = error.message;
    status.classList.add('error');
    status.hidden = false;
  }
}

document.getElementById('saved-list').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-delete-id]');
  if (!button) return;

  button.disabled = true;
  try {
    await getJson(`/api/saved/${button.dataset.deleteId}`, { method: 'DELETE' });
    loadSaved();
  } catch (error) {
    button.disabled = false;
    alert(error.message);
  }
});

search();
loadSaved();
