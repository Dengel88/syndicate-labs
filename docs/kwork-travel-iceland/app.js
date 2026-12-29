/* Интерактивная логика: Северный маршрут · Исландия */
(function () {
  "use strict";

  const state = {
    monthIdx: 2, // Март по умолчанию
    activeSpotId: "reykjavik",
    selectedSpots: ["reykjavik", "reynisfjara"],
    calcDays: 7,
    calcFormat: "group",
    calcSeason: "shoulder",
    calcAddons: new Set(),
    selectedTourId: "classic-7",
    quizStep: 0,
    quizAnswers: [],
    postcardImageId: "hero",
    postcardStampId: "aurora",
    totalPrice: 0
  };

  const imageCache = new Map();

  const fmtRub = (num) => Math.round(num).toLocaleString("ru-RU") + " ₽";

  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-visible");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => el.classList.remove("is-visible"), 2600);
  }

  /* ---------- Header & Mobile menu ---------- */
  function initHeader() {
    const header = document.getElementById("site-header");
    const burger = document.getElementById("burger-btn");
    const menu = document.getElementById("mobile-menu");

    const onScroll = () => {
      header.classList.toggle("is-scrolled", window.scrollY > 20);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    burger.addEventListener("click", () => {
      const open = menu.classList.toggle("is-open");
      burger.setAttribute("aria-expanded", String(open));
    });

    menu.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        menu.classList.remove("is-open");
        burger.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* ---------- 1. Seasons Calendar ---------- */
  function initSeasons() {
    const tabsWrap = document.getElementById("month-tabs");
    const range = document.getElementById("season-range");

    tabsWrap.innerHTML = ICELAND_DATA.months
      .map(
        (m) =>
          `<button type="button" class="month-btn" role="tab" data-idx="${m.idx}">${m.short}</button>`
      )
      .join("");

    tabsWrap.addEventListener("click", (e) => {
      const btn = e.target.closest(".month-btn");
      if (!btn) return;
      setMonth(Number(btn.dataset.idx), true);
    });

    range.addEventListener("input", () => {
      setMonth(Number(range.value), true);
    });

    document.getElementById("fix-season-btn").addEventListener("click", () => {
      const m = ICELAND_DATA.months[state.monthIdx];
      showToast(`Месяц «${m.name}» добавлен в вашу анкету`);
      document.getElementById("lead-form").scrollIntoView({ behavior: "smooth" });
    });

    setMonth(state.monthIdx, false);
  }

  function setMonth(idx, syncCalc) {
    state.monthIdx = idx;
    const m = ICELAND_DATA.months[idx];

    document.getElementById("season-sky").style.background = m.skyGradient;
    document.getElementById("season-mood").textContent = m.skyMood;
    document.getElementById("season-title").textContent = `${m.name} в Исландии`;
    document.getElementById("season-tip").textContent = m.tip;
    document.getElementById("season-price").textContent = fmtRub(m.priceFrom);
    document.getElementById("metric-daylight").textContent = m.daylightLabel;
    document.getElementById("bar-daylight").style.width = `${Math.round((m.daylight / 21) * 100)}%`;
    document.getElementById("metric-aurora").textContent = m.auroraLabel;
    document.getElementById("bar-aurora").style.width = `${m.auroraChance}%`;
    document.getElementById("metric-temp").textContent = m.temp;
    document.getElementById("metric-roads").textContent = m.fRoads;
    document.getElementById("metric-wildlife").textContent = m.wildlife;
    document.getElementById("season-range").value = String(idx);

    document.querySelectorAll(".month-btn").forEach((btn) => {
      const active = Number(btn.dataset.idx) === idx;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });

    if (syncCalc) {
      state.calcSeason = m.seasonKey;
      renderCalculator();
    }
    syncLeadSummary();
  }

  /* ---------- 2. Ring Road Map ---------- */
  function initMap() {
    const svgNS = "http://www.w3.org/2000/svg";
    const layer = document.getElementById("map-pins-layer");
    const chips = document.getElementById("map-chips");

    ICELAND_DATA.mapSpots.forEach((spot) => {
      const g = document.createElementNS(svgNS, "g");
      g.setAttribute("class", "map-pin");
      g.setAttribute("data-id", spot.id);
      g.setAttribute("tabindex", "0");
      g.setAttribute("role", "button");
      g.setAttribute("aria-label", spot.label);

      const pulse = document.createElementNS(svgNS, "circle");
      pulse.setAttribute("class", "map-pin-pulse");
      pulse.setAttribute("cx", String(spot.x));
      pulse.setAttribute("cy", String(spot.y));
      pulse.setAttribute("r", "19");

      const circle = document.createElementNS(svgNS, "circle");
      circle.setAttribute("class", "map-pin-circle");
      circle.setAttribute("cx", String(spot.x));
      circle.setAttribute("cy", String(spot.y));
      circle.setAttribute("r", "8.5");

      const label = document.createElementNS(svgNS, "text");
      label.setAttribute("class", "map-pin-label");
      const labelY = (spot.id === "reynisfjara" || spot.id === "jokulsarlon") ? spot.y + 24 : spot.y - 14;
      const labelX = spot.id === "reykjavik" ? spot.x - 10 : spot.x;
      label.setAttribute("x", String(labelX));
      label.setAttribute("y", String(labelY));
      label.setAttribute("text-anchor", spot.id === "reykjavik" ? "end" : "middle");
      label.textContent = spot.shortLabel;

      g.appendChild(pulse);
      g.appendChild(circle);
      g.appendChild(label);

      const activate = () => {
        state.activeSpotId = spot.id;
        renderMap();
      };
      g.addEventListener("click", activate);
      g.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          activate();
        }
      });

      layer.appendChild(g);
    });

    chips.innerHTML = ICELAND_DATA.mapSpots.map(
      (spot) => `<button type="button" class="spot-chip" data-id="${spot.id}">${spot.shortLabel}</button>`
    ).join("");

    chips.addEventListener("click", (e) => {
      const btn = e.target.closest(".spot-chip");
      if (!btn) return;
      state.activeSpotId = btn.dataset.id;
      renderMap();
    });

    document.getElementById("toggle-spot-btn").addEventListener("click", () => {
      const id = state.activeSpotId;
      const spot = ICELAND_DATA.mapSpots.find((s) => s.id === id);
      if (state.selectedSpots.includes(id)) {
        state.selectedSpots = state.selectedSpots.filter((s) => s !== id);
        showToast(`Убрали «${spot.shortLabel}» из маршрута`);
      } else {
        state.selectedSpots.push(id);
        showToast(`Добавили «${spot.shortLabel}» в маршрут`);
      }
      renderMap();
      syncLeadSummary();
    });

    renderMap();
  }

  function renderMap() {
    const spot = ICELAND_DATA.mapSpots.find((s) => s.id === state.activeSpotId);
    const isAdded = state.selectedSpots.includes(spot.id);

    document.getElementById("spot-img").src = spot.image;
    document.getElementById("spot-img").alt = spot.imageAlt;
    document.getElementById("spot-region").textContent = spot.region;
    document.getElementById("spot-title").textContent = spot.label;
    document.getElementById("spot-summary").textContent = spot.summary;
    document.getElementById("spot-distance").textContent = spot.distance;
    document.getElementById("spot-season").textContent = spot.bestSeason;
    document.getElementById("spot-tip").textContent = "Совет гида: " + spot.tip;

    const toggleBtn = document.getElementById("toggle-spot-btn");
    toggleBtn.textContent = isAdded ? "✓ В моём маршруте (убрать)" : "+ Добавить в мой маршрут";
    toggleBtn.classList.toggle("btn--outline", isAdded);
    toggleBtn.classList.toggle("btn--teal", !isAdded);

    document.querySelectorAll(".map-pin").forEach((pin) => {
      const id = pin.dataset.id;
      pin.classList.toggle("is-active", id === state.activeSpotId);
      pin.classList.toggle("is-added", state.selectedSpots.includes(id));
    });

    document.querySelectorAll(".spot-chip").forEach((chip) => {
      const id = chip.dataset.id;
      chip.classList.toggle("is-active", id === state.activeSpotId);
      chip.classList.toggle("is-added", state.selectedSpots.includes(id));
    });

    const count = state.selectedSpots.length;
    const word = count === 1 ? "точка" : count >= 2 && count <= 4 ? "точки" : "точек";
    document.getElementById("route-count-pill").textContent = `В маршруте: ${count} ${word}`;

    const listEl = document.getElementById("selected-route-list");
    if (count === 0) {
      listEl.innerHTML = `<span style="color:var(--ink-muted);">Пока не выбрано ни одной точки — кликайте по карте выше.</span>`;
    } else {
      const badges = state.selectedSpots
        .map((id) => {
          const item = ICELAND_DATA.mapSpots.find((s) => s.id === id);
          return `<span class="route-badge">${item.shortLabel} <button type="button" aria-label="Удалить ${item.shortLabel}" data-remove="${id}">×</button></span>`;
        })
        .join("");
      listEl.innerHTML = `<strong style="margin-right:4px;">Ваш маршрут:</strong>${badges}`;
      listEl.querySelectorAll("[data-remove]").forEach((b) => {
        b.addEventListener("click", () => {
          state.selectedSpots = state.selectedSpots.filter((s) => s !== b.dataset.remove);
          renderMap();
          syncLeadSummary();
        });
      });
    }
  }

  /* ---------- 3. Calculator ---------- */
  function initCalculator() {
    const durWrap = document.getElementById("calc-durations");
    const fmtWrap = document.getElementById("calc-formats");
    const seaWrap = document.getElementById("calc-seasons");
    const addWrap = document.getElementById("calc-addons");

    durWrap.innerHTML = ICELAND_DATA.calcOptions.durations
      .map((d) => `<button type="button" class="seg-btn" data-days="${d.days}">${d.label}</button>`)
      .join("");

    fmtWrap.innerHTML = ICELAND_DATA.calcOptions.formats
      .map(
        (f) =>
          `<button type="button" class="format-card" data-format="${f.id}"><strong>${f.label}</strong><span>${f.note}</span></button>`
      )
      .join("");

    seaWrap.innerHTML = Object.entries(ICELAND_DATA.calcOptions.seasonMultipliers)
      .map(([key, val]) => `<button type="button" class="seg-btn" data-season="${key}">${val.label.split(" ")[0]}</button>`)
      .join("");

    addWrap.innerHTML = ICELAND_DATA.calcOptions.addons
      .map(
        (a) => `
          <label class="addon-item" data-addon-card="${a.id}">
            <input type="checkbox" value="${a.id}" />
            <div class="addon-text">
              <strong>${a.label}</strong>
              <span>${a.note}</span>
              <div class="addon-price">+${fmtRub(a.price)}</div>
            </div>
          </label>`
      )
      .join("");

    durWrap.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-days]");
      if (!btn) return;
      state.calcDays = Number(btn.dataset.days);
      renderCalculator();
      syncLeadSummary();
    });

    fmtWrap.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-format]");
      if (!btn) return;
      state.calcFormat = btn.dataset.format;
      renderCalculator();
      syncLeadSummary();
    });

    seaWrap.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-season]");
      if (!btn) return;
      state.calcSeason = btn.dataset.season;
      // Синхронизируем календарь на первый характерный месяц сезона
      const targetMonth = state.calcSeason === "winter" ? 1 : state.calcSeason === "summer" ? 6 : 8;
      setMonth(targetMonth, false);
      renderCalculator();
      syncLeadSummary();
    });

    addWrap.addEventListener("change", (e) => {
      const input = e.target;
      if (!input || input.type !== "checkbox") return;
      if (input.checked) state.calcAddons.add(input.value);
      else state.calcAddons.delete(input.value);
      renderCalculator();
      syncLeadSummary();
    });

    document.getElementById("send-calc-btn").addEventListener("click", () => {
      syncLeadSummary();
      showToast("Расчёт подтянут в анкету заявки");
      document.getElementById("lead-form").scrollIntoView({ behavior: "smooth" });
    });

    renderCalculator();
  }

  function renderCalculator() {
    const dur = ICELAND_DATA.calcOptions.durations.find((d) => d.days === state.calcDays);
    const fmt = ICELAND_DATA.calcOptions.formats.find((f) => f.id === state.calcFormat);
    const sea = ICELAND_DATA.calcOptions.seasonMultipliers[state.calcSeason];

    const flight = Math.round(dur.flight * sea.mult);
    const stay = Math.round(dur.days * dur.stayPerDay * fmt.multiplier * sea.mult);
    const guide = Math.round(dur.days * dur.guidePerDay * (fmt.id === "boutique" ? 1.25 : 1));
    let addons = 0;
    state.calcAddons.forEach((id) => {
      const item = ICELAND_DATA.calcOptions.addons.find((a) => a.id === id);
      if (item) addons += item.price;
    });

    const total = flight + stay + guide + addons;
    state.totalPrice = total;

    document.getElementById("calc-summary-label").textContent = `Итого на 1 человека · ${dur.label} · ${fmt.label.split(" ")[0]}`;
    document.getElementById("calc-total").textContent = fmtRub(total);
    document.getElementById("sum-flight").textContent = fmtRub(flight);
    document.getElementById("sum-stay").textContent = fmtRub(stay);
    document.getElementById("sum-guide").textContent = fmtRub(guide);
    document.getElementById("sum-addons").textContent = fmtRub(addons);
    document.getElementById("sum-deposit").textContent = `${fmtRub(total * 0.2)} (20%)`;

    document.querySelectorAll("#calc-durations .seg-btn").forEach((b) => {
      b.classList.toggle("is-active", Number(b.dataset.days) === state.calcDays);
    });
    document.querySelectorAll("#calc-formats .format-card").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.format === state.calcFormat);
    });
    document.querySelectorAll("#calc-seasons .seg-btn").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.season === state.calcSeason);
    });
    document.querySelectorAll("#calc-addons .addon-item").forEach((card) => {
      const id = card.dataset.addonCard;
      card.classList.toggle("is-checked", state.calcAddons.has(id));
    });

    syncLeadSummary();
  }

  /* ---------- 4. Quiz ---------- */
  function renderQuiz() {
    const shell = document.getElementById("quiz-shell");
    const total = ICELAND_DATA.quizQuestions.length;

    if (state.quizStep < total) {
      const q = ICELAND_DATA.quizQuestions[state.quizStep];
      const pct = Math.round(((state.quizStep + 1) / total) * 100);
      shell.innerHTML = `
        <div class="quiz-progress-row">
          <span class="quiz-step-label">Вопрос ${state.quizStep + 1} из ${total}</span>
          <div class="quiz-bar"><div class="quiz-bar-fill" style="width:${pct}%"></div></div>
        </div>
        <div class="quiz-question">${q.question}</div>
        <div class="quiz-options">
          ${q.options
            .map(
              (o) => `
              <button type="button" class="quiz-opt" data-val="${o.value}">
                <strong>${o.title}</strong>
                <span>${o.sub}</span>
              </button>`
            )
            .join("")}
        </div>
      `;

      shell.querySelectorAll(".quiz-opt").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.quizAnswers.push(btn.dataset.val);
          state.quizStep += 1;
          renderQuiz();
        });
      });
    } else {
      const counts = { aurora: 0, volcano: 0, thermal: 0 };
      state.quizAnswers.forEach((v) => { counts[v] = (counts[v] || 0) + 1; });
      const winner = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
      const res = ICELAND_DATA.quizResults[winner];

      shell.innerHTML = `
        <div class="quiz-result">
          <span class="quiz-result-badge">${res.badge}</span>
          <h3>${res.title}</h3>
          <p>${res.description}</p>
          <div class="quiz-result-meta">
            <span><strong>Программа:</strong> ${res.price}</span>
            <span><strong>Сезон:</strong> ${res.months}</span>
          </div>
          <div class="quiz-result-actions">
            <button type="button" class="btn btn--primary" id="quiz-select-tour">Выбрать эту программу</button>
            <button type="button" class="btn btn--ghost-light" id="quiz-restart">Пройти заново</button>
          </div>
        </div>
      `;

      document.getElementById("quiz-select-tour").addEventListener("click", () => {
        state.selectedTourId = res.tourId;
        const matched = ICELAND_DATA.tours.find((t) => t.id === res.tourId);
        if (matched) {
          showToast(`Выбрана программа «${matched.title}»`);
        }
        syncLeadSummary();
        document.getElementById("lead-form").scrollIntoView({ behavior: "smooth" });
      });

      document.getElementById("quiz-restart").addEventListener("click", () => {
        state.quizStep = 0;
        state.quizAnswers = [];
        renderQuiz();
      });
    }
  }

  /* ---------- 5. Postcard Builder (Canvas PNG export) ---------- */
  function loadImg(src) {
    if (imageCache.has(src)) return imageCache.get(src);
    const p = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
    imageCache.set(src, p);
    return p;
  }

  function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const words = String(text || "").split(/\s+/).filter(Boolean);
    let line = "";
    let lineCount = 0;
    for (let i = 0; i < words.length; i++) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, y + lineCount * lineHeight);
        line = words[i];
        lineCount++;
        if (lineCount >= maxLines - 1) {
          const rest = words.slice(i).join(" ");
          let truncated = rest;
          while (ctx.measureText(truncated + "…").width > maxWidth && truncated.length > 0) {
            truncated = truncated.slice(0, -1);
          }
          ctx.fillText(rest === truncated ? rest : truncated + "…", x, y + lineCount * lineHeight);
          return;
        }
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, y + lineCount * lineHeight);
  }

  function drawStampIcon(ctx, icon, cx, cy) {
    ctx.save();
    ctx.strokeStyle = "#ffffff";
    ctx.fillStyle = "#ffffff";
    ctx.lineWidth = 2.6;
    if (icon === "aurora") {
      ctx.beginPath();
      ctx.moveTo(cx - 28, cy + 8);
      ctx.bezierCurveTo(cx - 12, cy - 22, cx + 10, cy + 20, cx + 28, cy - 10);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 22, cy + 16);
      ctx.bezierCurveTo(cx - 6, cy - 8, cx + 14, cy + 24, cx + 26, cy + 2);
      ctx.stroke();
    } else if (icon === "geyser") {
      ctx.beginPath();
      ctx.moveTo(cx, cy + 22);
      ctx.lineTo(cx, cy - 18);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx - 10, cy - 12, 8, Math.PI * 0.2, Math.PI * 1.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 10, cy - 12, 8, -Math.PI * 0.4, Math.PI * 0.8);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(cx - 2, cy + 4, 15, 20, 0.1, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 10, cy - 6);
      ctx.lineTo(cx + 26, cy - 2);
      ctx.lineTo(cx + 12, cy + 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  async function renderPostcard() {
    const canvas = document.getElementById("postcard-canvas");
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;

    const picObj = ICELAND_DATA.postcardImages.find((i) => i.id === state.postcardImageId);
    const stampObj = ICELAND_DATA.postcardStamps.find((s) => s.id === state.postcardStampId);
    const toText = document.getElementById("pc-to").value.trim() || "Дорогой друг";
    const msgText = document.getElementById("pc-msg").value.trim() || "Привет из Исландии!";
    const fromText = document.getElementById("pc-from").value.trim() || "Рейкьявик";

    // Paper background
    ctx.fillStyle = "#faf6ee";
    ctx.fillRect(0, 0, w, h);

    // Subtle left photo frame (62% width)
    const pad = 28;
    const photoW = 700;
    const photoH = h - pad * 2;
    try {
      const img = await loadImg(picObj.src);
      const scale = Math.max(photoW / img.width, photoH / img.height);
      const sw = photoW / scale;
      const sh = photoH / scale;
      const sx = (img.width - sw) / 2;
      const sy = (img.height - sh) / 2;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(pad, pad, photoW, photoH, 12);
      ctx.clip();
      ctx.drawImage(img, sx, sy, sw, sh, pad, pad, photoW, photoH);

      // Soft bottom caption scrim on photo
      const grad = ctx.createLinearGradient(0, photoH - 130, 0, photoH + pad);
      grad.addColorStop(0, "rgba(14,23,31,0)");
      grad.addColorStop(1, "rgba(14,23,31,0.72)");
      ctx.fillStyle = grad;
      ctx.fillRect(pad, photoH - 130, photoW, 160);

      ctx.fillStyle = "rgba(255,255,255,0.88)";
      ctx.font = "700 18px Manrope, sans-serif";
      ctx.fillText("ICELAND · 64°08′ N 21°56′ W", pad + 26, h - pad - 66);
      ctx.font = "600 44px 'Cormorant Garamond', Georgia, serif";
      ctx.fillStyle = "#ffffff";
      ctx.fillText("Greetings from Reykjavík", pad + 26, h - pad - 20);
      ctx.restore();
    } catch (_) {
      ctx.fillStyle = "#16232e";
      ctx.fillRect(pad, pad, photoW, photoH);
    }

    // Right postcard editorial panel
    const rx = pad + photoW + 38;
    const rw = w - rx - pad - 10;

    // Perforated stamp top-right
    const stampW = 132;
    const stampH = 152;
    const stX = w - pad - stampW - 8;
    const stY = pad + 12;

    ctx.save();
    ctx.fillStyle = stampObj.id === "aurora" ? "#0b5e59" : stampObj.id === "geyser" ? "#c25e22" : "#183344";
    ctx.fillRect(stX, stY, stampW, stampH);
    ctx.strokeStyle = "#faf6ee";
    ctx.lineWidth = 4;
    ctx.setLineDash([4, 6]);
    ctx.strokeRect(stX, stY, stampW, stampH);
    ctx.setLineDash([]);
    drawStampIcon(ctx, stampObj.icon, stX + stampW / 2, stY + 60);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = "700 13px Manrope, sans-serif";
    ctx.fillText(stampObj.code, stX + stampW / 2, stY + 114);
    ctx.font = "600 11px Manrope, sans-serif";
    ctx.fillText(stampObj.sub.toUpperCase(), stX + stampW / 2, stY + 132);
    ctx.restore();

    // Circular postmark cancellation (positioned cleanly left of stamp with slight overlap)
    const pmX = stX - 54;
    const pmY = stY + 76;
    ctx.save();
    ctx.strokeStyle = "rgba(14,23,31,0.46)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pmX, pmY, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(pmX, pmY, 37, 0, Math.PI * 2);
    ctx.lineWidth = 1;
    ctx.stroke();
    // Subtle postal wave lines extending over stamp
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 1.4;
    for (let i = -1; i <= 1; i++) {
      const wy = pmY + i * 9;
      ctx.beginPath();
      ctx.moveTo(stX - 6, wy);
      ctx.quadraticCurveTo(stX + 16, wy - 5, stX + 36, wy);
      ctx.stroke();
    }
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(14,23,31,0.68)";
    ctx.font = "800 9.5px Manrope, sans-serif";
    ctx.fillText("REYKJAVIK", pmX, pmY - 10);
    ctx.font = "700 9px Manrope, sans-serif";
    ctx.fillText("AIR MAIL", pmX, pmY + 5);
    ctx.fillText(ICELAND_DATA.months[state.monthIdx].short.toUpperCase() + " 2027", pmX, pmY + 19);
    ctx.restore();

    // Postcard header
    ctx.textAlign = "left";
    ctx.fillStyle = "#0b7a75";
    ctx.font = "800 13px Manrope, sans-serif";
    ctx.fillText("ПОЧТОВАЯ ОТКРЫТКА", rx, pad + 38);

    // Recipient
    ctx.fillStyle = "#6c7a85";
    ctx.font = "600 14px Manrope, sans-serif";
    ctx.fillText("Кому:", rx, stY + 196);
    ctx.fillStyle = "#16202a";
    ctx.font = "600 32px 'Cormorant Garamond', Georgia, serif";
    wrapCanvasText(ctx, toText, rx, stY + 234, rw, 36, 2);

    // Horizontal ruled divider
    ctx.strokeStyle = "rgba(22,32,42,0.16)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(rx, stY + 278);
    ctx.lineTo(rx + rw, stY + 278);
    ctx.stroke();

    // Message body
    ctx.fillStyle = "#24323d";
    ctx.font = "500 22px Manrope, sans-serif";
    wrapCanvasText(ctx, msgText, rx, stY + 324, rw, 34, 6);

    // Signature
    ctx.fillStyle = "#0b7a75";
    ctx.font = "italic 600 30px 'Cormorant Garamond', Georgia, serif";
    ctx.fillText("— " + fromText, rx, h - pad - 54);

    ctx.fillStyle = "rgba(22,32,42,0.45)";
    ctx.font = "700 12px Manrope, sans-serif";
    ctx.fillText("СЕВЕРНЫЙ МАРШРУТ · ИСЛАНДИЯ", rx, h - pad - 18);
  }

  function initPostcard() {
    const thumbs = document.getElementById("pc-thumbs");
    const stamps = document.getElementById("pc-stamps");

    thumbs.innerHTML = ICELAND_DATA.postcardImages
      .map(
        (img) =>
          `<button type="button" class="thumb-btn ${img.id === state.postcardImageId ? "is-active" : ""}" data-pic="${img.id}" aria-label="${img.label}"><img src="${img.src}" alt="${img.label}" /></button>`
      )
      .join("");

    stamps.innerHTML = ICELAND_DATA.postcardStamps
      .map(
        (st) =>
          `<button type="button" class="stamp-btn ${st.id === state.postcardStampId ? "is-active" : ""}" data-stamp="${st.id}">${st.label}</button>`
      )
      .join("");

    thumbs.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-pic]");
      if (!btn) return;
      state.postcardImageId = btn.dataset.pic;
      thumbs.querySelectorAll(".thumb-btn").forEach((b) => b.classList.toggle("is-active", b.dataset.pic === state.postcardImageId));
      renderPostcard();
    });

    stamps.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-stamp]");
      if (!btn) return;
      state.postcardStampId = btn.dataset.stamp;
      stamps.querySelectorAll(".stamp-btn").forEach((b) => b.classList.toggle("is-active", b.dataset.stamp === state.postcardStampId));
      renderPostcard();
    });

    ["pc-to", "pc-msg", "pc-from"].forEach((id) => {
      document.getElementById(id).addEventListener("input", () => renderPostcard());
    });

    document.getElementById("download-postcard-btn").addEventListener("click", async () => {
      await renderPostcard();
      try {
        const canvas = document.getElementById("postcard-canvas");
        const link = document.createElement("a");
        link.download = "iceland-postcard.png";
        link.href = canvas.toDataURL("image/png");
        link.click();
        showToast("Открытка сохранена: iceland-postcard.png");
      } catch (err) {
        showToast("Не удалось сохранить PNG — откройте страницу по http/https");
      }
    });

    renderPostcard();
  }

  /* ---------- 6. Tours ---------- */
  function initTours() {
    const grid = document.getElementById("tours-grid");
    grid.innerHTML = ICELAND_DATA.tours
      .map(
        (t) => `
          <article class="tour-card ${t.recommended ? "is-featured" : ""}">
            <div class="tour-img-wrap">
              <img src="${t.image}" alt="${t.imageAlt}" loading="lazy" width="900" height="675" />
              <span class="tour-badge">${t.badge}</span>
            </div>
            <div class="tour-body">
              <div class="tour-meta">${t.duration} · ${t.dates}</div>
              <h3>${t.title}</h3>
              <ul class="tour-list">
                ${t.features.map((f) => `<li>${f}</li>`).join("")}
              </ul>
              <div class="tour-footer">
                <div class="tour-price">
                  <span>за человека</span>
                  <strong>${fmtRub(t.price)}</strong>
                </div>
                <button type="button" class="btn ${t.recommended ? "btn--primary" : "btn--teal"} btn--sm" data-select-tour="${t.id}">Выбрать тур</button>
              </div>
            </div>
          </article>`
      )
      .join("");

    grid.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-select-tour]");
      if (!btn) return;
      state.selectedTourId = btn.dataset.selectTour;
      const t = ICELAND_DATA.tours.find((x) => x.id === state.selectedTourId);
      if (t) {
        showToast(`Тур «${t.title}» добавлен в анкету`);
      }
      syncLeadSummary();
      document.getElementById("lead-form").scrollIntoView({ behavior: "smooth" });
    });
  }

  /* ---------- 7. Reviews ---------- */
  function initReviews() {
    const grid = document.getElementById("reviews-grid");
    grid.innerHTML = ICELAND_DATA.reviews
      .map(
        (r) => `
          <article class="review-card" data-category="${r.category}">
            <div class="review-top">
              <div>
                <div class="review-name">${r.name}</div>
                <div class="review-sub">${r.city} · ${r.tour}</div>
              </div>
              <span class="review-tag">${r.categoryLabel}</span>
            </div>
            <p class="review-quote">«${r.quote}»</p>
          </article>`
      )
      .join("");

    document.getElementById("review-filters").addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-btn");
      if (!btn) return;
      const filter = btn.dataset.filter;
      document.querySelectorAll(".filter-btn").forEach((b) => b.classList.toggle("is-active", b === btn));
      document.querySelectorAll(".review-card").forEach((card) => {
        const show = filter === "all" || card.dataset.category === filter;
        card.classList.toggle("is-hidden", !show);
      });
    });
  }

  /* ---------- 8. Lead Form Sync ---------- */
  function syncLeadSummary() {
    const month = ICELAND_DATA.months[state.monthIdx];
    const tour = ICELAND_DATA.tours.find((t) => t.id === state.selectedTourId);
    const spotNames = state.selectedSpots
      .map((id) => ICELAND_DATA.mapSpots.find((s) => s.id === id)?.shortLabel)
      .filter(Boolean);

    const monthEl = document.getElementById("lead-month-val");
    if (monthEl) monthEl.textContent = `${month.name} (${month.skyMood.toLowerCase()})`;

    const tourEl = document.getElementById("lead-tour-val");
    if (tourEl) tourEl.textContent = tour ? `${tour.title} (${tour.duration})` : "Индивидуальный маршрут";

    const spotsEl = document.getElementById("lead-spots-val");
    if (spotsEl) spotsEl.textContent = spotNames.length ? spotNames.join(", ") : "Пока не выбраны";

    const budgetEl = document.getElementById("lead-budget-val");
    if (budgetEl) budgetEl.textContent = `${fmtRub(state.totalPrice)} / чел. · ${state.calcDays} дн.`;

    const stickySub = document.getElementById("sticky-sub");
    const stickyPrice = document.getElementById("sticky-price");
    if (stickySub) stickySub.textContent = `${state.calcDays} дн. · ${month.name}`;
    if (stickyPrice) stickyPrice.textContent = fmtRub(state.totalPrice);
  }

  function initLeadForm() {
    const form = document.getElementById("booking-form");
    const success = document.getElementById("form-success");
    const successText = document.getElementById("form-success-text");

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("lead-name").value.trim() || "путешественник";
      const channel = document.getElementById("lead-channel").value;
      const month = ICELAND_DATA.months[state.monthIdx].name;
      successText.textContent = `${name}, спасибо! В реальном проекте заявка с месяцем «${month}», ${state.selectedSpots.length} точками маршрута и расчётом ${fmtRub(state.totalPrice)} уходит в CRM, а менеджер пишет в ${channel} в течение 20 минут.`;
      form.style.display = "none";
      success.classList.add("is-visible");
      showToast("Черновик заявки успешно собран (демо)");
    });

    document.getElementById("reset-form-btn").addEventListener("click", () => {
      success.classList.remove("is-visible");
      form.style.display = "flex";
    });
  }

  /* ---------- 9. SEO & FAQ ---------- */
  function initFaq() {
    const list = document.getElementById("faq-list");
    list.innerHTML = ICELAND_DATA.faqs
      .map(
        (item, i) => `
          <div class="faq-item ${i === 0 ? "is-open" : ""}">
            <button type="button" class="faq-trigger" aria-expanded="${i === 0 ? "true" : "false"}">
              <span>${item.q}</span>
              <span class="faq-icon" aria-hidden="true">+</span>
            </button>
            <div class="faq-answer">${item.a}</div>
          </div>`
      )
      .join("");

    list.addEventListener("click", (e) => {
      const btn = e.target.closest(".faq-trigger");
      if (!btn) return;
      const item = btn.closest(".faq-item");
      const open = item.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", String(open));
    });

    const seoBtn = document.getElementById("toggle-seo-btn");
    const seoExtra = document.getElementById("seo-extra");
    seoBtn.addEventListener("click", () => {
      const open = seoExtra.classList.toggle("is-open");
      seoBtn.textContent = open ? "Свернуть гид" : "Развернуть полный гид";
    });
  }

  /* ---------- Boot ---------- */
  document.addEventListener("DOMContentLoaded", () => {
    initHeader();
    initSeasons();
    initMap();
    initCalculator();
    renderQuiz();
    initPostcard();
    initTours();
    initReviews();
    initLeadForm();
    initFaq();
    syncLeadSummary();
  });
})();
