(function () {
  const data = window.CRYPTO_TEST_DATA;
  if (!data) return;

  // Tabs switching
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

  // Safe text escaping for HTML template injection
  function esc(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Copy helper
  function copyText(text, btn, defaultLabel) {
    const ok = () => {
      btn.textContent = "Скопировано";
      btn.classList.add("copied");
      setTimeout(() => {
        btn.textContent = defaultLabel;
        btn.classList.remove("copied");
      }, 1600);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(ok).catch(() => fallbackCopy(text, ok));
    } else {
      fallbackCopy(text, ok);
    }
  }

  function fallbackCopy(text, ok) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      ok();
    } finally {
      document.body.removeChild(ta);
    }
  }

  // Build plain copyable post text
  function getFullCopyText(post) {
    let out = `${post.title}\n\n${post.body}`;
    if (post.code) {
      out += `\n\n${post.codeLabel ? post.codeLabel + ":\n" : ""}${post.code}`;
    }
    if (post.code2) {
      out += `\n\n${post.codeLabel2 ? post.codeLabel2 + ":\n" : ""}${post.code2}`;
    }
    if (post.poll) {
      out += `\n\nОпрос: ${post.poll.question}\n` + post.poll.options.map((o) => `- ${o.label}`).join("\n");
    }
    return out;
  }

  // Render Telegram post cards
  function renderPosts(containerId, posts) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = posts.map((post) => {
      const codeHtml = post.code
        ? `<div class="tg-code-wrap">
             <div class="tg-code-label">${esc(post.codeLabel || "Код")}</div>
             <pre class="code-block">${esc(post.code)}</pre>
           </div>`
        : "";

      const code2Html = post.code2
        ? `<div class="tg-code-wrap">
             <div class="tg-code-label">${esc(post.codeLabel2 || "Промпт")}</div>
             <pre class="code-block wrap">${esc(post.code2)}</pre>
           </div>`
        : "";

      const pollHtml = post.poll
        ? `<div class="tg-poll" data-poll-id="${esc(post.id)}">
             <div class="poll-q">${esc(post.poll.question)}</div>
             ${post.poll.options.map((opt, idx) => `
               <button type="button" class="poll-opt" data-opt-idx="${idx}" data-pct="${opt.pct}">
                 <span class="poll-fill"></span>
                 <span class="poll-label">${esc(opt.label)}</span>
                 <span class="poll-pct"></span>
               </button>
             `).join("")}
             <div class="poll-note">Нажмите на вариант, чтобы симулировать голосование подписчиков.</div>
           </div>`
        : "";

      const reactionsHtml = (post.reactions || [])
        .map((r) => `<span class="reaction-chip">${esc(r)}</span>`)
        .join("");

      return `
        <article class="tg-card">
          <div class="tg-card-header">
            <div class="tg-channel-info">
              <div class="tg-avatar ${esc(post.avatarClass || "")}" aria-hidden="true">${esc(post.avatarText)}</div>
              <div>
                <div class="tg-channel-name">${esc(post.channel)}</div>
                <div class="tg-meta-row">
                  <span class="tg-time">${esc(post.time)}</span>
                  <span class="badge ${esc(post.tagClass || "badge-slate")}">${esc(post.tag)}</span>
                </div>
              </div>
            </div>
            <div class="tg-actions">
              <button type="button" class="btn-copy" data-copy-post="${esc(post.id)}">Скопировать пост</button>
            </div>
          </div>
          <div class="tg-body">
            <h3 class="tg-post-title">${esc(post.title)}</h3>
            <p class="tg-text">${esc(post.body)}</p>
            ${codeHtml}
            ${code2Html}
            ${pollHtml}
          </div>
          <div class="tg-footer">
            <div class="tg-reactions">${reactionsHtml}</div>
            <div class="tg-views">👁 ${esc(post.views)} (демо)</div>
          </div>
        </article>
      `;
    }).join("");

    // Bind copy buttons
    container.querySelectorAll("[data-copy-post]").forEach((btn) => {
      const id = btn.getAttribute("data-copy-post");
      const post = posts.find((p) => p.id === id);
      if (post) {
        btn.addEventListener("click", () => copyText(getFullCopyText(post), btn, "Скопировать пост"));
      }
    });

    // Bind interactive polls
    container.querySelectorAll(".tg-poll").forEach((pollEl) => {
      const opts = pollEl.querySelectorAll(".poll-opt");
      const note = pollEl.querySelector(".poll-note");
      opts.forEach((optBtn) => {
        optBtn.addEventListener("click", () => {
          opts.forEach((o) => {
            const pct = o.getAttribute("data-pct");
            o.classList.toggle("selected", o === optBtn);
            o.querySelector(".poll-fill").style.width = pct + "%";
            o.querySelector(".poll-pct").textContent = pct + "%";
          });
          note.textContent = "Голос учтён (демо-распределение ответов аудитории).";
        });
      });
    });
  }

  renderPosts("ch1-posts", data.ch1);
  renderPosts("ch2-posts", data.ch2);
  renderPosts("ch3-posts", data.ch3);

  // Channel 3 standalone prompt
  const promptTextEl = document.getElementById("ch3-prompt-text");
  const promptCopyBtn = document.getElementById("copy-ch3-prompt");
  if (promptTextEl && promptCopyBtn) {
    promptTextEl.textContent = data.ch3Prompt;
    promptCopyBtn.addEventListener("click", () => copyText(data.ch3Prompt, promptCopyBtn, "Скопировать промпт"));
  }

  // Repos grid
  const repoGrid = document.getElementById("repo-grid");
  if (repoGrid) {
    repoGrid.innerHTML = data.repos.map((r) => `
      <article class="repo-card">
        <div><span class="badge badge-emerald">${esc(r.badge)}</span></div>
        <h3>${esc(r.title)}</h3>
        <p>${esc(r.desc)}</p>
        <a class="repo-link" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Открыть GitHub →</a>
      </article>
    `).join("");
  }
})();
