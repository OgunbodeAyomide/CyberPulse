// Home page: severity stats, chart, and recent CVE carousel

const SEVERITY_LEVELS = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

// Reads the severity colors from the CSS variables in style.css
function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

async function loadStats() {
  try {
    const { counts, updated } = await getJson('/api/stats');

    SEVERITY_LEVELS.forEach((level) => {
      const el = document.querySelector(`.stat-value[data-level="${level}"]`);
      el.textContent = counts[level].toLocaleString();
    });

    document.getElementById('stats-updated').textContent = `Last updated ${new Date(updated).toLocaleString()}`;
    drawChart(counts);
  } catch (error) {
    document.querySelectorAll('.stat-value').forEach((el) => (el.textContent = '–'));
    const errorEl = document.getElementById('stats-error');
    errorEl.textContent = error.message;
    errorEl.hidden = false;
  }
}

function drawChart(counts) {
  const colors = SEVERITY_LEVELS.map((level) => cssVar(`--sev-${level.toLowerCase()}`));
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;

  new Chart(document.getElementById('severity-chart'), {
    type: 'bar',
    data: {
      labels: ['Critical', 'High', 'Medium', 'Low'],
      datasets: [
        {
          label: 'Vulnerabilities',
          data: SEVERITY_LEVELS.map((level) => counts[level]),
          backgroundColor: colors,
          borderRadius: 4,
          maxBarThickness: 28,
        },
      ],
    },
    options: {
      indexAxis: 'y',
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (context) => ` ${context.parsed.x.toLocaleString()} vulnerabilities`,
          },
        },
      },
      scales: {
        x: {
          beginAtZero: true,
          grid: { color: cssVar('--border') },
          ticks: { color: cssVar('--text-muted') },
        },
        y: {
          grid: { display: false },
          ticks: { color: cssVar('--text'), font: { size: 14 } },
        },
      },
    },
  });
}

async function loadRecent() {
  const status = document.getElementById('recent-status');

  try {
    // NVD returns the oldest CVEs in the range first, so a short range keeps these recent
    const { results } = await getJson('/api/cves?days=3');

    if (results.length === 0) {
      status.textContent = 'No vulnerabilities were published in the last 3 days.';
      return;
    }

    document.getElementById('recent-list').innerHTML = results
      .map(
        (cve) => `
        <div class="swiper-slide">
          <a class="card cve-card" href="vulnerabilities.html?cveId=${encodeURIComponent(cve.id)}">
            <div class="cve-card-top">
              <strong>${escapeHtml(cve.id)}</strong>
              ${severityBadge(cve.severity)}
            </div>
            <p>${escapeHtml(truncate(cve.description, 160))}</p>
            <span class="muted">Published ${formatDate(cve.published)}</span>
          </a>
        </div>`
      )
      .join('');

    status.hidden = true;
    document.getElementById('recent-carousel').hidden = false;

    new Swiper('#recent-swiper', {
      slidesPerView: 1,
      spaceBetween: 16,
      navigation: { nextEl: '.swiper-button-next', prevEl: '.swiper-button-prev' },
      pagination: { el: '.swiper-pagination', clickable: true },
      breakpoints: {
        640: { slidesPerView: 2 },
        960: { slidesPerView: 3 },
      },
    });
  } catch (error) {
    status.textContent = error.message;
    status.classList.add('error');
  }
}

loadStats();
loadRecent();
