(function () {
  "use strict";

  const D = window.ITALY_DATA;

  const state = {
    // Balancer
    art: 50,
    sea: 15,
    food: 35,
    firstTime: true,
    pace: "balanced",
    days: 10,
    currentRoute: D.routes[0],
    // Visa Radar
    visaStatus: "no_visa_msk",
    visaMonthId: "may",
    visaPax: 2,
    // Curtain
    curtainSpotId: D.curtainSpots[0].id,
    curtainPct: 50,
    // Concierge
    activeRec: null,
    // Brief state collected across widgets
    brief: {
      country: "italy",
      sourceWidget: "Прямой вход (Италия)",
      routeLabel: null,
      balanceLabel: null,
      paceLabel: null,
      visaLabel: null,
      curtainLabel: null,
      budget: null,
      month: null,
      nights: null
    }
  };

  function toast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 2600);
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatRub(n) {
    return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " ₽";
  }

  /* NAVIGATION: DROPDOWN & MOBILE DRAWER */
  function initNav() {
    const btnSec = document.getElementById("btn-sections");
    const menuSec = document.getElementById("sections-menu");
    if (btnSec && menuSec) {
      btnSec.addEventListener("click", (e) => {
        e.stopPropagation();
        const open = menuSec.hidden;
        menuSec.hidden = !open;
        btnSec.setAttribute("aria-expanded", String(open));
      });
      menuSec.querySelectorAll("a").forEach((a) => {
        a.addEventListener("click", () => {
          menuSec.hidden = true;
          btnSec.setAttribute("aria-expanded", "false");
        });
      });
      document.addEventListener("click", () => {
        if (!menuSec.hidden) {
          menuSec.hidden = true;
          btnSec.setAttribute("aria-expanded", "false");
        }
      });
    }

    const burger = document.getElementById("btn-burger");
    const drawer = document.getElementById("mobile-drawer");
    const closeBtn = document.getElementById("btn-drawer-close");
    const backdrop = document.getElementById("drawer-backdrop");

    function setDrawer(open) {
      drawer.hidden = !open;
      burger.setAttribute("aria-expanded", String(open));
      document.body.style.overflow = open ? "hidden" : "";
    }

    burger.addEventListener("click", () => setDrawer(drawer.hidden));
    closeBtn.addEventListener("click", () => setDrawer(false));
    backdrop.addEventListener("click", () => setDrawer(false));
    drawer.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => setDrawer(false));
    });
  }

  /* INTERACTIVE 1: BALANCER */
  function initBalancer() {
    const presetsEl = document.getElementById("balancer-presets");
    presetsEl.innerHTML = D.balancerPresets
      .map(
        (p, i) =>
          `<button type="button" class="chip ${i === 0 ? "active" : ""}" data-bpreset="${p.id}">${escapeHtml(p.label)}</button>`
      )
      .join("");

    presetsEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-bpreset]");
      if (!btn) return;
      const p = D.balancerPresets.find((x) => x.id === btn.dataset.bpreset);
      if (!p) return;
      presetsEl.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c === btn));
      state.art = p.art;
      state.sea = p.sea;
      state.food = p.food;
      state.firstTime = p.firstTime;
      state.pace = p.pace;
      state.days = p.days;
      syncBalancerControls();
      renderBalancer();
    });

    ["art", "sea", "food"].forEach((key) => {
      const slider = document.getElementById("slider-" + key);
      slider.addEventListener("input", () => {
        rebalanceAxes(key, Number(slider.value));
        presetsEl.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
        syncBalancerControls();
        renderBalancer();
      });
    });

    document.getElementById("exp-toggle").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-exp]");
      if (!btn) return;
      state.firstTime = btn.dataset.exp === "true";
      syncBalancerControls();
      renderBalancer();
    });

    document.getElementById("pace-toggle").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-pace]");
      if (!btn) return;
      state.pace = btn.dataset.pace;
      syncBalancerControls();
      renderBalancer();
    });

    document.getElementById("days-toggle").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-days]");
      if (!btn) return;
      state.days = Number(btn.dataset.days);
      syncBalancerControls();
      renderBalancer();
    });

    syncBalancerControls();
    renderBalancer();
  }

  function rebalanceAxes(changedKey, rawVal) {
    const val = Math.max(0, Math.min(100, rawVal));
    const others = ["art", "sea", "food"].filter((k) => k !== changedKey);
    const remain = 100 - val;
    const sumOther = state[others[0]] + state[others[1]];

    state[changedKey] = val;
    if (sumOther === 0) {
      state[others[0]] = Math.round(remain / 2 / 5) * 5;
      state[others[1]] = remain - state[others[0]];
    } else {
      const part0 = Math.round(((state[others[0]] / sumOther) * remain) / 5) * 5;
      state[others[0]] = Math.max(0, Math.min(remain, part0));
      state[others[1]] = remain - state[others[0]];
    }
  }

  function syncBalancerControls() {
    ["art", "sea", "food"].forEach((k) => {
      document.getElementById("slider-" + k).value = String(state[k]);
      document.getElementById("val-" + k).textContent = state[k] + "%";
    });
    document.querySelectorAll("#exp-toggle .seg-btn").forEach((b) => {
      b.classList.toggle("active", (b.dataset.exp === "true") === state.firstTime);
    });
    document.querySelectorAll("#pace-toggle .seg-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.pace === state.pace);
    });
    document.querySelectorAll("#days-toggle .seg-btn").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.days) === state.days);
    });
  }

  function pickBestRoute() {
    let best = D.routes[0];
    let bestScore = Infinity;

    for (const r of D.routes) {
      let dist =
        Math.abs(r.ideal.art - state.art) +
        Math.abs(r.ideal.sea - state.sea) +
        Math.abs(r.ideal.food - state.food);

      if (state.firstTime && r.id === "rome-florence-tuscany") dist -= 16;
      if (!state.firstTime && (r.id === "bologna-parma-chianti" || r.id === "palermo-cefalu-taormina")) dist -= 10;
      if (state.pace === "dolce" && r.id === "bologna-parma-chianti") dist -= 6;

      if (dist < bestScore) {
        bestScore = dist;
        best = r;
      }
    }
    return best;
  }

  function renderBalancer() {
    // Plot dot inside triangle (art top, sea left, food right)
    const wArt = state.art / 100;
    const wSea = state.sea / 100;
    const wFood = state.food / 100;
    const cx = wArt * 130 + wSea * 28 + wFood * 232;
    const cy = wArt * 22 + wSea * 194 + wFood * 194;
    ["tri-dot", "tri-dot-glow"].forEach((id) => {
      const el = document.getElementById(id);
      el.setAttribute("cx", cx.toFixed(1));
      el.setAttribute("cy", cy.toFixed(1));
    });

    const route = pickBestRoute();
    state.currentRoute = route;

    // Fatigue index
    const paceFactor = state.pace === "max" ? 28 : state.pace === "balanced" ? 8 : -8;
    const nightsGap = Math.max(0, route.minComfortDays - state.days);
    const shortSprintPenalty = state.pace === "max" && state.days <= 7 ? 14 : 0;
    const fatigueScore = Math.max(
      12,
      Math.min(98, 28 + nightsGap * 16 + paceFactor + shortSprintPenalty + (state.sea > 40 ? -6 : 4))
    );

    let fCls = "ok";
    let fColor = "#0f766e";
    let fTitle = "Низкая усталость · комфортный ритм";
    let fHint = `По 2–3 ночи в каждом городе. Успеваете и выспаться, и не спешить на поезда.`;
    if (fatigueScore >= 68) {
      fCls = "bad";
      fColor = "#b42318";
      fTitle = "Высокая усталость · многовато для " + state.days + " ночей";
      fHint = `Честно: для 3 регионов в темпе «Максимум» лучше добавить +2–3 ночи или убрать одну точку.`;
    } else if (fatigueScore >= 46) {
      fCls = "warn";
      fColor = "#b7791f";
      fTitle = "Умеренная нагрузка · плотный график";
      fHint = `Рабочий вариант, но лучше заранее взять утренние билеты в музеи и не добавлять дальние радиалки.`;
    }

    // Dynamic budget estimate for 2 adults
    const daysMult = state.days === 7 ? 0.88 : state.days === 14 ? 1.32 : 1;
    const paceMult = state.pace === "dolce" ? 1.06 : 1;
    const estBudget = Math.round((route.baseBudgetTwo * daysMult * paceMult) / 1000) * 1000;

    const paceLabel = state.pace === "dolce" ? "Dolce Vita" : state.pace === "max" ? "Максимум" : "Баланс";

    document.getElementById("balancer-result").innerHTML = `
      <div class="route-badge-row">
        <span class="pill pill-terra">${escapeHtml(route.badge)}</span>
        <span class="pill pill-cobalt">${escapeHtml(route.season)}</span>
      </div>
      <h3 class="route-title">${escapeHtml(route.name)}</h3>
      <p class="route-desc">${escapeHtml(route.description)}</p>

      <div class="fatigue-box ${fCls}">
        <div class="fatigue-head">
          <span>Индекс усталости от переездов</span>
          <span style="color:${fColor}">${fatigueScore}%</span>
        </div>
        <div class="fatigue-meter">
          <div class="fatigue-fill" style="width:${fatigueScore}%;background:${fColor}"></div>
        </div>
        <div style="font-size:12.5px;font-weight:700;color:${fColor}">${escapeHtml(fTitle)}</div>
        <div style="font-size:12.5px;color:var(--muted)">${escapeHtml(fHint)}</div>
      </div>

      <div class="route-meta-row">
        <div class="meta-tile">
          <small>Ориентир на двоих</small>
          <strong>≈ ${formatRub(estBudget)}</strong>
        </div>
        <div class="meta-tile">
          <small>Длительность</small>
          <strong>${state.days} ночей</strong>
        </div>
        <div class="meta-tile">
          <small>Переездов</small>
          <strong>${route.transfers} · поезда/паром</strong>
        </div>
      </div>

      <ul class="rhythm-list">
        ${route.rhythm.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}
      </ul>

      <div class="route-actions">
        <button type="button" class="btn btn-primary" id="btn-apply-balancer">Передать связку в анкету ↓</button>
        <a class="btn btn-secondary" href="#visa-radar">Проверить шенген →</a>
      </div>
    `;

    document.getElementById("btn-apply-balancer").addEventListener("click", () => {
      state.brief.country = "italy";
      state.brief.sourceWidget = "Балансир Италии";
      state.brief.routeLabel = route.name;
      state.brief.balanceLabel = `Искусство ${state.art}% / Море ${state.sea}% / Еда ${state.food}%`;
      state.brief.paceLabel = paceLabel;
      state.brief.nights = state.days;
      state.brief.budget = formatRub(estBudget).replace(" ₽", "");
      syncBriefToForm(true);
      toast("Маршрут из Балансира передан в анкету");
      document.getElementById("podbor").scrollIntoView({ behavior: "smooth" });
    });
  }

  /* INTERACTIVE 2: SCHENGEN RADAR */
  function initVisaRadar() {
    const mSel = document.getElementById("visa-month");
    mSel.innerHTML = D.visaMonths
      .map((m) => `<option value="${m.id}" ${m.id === state.visaMonthId ? "selected" : ""}>${escapeHtml(m.label)}</option>`)
      .join("");

    document.getElementById("visa-status").addEventListener("change", (e) => {
      state.visaStatus = e.target.value;
      renderVisaRadar();
    });
    mSel.addEventListener("change", (e) => {
      state.visaMonthId = e.target.value;
      renderVisaRadar();
    });
    document.getElementById("visa-pax").addEventListener("change", (e) => {
      state.visaPax = Number(e.target.value);
      renderVisaRadar();
    });

    renderVisaRadar();
  }

  function renderVisaRadar() {
    const profile = D.visaProfiles[state.visaStatus];
    const month = D.visaMonths.find((m) => m.id === state.visaMonthId) || D.visaMonths[4];

    let level = "green";
    let badge = "Успеваете спокойно";
    let heading = "Окно открыто — можно планировать Италию";
    let lead = profile.safeNote + ` Вылет: ${month.label} (${month.seasonHint.toLowerCase()}).`;

    if (state.visaStatus !== "has_visa") {
      if (month.daysAhead < profile.tightDays) {
        level = "red";
        badge = "Красная зона · высокий риск не успеть";
        heading = "На эти даты итальянский шенген оформить не успеть";
        lead = `До вылета ~${month.daysAhead} дн., а для профиля «${profile.label}» нужен минимум от ${profile.tightDays}–${profile.neededDays} дн. Лучше не терять деньги на невозвратных билетах.`;
      } else if (month.daysAhead < profile.neededDays) {
        level = "amber";
        badge = "Впритык · ловим слот сейчас";
        heading = "Успеваете, но только если подать документы на этой неделе";
        lead = `Осталось ~${month.daysAhead} дн. — запаса почти нет. Используем только возвратные брони и ловим ближайший слот в ВЦ.`;
      }
    }

    const steps =
      state.visaStatus === "has_visa"
        ? [
            { n: "Шаг 1", d: "Сегодня", t: "Сверяем срок визы и остаток дней по правилу 90/180" },
            { n: "Шаг 2", d: "За 3–4 нед.", t: "Подбираем перелёты и отели с бесплатной отменой" },
            { n: "Шаг 3", d: "За 10 дней", t: "Бронируем билеты в музеи и паромы без очередей" },
            { n: "Шаг 4", d: month.label, t: `Комфортный вылет (${state.visaPax} чел.)` }
          ]
        : [
            { n: "Шаг 1", d: level === "red" ? "Слот не успевает" : "На этой неделе", t: "Ловим запись в визовый центр VMS / Almavia" },
            { n: "Шаг 2", d: level === "red" ? "Риск потерь" : "За 7–10 дн. до подачи", t: "Готовим анкету, страховку и возвратные брони" },
            { n: "Шаг 3", d: level === "red" ? "Паспорт в работе" : `~${Math.max(10, Math.round(month.daysAhead * 0.45))} дн. до вылета`, t: "Подача документов и сдача биометрии" },
            { n: "Шаг 4", d: month.label, t: level === "red" ? "Рекомендуем сдвиг или др. страну" : "Получение паспорта и вылет" }
          ];

    const rescueHtml =
      level === "red"
        ? `
          <div class="rescue-box">
            <div>
              <strong>Не теряем отпуск: 2 умных выхода</strong>
              <p>Сдвинем Италию на безопасный май/сентябрь — или прямо сейчас переведём запрос в AI-консьерж и подберём красивую страну без долгого шенгена (Япония, КНДР или безвизовые альтернативы).</p>
            </div>
            <div class="rescue-actions">
              <button type="button" class="btn btn-glass" id="btn-shift-safe">Сдвинуть на май 2027</button>
              <button type="button" class="btn btn-lime" id="btn-rescue-concierge">Страна без шенгена →</button>
            </div>
          </div>`
        : `
          <div class="route-actions">
            <button type="button" class="btn btn-primary" id="btn-apply-visa">Зафиксировать статус визы и даты в анкете ↓</button>
          </div>`;

    document.getElementById("visa-output").innerHTML = `
      <div class="visa-status-banner ${level}">
        <div>
          <span class="pill ${level === "green" ? "pill-green" : level === "amber" ? "pill-gold" : "pill-red"}">${escapeHtml(badge)}</span>
          <h3>${escapeHtml(heading)}</h3>
          <p>${escapeHtml(lead)}</p>
        </div>
        <div class="pill pill-cobalt">${state.visaPax} чел. · до вылета ~${month.daysAhead} дн.</div>
      </div>

      <div class="timeline-grid">
        ${steps
          .map(
            (s) => `
          <div class="tl-step">
            <div class="tl-step-num">${escapeHtml(s.n)}</div>
            <div class="tl-step-date">${escapeHtml(s.d)}</div>
            <div class="tl-step-txt">${escapeHtml(s.t)}</div>
          </div>`
          )
          .join("")}
      </div>

      ${rescueHtml}
    `;

    const shiftBtn = document.getElementById("btn-shift-safe");
    if (shiftBtn) {
      shiftBtn.addEventListener("click", () => {
        state.visaMonthId = "may";
        document.getElementById("visa-month").value = "may";
        renderVisaRadar();
        toast("Сдвинули вылет на безопасный май 2027");
      });
    }

    const rescueBtn = document.getElementById("btn-rescue-concierge");
    if (rescueBtn) {
      rescueBtn.addEventListener("click", () => {
        const prompt = "Хочу улететь через 2 недели, шенгена нет, ищу красивую замену Италии без долгой визы";
        document.getElementById("ai-concierge").scrollIntoView({ behavior: "smooth" });
        runConciergeQuery(prompt);
      });
    }

    const applyBtn = document.getElementById("btn-apply-visa");
    if (applyBtn) {
      applyBtn.addEventListener("click", () => {
        state.brief.visaLabel = `${profile.label} (${level === "green" ? "успеваем" : "впритык"})`;
        state.brief.month = month.label;
        state.brief.sourceWidget = "Шенген-радар";
        syncBriefToForm(true);
        toast("Статус визы и даты переданы в анкету");
        document.getElementById("podbor").scrollIntoView({ behavior: "smooth" });
      });
    }
  }

  /* INTERACTIVE 3: CURTAIN */
  function initCurtain() {
    const tabsEl = document.getElementById("curtain-tabs");
    tabsEl.innerHTML = D.curtainSpots
      .map(
        (s) =>
          `<button type="button" role="tab" aria-selected="${s.id === state.curtainSpotId}" class="chip ${s.id === state.curtainSpotId ? "active" : ""}" data-spot="${s.id}">${escapeHtml(s.label)}</button>`
      )
      .join("");

    tabsEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-spot]");
      if (!btn) return;
      state.curtainSpotId = btn.dataset.spot;
      tabsEl.querySelectorAll(".chip").forEach((c) => {
        const on = c === btn;
        c.classList.toggle("active", on);
        c.setAttribute("aria-selected", String(on));
      });
      renderCurtainSpot();
    });

    const range = document.getElementById("curtain-range");
    range.addEventListener("input", () => {
      state.curtainPct = Number(range.value);
      applyCurtainSplit(state.curtainPct);
    });

    document.getElementById("btn-curtain-apply").addEventListener("click", () => {
      const spot = D.curtainSpots.find((x) => x.id === state.curtainSpotId) || D.curtainSpots[0];
      state.brief.country = "italy";
      state.brief.curtainLabel = `${spot.label} (без толп)`;
      state.brief.month = spot.recommendedMonth;
      state.brief.sourceWidget = "Шторка «Две Италии»";
      syncBriefToForm(true);
      toast(`Передали «${spot.label}» без толп в анкету`);
      document.getElementById("podbor").scrollIntoView({ behavior: "smooth" });
    });

    renderCurtainSpot();
    applyCurtainSplit(50);
  }

  function applyCurtainSplit(pct) {
    document.getElementById("curtain-overlay").style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
    document.getElementById("curtain-handle").style.left = pct + "%";
  }

  function renderCurtainSpot() {
    const s = D.curtainSpots.find((x) => x.id === state.curtainSpotId) || D.curtainSpots[0];
    document.getElementById("curtain-img-peak").src = s.peakImg;
    document.getElementById("curtain-img-velvet").src = s.velvetImg;
    document.getElementById("curtain-lbl-left").textContent = s.peakLabel;
    document.getElementById("curtain-lbl-right").textContent = s.velvetLabel;
    document.getElementById("curtain-note").textContent = s.note;

    document.getElementById("curtain-metrics").innerHTML = `
      <div class="cmp-col cmp-peak">
        <div class="cmp-title">Как едут 90% туристов (слева)</div>
        <div class="cmp-list">
          ${s.peakMetrics.map((m) => `<div class="cmp-row"><span>${escapeHtml(m.k)}</span><strong>${escapeHtml(m.v)}</strong></div>`).join("")}
        </div>
      </div>
      <div class="cmp-col cmp-velvet">
        <div class="cmp-title">Маршрут Елены без толп (справа)</div>
        <div class="cmp-list">
          ${s.velvetMetrics.map((m) => `<div class="cmp-row"><span>${escapeHtml(m.k)}</span><strong>${escapeHtml(m.v)}</strong></div>`).join("")}
        </div>
      </div>
    `;
  }

  /* BONUS: CROSS-COUNTRY AI CONCIERGE + TG HANDOFF */
  function initConcierge() {
    const chipsEl = document.getElementById("concierge-chips");
    chipsEl.innerHTML = D.conciergeChips
      .map((c) => `<button type="button" class="conc-chip" data-cchip="${c.id}">${escapeHtml(c.label)}</button>`)
      .join("");

    chipsEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cchip]");
      if (!btn) return;
      const chip = D.conciergeChips.find((x) => x.id === btn.dataset.cchip);
      if (chip) runConciergeQuery(chip.prompt);
    });

    document.getElementById("chat-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.getElementById("chat-input");
      const val = input.value.trim();
      if (!val) return;
      input.value = "";
      runConciergeQuery(val);
    });

    document.getElementById("btn-toggle-tg").addEventListener("click", () => {
      renderTelegramPreview();
      toast("Карточка для Telegram-бота обновлена");
    });

    addChatMsg(
      "Привет! Я умный консьерж Lena Tour. Если Италия подходит — соберу маршрут. А если сроки визы горят, бюджет ниже или хочется другой вайб, честно предложу Грецию, Японию или Северную Корею без потери вашей заявки.",
      "bot"
    );
    renderTelegramPreview();
  }

  function addChatMsg(text, who) {
    const box = document.getElementById("chat-messages");
    const div = document.createElement("div");
    div.className = `msg msg-${who}`;
    div.textContent = text;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
  }

  function classifyQuery(q) {
    const low = q.toLowerCase();
    const numMatch = low.match(/(\d{2,3})\s*(?:тыс|к|k|000)/);
    let parsedBudget = null;
    if (numMatch) {
      const n = Number(numMatch[1]);
      parsedBudget = n < 1000 ? n * 1000 : n;
    }

    const noVisaUrgent =
      /(шенгена нет|без виз|нет виз|срочн|через 2 нед|через две нед|быстр|без долгой виз)/.test(low);
    const wantsRare = /(редк|коре|кндр|пхеньян|необычн|удиви)/.test(low);
    const wantsAsia = /(ази|япон|сакур|токио|киот|храм)/.test(low);
    const wantsCheapSea =
      (parsedBudget !== null && parsedBudget <= 175000) ||
      /(просто море|таверн|подешев|бюджетн|грец|остров|крит|родос)/.test(low);
    const wantsItaly = /(итал|рим|венец|флорен|тоскан|амальф|вино|гастро|искусств|шенген уже есть|есть шенген)/.test(low);

    if (wantsRare) {
      return {
        countryId: "dprk",
        pivoted: true,
        budget: parsedBudget || 204000,
        month: "Май 2027",
        reply:
          "Поймал запрос на по-настоящему редкое направление без шенгена! Италия здесь будет слишком привычной. Лучше всего сработает авторская программа по Северной Корее через Владивосток — виза оформляется под тур, без очередей в шенгенские ВЦ.",
        reason: "Нет шенгена + запрос на редкий опыт, которого нет у знакомых. Сохраняю ваши даты и переношу заявку на КНДР."
      };
    }

    if (wantsAsia || (noVisaUrgent && !/(грец|море)/.test(low))) {
      return {
        countryId: "japan",
        pivoted: true,
        budget: parsedBudget || 230000,
        month: "Ближайшее окно",
        reply:
          "Честно: с такими сроками без шенгена на Италию лучше не рисковать — не успеете поймать слот в ВЦ. Отличная замена по уровню впечатлений — Япония: национальная виза оформляется обычно за 5–10 рабочих дней без консульских сборов, а по эстетике и еде это вау-эффект не хуже Италии.",
        reason: noVisaUrgent
          ? "Итальянский шенген не успеет. Переключаем на Японию (быстрая виза без шенгенских очередей) и сохраняем ваш бюджет."
          : "Прямое попадание в интерес к культуре, Азии и весеннему цветению."
      };
    }

    if (wantsCheapSea && !wantsItaly) {
      return {
        countryId: "greece",
        pivoted: true,
        budget: parsedBudget || 155000,
        month: "Сентябрь 2027",
        reply:
          "При бюджете около 150–170 тыс. ₽ на двоих Италия выйдет очень сжатой по отелям и еде. Гораздо комфортнее — Греция (Родос, Крит или Халкидики): такое же Средиземное море, таверны и белые дома, но спокойнее бюджет и проще логистика.",
        reason: "Бережём бюджет и комфорт: в Греции за эти деньги будет отель выше классом и больше спокойного моря."
      };
    }

    return {
      countryId: "italy",
      pivoted: false,
      budget: parsedBudget || 250000,
      month: /ма[йя]|мае/.test(low) ? "Май 2027" : "Сентябрь 2027",
      reply:
        "Италия отлично попадает в запрос! Советую связку «Рим → Флоренция → Валь-д’Орча» в мае или сентябре: комфортные +23 °C, меньше очередей и −35% на отелях к августу. Перенести этот вариант в анкету одним кликом?",
      reason: "Совпадают сроки, визовый статус и желание совместить архитектуру, море и гастрономию."
    };
  }

  function runConciergeQuery(prompt) {
    addChatMsg(prompt, "user");
    const rec = classifyQuery(prompt);
    const meta = D.countriesMeta[rec.countryId];
    state.activeRec = { ...rec, meta, query: prompt };

    addChatMsg(rec.reply, "bot");

    const recBody = document.getElementById("concierge-rec-body");
    recBody.innerHTML = `
      <div class="rec-box">
        <span class="pill ${rec.pivoted ? "pill-cobalt" : "pill-green"}">${rec.pivoted ? "Переключение без потери лида" : "Попадание в Италию"}</span>
        <div class="rec-country-name">${escapeHtml(meta.label)}</div>
        <div class="rec-meta">${escapeHtml(meta.visa)} · ${escapeHtml(meta.budgetFrom)}</div>
        <p class="rec-reason">${escapeHtml(rec.reason)}</p>
        <div class="rec-actions">
          <button type="button" class="btn btn-primary" id="btn-apply-rec">Переключить анкету на ${escapeHtml(meta.short)} и перенести бюджет ↓</button>
          ${
            !meta.isCurrent
              ? `<a class="btn btn-secondary" href="${escapeHtml(meta.url)}" target="_blank" rel="noopener noreferrer">Открыть страницу «${escapeHtml(meta.label)}» на lena-tour.com ↗</a>`
              : ""
          }
        </div>
      </div>
    `;

    document.getElementById("btn-apply-rec").addEventListener("click", () => {
      state.brief.country = rec.countryId;
      state.brief.sourceWidget = rec.pivoted
        ? `AI-консьерж (перевод с Италии → ${meta.short})`
        : "AI-консьерж (Италия)";
      state.brief.budget = formatRub(rec.budget).replace(" ₽", "");
      state.brief.month = rec.month;
      state.brief.routeLabel = rec.pivoted ? `Замена Италии: ${meta.label}` : state.currentRoute.name;
      syncBriefToForm(true);
      renderTelegramPreview();
      toast(`Анкета переключена на ${meta.label}`);
      document.getElementById("podbor").scrollIntoView({ behavior: "smooth" });
    });

    renderTelegramPreview();
  }

  function renderTelegramPreview() {
    const cMeta = D.countriesMeta[state.brief.country] || D.countriesMeta.italy;
    const rec = state.activeRec;
    const targetCountry = rec ? rec.meta.label : cMeta.label;
    const routeLine = rec && rec.pivoted ? `Авто-замена с Италии → ${rec.meta.label}` : state.brief.routeLabel || state.currentRoute.name;
    const visaLine = state.brief.visaLabel || D.visaProfiles[state.visaStatus].label;
    const budgetVal = rec && rec.budget
      ? formatRub(rec.budget).replace(" ₽", "")
      : document.getElementById("f-budget")?.value || state.brief.budget || "250 000";
    const monthVal = rec && rec.month
      ? rec.month
      : document.getElementById("f-month")?.value || state.brief.month || "Сентябрь 2027";
    const nameVal = document.getElementById("f-name")?.value.trim() || "Клиент (демо)";
    const chVal = document.getElementById("f-channel")?.value || "telegram";

    const lines = [
      `🟢 НОВЫЙ ЛИД · Lena Tour`,
      `Направление: ${targetCountry}`,
      `Источник: ${rec && rec.pivoted ? "AI-консьерж (перехват!)" : state.brief.sourceWidget}`,
      `Маршрут: ${routeLine}`,
      `Даты: ${monthVal} · ${state.brief.nights || state.days} ноч.`,
      `Бюджет на всех: ≈ ${budgetVal} ₽`,
      `Виза: ${visaLine}`,
      state.brief.balanceLabel ? `Баланс: ${state.brief.balanceLabel}` : null,
      state.brief.curtainLabel ? `Фильтр толп: ${state.brief.curtainLabel}` : null,
      `Контакт: ${nameVal} (${chVal})`
    ].filter(Boolean);

    document.getElementById("tg-preview").textContent = lines.join("\n");
  }

  /* SMART LEAD FORM */
  function initPodbor() {
    const chSel = document.getElementById("f-channel");
    const contactInp = document.getElementById("f-contact");

    chSel.addEventListener("change", () => {
      const v = chSel.value;
      contactInp.placeholder = v === "telegram" ? "@nick или +7 900..." : "+7 900 000-00-00";
      renderTelegramPreview();
    });

    ["f-name", "f-budget", "f-month"].forEach((id) => {
      document.getElementById(id).addEventListener("input", renderTelegramPreview);
    });

    document.getElementById("f-country").addEventListener("change", (e) => {
      state.brief.country = e.target.value;
      renderBriefChips();
      renderTelegramPreview();
    });

    document.getElementById("btn-reset-brief").addEventListener("click", () => {
      state.brief = {
        country: "italy",
        sourceWidget: "Прямой вход (Италия)",
        routeLabel: null,
        balanceLabel: null,
        paceLabel: null,
        visaLabel: null,
        curtainLabel: null,
        budget: null,
        month: null,
        nights: null
      };
      state.activeRec = null;
      document.getElementById("f-country").value = "italy";
      document.getElementById("f-wish").value = "";
      document.getElementById("demo-submit-result").hidden = true;
      renderBriefChips();
      renderTelegramPreview();
      toast("Собранный бриф очищен");
    });

    document.getElementById("podbor-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("f-name").value.trim() || "Гость";
      const contact = document.getElementById("f-contact").value.trim() || "@demo_user";
      const country = D.countriesMeta[document.getElementById("f-country").value]?.label || "Италия";
      const res = document.getElementById("demo-submit-result");
      res.hidden = false;
      res.innerHTML = `
        <strong>Демо-заявка сформирована (${escapeHtml(country)})!</strong><br/>
        Имя: ${escapeHtml(name)} · контакт: ${escapeHtml(contact)}.<br/>
        В боевой версии эта карточка сразу улетает в Telegram-бот Елены и CRM — без повторных вопросов туристу.
      `;
      renderTelegramPreview();
      toast("Демо-заявка собрана");
    });

    renderBriefChips();
  }

  function syncBriefToForm(fillWish) {
    document.getElementById("f-country").value = state.brief.country || "italy";
    if (state.brief.budget) document.getElementById("f-budget").value = state.brief.budget;
    if (state.brief.month) document.getElementById("f-month").value = state.brief.month;
    if (state.brief.nights) document.getElementById("f-nights").value = String(state.brief.nights);

    if (fillWish) {
      const notes = [
        state.brief.routeLabel ? `Маршрут: ${state.brief.routeLabel}` : null,
        state.brief.balanceLabel ? `Баланс: ${state.brief.balanceLabel}` : null,
        state.brief.paceLabel ? `Темп: ${state.brief.paceLabel}` : null,
        state.brief.visaLabel ? `Виза: ${state.brief.visaLabel}` : null,
        state.brief.curtainLabel ? `Пожелание: ${state.brief.curtainLabel}` : null
      ].filter(Boolean);
      document.getElementById("f-wish").value = notes.join("\n");
    }

    renderBriefChips();
    renderTelegramPreview();
  }

  function renderBriefChips() {
    const items = [];
    if (state.brief.country !== "italy") {
      items.push(`Страна: ${D.countriesMeta[state.brief.country].label}`);
    }
    if (state.brief.routeLabel) items.push(state.brief.routeLabel);
    if (state.brief.balanceLabel) items.push(state.brief.balanceLabel);
    if (state.brief.visaLabel) items.push(state.brief.visaLabel);
    if (state.brief.curtainLabel) items.push(state.brief.curtainLabel);

    document.getElementById("brief-count").textContent = String(items.length);
    document.getElementById("msb-count").textContent = String(items.length);

    const wrap = document.getElementById("brief-chips");
    if (items.length === 0) {
      wrap.innerHTML = `<span class="brief-empty">Пока ничего не передано — покликайте любой интерактив выше или заполните поля вручную.</span>`;
    } else {
      wrap.innerHTML = items.map((t) => `<span class="brief-chip">${escapeHtml(t)}</span>`).join("");
    }
  }

  /* FAQ */
  function initFaq() {
    document.getElementById("faq-list").innerHTML = D.faq
      .map(
        (item, i) => `
        <details class="faq-item" ${i === 0 ? "open" : ""}>
          <summary>${escapeHtml(item.q)}</summary>
          <div class="faq-body">${escapeHtml(item.a)}</div>
        </details>`
      )
      .join("");
  }

  initNav();
  initBalancer();
  initVisaRadar();
  initCurtain();
  initConcierge();
  initPodbor();
  initFaq();
})();
