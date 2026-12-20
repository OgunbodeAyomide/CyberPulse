// Helpers shared by every page

// Fetches JSON from the backend; throws with the server's error message on failure
async function getJson(url, options) {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

// Escapes text before it is inserted with innerHTML
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text ?? '';
  return div.innerHTML;
}

// "2021-12-10T10:15:09.143" -> "Dec 10, 2021"
function formatDate(isoString) {
  if (!isoString) return 'Unknown';
  return new Date(isoString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

// Returns a colored badge, e.g. <span class="badge badge-critical">CRITICAL</span>
function severityBadge(severity) {
  const level = (severity || 'UNKNOWN').toLowerCase();
  return `<span class="badge badge-${level}">${escapeHtml(severity || 'UNKNOWN')}</span>`;
}

// Shortens text to maxLength characters
function truncate(text, maxLength) {
  return text.length > maxLength ? `${text.slice(0, maxLength).trim()}…` : text;
}
