const SAMPLE_EMAIL_HTML = `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Welcome</title>
  </head>
  <body style="margin:0;padding:32px;background-color:#f4f4f5;font-family:Arial,sans-serif;">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px;border:1px solid #e4e4e7;">
      <tr>
        <td>
          <h2 style="margin:0 0 12px;color:#18181b;font-size:20px;">Hey there,</h2>
          <p style="margin:0 0 16px;color:#3f3f46;font-size:15px;line-height:1.6;">
            Thanks for checking out our latest update. Everything in this template stays 100% identical after adding the invisible tracking pixel.
          </p>
          <a href="https://example.com" style="display:inline-block;padding:10px 20px;background:#18181b;color:#ffffff;text-decoration:none;border-radius:8px;font-size:14px;">
            View Details
          </a>
        </td>
      </tr>
    </table>
  </body>
</html>`;

const state = {
  authenticated: false,
  campaigns: [],
  selectedId: null,
  selectedForDelete: new Set(),
  lastCheckedIndex: null,
  showPreviewInDetail: false,
  lastCreated: null,
};

// DOM references
const loginScreen = document.getElementById("login-screen");
const appScreen = document.getElementById("app-screen");
const loginForm = document.getElementById("login-form");
const loginPassword = document.getElementById("login-password");
const togglePasswordBtn = document.getElementById("toggle-password");
const loginError = document.getElementById("login-error");

const tabResultsBtn = document.getElementById("tab-results");
const tabInjectorBtn = document.getElementById("tab-injector");
const viewResults = document.getElementById("view-results");
const viewInjector = document.getElementById("view-injector");
const refreshBtn = document.getElementById("refresh-btn");
const logoutBtn = document.getElementById("logout-btn");

const kpiCampaigns = document.getElementById("kpi-campaigns");
const kpiOpens = document.getElementById("kpi-opens");
const kpiUnique = document.getElementById("kpi-unique");
const kpiOpenedCount = document.getElementById("kpi-opened-count");
const emptyState = document.getElementById("empty-state");
const resultsLayout = document.getElementById("results-layout");
const searchInput = document.getElementById("search-input");
const selectAllCheckbox = document.getElementById("select-all-checkbox");
const selectedCountLabel = document.getElementById("selected-count-label");
const bulkDeleteBtn = document.getElementById("bulk-delete-btn");
const campaignListEl = document.getElementById("campaign-list");
const campaignDetailEl = document.getElementById("campaign-detail");
const goInjectorBtn = document.getElementById("go-injector-btn");

const injectorForm = document.getElementById("injector-form");
const injName = document.getElementById("inj-name");
const injRecipient = document.getElementById("inj-recipient");
const injRich = document.getElementById("inj-rich");
const injHtml = document.getElementById("inj-html");
const injError = document.getElementById("inj-error");
const loadSampleBtn = document.getElementById("load-sample-btn");
const clearInjectorBtn = document.getElementById("clear-injector-btn");

const injResult = document.getElementById("inj-result");
const resTitle = document.getElementById("res-title");
const resPerPerson = document.getElementById("res-per-person");
const resPerPersonList = document.getElementById("res-per-person-list");
const copyRichBtn = document.getElementById("copy-rich-btn");

let activeEditorMode = "rich";

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatDate(iso) {
  if (!iso) return "Never";
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "medium",
  });
}

function countUniqueOpens(campaign) {
  const keys = new Set(
    (campaign.opens || []).map((o) => o.recipient || o.id || o.timestamp)
  );
  return keys.size;
}

function buildPersonPixelUrl(campaign, person) {
  return `${campaign.pixelUrl}?r=${encodeURIComponent(person)}`;
}

function buildPersonTrackedHtml(campaign, person) {
  return campaign.trackedHtml.replace(
    campaign.pixelUrl,
    buildPersonPixelUrl(campaign, person)
  );
}

function renderPerPersonList(container, campaign) {
  const people = Array.isArray(campaign.recipients) ? campaign.recipients : [];
  if (people.length === 0) return;

  container.innerHTML = people
    .map(
      (person, idx) => `
      <div class="per-person-row">
        <span class="per-person-name">${escapeHtml(person)}</span>
        <button type="button" class="btn btn-primary btn-sm person-copy-btn" data-idx="${idx}">
          Copy for Outlook / Gmail
        </button>
      </div>
    `
    )
    .join("");

  container.querySelectorAll(".person-copy-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const person = people[Number(btn.getAttribute("data-idx"))];
      copyRichEmail(
        buildPersonTrackedHtml(campaign, person),
        btn,
        "Copy for Outlook / Gmail"
      );
    });
  });
}

