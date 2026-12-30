(function () {
  "use strict";

  const DATA = window.MEDSEO_DATA;
  const RING_CIRCUMFERENCE = 2 * Math.PI * 46; // 289.027

  const STOP_WORDS = new Set([
    "и", "в", "во", "не", "что", "он", "на", "я", "с", "со", "как", "а", "то",
    "все", "она", "так", "его", "но", "да", "ты", "к", "у", "же", "вы", "за",
    "бы", "по", "только", "ее", "её", "мне", "было", "вот", "от", "меня", "еще",
    "ещё", "нет", "о", "из", "ему", "теперь", "когда", "даже", "ну", "вдруг",
    "ли", "если", "уже", "или", "ни", "быть", "был", "него", "до", "вас", "нибудь",
    "опять", "уж", "вам", "ведь", "там", "потом", "себя", "ничего", "ей", "может",
    "они", "тут", "где", "есть", "надо", "ней", "для", "мы", "тебя", "их", "чем",
    "была", "сам", "чтоб", "без", "будто", "чего", "раз", "тоже", "себе", "под",
    "будет", "ж", "тогда", "кто", "этот", "того", "потому", "этого", "какой",
    "совсем", "ним", "здесь", "этом", "один", "почти", "мой", "тем", "чтобы",
    "нее", "неё", "сейчас", "были", "куда", "зачем", "всех", "никогда", "можно",
    "при", "наконец", "два", "об", "другой", "хоть", "после", "над", "больше",
    "тот", "через", "эти", "нас", "про", "всего", "них", "какая", "много", "разве",
    "три", "эту", "моя", "впрочем", "хорошо", "свою", "этой", "перед", "иногда",
    "лучше", "чуть", "том", "нельзя", "такой", "им", "более", "всегда", "конечно",
    "всю", "между", "это", "этих", "эта", "или", "при", "также", "как", "что", "для"
  ]);

  const state = {
    presetId: DATA.presets[0].id,
    version: "raw",
    activePipelineIdx: 0,
    activeSampleId: DATA.samples[0].id,
    glossaryFilter: "all",
    rubricStates: {},
    lastAuditReport: ""
  };

  function toast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function copyText(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => toast(okMsg || "Скопировано в буфер"),
        () => fallbackCopy(text, okMsg)
      );
    } else {
      fallbackCopy(text, okMsg);
    }
  }

  function fallbackCopy(text, okMsg) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      toast(okMsg || "Скопировано в буфер");
    } catch (_) {
      toast("Не удалось скопировать автоматически");
    }
    document.body.removeChild(ta);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function stemRu(word) {
    let w = word.toLowerCase().replace(/ё/g, "е");
    if (w.length <= 3) return w;
    w = w.replace(/(иями|ями|ами|ого|его|ому|ему|ими|ыми|ией|ой|ей|ом|ем|ах|ях|ов|ев|ые|ие|ое|ее|ую|юю|ий|ый|ая|яя|ть|ти|ся|сь|а|я|о|е|и|ы|у|ю)$/, "");
    return w.length >= 3 ? w : word.toLowerCase().replace(/ё/g, "е");
  }

  function getActivePreset() {
    return DATA.presets.find((p) => p.id === state.presetId) || DATA.presets[0];
  }

  /* TABS */
  function switchTab(tabId) {
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      const on = btn.dataset.tab === tabId;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === "tab-" + tabId);
    });
  }

  function initTabs() {
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });
    document.querySelectorAll("[data-jump-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchTab(btn.dataset.jumpTab);
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
  }

  /* TAB 1: LIVE AUDITOR */
  function initAuditor() {
    const presetContainer = document.getElementById("auditor-presets");
    presetContainer.innerHTML = DATA.presets
      .map(
        (p) =>
          `<button class="chip ${p.id === state.presetId ? "active" : ""}" type="button" data-preset="${p.id}">${escapeHtml(p.shortLabel)}</button>`
      )
      .join("");

    presetContainer.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-preset]");
      if (!btn) return;
      state.presetId = btn.dataset.preset;
      presetContainer.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c === btn));
      loadPresetIntoEditor();
    });

    document.getElementById("btn-load-raw").addEventListener("click", () => {
      state.version = "raw";
      loadPresetIntoEditor();
    });

    document.getElementById("btn-load-clean").addEventListener("click", () => {
      state.version = "clean";
      loadPresetIntoEditor();
    });

    const textarea = document.getElementById("editor-textarea");
    const keyInput = document.getElementById("keyphrase-input");

    textarea.addEventListener("input", () => {
      const badge = document.getElementById("editor-version-badge");
      badge.textContent = "Свой / изменён";
      badge.className = "status-badge custom";
      runAudit();
    });

    keyInput.addEventListener("input", runAudit);

    document.getElementById("btn-copy-text").addEventListener("click", () => {
      copyText(textarea.value, "Текст скопирован");
    });

    document.getElementById("btn-copy-report").addEventListener("click", () => {
      copyText(state.lastAuditReport, "Отчёт редактора скопирован");
    });

    loadPresetIntoEditor();
  }

  function loadPresetIntoEditor() {
    const p = getActivePreset();
    document.getElementById("editor-format-label").textContent = p.formatLabel;
    document.getElementById("editor-case-title").textContent = p.title;
    document.getElementById("keyphrase-input").value = p.keyphrase;
    document.getElementById("editor-textarea").value = state.version === "clean" ? p.cleanText : p.rawText;

    document.getElementById("btn-load-raw").classList.toggle("active", state.version === "raw");
    document.getElementById("btn-load-clean").classList.toggle("active", state.version === "clean");

    const badge = document.getElementById("editor-version-badge");
    if (state.version === "clean") {
      badge.textContent = "После редактуры";
      badge.className = "status-badge clean";
    } else {
      badge.textContent = "Черновик AI";
      badge.className = "status-badge";
    }
    runAudit();
  }

  function countKeyphraseHits(text, phrase) {
    const cleanPhrase = phrase.trim().toLowerCase().replace(/ё/g, "е");
    if (!cleanPhrase) return { exact: 0, stem: 0 };
    const normText = text.toLowerCase().replace(/ё/g, "е");

    const esc = cleanPhrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const exactMatches = normText.match(new RegExp(esc, "gi"));
    const exact = exactMatches ? exactMatches.length : 0;

    const pStems = cleanPhrase
      .split(/[^а-яa-z0-9]+/i)
      .filter(Boolean)
      .map(stemRu);
    if (pStems.length === 0) return { exact, stem: exact };

    const tWords = normText.split(/[^а-яa-z0-9]+/i).filter(Boolean).map(stemRu);
    let stemHits = 0;
    for (let i = 0; i <= tWords.length - pStems.length; i++) {
      let ok = true;
      for (let j = 0; j < pStems.length; j++) {
        if (!tWords[i + j].startsWith(pStems[j]) && !pStems[j].startsWith(tWords[i + j])) {
          ok = false;
          break;
        }
      }
      if (ok) {
        stemHits++;
        i += pStems.length - 1;
      }
    }
    return { exact, stem: Math.max(exact, stemHits) };
  }

  function runAudit() {
    const text = document.getElementById("editor-textarea").value || "";
    const keyphrase = document.getElementById("keyphrase-input").value || "";
    const preset = getActivePreset();

    const charsAll = text.length;
    const charsNoSpace = text.replace(/\s+/g, "").length;
    const rawWords = text.match(/[а-яёa-z0-9-]+/gi) || [];
    const wordsCount = rawWords.length;
    const readMin = Math.max(1, Math.round(wordsCount / 180));

    document.getElementById("editor-mini-stats").textContent =
      `${charsAll} симв. (${charsNoSpace} б/п) · ${wordsCount} слов · ~${readMin} мин чтения`;

    // Frequency / Nausea
    const freqMap = {};
    for (const w of rawWords) {
      const low = w.toLowerCase().replace(/ё/g, "е");
      if (low.length < 3 || /^\d+$/.test(low) || STOP_WORDS.has(low)) continue;
      const st = stemRu(low);
      freqMap[st] = (freqMap[st] || 0) + 1;
    }
    const freqs = Object.values(freqMap);
    const maxFreq = freqs.length ? Math.max(...freqs) : 0;
    const classicNausea = maxFreq > 0 ? Math.sqrt(maxFreq) : 0;
    const acadTopPct = wordsCount > 0 ? (maxFreq / wordsCount) * 100 : 0;

    // Keyphrase density
    const kpHits = countKeyphraseHits(text, keyphrase);
    const kpWordLen = Math.max(1, keyphrase.trim().split(/\s+/).filter(Boolean).length);
    const densityPct = wordsCount > 0 ? ((kpHits.stem * kpWordLen) / wordsCount) * 100 : 0;

    // LSI coverage
    const lowerText = text.toLowerCase().replace(/ё/g, "е");
    let lsiHitCount = 0;
    const lsiHtml = preset.lsi
      .map((term) => {
        const probe = term.toLowerCase().replace(/ё/g, "е");
        const isHit = lowerText.includes(probe);
        if (isHit) lsiHitCount++;
        return `<span class="lsi-chip ${isHit ? "hit" : ""}">${isHit ? "✓ " : ""}${escapeHtml(term)}</span>`;
      })
      .join("");
    document.getElementById("auditor-lsi-chips").innerHTML = lsiHtml;
    const lsiRatio = preset.lsi.length ? lsiHitCount / preset.lsi.length : 1;

    // Collect issues
    const issues = [];

    // 1. AI Slop
    let slopHits = 0;
    DATA.aiSlopPatterns.forEach((pat) => {
      const matches = text.match(pat.re);
      if (matches && matches.length) {
        slopHits += matches.length;
        issues.push({
          sev: "med",
          cat: "Нейрослоп",
          match: `${pat.label} ×${matches.length}`,
          fix: pat.fix
        });
      }
    });

    // Em-dash overuse check
    const emDashes = (text.match(/—/g) || []).length;
    if (emDashes > Math.max(3, Math.floor(wordsCount / 38))) {
      issues.push({
        sev: "med",
        cat: "Ритм / AI",
        match: `Много длинных тире (—): ${emDashes}`,
        fix: "Разбавьте тире точками, двоеточиями и короткими фразами."
      });
    }

    // 2. 38-FZ / YMYL Risks
    let lawHits = 0;
    DATA.lawPatterns.forEach((pat) => {
      const matches = text.match(pat.re);
      if (matches && matches.length) {
        lawHits += matches.length;
        issues.push({
          sev: "high",
          cat: "38-ФЗ / YMYL",
          match: pat.label,
          fix: pat.fix
        });
      }
    });

    const hasDisclaimer = /противопоказани|консультац.{0,15}специалист/i.test(text);
    if (!hasDisclaimer && wordsCount > 25) {
      issues.push({
        sev: "high",
        cat: "38-ФЗ ст. 24",
        match: "Нет обязательного дисклеймера",
        fix: "Добавьте: «Имеются противопоказания. Необходима консультация специалиста.»"
      });
    }

    const hasEeat = /врач-|рентгенолог|терапевт|гематолог|минздрав|росздравнадзор|ру №|регистрационное удостоверение|рецензент/i.test(text);
    if (!hasEeat && wordsCount > 35) {
      issues.push({
        sev: "med",
        cat: "E-E-A-T",
        match: "Не указан автор/рецензент или источник",
        fix: "Добавьте блок проверки врачом, ссылку на клинические рекомендации или РУ прибора."
      });
    }

    // 3. Over-optimization
    if (keyphrase.trim() && densityPct > 4.2) {
      issues.push({
        sev: "high",
        cat: "Переспам SEO",
        match: `Ключ «${keyphrase.trim()}»: ${kpHits.stem} раз (${densityPct.toFixed(1)}%)`,
        fix: "Снизьте плотность до 1–3.5%: замените часть точных вхождений местоимениями и синонимами."
      });
    } else if (keyphrase.trim() && kpHits.stem === 0 && wordsCount > 25) {
      issues.push({
        sev: "med",
        cat: "SEO-релевантность",
        match: `Ключ «${keyphrase.trim()}» не найден`,
        fix: "Добавьте естественное упоминание в заголовок или первый абзац."
      });
    }

    // 4. GEO checks
    const hasList = /(^|\n)\s*[-•*]\s+/m.test(text);
    const hasFaq = /вопрос:|faq|ответ:/i.test(text);
    const hasNumbers = /\d+([.,]\d+)?\s*(тл|мм|мин|мкг|год|лет|мес|см|%)/i.test(text);
    if (!hasList && wordsCount > 45) {
      issues.push({
        sev: "med",
        cat: "GEO / Читаемость",
        match: "Нет маркированного списка фактов",
        fix: "Вынесите параметры/ограничения списком — так выше извлекаемость в Алису и AI Overview."
      });
    }

    // Subscores (0..100)
    const slopScore = Math.max(0, Math.min(100, Math.round(100 - slopHits * 15 - (emDashes > 5 ? 8 : 0))));

    let seoScore = 100;
    if (keyphrase.trim()) {
      if (densityPct > 6) seoScore -= 48;
      else if (densityPct > 4.2) seoScore -= 28;
      else if (kpHits.stem === 0) seoScore -= 30;
    }
    if (acadTopPct > 5.5) seoScore -= 20;
    else if (acadTopPct > 3.8) seoScore -= 10;
    seoScore = Math.max(0, Math.min(100, Math.round(seoScore - (1 - lsiRatio) * 28)));

    let lawScore = 100 - lawHits * 26;
    if (!hasDisclaimer && wordsCount > 25) lawScore -= 20;
    if (!hasEeat && wordsCount > 35) lawScore -= 14;
    lawScore = Math.max(0, Math.min(100, Math.round(lawScore)));

    let geoScore = 30;
    if (hasList) geoScore += 22;
    if (hasFaq) geoScore += 24;
    if (hasNumbers) geoScore += 14;
    if (hasEeat) geoScore += 10;
    geoScore = Math.min(100, geoScore);

    const overall =
      wordsCount === 0
        ? 0
        : Math.round(slopScore * 0.25 + seoScore * 0.25 + lawScore * 0.3 + geoScore * 0.2);

    // Render Ring
    const ring = document.getElementById("score-ring-bar");
    const offset = RING_CIRCUMFERENCE - (overall / 100) * RING_CIRCUMFERENCE;
    ring.style.strokeDashoffset = String(offset);
    let ringColor = "#dc2626";
    let verdict = "Стоп: нельзя публиковать";
    let note = "Критические риски 38-ФЗ, нейрослоп или переспам. Нужна глубокая переработка.";
    if (lawHits > 0 && overall >= 60) {
      ringColor = "#dc2626";
      verdict = "Блок по 38-ФЗ / YMYL";
      note = "Сначала снимите рискованные медицинские формулировки, потом выпускайте.";
    } else if (overall >= 82 && lawHits === 0) {
      ringColor = "#0d9488";
      verdict = "Готово к проверке врачом";
      note = "Чистый текст без нейрослопа, естественное SEO и порядок с ограничениями.";
    } else if (overall >= 58) {
      ringColor = "#d97706";
      verdict = "Нужен круг правок";
      note = "Структура рабочая, но остались замечания по LSI, E-E-A-T или штампам.";
    }
    ring.style.stroke = ringColor;
    document.getElementById("overall-score").textContent = String(overall);
    document.getElementById("overall-verdict").textContent = verdict;
    document.getElementById("overall-verdict").style.color = ringColor;
    document.getElementById("overall-note").textContent = note;

    // Render Subscores
    const subs = [
      { label: "Чистота от нейрослопа", val: slopScore },
      { label: "SEO и отсутствие переспама", val: seoScore },
      { label: "Комплаенс 38-ФЗ и E-E-A-T", val: lawScore },
      { label: "GEO (Алиса / AI Overview)", val: geoScore }
    ];
    document.getElementById("subscore-list").innerHTML = subs
      .map((s) => {
        const col = s.val >= 80 ? "#0d9488" : s.val >= 55 ? "#d97706" : "#dc2626";
        return `
          <div class="subscore-row">
            <div class="subscore-top">
              <span>${escapeHtml(s.label)}</span>
              <span style="color:${col}">${s.val}/100</span>
            </div>
            <div class="subscore-track">
              <div class="subscore-fill" style="width:${s.val}%;background:${col}"></div>
            </div>
          </div>`;
      })
      .join("");

    // Render SEO Tiles
    const densState = densityPct > 4.2 ? "bad" : densityPct > 3.2 || (kpHits.stem === 0 && wordsCount > 25) ? "warn" : "ok";
    const acadState = acadTopPct > 5 ? "bad" : acadTopPct > 3.6 ? "warn" : "ok";
    const lsiState = lsiRatio >= 0.75 ? "ok" : lsiRatio >= 0.45 ? "warn" : "bad";
    const nauseaState = classicNausea > 3.8 ? "bad" : classicNausea > 2.8 ? "warn" : "ok";

    document.getElementById("seo-metrics-grid").innerHTML = `
      <div class="seo-tile ${densState}">
        <div class="seo-tile-lbl">Плотность ключа</div>
        <div class="seo-tile-val">${densityPct.toFixed(1)}%</div>
        <div class="seo-tile-hint">${kpHits.stem} вхожд. (норма 1–3,5%)</div>
      </div>
      <div class="seo-tile ${nauseaState}">
        <div class="seo-tile-lbl">Классич. тошнота √N</div>
        <div class="seo-tile-val">${classicNausea.toFixed(2)}</div>
        <div class="seo-tile-hint">макс. повтор основы: ${maxFreq}</div>
      </div>
      <div class="seo-tile ${acadState}">
        <div class="seo-tile-lbl">Частота топ-слова</div>
        <div class="seo-tile-val">${acadTopPct.toFixed(1)}%</div>
        <div class="seo-tile-hint">акад. индекс (цель &lt; 3,6%)</div>
      </div>
      <div class="seo-tile ${lsiState}">
        <div class="seo-tile-lbl">Покрытие LSI</div>
        <div class="seo-tile-val">${lsiHitCount} / ${preset.lsi.length}</div>
        <div class="seo-tile-hint">термины по смыслу</div>
      </div>
    `;

    // Render Issues
    document.getElementById("issues-count").textContent = String(issues.length);
    const listEl = document.getElementById("issues-list");
    if (issues.length === 0) {
      listEl.innerHTML = `
        <div class="issue-item sev-ok">
          <div class="issue-match">Критических и стилистических замечаний не найдено</div>
          <div class="issue-fix">Можно отдавать материал врачу-рецензенту для финальной проверки фактов перед публикацией.</div>
        </div>`;
    } else {
      issues.sort((a, b) => (a.sev === b.sev ? 0 : a.sev === "high" ? -1 : 1));
      listEl.innerHTML = issues
        .map(
          (i) => `
          <div class="issue-item sev-${i.sev}">
            <div class="issue-top">
              <span class="issue-cat">${escapeHtml(i.cat)}</span>
              <span>${i.sev === "high" ? "КРИТИЧНО" : "ПРАВКА"}</span>
            </div>
            <div class="issue-match">${escapeHtml(i.match)}</div>
            <div class="issue-fix">${escapeHtml(i.fix)}</div>
          </div>`
        )
        .join("");
    }

    // Build copyable report
    const topLines = issues.length
      ? issues.map((i, idx) => `${idx + 1}. [${i.cat}] ${i.match} -> ${i.fix}`).join("\n")
      : "Замечаний нет. Готово к проверке профильным врачом.";
    state.lastAuditReport = [
      `Отчёт MedSEO Editorial OS: ${preset.title}`,
      `Индекс готовности: ${overall}/100 (${verdict})`,
      `Показатели: ${wordsCount} слов | плотность ключа ${densityPct.toFixed(1)}% (${kpHits.stem} вхожд.) | LSI ${lsiHitCount}/${preset.lsi.length} | классич. тошнота ${classicNausea.toFixed(2)}`,
      `Замечания (${issues.length}):`,
      topLines
    ].join("\n");
  }

  /* TAB 2: PIPELINE & CALCULATOR */
  function initPipeline() {
    const strip = document.getElementById("pipeline-steps");
    strip.innerHTML = DATA.pipelineSteps
      .map(
        (s, i) => `
        <button class="step-card ${i === state.activePipelineIdx ? "active" : ""}" type="button" data-step="${i}">
          <div class="step-num">ЭТАП ${s.num}</div>
          <div class="step-name">${escapeHtml(s.name)}</div>
          <div class="step-tool">${escapeHtml(s.tool)}</div>
        </button>`
      )
      .join("");

    strip.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-step]");
      if (!btn) return;
      state.activePipelineIdx = Number(btn.dataset.step);
      strip.querySelectorAll(".step-card").forEach((c, idx) => c.classList.toggle("active", idx === state.activePipelineIdx));
      renderPipelineDetail();
    });

    renderPipelineDetail();
    initCalculator();
  }

  function renderPipelineDetail() {
    const s = DATA.pipelineSteps[state.activePipelineIdx];
    const box = document.getElementById("pipeline-detail");
    box.innerHTML = `
      <div class="editor-head" style="margin-bottom:4px">
        <div>
          <div class="card-kicker">Этап ${s.num} · ${escapeHtml(s.tool)} · ${escapeHtml(s.time)}</div>
          <h3>${escapeHtml(s.name)}</h3>
        </div>
        <span class="pill pill-live">KPI: ${escapeHtml(s.kpi)}</span>
      </div>
      <div class="pipeline-detail-grid">
        <div class="detail-list">
          <div class="detail-box">
            <div class="detail-box-title">Что берёт на себя AI / инструмент</div>
            <div>${escapeHtml(s.aiRole)}</div>
          </div>
          <div class="detail-box">
            <div class="detail-box-title">Что остаётся за человеком (редактором)</div>
            <div>${escapeHtml(s.humanRole)}</div>
          </div>
          <div class="detail-box warn">
            <div class="detail-box-title">Типовая ошибка джуна</div>
            <div>${escapeHtml(s.pitfall)}</div>
          </div>
        </div>
        <div class="prompt-panel">
          <div class="prompt-panel-head">
            <span class="prompt-panel-title">${escapeHtml(s.promptTitle)}</span>
            <button class="btn btn-sm btn-primary" type="button" id="btn-copy-prompt">Скопировать промпт</button>
          </div>
          <pre class="prompt-code">${escapeHtml(s.prompt)}</pre>
        </div>
      </div>
    `;
    document.getElementById("btn-copy-prompt").addEventListener("click", () => {
      copyText(s.prompt, "Промпт скопирован");
    });
  }

  function initCalculator() {
    const vol = document.getElementById("calc-volume");
    const wr = document.getElementById("calc-writers");
    const ym = document.getElementById("calc-ymyl");

    function update() {
      const v = Number(vol.value);
      const w = Number(wr.value);
      const y = Number(ym.value) / 100;

      document.getElementById("calc-volume-val").textContent = String(v);
      document.getElementById("calc-writers-val").textContent = String(w);
      document.getElementById("calc-ymyl-val").textContent = `${Math.round(y * 100)}%`;

      // Conservative editorial time per piece (hours): manual vs AI-assisted QA pipeline
      const perPieceManual = 0.85 + y * 0.65;
      const perPieceAi = 0.36 + y * 0.28;
      const coordManual = w * 1.1;
      const coordAi = w * 0.5;

      const weeklyManual = (v * perPieceManual) / 4.3 + coordManual;
      const weeklyAi = (v * perPieceAi) / 4.3 + coordAi;
      const saved = Math.max(0, weeklyManual - weeklyAi);
      const savedPct = weeklyManual > 0 ? Math.round((saved / weeklyManual) * 100) : 0;

      document.getElementById("calc-hours-manual").textContent = `${weeklyManual.toFixed(1)} ч/нед`;
      document.getElementById("calc-hours-ai").textContent = `${weeklyAi.toFixed(1)} ч/нед`;

      const maxH = Math.max(weeklyManual, 40);
      document.getElementById("bar-manual").style.width = `${Math.min(100, (weeklyManual / maxH) * 100)}%`;
      document.getElementById("bar-ai").style.width = `${Math.min(100, (weeklyAi / maxH) * 100)}%`;

      const workloadNote =
        weeklyAi <= 38
          ? `Укладывается в одну полную ставку (5/2) с запасом на развитие стандартов.`
          : `При таком потоке без второго редактора или сужения YMYL-доли будет перегруз.`;

      document.getElementById("calc-summary").innerHTML =
        `Экономия: <strong>${saved.toFixed(1)} ч/нед (~${savedPct}%)</strong>. ${workloadNote}`;
    }

    [vol, wr, ym].forEach((el) => el.addEventListener("input", update));
    update();
  }

  /* TAB 3: SAMPLES */
  function initSamples() {
    const sw = document.getElementById("sample-switcher");
    sw.innerHTML = DATA.samples
      .map(
        (s) =>
          `<button class="chip ${s.id === state.activeSampleId ? "active" : ""}" type="button" data-sample="${s.id}">${escapeHtml(s.label)}</button>`
      )
      .join("");

    sw.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-sample]");
      if (!btn) return;
      state.activeSampleId = btn.dataset.sample;
      sw.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c === btn));
      renderSample();
    });

    renderSample();
  }

  function renderSample() {
    const s = DATA.samples.find((x) => x.id === state.activeSampleId) || DATA.samples[0];
    const container = document.getElementById("sample-content");
    const tLen = s.seoTitle.length;
    const dLen = s.seoDesc.length;

    container.innerHTML = `
      <div class="compare-grid">
        <article class="card compare-card compare-bad">
          <div>
            <div class="card-kicker" style="color:var(--red)">До редактуры · ${escapeHtml(s.subtitle)}</div>
            <h3>${escapeHtml(s.badTitle)}</h3>
          </div>
          <div class="compare-body">${escapeHtml(s.badBody)}</div>
          <ul class="compare-notes">
            ${s.badIssues.map((n) => `<li>${escapeHtml(n)}</li>`).join("")}
          </ul>
        </article>

        <article class="card compare-card compare-good">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap">
            <div>
              <div class="card-kicker" style="color:var(--teal)">После редактуры · Готово к сверке врачом</div>
              <h3>${escapeHtml(s.goodTitle)}</h3>
            </div>
            <button class="btn btn-sm btn-ghost" type="button" id="btn-copy-sample">Копировать</button>
          </div>
          <div class="compare-body">${escapeHtml(s.goodBody)}</div>
          <ul class="compare-notes">
            ${s.goodWins.map((n) => `<li>${escapeHtml(n)}</li>`).join("")}
          </ul>
        </article>
      </div>

      <div class="serp-box">
        <div class="serp-preview">
          <div class="card-kicker">Превью сниппета в поиске</div>
          <div class="serp-url">https://${escapeHtml(s.url)}</div>
          <div class="serp-title">${escapeHtml(s.seoTitle)}</div>
          <div class="serp-desc">${escapeHtml(s.seoDesc)}</div>
          <div class="serp-meta-counts">
            <span>Title: ${tLen} симв. (норма ≤ 70)</span>
            <span>Description: ${dLen} симв. (норма ≤ 160)</span>
          </div>
        </div>
        <pre class="schema-box">${escapeHtml(s.schema)}</pre>
      </div>
    `;

    document.getElementById("btn-copy-sample").addEventListener("click", () => {
      copyText(s.goodBody, "Чистый образец скопирован");
    });
  }

  /* TAB 4: STANDARDS & RUBRIC */
  function resetRubricDefaults() {
    DATA.rubricCriteria.forEach((c) => {
      state.rubricStates[c.id] = c.defaultState;
    });
  }

  function initStandards() {
    resetRubricDefaults();
    renderRubric();

    document.getElementById("btn-reset-rubric").addEventListener("click", () => {
      resetRubricDefaults();
      renderRubric();
      toast("Рубрика сброшена к демо-черновику");
    });

    document.getElementById("btn-copy-feedback").addEventListener("click", () => {
      copyText(document.getElementById("rubric-feedback").value, "Комментарий для автора скопирован");
    });

    const gFilters = document.getElementById("glossary-filters");
    gFilters.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-gfilter]");
      if (!btn) return;
      state.glossaryFilter = btn.dataset.gfilter;
      gFilters.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c === btn));
      renderGlossary();
    });

    renderGlossary();
  }

  function renderRubric() {
    const list = document.getElementById("rubric-list");
    list.innerHTML = DATA.rubricCriteria
      .map((c) => {
        const st = state.rubricStates[c.id] || "pass";
        return `
          <div class="rubric-item ${c.critical ? "is-critical" : ""}">
            <div>
              <div class="rubric-name">${escapeHtml(c.name)}</div>
              <div class="rubric-meta">${escapeHtml(c.group)} · вес ${c.weight} б.${c.critical ? " · стоп-фактор" : ""}</div>
            </div>
            <div class="rubric-btns">
              <button class="r-btn ${st === "pass" ? "active-pass" : ""}" type="button" data-rid="${c.id}" data-rval="pass">Да</button>
              <button class="r-btn ${st === "part" ? "active-part" : ""}" type="button" data-rid="${c.id}" data-rval="part">Частично</button>
              <button class="r-btn ${st === "fail" ? "active-fail" : ""}" type="button" data-rid="${c.id}" data-rval="fail">Нет</button>
            </div>
          </div>`;
      })
      .join("");

    list.querySelectorAll("[data-rid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.rubricStates[btn.dataset.rid] = btn.dataset.rval;
        renderRubric();
      });
    });

    updateRubricScore();
  }

  function updateRubricScore() {
    let total = 0;
    let hasCriticalFail = false;
    const fixes = [];

    DATA.rubricCriteria.forEach((c) => {
      const st = state.rubricStates[c.id] || "pass";
      if (st === "pass") total += c.weight;
      else if (st === "part") {
        total += Math.round(c.weight * 0.5);
        fixes.push(`- [Уточнить] ${c.name}`);
      } else {
        if (c.critical) hasCriticalFail = true;
        fixes.push(`- [Исправить${c.critical ? " · СТОП-ФАКТОР" : ""}] ${c.name}`);
      }
    });

    document.getElementById("rubric-total").textContent = String(total);
    const statusEl = document.getElementById("rubric-status");
    const lockEl = document.getElementById("rubric-lock");
    lockEl.hidden = !hasCriticalFail;

    let verdict = "Принять и передать врачу-рецензенту";
    let color = "#0d9488";
    if (hasCriticalFail || total < 65) {
      verdict = "Вернуть на переработку (стоп-фактор / ниже 65)";
      color = "#dc2626";
    } else if (total < 85) {
      verdict = "1 круг точечных правок (65–84 б.)";
      color = "#c26d06";
    }
    statusEl.textContent = verdict;
    statusEl.style.color = color;

    const fb = [
      `Итог проверки: ${total}/100 — ${verdict}.`,
      "",
      fixes.length ? "Что поправить до публикации:" : "Замечаний нет, структура и чистота в порядке.",
      ...fixes,
      "",
      "После правок пришлите обновлённую ссылку — проверю за один проход."
    ].join("\n");
    document.getElementById("rubric-feedback").value = fb;
  }

  function renderGlossary() {
    const tbody = document.getElementById("glossary-tbody");
    const rows =
      state.glossaryFilter === "all"
        ? DATA.glossary
        : DATA.glossary.filter((g) => g.cat === state.glossaryFilter);

    tbody.innerHTML = rows
      .map((g) => {
        const cls = g.cat === "law" ? "g-law" : g.cat === "slop" ? "g-slop" : "g-eeat";
        return `
          <tr>
            <td><span class="g-tag ${cls}">${escapeHtml(g.catLabel)}</span></td>
            <td>${escapeHtml(g.bad)}</td>
            <td>${escapeHtml(g.good)}</td>
            <td>${escapeHtml(g.why)}</td>
          </tr>`;
      })
      .join("");
  }

  /* TAB 5: ROADMAP */
  function initRoadmap() {
    const el = document.getElementById("roadmap-list");
    el.innerHTML = DATA.roadmap
      .map(
        (r) => `
        <div class="roadmap-item">
          <div class="roadmap-week">${escapeHtml(r.week)}</div>
          <div class="roadmap-title">${escapeHtml(r.title)}</div>
          <div class="roadmap-desc">${escapeHtml(r.desc)}</div>
        </div>`
      )
      .join("");
  }

  initTabs();
  initAuditor();
  initPipeline();
  initSamples();
  initStandards();
  initRoadmap();
})();
