/**
 * Speedi-Style Admin Dashboard Controller
 * Overview KPIs + SVG Revenue Chart + Fleet CRUD + Bookings + Customers + Payments + Reviews
 */
(function () {
  let activeTab = 'overview';
  let carsCache = [];

  function setActiveNav(tab) {
    activeTab = tab;
    document.querySelectorAll('.admin-nav-btn[data-tab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    const titles = {
      overview: ['Overview', 'Live fleet, booking & revenue analytics'],
      cars: ['Manage Cars', 'Add new vehicles, update details, or archive cars'],
      bookings: ['Bookings', 'Manage all customer reservations & trip statuses'],
      customers: ['Customers', 'Registered user accounts and rental spend'],
      payments: ['Payments', 'Razorpay orders, payment IDs, and verification status'],
      reviews: ['Reviews', 'Customer ratings and feedback moderation']
    };
    document.getElementById('adminPageTitle').textContent = titles[tab][0];
    document.getElementById('adminSubtitle').textContent = titles[tab][1];
  }

  function renderRevenueSvgChart(monthlyData) {
    if (!monthlyData || monthlyData.length === 0) {
      return '<div class="empty-state" style="padding:28px;"><p>No verified payments recorded yet.</p></div>';
    }
    const maxVal = Math.max(...monthlyData.map((d) => d.revenue), 1000);
    const width = 620;
    const height = 220;
    const padL = 56;
    const padR = 18;
    const padT = 22;
    const padB = 38;
    const chartW = width - padL - padR;
    const chartH = height - padT - padB;
    const step = chartW / monthlyData.length;
    const barW = Math.min(54, step * 0.56);

    const gridLines = [0, 0.25, 0.5, 0.75, 1]
      .map((ratio) => {
        const y = padT + chartH * (1 - ratio);
        const val = Math.round(maxVal * ratio);
        return `
          <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="4 4" />
          <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#64748b">₹${val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}</text>
        `;
      })
      .join('');

    const bars = monthlyData
      .map((d, i) => {
        const x = padL + step * i + (step - barW) / 2;
        const h = Math.max(4, (d.revenue / maxVal) * chartH);
        const y = padT + chartH - h;
        return `
          <g>
            <rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="8" fill="url(#revGrad)" />
            <text x="${x + barW / 2}" y="${y - 6}" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">₹${(d.revenue / 1000).toFixed(1)}k</text>
            <text x="${x + barW / 2}" y="${height - 14}" text-anchor="middle" font-size="11" font-weight="600" fill="#475569">${window.SCR.escapeHtml(d.month_label)}</text>
          </g>
        `;
      })
      .join('');

    return `
      <div class="chart-wrap">
        <svg viewBox="0 0 ${width} ${height}" width="100%" style="max-height:240px;">
          <defs>
            <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#2563eb"/>
              <stop offset="100%" stop-color="#4f46e5"/>
            </linearGradient>
          </defs>
          ${gridLines}
          ${bars}
        </svg>
      </div>
    `;
  }

  async function renderOverview() {
    const content = document.getElementById('adminContent');
    content.innerHTML = '<div class="spinner"></div>';
    const data = await window.SCR.apiFetch('/api/admin/stats');
    const k = data.kpis;
    const { formatINR, escapeHtml } = window.SCR;
    const t = window.SCR_I18N.t;

    const totalBookingsForBar = Math.max(1, k.total_bookings);
    const totalCarsForBar = Math.max(1, k.active_cars);

    content.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">${escapeHtml(t('adm_kpi_cars'))}</span>
            <span class="kpi-icon" style="background:var(--primary-soft);color:var(--primary);">🚗</span>
          </div>
          <div class="kpi-value">${k.active_cars}</div>
          <div class="kpi-sub">${k.total_cars} total · ${k.archived_cars} archived</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">${escapeHtml(t('adm_kpi_bookings'))}</span>
            <span class="kpi-icon" style="background:var(--indigo-soft);color:var(--indigo);">📅</span>
          </div>
          <div class="kpi-value">${k.total_bookings}</div>
          <div class="kpi-sub">${k.confirmed_bookings} confirmed · ${k.pending_bookings} pending</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">${escapeHtml(t('adm_kpi_revenue'))}</span>
            <span class="kpi-icon" style="background:var(--emerald-soft);color:var(--emerald);">₹</span>
          </div>
          <div class="kpi-value">${formatINR(k.total_revenue)}</div>
          <div class="kpi-sub">${k.successful_payments} verified payments</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">${escapeHtml(t('adm_kpi_customers'))}</span>
            <span class="kpi-icon" style="background:var(--amber-soft);color:var(--amber);">👥</span>
          </div>
          <div class="kpi-value">${k.total_customers}</div>
          <div class="kpi-sub">★ ${k.avg_rating} avg rating (${k.total_reviews} reviews)</div>
        </div>
      </div>

      <div class="dash-grid-2">
        <div class="panel-card" style="margin:0;">
          <div class="panel-header">
            <h3>${escapeHtml(t('adm_rev_chart'))}</h3>
            <span class="badge badge-green">Verified Only</span>
          </div>
          ${renderRevenueSvgChart(data.monthly_revenue)}
        </div>

        <div class="panel-card" style="margin:0;">
          <div class="panel-header">
            <h3>Booking Status</h3>
          </div>
          ${[
            ['Confirmed', k.confirmed_bookings, '#059669'],
            ['Ongoing', k.ongoing_bookings, '#2563eb'],
            ['Completed', k.completed_bookings, '#4f46e5'],
            ['Pending', k.pending_bookings, '#d97706'],
            ['Cancelled', k.cancelled_bookings, '#dc2626']
          ].map(([label, val, color]) => `
            <div class="bar-row">
              <div class="bar-row-top"><span>${label}</span><span>${val}</span></div>
              <div class="bar-track"><div class="bar-fill" style="width:${Math.round((val / totalBookingsForBar) * 100)}%;background:${color};"></div></div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="dash-grid-2">
        <div class="panel-card" style="margin:0;">
          <div class="panel-header">
            <h3>${escapeHtml(t('adm_top_cars'))}</h3>
          </div>
          ${data.top_cars.length ? data.top_cars.map((c) => `
            <div class="top-car-row">
              <img src="${escapeHtml(c.image_url || '/images/car-creta.jpg')}" alt="${escapeHtml(c.name)}" />
              <div style="flex:1;">
                <strong style="display:block;font-size:0.92rem;">${escapeHtml(c.name)}</strong>
                <small class="text-muted">${escapeHtml(c.brand)} · ${c.bookings_count} bookings</small>
              </div>
              <strong>${formatINR(c.revenue)}</strong>
            </div>
          `).join('') : '<p class="text-muted">No booking data yet.</p>'}
        </div>

        <div class="panel-card" style="margin:0;">
          <div class="panel-header">
            <h3>${escapeHtml(t('adm_fleet_dist'))}</h3>
          </div>
          ${data.fuel_distribution.map((f) => `
            <div class="bar-row">
              <div class="bar-row-top"><span>${escapeHtml(f.fuel_type)}</span><span>${f.count}</span></div>
              <div class="bar-track"><div class="bar-fill" style="width:${Math.round((f.count / totalCarsForBar) * 100)}%;background:#2563eb;"></div></div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  async function renderCars(search = '') {
    const content = document.getElementById('adminContent');
    content.innerHTML = '<div class="spinner"></div>';
    const res = await window.SCR.apiFetch(`/api/admin/cars${search ? `?search=${encodeURIComponent(search)}` : ''}`);
    carsCache = res.cars || [];
    const { escapeHtml, formatINR } = window.SCR;

    content.innerHTML = `
      <div class="panel-card">
        <div class="panel-header">
          <h3>Fleet Inventory (${carsCache.length})</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <input id="adminCarSearch" class="input" placeholder="Search name, brand, city..." value="${escapeHtml(search)}" style="width:230px;min-height:38px;" />
            <button type="button" class="btn btn-primary btn-sm" id="btnAddCarPanel">+ Add New Car</button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Vehicle</th>
                <th>Reg No.</th>
                <th>Specs</th>
                <th>City</th>
                <th>Rate/Day</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${carsCache.map((c) => `
                <tr>
                  <td>
                    <div class="table-car-cell">
                      <img src="${escapeHtml(c.image_url || '/images/car-creta.jpg')}" alt="${escapeHtml(c.name)}" />
                      <div>
                        <strong>${escapeHtml(c.name)}</strong><br/>
                        <small class="text-muted">${escapeHtml(c.brand)} · ${c.model_year} · ${escapeHtml(c.category)}</small>
                      </div>
                    </div>
                  </td>
                  <td><code>${escapeHtml(c.registration_number)}</code></td>
                  <td>${escapeHtml(c.fuel_type)} · ${escapeHtml(c.transmission)} · ${c.seating_capacity}S</td>
                  <td>${escapeHtml(c.location)}</td>
                  <td><strong>${formatINR(c.price_per_day)}</strong></td>
                  <td><span class="badge ${c.is_archived ? 'badge-red' : 'badge-green'}">${c.is_archived ? 'Archived' : 'Active'}</span></td>
                  <td>
                    <div style="display:flex;gap:6px;">
                      <button type="button" class="btn btn-outline btn-sm" data-edit-car="${c.id}">Edit</button>
                      <button type="button" class="btn ${c.is_archived ? 'btn-primary' : 'btn-danger-soft'} btn-sm" data-toggle-archive="${c.id}" data-archived="${c.is_archived}">
                        ${c.is_archived ? 'Restore' : 'Archive'}
                      </button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('btnAddCarPanel').addEventListener('click', () => openCarModal(null));
    const searchEl = document.getElementById('adminCarSearch');
    searchEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') renderCars(searchEl.value.trim());
    });

    content.querySelectorAll('[data-edit-car]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const car = carsCache.find((x) => x.id === Number(btn.dataset.editCar));
        if (car) openCarModal(car);
      });
    });

    content.querySelectorAll('[data-toggle-archive]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const isArchived = btn.dataset.archived === 'true';
        try {
          const r = await window.SCR.apiFetch(`/api/admin/cars/${btn.dataset.toggleArchive}/archive`, {
            method: 'PATCH',
            body: JSON.stringify({ is_archived: !isArchived })
          });
          window.SCR.showToast(r.message, 'success');
          renderCars(search);
        } catch (err) {
          window.SCR.showToast(err.message, 'error');
        }
      });
    });
  }

  async function renderBookings(status = 'all', search = '') {
    const content = document.getElementById('adminContent');
    content.innerHTML = '<div class="spinner"></div>';
    const qs = new URLSearchParams();
    if (status && status !== 'all') qs.set('status', status);
    if (search) qs.set('search', search);
    const res = await window.SCR.apiFetch(`/api/admin/bookings?${qs.toString()}`);
    const list = res.bookings || [];
    const { escapeHtml, formatINR, formatDate, statusBadgeClass } = window.SCR;

    content.innerHTML = `
      <div class="panel-card">
        <div class="panel-header">
          <h3>All Bookings (${list.length})</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <input id="adminBkSearch" class="input" placeholder="Search code, user, car..." value="${escapeHtml(search)}" style="width:210px;min-height:38px;" />
            <select id="adminBkStatus" class="select" style="width:150px;min-height:38px;">
              <option value="all" ${status === 'all' ? 'selected' : ''}>All Statuses</option>
              <option value="pending" ${status === 'pending' ? 'selected' : ''}>Pending</option>
              <option value="confirmed" ${status === 'confirmed' ? 'selected' : ''}>Confirmed</option>
              <option value="ongoing" ${status === 'ongoing' ? 'selected' : ''}>Ongoing</option>
              <option value="completed" ${status === 'completed' ? 'selected' : ''}>Completed</option>
              <option value="cancelled" ${status === 'cancelled' ? 'selected' : ''}>Cancelled</option>
            </select>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Customer</th>
                <th>Car</th>
                <th>Dates</th>
                <th>Total</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Update</th>
              </tr>
            </thead>
            <tbody>
              ${list.length ? list.map((b) => `
                <tr>
                  <td><code style="font-weight:700;">${escapeHtml(b.booking_code)}</code></td>
                  <td>
                    <strong>${escapeHtml(b.customer_name)}</strong><br/>
                    <small class="text-muted">${escapeHtml(b.customer_email)}</small>
                  </td>
                  <td>${escapeHtml(b.car_name)}</td>
                  <td>${formatDate(b.pickup_date)}<br/><small class="text-muted">to ${formatDate(b.return_date)} (${b.total_days}d)</small></td>
                  <td><strong>${formatINR(b.total_amount)}</strong></td>
                  <td><span class="badge ${statusBadgeClass(b.payment_status)}">${escapeHtml(b.payment_status.toUpperCase())}</span></td>
                  <td><span class="badge ${statusBadgeClass(b.status)}">${escapeHtml(b.status.toUpperCase())}</span></td>
                  <td>
                    ${['pending', 'expired'].includes(b.status) && b.payment_status !== 'paid'
                      ? `<button type="button" class="btn btn-danger-soft btn-sm" data-bk-cancel="${b.id}">Cancel</button>`
                      : `<select class="status-select" data-bk-status="${b.id}">
                          ${['confirmed', 'ongoing', 'completed', 'cancelled'].map((s) =>
                            `<option value="${s}" ${b.status === s ? 'selected' : ''}>${s.charAt(0).toUpperCase() + s.slice(1)}</option>`
                          ).join('')}
                        </select>`}
                  </td>
                </tr>
              `).join('') : '<tr><td colspan="8" style="text-align:center;color:var(--ink-muted);padding:28px;">No bookings found.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('adminBkStatus').addEventListener('change', (e) => {
      renderBookings(e.target.value, document.getElementById('adminBkSearch').value.trim());
    });
    document.getElementById('adminBkSearch').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') renderBookings(document.getElementById('adminBkStatus').value, e.target.value.trim());
    });

    content.querySelectorAll('[data-bk-status]').forEach((sel) => {
      sel.addEventListener('change', async () => {
        try {
          const r = await window.SCR.apiFetch(`/api/admin/bookings/${sel.dataset.bkStatus}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status: sel.value })
          });
          window.SCR.showToast(r.message, 'success');
          renderBookings(status, search);
        } catch (err) {
          window.SCR.showToast(err.message, 'error');
          renderBookings(status, search);
        }
      });
    });

    content.querySelectorAll('[data-bk-cancel]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          const r = await window.SCR.apiFetch(`/api/admin/bookings/${btn.dataset.bkCancel}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status: 'cancelled' })
          });
          window.SCR.showToast(r.message, 'success');
          renderBookings(status, search);
        } catch (err) {
          window.SCR.showToast(err.message, 'error');
        }
      });
    });
  }

  async function renderCustomers(search = '') {
    const content = document.getElementById('adminContent');
    content.innerHTML = '<div class="spinner"></div>';
    const res = await window.SCR.apiFetch(`/api/admin/customers${search ? `?search=${encodeURIComponent(search)}` : ''}`);
    const list = res.customers || [];
    const { escapeHtml, formatINR, formatDate } = window.SCR;

    content.innerHTML = `
      <div class="panel-card">
        <div class="panel-header">
          <h3>Registered Customers (${list.length})</h3>
          <input id="adminCustSearch" class="input" placeholder="Search name, email, phone..." value="${escapeHtml(search)}" style="width:240px;min-height:38px;" />
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Phone</th>
                <th>License No.</th>
                <th>Bookings</th>
                <th>Total Spent</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              ${list.length ? list.map((u) => `
                <tr>
                  <td>
                    <strong>${escapeHtml(u.full_name)}</strong><br/>
                    <small class="text-muted">${escapeHtml(u.email)}</small>
                  </td>
                  <td>${escapeHtml(u.phone)}</td>
                  <td><code>${escapeHtml(u.license_number || '—')}</code></td>
                  <td><span class="badge badge-blue">${u.total_bookings}</span></td>
                  <td><strong>${formatINR(u.total_spent)}</strong></td>
                  <td>${formatDate(u.created_at)}</td>
                </tr>
              `).join('') : '<tr><td colspan="6" style="text-align:center;padding:28px;" class="text-muted">No customers found.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('adminCustSearch').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') renderCustomers(e.target.value.trim());
    });
  }

  async function renderPayments(status = 'all') {
    const content = document.getElementById('adminContent');
    content.innerHTML = '<div class="spinner"></div>';
    const res = await window.SCR.apiFetch(`/api/admin/payments?status=${encodeURIComponent(status)}`);
    const list = res.payments || [];
    const { escapeHtml, formatINR, formatDate, statusBadgeClass } = window.SCR;

    content.innerHTML = `
      <div class="panel-card">
        <div class="panel-header">
          <h3>Payment Logs (${list.length})</h3>
          <select id="adminPayStatus" class="select" style="width:160px;min-height:38px;">
            <option value="all" ${status === 'all' ? 'selected' : ''}>All Payments</option>
            <option value="paid" ${status === 'paid' ? 'selected' : ''}>Paid</option>
            <option value="created" ${status === 'created' ? 'selected' : ''}>Created</option>
            <option value="failed" ${status === 'failed' ? 'selected' : ''}>Failed</option>
          </select>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Payment ID</th>
                <th>Booking</th>
                <th>Customer</th>
                <th>Method</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              ${list.length ? list.map((p) => `
                <tr>
                  <td><code style="font-size:0.78rem;">${escapeHtml(p.razorpay_order_id)}</code></td>
                  <td><code style="font-size:0.78rem;">${escapeHtml(p.razorpay_payment_id || '—')}</code></td>
                  <td><strong>${escapeHtml(p.booking_code)}</strong><br/><small class="text-muted">${escapeHtml(p.car_name)}</small></td>
                  <td>${escapeHtml(p.customer_name)}</td>
                  <td>${escapeHtml(p.payment_method || '—')} <span class="badge badge-slate">${escapeHtml(p.mode)}</span></td>
                  <td><strong>${formatINR(p.amount)}</strong></td>
                  <td><span class="badge ${statusBadgeClass(p.status)}">${escapeHtml(p.status.toUpperCase())}</span></td>
                  <td>${formatDate(p.paid_at || p.created_at)}</td>
                </tr>
              `).join('') : '<tr><td colspan="8" style="text-align:center;padding:28px;" class="text-muted">No payments found.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('adminPayStatus').addEventListener('change', (e) => renderPayments(e.target.value));
  }

  async function renderReviews() {
    const content = document.getElementById('adminContent');
    content.innerHTML = '<div class="spinner"></div>';
    const res = await window.SCR.apiFetch('/api/admin/reviews');
    const list = res.reviews || [];
    const { escapeHtml, formatDate } = window.SCR;

    content.innerHTML = `
      <div class="panel-card">
        <div class="panel-header">
          <h3>Customer Reviews (${list.length})</h3>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Car</th>
                <th>Rating</th>
                <th>Comment</th>
                <th>Date</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${list.length ? list.map((r) => `
                <tr>
                  <td><strong>${escapeHtml(r.customer_name)}</strong><br/><small class="text-muted">${escapeHtml(r.customer_email)}</small></td>
                  <td>${escapeHtml(r.car_name)}</td>
                  <td><span class="stars" style="margin:0;">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span></td>
                  <td style="max-width:340px;">${escapeHtml(r.comment)}</td>
                  <td>${formatDate(r.created_at)}</td>
                  <td><button type="button" class="btn btn-danger-soft btn-sm" data-del-review="${r.id}">Delete</button></td>
                </tr>
              `).join('') : '<tr><td colspan="6" style="text-align:center;padding:28px;" class="text-muted">No reviews yet.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    content.querySelectorAll('[data-del-review]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this review permanently?')) return;
        try {
          const r = await window.SCR.apiFetch(`/api/admin/reviews/${btn.dataset.delReview}`, { method: 'DELETE' });
          window.SCR.showToast(r.message, 'success');
          renderReviews();
        } catch (err) {
          window.SCR.showToast(err.message, 'error');
        }
      });
    });
  }

  async function loadTab(tab) {
    setActiveNav(tab);
    try {
      if (tab === 'overview') await renderOverview();
      else if (tab === 'cars') await renderCars();
      else if (tab === 'bookings') await renderBookings();
      else if (tab === 'customers') await renderCustomers();
      else if (tab === 'payments') await renderPayments();
      else if (tab === 'reviews') await renderReviews();
    } catch (err) {
      window.SCR.showToast(err.message, 'error');
      document.getElementById('adminContent').innerHTML = `
        <div class="empty-state"><h3>Failed to load data</h3><p>${window.SCR.escapeHtml(err.message)}</p></div>
      `;
    }
  }

  // Add / Edit Car Modal
  function openCarModal(car) {
    const modal = document.getElementById('carModal');
    const isEdit = Boolean(car);
    document.getElementById('carModalTitle').textContent = isEdit ? `Edit ${car.name}` : 'Add New Car';
    document.getElementById('carFormSubmit').textContent = isEdit ? 'Update Car' : 'Add Car to Fleet';
    document.getElementById('carFormId').value = isEdit ? car.id : '';
    document.getElementById('carName').value = isEdit ? car.name : '';
    document.getElementById('carBrand').value = isEdit ? car.brand : '';
    document.getElementById('carReg').value = isEdit ? car.registration_number : '';
    document.getElementById('carYear').value = isEdit ? car.model_year : 2025;
    document.getElementById('carCategory').value = isEdit ? car.category : 'SUV';
    document.getElementById('carFuel').value = isEdit ? car.fuel_type : 'Petrol';
    document.getElementById('carTransmission').value = isEdit ? car.transmission : 'Automatic';
    document.getElementById('carSeats').value = isEdit ? car.seating_capacity : 5;
    document.getElementById('carPrice').value = isEdit ? car.price_per_day : 2500;
    document.getElementById('carLocation').value = isEdit ? car.location : 'New Delhi';
    document.getElementById('carMileage').value = isEdit ? (car.mileage || '') : '';
    document.getElementById('carColor').value = isEdit ? (car.color || '') : '';
    document.getElementById('carFeatures').value = isEdit && Array.isArray(car.features) ? car.features.join(', ') : '';
    document.getElementById('carDescription').value = isEdit ? (car.description || '') : '';
    document.getElementById('carImageFile').value = '';

    const imgUrl = isEdit ? (car.image_url || '/images/car-creta.jpg') : '/images/car-creta.jpg';
    document.getElementById('carImageUrl').value = imgUrl;
    document.querySelectorAll('#imagePresetGrid .preset-thumb').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.img === imgUrl);
    });

    modal.classList.add('open');
  }

  function closeCarModal() {
    document.getElementById('carModal').classList.remove('open');
  }

  async function initAdminApp() {
    window.SCR_I18N.bindLangToggle();

    const user = window.SCR.getUser();
    const token = window.SCR.getToken();

    if (!token || !user || user.role !== 'admin') {
      document.getElementById('adminGate').classList.remove('hidden');
      document.getElementById('adminShell').classList.add('hidden');
      return;
    }

    // Verify admin token is valid
    try {
      const me = await window.SCR.apiFetch('/api/auth/me');
      if (me.user.role !== 'admin') throw new Error('Admin role required');
      window.SCR.setSession(null, me.user);
    } catch {
      window.SCR.clearSession();
      document.getElementById('adminGate').classList.remove('hidden');
      document.getElementById('adminShell').classList.add('hidden');
      return;
    }

    document.getElementById('adminGate').classList.add('hidden');
    document.getElementById('adminShell').classList.remove('hidden');
    await loadTab('overview');
  }

  document.addEventListener('DOMContentLoaded', () => {
    // Admin Login Gate
    document.getElementById('admFillBtn').addEventListener('click', () => {
      document.getElementById('admLoginEmail').value = 'admin@smartcar.in';
      document.getElementById('admLoginPassword').value = 'Admin@123';
    });

    document.getElementById('adminLoginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await window.SCR.apiFetch('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            email: document.getElementById('admLoginEmail').value.trim(),
            password: document.getElementById('admLoginPassword').value
          })
        });
        if (res.user.role !== 'admin') {
          window.SCR.showToast('This account does not have Admin privileges.', 'error');
          return;
        }
        window.SCR.setSession(res.token, res.user);
        window.SCR.showToast('Welcome to SmartDrive Admin!', 'success');
        await initAdminApp();
      } catch (err) {
        window.SCR.showToast(err.message, 'error');
      }
    });

    // Sidebar Navigation
    document.querySelectorAll('.admin-nav-btn[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => loadTab(btn.dataset.tab));
    });

    document.getElementById('adminLogoutBtn').addEventListener('click', () => {
      window.SCR.clearSession();
      window.location.href = '/';
    });

    document.getElementById('btnAddCarTop').addEventListener('click', () => openCarModal(null));
    document.getElementById('carModalClose').addEventListener('click', closeCarModal);
    document.getElementById('carModalCancel').addEventListener('click', closeCarModal);

    document.querySelectorAll('#imagePresetGrid .preset-thumb').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#imagePresetGrid .preset-thumb').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('carImageUrl').value = btn.dataset.img;
      });
    });

    document.getElementById('carForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('carFormId').value;
      const fd = new FormData();
      fd.append('name', document.getElementById('carName').value.trim());
      fd.append('brand', document.getElementById('carBrand').value.trim());
      fd.append('registration_number', document.getElementById('carReg').value.trim());
      fd.append('model_year', document.getElementById('carYear').value);
      fd.append('category', document.getElementById('carCategory').value);
      fd.append('fuel_type', document.getElementById('carFuel').value);
      fd.append('transmission', document.getElementById('carTransmission').value);
      fd.append('seating_capacity', document.getElementById('carSeats').value);
      fd.append('price_per_day', document.getElementById('carPrice').value);
      fd.append('location', document.getElementById('carLocation').value.trim());
      fd.append('mileage', document.getElementById('carMileage').value.trim());
      fd.append('color', document.getElementById('carColor').value.trim());
      fd.append('features', document.getElementById('carFeatures').value.trim());
      fd.append('description', document.getElementById('carDescription').value.trim());
      fd.append('image_url', document.getElementById('carImageUrl').value);

      const fileInput = document.getElementById('carImageFile');
      if (fileInput.files && fileInput.files[0]) {
        fd.append('image', fileInput.files[0]);
      }

      const submitBtn = document.getElementById('carFormSubmit');
      submitBtn.disabled = true;
      try {
        const res = await window.SCR.apiFetch(id ? `/api/admin/cars/${id}` : '/api/admin/cars', {
          method: id ? 'PUT' : 'POST',
          body: fd
        });
        window.SCR.showToast(res.message, 'success');
        closeCarModal();
        loadTab('cars');
      } catch (err) {
        window.SCR.showToast(err.message, 'error');
      } finally {
        submitBtn.disabled = false;
      }
    });

    window.addEventListener('scr:langchange', () => {
      if (!document.getElementById('adminShell').classList.contains('hidden')) {
        loadTab(activeTab);
      }
    });

    initAdminApp();
  });
})();