function switchTab(tab) {
  if (tab === "results") {
    tabResultsBtn.classList.add("active");
    tabInjectorBtn.classList.remove("active");
    viewResults.classList.remove("hidden");
    viewInjector.classList.add("hidden");
  } else {
    tabInjectorBtn.classList.add("active");
    tabResultsBtn.classList.remove("active");
    viewInjector.classList.remove("hidden");
    viewResults.classList.add("hidden");
  }
}

function showScreen(authenticated) {
  state.authenticated = authenticated;
  if (authenticated) {
    loginScreen.classList.add("hidden");
    appScreen.classList.remove("hidden");
  } else {
    appScreen.classList.add("hidden");
    loginScreen.classList.remove("hidden");
  }
}

async function copyWithFeedback(text, btn, defaultLabel) {
  await navigator.clipboard.writeText(text);
  btn.textContent = "Copied!";
  setTimeout(() => {
    btn.textContent = defaultLabel;
  }, 1800);
}

async function copyRichEmail(htmlContent, btn, defaultLabel) {
  const temp = document.createElement("div");
  temp.innerHTML = htmlContent;
  const plainText = temp.innerText || temp.textContent || "";

  if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
    const htmlBlob = new Blob([htmlContent], { type: "text/html" });
    const textBlob = new Blob([plainText], { type: "text/plain" });
    await navigator.clipboard.write([
      new ClipboardItem({
        "text/html": htmlBlob,
        "text/plain": textBlob,
      }),
    ]);
  } else {
    await navigator.clipboard.writeText(htmlContent);
  }

  btn.textContent = "Copied for Outlook / Gmail!";
  setTimeout(() => {
    btn.textContent = defaultLabel;
  }, 2000);
}

async function fetchStatus() {
  const res = await fetch("/api/auth/status", { cache: "no-store" });
  const data = await res.json();
  showScreen(Boolean(data.authenticated));
  if (data.authenticated) {
    await fetchCampaigns();
  }
}

async function fetchCampaigns() {
  const res = await fetch("/api/campaigns", { cache: "no-store" });
  if (res.status === 401) {
    showScreen(false);
    return;
  }
  const data = await res.json();
  state.campaigns = data.campaigns || [];

  if (!state.selectedId && state.campaigns.length > 0) {
    state.selectedId = state.campaigns[0].id;
  }
  renderResults();
}

