(function () {
  const data = window.MEDEDU_DATA;
  if (!data) return;

  // 1. Tabs switching
  const tabBtns = document.querySelectorAll(".tab-btn");
  const tabPanels = document.querySelectorAll(".tab-panel");

  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-tab");
      tabBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      tabPanels.forEach((panel) => {
        panel.classList.toggle("active", panel.id === "tab-" + target);
      });
    });
  });

  // Helper: badge class by platform
  function platformBadgeClass(platform) {
    if (platform === "Telegram") return "badge-tg";
    if (platform === "VK") return "badge-vk";
    if (platform === "MAX") return "badge-max";
    return "badge-video";
  }

  // Helper: factcheck badge class
  function factBadgeClass(status) {
    if (status.includes("Одобрено")) return "badge-teal";
    if (status.includes("Без новых")) return "badge-navy";
    return "badge-amber";
  }

  // 2. Tab 1: Content Plan
  const planGrid = document.getElementById("content-plan-grid");
  const filterChips = document.querySelectorAll("#platform-filters .chip");

  function renderContentPlan(filter) {
    const items = filter === "all"
      ? data.contentPlan
      : data.contentPlan.filter((item) => item.platform === filter);

    planGrid.innerHTML = items.map((item) => `
      <article class="card plan-card">
        <div class="card-meta">
          <div class="meta-left">
            <span class="badge ${platformBadgeClass(item.platform)}">${item.platform}</span>
            <span class="badge badge-soft">${item.rubric}</span>
          </div>
          <span class="plan-day">${item.day}</span>
        </div>
        <h3 class="plan-title">${item.title}</h3>
        <p class="plan-hook">${item.hook}</p>
        <div class="plan-footer">
          <span>Формат: <strong>${item.format}</strong></span>
          <span class="plan-kpi">${item.kpi}</span>
        </div>
        <div>
          <span class="badge ${factBadgeClass(item.factcheck)}">${item.factcheck}</span>
        </div>
      </article>
    `).join("");
  }

  filterChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      filterChips.forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      renderContentPlan(chip.getAttribute("data-filter"));
    });
  });
  renderContentPlan("all");

  // 3. Tab 2: Adapter 1 -> 4
  const presetsContainer = document.getElementById("repurpose-presets");
  const adapterNote = document.getElementById("adapter-note");
  const outTg = document.getElementById("out-tg");
  const outVk = document.getElementById("out-vk");
  const outMax = document.getElementById("out-max");
  const outVideo = document.getElementById("out-video");
  const presetKeys = Object.keys(data.adapterPresets);

  function renderAdapter(key) {
    const preset = data.adapterPresets[key];
    if (!preset) return;
    adapterNote.textContent = preset.note;
    outTg.textContent = preset.tg;
    outVk.textContent = preset.vk;
    outMax.textContent = preset.max;
    outVideo.textContent = preset.video;

    presetsContainer.querySelectorAll(".chip").forEach((c) => {
      c.classList.toggle("active", c.getAttribute("data-preset") === key);
    });
  }

  presetsContainer.innerHTML = presetKeys.map((key, idx) => `
    <button type="button" class="chip ${idx === 0 ? "active" : ""}" data-preset="${key}">
      ${data.adapterPresets[key].label}
    </button>
  `).join("");

  presetsContainer.querySelectorAll(".chip").forEach((btn) => {
    btn.addEventListener("click", () => renderAdapter(btn.getAttribute("data-preset")));
  });
  renderAdapter(presetKeys[0]);

  // 4. Tab 3: AI Video Studio (9:16 simulator)
  const conceptSwitcher = document.getElementById("video-concept-switcher");
  const sceneTimeline = document.getElementById("scene-timeline");
  const phoneTag = document.getElementById("phone-tag");
  const phoneFact = document.getElementById("phone-fact");
  const phoneStyleBadge = document.getElementById("phone-style-badge");
  const phoneSceneTitle = document.getElementById("phone-scene-title");
  const phoneSceneVisual = document.getElementById("phone-scene-visual");
  const phoneCaption = document.getElementById("phone-caption");
  const phoneProgressFill = document.getElementById("phone-progress-fill");
  const phoneTimecode = document.getElementById("phone-timecode");
  const conceptLabel = document.getElementById("studio-concept-label");
  const durationLabel = document.getElementById("studio-duration-label");
  const conceptTitle = document.getElementById("studio-concept-title");
  const conceptHook = document.getElementById("studio-concept-hook");
  const detailVisual = document.getElementById("detail-visual");
  const detailVoice = document.getElementById("detail-voice");
  const detailCaption = document.getElementById("detail-caption");
  const detailFact = document.getElementById("detail-fact");

  let activeConceptIndex = 0;
  let activeSceneIndex = 0;

  function renderStudio() {
    const concept = data.videoConcepts[activeConceptIndex];
    const scene = concept.scenes[activeSceneIndex];

    conceptSwitcher.querySelectorAll(".chip").forEach((btn, idx) => {
      btn.classList.toggle("active", idx === activeConceptIndex);
    });

    conceptLabel.textContent = concept.tag;
    durationLabel.textContent = "Хронометраж: " + concept.duration;
    conceptTitle.textContent = concept.title;
    conceptHook.textContent = concept.hook;

    phoneTag.textContent = concept.tag;
    phoneFact.textContent = concept.factStatus;
    phoneStyleBadge.textContent = scene.styleBadge;
    phoneSceneTitle.textContent = scene.title;
    phoneSceneVisual.textContent = scene.visual;
    phoneCaption.textContent = scene.caption;
    phoneTimecode.textContent = scene.time;
    phoneProgressFill.style.width = ((activeSceneIndex + 1) / concept.scenes.length) * 100 + "%";

    detailVisual.textContent = scene.visual;
    detailVoice.textContent = scene.voice;
    detailCaption.textContent = scene.caption;
    detailFact.textContent = scene.fact;

    sceneTimeline.innerHTML = concept.scenes.map((sc, idx) => `
      <button type="button" class="scene-btn ${idx === activeSceneIndex ? "active" : ""}" data-scene="${idx}">
        <div class="scene-btn-time">${sc.time}</div>
        <div class="scene-btn-name">${sc.name}</div>
      </button>
    `).join("");

    sceneTimeline.querySelectorAll(".scene-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeSceneIndex = Number(btn.getAttribute("data-scene"));
        renderStudio();
      });
    });
  }

  conceptSwitcher.innerHTML = data.videoConcepts.map((c, idx) => `
    <button type="button" class="chip ${idx === 0 ? "active" : ""}" data-concept="${idx}">
      ${c.label}
    </button>
  `).join("");

  conceptSwitcher.querySelectorAll(".chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeConceptIndex = Number(btn.getAttribute("data-concept"));
      activeSceneIndex = 0;
      renderStudio();
    });
  });
  renderStudio();

  // 5. Tab 4: Fact-Check Simulator & Prompts
  const fcStatusPill = document.getElementById("fc-status-pill");
  const fcFeedback = document.getElementById("fc-feedback");
  const fcApproveBtn = document.getElementById("fc-approve-btn");
  const fcClarifyBtn = document.getElementById("fc-clarify-btn");
  const fcResetBtn = document.getElementById("fc-reset-btn");

  fcApproveBtn.addEventListener("click", () => {
    fcStatusPill.className = "status-pill status-approved";
    fcStatusPill.textContent = "Утверждено в продакшен";
    fcFeedback.textContent = "Решение зафиксировано. Выпуск автоматически переходит в этап сборки AI-визуала, озвучки и монтажа — без повторной переписки.";
  });

  fcClarifyBtn.addEventListener("click", () => {
    fcStatusPill.className = "status-pill status-clarify";
    fcStatusPill.textContent = "Нужно уточнение термина";
    fcFeedback.textContent = "Ролик поставлен на паузу до правки редакции. AI-генерация НЕ запускается, пока спорная формулировка не согласована.";
  });

  fcResetBtn.addEventListener("click", () => {
    fcStatusPill.className = "status-pill status-review";
    fcStatusPill.textContent = "Ожидает проверки";
    fcFeedback.textContent = "Нажмите любую кнопку, чтобы посмотреть, как карточка фиксирует решение и двигает ролик дальше по конвейеру.";
  });

  const promptsGrid = document.getElementById("prompts-grid");
  promptsGrid.innerHTML = data.prompts.map((p) => `
    <article class="card prompt-card">
      <div class="card-meta">
        <span class="badge badge-teal">${p.tag}</span>
        <button type="button" class="btn-copy" data-copy-id="${p.id}">Скопировать</button>
      </div>
      <h3 class="prompt-title">${p.title}</h3>
      <p class="prompt-desc">${p.desc}</p>
      <pre class="prompt-pre" id="prompt-${p.id}"></pre>
    </article>
  `).join("");

  data.prompts.forEach((p) => {
    const el = document.getElementById("prompt-" + p.id);
    if (el) el.textContent = p.prompt;
  });

  function copyText(text, btn) {
    const done = () => {
      const original = btn.textContent;
      btn.textContent = "Скопировано";
      btn.classList.add("copied");
      setTimeout(() => {
        btn.textContent = original;
        btn.classList.remove("copied");
      }, 1600);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      done();
    } finally {
      document.body.removeChild(ta);
    }
  }

  promptsGrid.querySelectorAll(".btn-copy").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-copy-id");
      const found = data.prompts.find((item) => item.id === id);
      if (found) copyText(found.prompt, btn);
    });
  });

  // 6. Tab 5: Analytics & Portfolio
  const kpiSummaryGrid = document.getElementById("kpi-summary-grid");
  const analyticsTbody = document.getElementById("analytics-tbody");
  const analyticsNote = document.getElementById("analytics-note");
  const monthBtns = document.querySelectorAll("[data-month]");

  function renderAnalytics(monthKey) {
    const m = data.analytics[monthKey];
    if (!m) return;

    monthBtns.forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-month") === monthKey);
    });

    kpiSummaryGrid.innerHTML = m.summary.map((item) => `
      <div class="kpi-card">
        <div class="kpi-card-label">${item.label}</div>
        <div class="kpi-card-val">${item.val}</div>
        <div class="kpi-card-delta">${item.delta}</div>
      </div>
    `).join("");

    analyticsTbody.innerHTML = m.rows.map((row) => `
      <tr>
        <td><strong>${row.channel}</strong></td>
        <td>${row.posts}</td>
        <td>${row.reach}</td>
        <td>${row.er}</td>
        <td>${row.hold}</td>
        <td>${row.saves}</td>
        <td><strong>${row.clicks}</strong></td>
        <td><span class="badge badge-soft">${row.status}</span></td>
      </tr>
    `).join("");

    analyticsNote.textContent = m.note;
  }

  monthBtns.forEach((btn) => {
    btn.addEventListener("click", () => renderAnalytics(btn.getAttribute("data-month")));
  });
  renderAnalytics("m1");

  const portfolioGrid = document.getElementById("portfolio-grid");
  portfolioGrid.innerHTML = data.portfolio.map((item) => `
    <article class="card portfolio-card">
      <div><span class="badge badge-navy">${item.badge}</span></div>
      <h3 class="portfolio-title">${item.title}</h3>
      <p class="portfolio-desc">${item.desc}</p>
      <a class="portfolio-link" href="${item.url}" target="_blank" rel="noopener noreferrer">${item.cta} →</a>
    </article>
  `).join("");
})();