function renderResults() {
  const campaigns = state.campaigns;
  const totalOpens = campaigns.reduce((sum, c) => sum + (c.opens?.length || 0), 0);
  const totalUnique = campaigns.reduce((sum, c) => sum + countUniqueOpens(c), 0);
  const openedCount = campaigns.filter((c) => (c.opens?.length || 0) > 0).length;

  kpiCampaigns.textContent = String(campaigns.length);
  kpiOpens.textContent = String(totalOpens);
  kpiUnique.textContent = String(totalUnique);
  kpiOpenedCount.textContent = String(openedCount);

  if (campaigns.length === 0) {
    emptyState.classList.remove("hidden");
    resultsLayout.classList.add("hidden");
    return;
  }

  emptyState.classList.add("hidden");
  resultsLayout.classList.remove("hidden");

  const q = searchInput.value.trim().toLowerCase();
  const filtered = q
    ? campaigns.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.recipient || "").toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q)
      )
    : campaigns;

  // Prune any deleted IDs from selectedForDelete
  const validIds = new Set(campaigns.map((c) => c.id));
  for (const id of state.selectedForDelete) {
    if (!validIds.has(id)) state.selectedForDelete.delete(id);
  }

  const checkedInFiltered = filtered.filter((c) => state.selectedForDelete.has(c.id)).length;
  selectAllCheckbox.checked =
    filtered.length > 0 && checkedInFiltered === filtered.length;
  selectAllCheckbox.indeterminate =
    checkedInFiltered > 0 && checkedInFiltered < filtered.length;

  const totalChecked = state.selectedForDelete.size;
  selectedCountLabel.textContent =
    totalChecked > 0 ? `${totalChecked} selected` : "Select all";
  bulkDeleteBtn.classList.toggle("hidden", totalChecked === 0);
  bulkDeleteBtn.textContent = `Delete Selected (${totalChecked})`;

  campaignListEl.innerHTML = filtered
    .map((c, index) => {
      const opensCount = c.opens?.length || 0;
      const unique = countUniqueOpens(c);
      const isSelected = c.id === state.selectedId;
      const isChecked = state.selectedForDelete.has(c.id);
      return `
        <div class="campaign-row ${isSelected ? "active" : ""} ${isChecked ? "bulk-checked" : ""}" data-id="${escapeHtml(c.id)}" data-index="${index}">
          <input
            type="checkbox"
            class="campaign-checkbox"
            data-id="${escapeHtml(c.id)}"
            data-index="${index}"
            ${isChecked ? "checked" : ""}
            aria-label="Select ${escapeHtml(c.name)}"
          />
          <div class="campaign-row-body">
            <div class="campaign-item-top">
              <span class="campaign-item-name">${escapeHtml(c.name)}</span>
              <span class="pill ${opensCount > 0 ? "has-opens" : ""}">${opensCount} ${opensCount === 1 ? "open" : "opens"}</span>
            </div>
            ${c.recipient ? `<div class="campaign-item-sub">${escapeHtml(c.recipient)}</div>` : ""}
            <div class="campaign-item-meta">
              <span>${unique} unique</span>
              <span>${c.lastOpenedAt ? `Last: ${new Date(c.lastOpenedAt).toLocaleDateString()}` : "Unopened"}</span>
            </div>
          </div>
        </div>
      `;
    })
    .join("");

  function applyRangeSelection(index, shouldCheck) {
    if (state.lastCheckedIndex !== null) {
      const start = Math.min(state.lastCheckedIndex, index);
      const end = Math.max(state.lastCheckedIndex, index);
      for (let i = start; i <= end; i += 1) {
        const item = filtered[i];
        if (!item) continue;
        if (shouldCheck) {
          state.selectedForDelete.add(item.id);
        } else {
          state.selectedForDelete.delete(item.id);
        }
      }
    }
  }

  campaignListEl.querySelectorAll(".campaign-checkbox").forEach((cb) => {
    cb.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = cb.getAttribute("data-id");
      const index = Number(cb.getAttribute("data-index"));
      const checked = cb.checked;

      if (e.shiftKey && state.lastCheckedIndex !== null) {
        applyRangeSelection(index, checked);
      } else if (checked) {
        state.selectedForDelete.add(id);
      } else {
        state.selectedForDelete.delete(id);
      }
      state.lastCheckedIndex = index;
      renderResults();
    });
  });

  campaignListEl.querySelectorAll(".campaign-row").forEach((el) => {
    el.addEventListener("click", (e) => {
      const id = el.getAttribute("data-id");
      const index = Number(el.getAttribute("data-index"));

      if (e.shiftKey) {
        const shouldCheck = !state.selectedForDelete.has(id);
        if (state.lastCheckedIndex !== null) {
          applyRangeSelection(index, shouldCheck);
        } else if (shouldCheck) {
          state.selectedForDelete.add(id);
        } else {
          state.selectedForDelete.delete(id);
        }
        state.lastCheckedIndex = index;
        renderResults();
        return;
      }

      state.selectedId = id;
      state.lastCheckedIndex = index;
      state.showPreviewInDetail = false;
      renderResults();
    });
  });

  const selected =
    filtered.find((c) => c.id === state.selectedId) ||
    campaigns.find((c) => c.id === state.selectedId) ||
    filtered[0];

  if (!selected) {
    campaignDetailEl.innerHTML = `<p style="color:var(--text-muted);font-size:13px;">No matching campaigns.</p>`;
    return;
  }

  state.selectedId = selected.id;
  const opens = selected.opens || [];

  campaignDetailEl.innerHTML = `
    <div class="detail-header">
      <div>
        <h3>${escapeHtml(selected.name)}</h3>
        <div class="detail-meta">
          ${selected.recipient ? `<span>To: ${escapeHtml(selected.recipient)}</span>` : ""}
          <span>ID: ${escapeHtml(selected.id)}</span>
          <span>Created: ${escapeHtml(formatDate(selected.createdAt))}</span>
        </div>
      </div>
      <div class="btn-group">
        <button type="button" id="detail-copy-rich" class="btn btn-primary btn-sm">Copy for Outlook / Gmail</button>
        <button type="button" id="detail-copy-html" class="btn btn-secondary btn-sm">Copy Raw HTML</button>
        <button type="button" id="detail-test-pixel" class="btn btn-secondary btn-sm">Test Pixel</button>
        <button type="button" id="detail-toggle-preview" class="btn btn-secondary btn-sm">${state.showPreviewInDetail ? "Hide Preview" : "Preview Email"}</button>
        <button type="button" id="detail-delete" class="btn btn-danger-outline btn-sm">Delete</button>
      </div>
    </div>

    ${
      state.showPreviewInDetail
        ? `<div class="preview-box" style="margin-top:16px;height:280px;">
            <div class="preview-header"><span>Sandboxed Email Preview</span></div>
            <iframe class="preview-frame" sandbox="" srcdoc="${escapeHtml(selected.originalHtml)}"></iframe>
          </div>`
        : ""
    }

    <div style="margin-top:18px;display:flex;justify-content:space-between;align-items:center;">
      <strong style="font-size:13px;">Open Events (${opens.length})</strong>
      <span style="font-size:12px;color:var(--text-muted);">Unique: ${countUniqueOpens(selected)}</span>
    </div>

    ${
      Array.isArray(selected.recipients) && selected.recipients.length > 0
        ? `<div class="code-box" style="margin-top:12px;">
            <div class="code-box-header">
              <span>Per-Person Tracked Copies</span>
            </div>
            <div id="detail-per-person-list" class="per-person-list"></div>
          </div>`
        : ""
    }

    ${
      opens.length === 0
        ? `<div style="margin-top:12px;padding:28px;border:1px solid var(--border);border-radius:12px;text-align:center;color:var(--text-dim);font-size:12px;">
            No opens recorded yet. Send the tracked HTML or click "Test Pixel" to verify.
          </div>`
        : `<div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Person</th>
                  <th>Opened At</th>
                  <th>Device</th>
                  <th>Client</th>
                  <th>Location</th>
                </tr>
              </thead>
              <tbody>
                ${opens
                  .map(
                    (o) => `
                  <tr>
                    <td>${escapeHtml(o.recipient || selected.recipient || "Shared link")}</td>
                    <td>${escapeHtml(formatDate(o.timestamp))}</td>
                    <td><span class="pill">${escapeHtml(o.device || "Unknown")}</span></td>
                    <td><span class="pill">${escapeHtml(o.client || "Unknown")}</span></td>
                    <td>${escapeHtml(o.location || "Unknown")}${o.timezone ? ` <span style="color:var(--text-dim);">(${escapeHtml(o.timezone)})</span>` : ""}</td>
                  </tr>
                `
                  )
                  .join("")}
              </tbody>
            </table>
          </div>`
    }
  `;

  document.getElementById("detail-copy-rich").addEventListener("click", (e) => {
    copyRichEmail(selected.trackedHtml, e.target, "Copy for Outlook / Gmail");
  });

  document.getElementById("detail-copy-html").addEventListener("click", (e) => {
    copyWithFeedback(selected.trackedHtml, e.target, "Copy Raw HTML");
  });

  document.getElementById("detail-test-pixel").addEventListener("click", async (e) => {
    e.target.disabled = true;
    e.target.textContent = "Firing...";
    await fetch(selected.pixelUrl, { cache: "no-store" });
    await fetchCampaigns();
  });

  document.getElementById("detail-toggle-preview").addEventListener("click", () => {
    state.showPreviewInDetail = !state.showPreviewInDetail;
    renderResults();
  });

  document.getElementById("detail-delete").addEventListener("click", async (e) => {
    e.target.disabled = true;
    const res = await fetch(`/api/campaigns/${selected.id}`, { method: "DELETE" });
    if (res.ok) {
      state.selectedId = null;
      await fetchCampaigns();
    }
  });

  const detailPerPersonList = document.getElementById("detail-per-person-list");
  if (detailPerPersonList) {
    renderPerPersonList(detailPerPersonList, selected);
  }
}

// Event listeners
togglePasswordBtn.addEventListener("click", () => {
  const isPwd = loginPassword.type === "password";
  loginPassword.type = isPwd ? "text" : "password";
  togglePasswordBtn.textContent = isPwd ? "Hide" : "Eye";
});

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginError.classList.add("hidden");
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: loginPassword.value }),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    loginError.textContent = data.error || "Invalid password";
    loginError.classList.remove("hidden");
    return;
  }

  loginPassword.value = "";
  showScreen(true);
  await fetchCampaigns();
});

logoutBtn.addEventListener("click", async () => {
  await fetch("/api/auth/logout", { method: "POST" });
  state.campaigns = [];
  showScreen(false);
});

refreshBtn.addEventListener("click", fetchCampaigns);
tabResultsBtn.addEventListener("click", () => switchTab("results"));
tabInjectorBtn.addEventListener("click", () => switchTab("injector"));
goInjectorBtn.addEventListener("click", () => switchTab("injector"));
searchInput.addEventListener("input", renderResults);

selectAllCheckbox.addEventListener("change", () => {
  const q = searchInput.value.trim().toLowerCase();
  const filtered = q
    ? state.campaigns.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.recipient || "").toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q)
      )
    : state.campaigns;

  if (selectAllCheckbox.checked) {
    filtered.forEach((c) => state.selectedForDelete.add(c.id));
  } else {
    filtered.forEach((c) => state.selectedForDelete.delete(c.id));
  }
  state.lastCheckedIndex = null;
  renderResults();
});

bulkDeleteBtn.addEventListener("click", async () => {
  const ids = [...state.selectedForDelete];
  if (ids.length === 0) return;

  bulkDeleteBtn.disabled = true;
  bulkDeleteBtn.textContent = "Deleting...";
  try {
    const res = await fetch("/api/campaigns/bulk-delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids }),
    });
    if (res.ok) {
      state.selectedForDelete.clear();
      state.lastCheckedIndex = null;
      if (ids.includes(state.selectedId)) {
        state.selectedId = null;
      }
      await fetchCampaigns();
    }
  } finally {
    bulkDeleteBtn.disabled = false;
  }
});

// Injector modes & actions
document.querySelectorAll(".mode-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".mode-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    const mode = btn.getAttribute("data-mode");
    if (mode === activeEditorMode) return;

    if (mode === "code") {
      injHtml.value = injRich.innerHTML;
      injRich.classList.add("hidden");
      injHtml.classList.remove("hidden");
    } else {
      injRich.innerHTML = injHtml.value;
      injHtml.classList.add("hidden");
      injRich.classList.remove("hidden");
    }
    activeEditorMode = mode;
  });
});

loadSampleBtn.addEventListener("click", () => {
  injHtml.value = SAMPLE_EMAIL_HTML;
  injRich.innerHTML = SAMPLE_EMAIL_HTML;
  if (!injName.value.trim()) {
    injName.value = "Sample Welcome Email";
  }
});

clearInjectorBtn.addEventListener("click", () => {
  injHtml.value = "";
  injRich.innerHTML = "";
  injResult.classList.add("hidden");
});

injectorForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  injError.classList.add("hidden");

  const htmlPayload =
    activeEditorMode === "rich" ? injRich.innerHTML : injHtml.value;

  if (!htmlPayload.trim()) {
    injError.textContent = "Please paste or type your email content.";
    injError.classList.remove("hidden");
    return;
  }

  const res = await fetch("/api/campaigns", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: injName.value,
      recipient: injRecipient.value,
      html: htmlPayload,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.campaign) {
    injError.textContent = data.error || "Failed to create tracked email";
    injError.classList.remove("hidden");
    return;
  }

  state.lastCreated = data.campaign;
  state.selectedId = data.campaign.id;
  await fetchCampaigns();

  resTitle.textContent = `Tracked Email Ready: ${data.campaign.name}`;

  if (Array.isArray(data.campaign.recipients) && data.campaign.recipients.length > 0) {
    resPerPerson.classList.remove("hidden");
    copyRichBtn.classList.add("hidden");
    renderPerPersonList(resPerPersonList, data.campaign);
  } else {
    resPerPerson.classList.add("hidden");
    copyRichBtn.classList.remove("hidden");
    resPerPersonList.innerHTML = "";
  }

  injResult.classList.remove("hidden");
});

copyRichBtn.addEventListener("click", () => {
  if (state.lastCreated) {
    copyRichEmail(
      state.lastCreated.trackedHtml,
      copyRichBtn,
      "Copy for Outlook / Gmail"
    );
  }
});

// Initialize
fetchStatus();
