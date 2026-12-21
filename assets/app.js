/* アオの韓国旅行ナビ — app logic (vanilla JS, no dependencies) */
(function () {
  "use strict";
  const D = window.AO_DATA;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));
  const byId = {};
  D.PHRASES.forEach((p) => { byId[p.id] = p; });

  /* ───────────────────────── tabs ───────────────────────── */
  const TAB_IDS = ["home", "order", "calc", "payment", "shop", "taxi", "emergency", "subway", "apps", "board", "guides", "request"];
  let currentTab = "home";

  function switchTab(name, opts) {
    if (TAB_IDS.indexOf(name) < 0) name = "home";
    currentTab = name;
    $$(".panel").forEach((el) => el.classList.toggle("active", el.id === "panel-" + name));
    $$(".tab").forEach((b) => b.classList.toggle("active", b.getAttribute("data-tab") === name));
    const active = $('.tab[data-tab="' + name + '"]');
    if (active && active.scrollIntoView) active.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
    try { history.replaceState(null, "", "#" + name); } catch (e) {}
    if (opts && opts.scroll !== false) window.scrollTo({ top: 0, behavior: "smooth" });
    if (name === "board") loadPosts();
  }
  document.addEventListener("click", (ev) => {
    const t = ev.target.closest("[data-tab]");
    if (t) { ev.preventDefault(); switchTab(t.getAttribute("data-tab")); }
  });

  /* ───────────────────────── toast ───────────────────────── */
  let toastTimer = null;
  function toast(msg) {
    const el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  /* ───────────────────────── audio & big show ───────────────────────── */
  const player = new Audio();
  player.preload = "none";
  let playingId = null;

  function playAudio(id) {
    const p = byId[id];
    if (!p) return;
    try {
      playingId = id;
      player.pause();
      player.currentTime = 0;
      player.src = "audio/" + id + ".mp3";
      const pr = player.play();
      if (pr && pr.catch) {
        pr.catch(() => { toast("音声を再生できません。端末の音量を確認してください。"); });
      }
    } catch (e) { toast("音声を再生できません。"); }
  }
  player.addEventListener("ended", () => { playingId = null; });
  player.addEventListener("error", () => { if (playingId) { toast("音声ファイルを読み込めませんでした。"); playingId = null; } });

  const modal = $("#showModal");
  let modalId = null;
  function openShow(id) {
    const p = byId[id];
    if (!p) return;
    modalId = id;
    $("#modalCat").textContent = p.cat || "";
    $("#modalKo").textContent = p.ko;
    $("#modalKo").setAttribute("lang", "ko");
    $("#modalRead").textContent = p.read || "";
    $("#modalJp").textContent = p.jp || "";
    $("#modalTip").textContent = p.tip || "";
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    playAudio(id);
  }
  function closeShow() {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    modalId = null;
  }
  if (modal) {
    modal.addEventListener("click", (ev) => {
      if (ev.target === modal) closeShow();
    });
    $("#modalClose").addEventListener("click", closeShow);
    $("#modalPlay").addEventListener("click", () => { if (modalId) playAudio(modalId); });
  }
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && modal && modal.classList.contains("open")) closeShow();
  });

  document.addEventListener("click", (ev) => {
    const play = ev.target.closest("[data-play]");
    if (play) { ev.preventDefault(); playAudio(play.getAttribute("data-play")); return; }
    const show = ev.target.closest("[data-show]");
    if (show) { ev.preventDefault(); openShow(show.getAttribute("data-show")); return; }
    const chip = ev.target.closest(".chip[data-filter-group]");
    if (chip) { applyFilterChip(chip); return; }
    const hit = ev.target.closest("[data-hit]");
    if (hit) { handleSearchHit(hit.getAttribute("data-hit")); return; }
    const stHead = ev.target.closest(".station-head");
    if (stHead) { toggleStation(stHead.closest(".station-card")); return; }
  });

  /* ───────────────────────── render phrase cards ───────────────────────── */
  function phraseCard(p) {
    const art = document.createElement("article");
    art.className = "phrase-card";
    art.setAttribute("data-id", p.id);
    art.setAttribute("data-cat", p.cat || "");
    const top = document.createElement("div"); top.className = "pc-top";
    const cat = document.createElement("span"); cat.className = "pc-cat"; cat.textContent = p.cat || "";
    const read = document.createElement("span"); read.className = "pc-read"; read.textContent = p.read || "";
    top.appendChild(cat); top.appendChild(read);
    const ko = document.createElement("p"); ko.className = "pc-ko"; ko.setAttribute("lang", "ko"); ko.textContent = p.ko;
    const jp = document.createElement("p"); jp.className = "pc-jp"; jp.textContent = p.jp || "";
    art.appendChild(top); art.appendChild(ko); art.appendChild(jp);
    if (p.tip) { const tip = document.createElement("p"); tip.className = "pc-tip"; tip.textContent = p.tip; art.appendChild(tip); }
    const act = document.createElement("div"); act.className = "pc-actions";
    const b1 = document.createElement("button"); b1.type = "button"; b1.className = "btn play"; b1.setAttribute("data-play", p.id); b1.textContent = "🔊 再生";
    const b2 = document.createElement("button"); b2.type = "button"; b2.className = "btn show"; b2.setAttribute("data-show", p.id); b2.textContent = "📱 大きく見せる";
    act.appendChild(b1); act.appendChild(b2);
    art.appendChild(act);
    return art;
  }

  function renderGroup(containerId, groups) {
    const box = $("#" + containerId);
    if (!box) return;
    box.innerHTML = "";
    const list = D.PHRASES.filter((p) => groups.indexOf(p.group) >= 0);
    list.forEach((p) => box.appendChild(phraseCard(p)));
    return list.length;
  }

  function applyFilterChip(chip) {
    const group = chip.getAttribute("data-filter-group");
    const value = chip.getAttribute("data-filter-value");
    $$('.chip[data-filter-group="' + group + '"]').forEach((c) => c.classList.toggle("active", c === chip));
    $$('.phrase-card[data-group="' + group + '"]').forEach((card) => {
      const show = value === "all" || card.getAttribute("data-cat") === value;
      card.style.display = show ? "" : "none";
    });
    $$('.sign-card[data-group="sign"]').forEach((card) => {
      const show = value === "all" || card.getAttribute("data-cat") === value;
      card.style.display = show ? "" : "none";
    });
  }

  function tagCards(group, containerIds) {
    containerIds.forEach((cid) => {
      const box = $("#" + cid);
      if (!box) return;
      $$(".phrase-card", box).forEach((card) => card.setAttribute("data-group", group));
    });
  }

  /* ───────────────────────── signs ───────────────────────── */
  function renderSigns() {
    const box = $("#signGrid");
    if (!box) return;
    box.innerHTML = "";
    D.PHRASES.filter((p) => p.group === "sign").forEach((p) => {
      const card = document.createElement("div");
      card.className = "sign-card"; card.setAttribute("data-group", "sign"); card.setAttribute("data-cat", p.cat);
      const board = document.createElement("div"); board.className = "sign-board " + (p.sign || "info"); board.setAttribute("lang", "ko"); board.textContent = p.ko;
      const meta = document.createElement("div"); meta.className = "sign-meta";
      const jp = document.createElement("span"); jp.className = "sign-jp"; jp.textContent = p.jp;
      const read = document.createElement("span"); read.className = "sign-note"; read.textContent = "読み： " + p.read;
      meta.appendChild(jp); meta.appendChild(read);
      const note = document.createElement("span"); note.className = "sign-note"; note.textContent = p.tip || "";
      const actions = document.createElement("div"); actions.className = "sign-actions btn-row";
      const b1 = document.createElement("button"); b1.type = "button"; b1.className = "btn play small"; b1.setAttribute("data-play", p.id); b1.textContent = "🔊 読み上げ";
      const b2 = document.createElement("button"); b2.type = "button"; b2.className = "btn show small"; b2.setAttribute("data-show", p.id); b2.textContent = "📱 大きく";
      actions.appendChild(b1); actions.appendChild(b2);
      card.appendChild(board); card.appendChild(meta); card.appendChild(note); card.appendChild(actions);
      box.appendChild(card);
    });
  }

  /* ───────────────────────── stations ───────────────────────── */
  function renderStations() {
    const box = $("#stationList");
    if (!box) return;
    box.innerHTML = "";
    D.STATIONS.forEach((s, idx) => {
      const card = document.createElement("section");
      card.className = "station-card"; card.setAttribute("data-station", s.id);
      const head = document.createElement("button");
      head.type = "button"; head.className = "station-head"; head.setAttribute("aria-expanded", "false");
      const num = document.createElement("span"); num.className = "station-num"; num.textContent = "0" + (idx + 1);
      const info = document.createElement("span"); info.className = "station-info";
      const nm = document.createElement("span"); nm.className = "station-name";
      nm.appendChild(document.createTextNode(s.name));
      const ko = document.createElement("small"); ko.setAttribute("lang", "ko"); ko.textContent = s.ko + " · " + s.en; nm.appendChild(ko);
      const lines = document.createElement("span"); lines.className = "station-lines";
      s.lines.forEach((l) => { const b = document.createElement("span"); b.className = "line-badge"; b.style.background = l[1]; b.textContent = l[0]; lines.appendChild(b); });
      const tag = document.createElement("span"); tag.className = "station-tag"; tag.textContent = s.tagline;
      info.appendChild(nm); info.appendChild(lines); info.appendChild(tag);
      const caret = document.createElement("span"); caret.className = "station-caret"; caret.textContent = "▾";
      head.appendChild(num); head.appendChild(info); head.appendChild(caret);

      const body = document.createElement("div"); body.className = "station-body";

      const blkExits = document.createElement("div"); blkExits.className = "station-block";
      blkExits.appendChild(headEl("主な出口・出口側の目印"));
      const ulEx = document.createElement("ul"); ulEx.className = "exit-list";
      s.exits.forEach((e) => {
        const li = document.createElement("li");
        const b = document.createElement("span"); b.className = "exit-badge"; b.textContent = e[0];
        const t = document.createElement("span"); t.textContent = e[1];
        li.appendChild(b); li.appendChild(t); ulEx.appendChild(li);
      });
      blkExits.appendChild(ulEx); body.appendChild(blkExits);

      const blkSteps = document.createElement("div"); blkSteps.className = "station-block";
      blkSteps.appendChild(headEl("のりば・乗り換えロードマップ"));
      const ol = document.createElement("ol"); ol.className = "steps-list";
      s.steps.forEach((st) => { const li = document.createElement("li"); li.textContent = st; ol.appendChild(li); });
      blkSteps.appendChild(ol); body.appendChild(blkSteps);

      const blkTips = document.createElement("div"); blkTips.className = "station-block";
      blkTips.appendChild(headEl("知っておくと差がつくポイント"));
      const ulTips = document.createElement("ul"); ulTips.className = "tips-list";
      s.tips.forEach((t) => { const li = document.createElement("li"); li.textContent = t; ulTips.appendChild(li); });
      blkTips.appendChild(ulTips); body.appendChild(blkTips);

      const blkSrc = document.createElement("div"); blkSrc.className = "station-block";
      const mapA = document.createElement("a");
      mapA.className = "btn small ghost"; mapA.href = "https://map.naver.com/p/search/" + encodeURIComponent(s.ko + "역");
      mapA.target = "_blank"; mapA.rel = "noopener noreferrer"; mapA.textContent = "🗺️ NAVER Mapで開く";
      blkSrc.appendChild(mapA);
      const src = document.createElement("div"); src.className = "src-list";
      (s.sources || []).forEach((sc) => {
        const a = document.createElement("a"); a.className = "src-link"; a.href = sc[1]; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = "出典：" + sc[0]; src.appendChild(a);
      });
      blkSrc.appendChild(src); body.appendChild(blkSrc);

      card.appendChild(head); card.appendChild(body);
      box.appendChild(card);
    });
    function headEl(txt) { const h = document.createElement("h5"); h.textContent = txt; return h; }
  }
  function toggleStation(card) {
    if (!card) return;
    const isOpen = card.classList.contains("open");
    $$(".station-card").forEach((c) => { c.classList.remove("open"); const h = $(".station-head", c); if (h) h.setAttribute("aria-expanded", "false"); });
    if (!isOpen) {
      card.classList.add("open");
      const h = $(".station-head", card); if (h) h.setAttribute("aria-expanded", "true");
      const name = card.getAttribute("data-station");
      try { history.replaceState(null, "", "#subway/" + name); } catch (e) {}
    } else {
      try { history.replaceState(null, "", "#subway"); } catch (e) {}
    }
  }
  function openStation(id) {
    switchTab("subway", { scroll: false });
    const card = $('.station-card[data-station="' + id + '"]');
    if (card) {
      if (!card.classList.contains("open")) toggleStation(card);
      setTimeout(() => card.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    }
  }

  /* ───────────────────────── apps ───────────────────────── */
  function renderApps() {
    const box = $("#appList");
    if (!box) return;
    box.innerHTML = "";
    D.APPS.forEach((a) => {
      const card = document.createElement("article"); card.className = "app-card"; card.id = "app-" + a.id;
      const head = document.createElement("div"); head.className = "app-head";
      const ico = document.createElement("div"); ico.className = "app-ico"; ico.textContent = a.icon;
      const title = document.createElement("div"); title.className = "app-title";
      const h4 = document.createElement("h4"); h4.textContent = a.name;
      const sm = document.createElement("small"); sm.textContent = a.ko; sm.setAttribute("lang", "ko");
      title.appendChild(h4); title.appendChild(sm);
      const tag = document.createElement("span"); tag.className = "app-tag"; tag.textContent = a.tag;
      head.appendChild(ico); head.appendChild(title); head.appendChild(tag);
      const desc = document.createElement("p"); desc.className = "app-desc"; desc.textContent = a.desc;
      const tip = document.createElement("p"); tip.className = "app-tip"; tip.textContent = "出発前のひと手間：" + a.tip;
      const btns = document.createElement("div"); btns.className = "store-btns";
      const ios = document.createElement("a"); ios.className = "store-btn ios"; ios.href = a.ios; ios.target = "_blank"; ios.rel = "noopener noreferrer"; ios.textContent = " App Store（iOS）";
      const and = document.createElement("a"); and.className = "store-btn android"; and.href = a.android; and.target = "_blank"; and.rel = "noopener noreferrer"; and.textContent = "▶ Google Play（Android）";
      btns.appendChild(ios); btns.appendChild(and);
      card.appendChild(head); card.appendChild(desc); card.appendChild(tip); card.appendChild(btns);
      box.appendChild(card);
    });
  }

  /* ───────────────────────── search (home) ───────────────────────── */
  function runSearch(q) {
    const box = $("#searchResults");
    if (!box) return;
    box.innerHTML = "";
    const query = (q || "").trim().toLowerCase();
    if (!query) return;
    const hits = [];
    D.PHRASES.forEach((p) => {
      const hay = (p.ko + " " + (p.read || "") + " " + (p.jp || "") + " " + (p.tip || "") + " " + (p.cat || "")).toLowerCase();
      if (hay.indexOf(query) >= 0) hits.push({ type: "phrase", id: p.id, main: p.ko, meta: "🍽️ " + p.jp + " · " + p.cat });
    });
    D.STATIONS.forEach((s) => {
      const hay = (s.name + " " + s.ko + " " + s.tagline + " " + s.exits.map((e) => e.join(" ")).join(" ") + " " + s.steps.join(" ")).toLowerCase();
      if (hay.indexOf(query) >= 0) hits.push({ type: "station", id: s.id, main: s.name + "（" + s.ko + "）", meta: "🚇 地下鉄 出口・乗り換えロードマップ" });
    });
    D.APPS.forEach((a) => {
      const hay = (a.name + " " + a.ko + " " + a.desc + " " + a.tag + " " + a.tip).toLowerCase();
      if (hay.indexOf(query) >= 0) hits.push({ type: "app", id: a.id, main: a.name, meta: "📱 " + a.tag + " アプリ" });
    });
    if (!hits.length) {
      box.innerHTML = '<div class="search-empty">見つかりませんでした。「薬局」「出口」「タクシー」などで試すか、✉️ リクエストからお知らせください。</div>';
      return;
    }
    hits.slice(0, 14).forEach((h) => {
      const btn = document.createElement("button"); btn.type = "button"; btn.className = "search-hit";
      btn.setAttribute("data-hit", h.type + ":" + h.id);
      const left = document.createElement("span"); left.className = "h-ko"; left.textContent = h.main; if (/[가-힣]/.test(h.main)) left.setAttribute("lang", "ko");
      const right = document.createElement("span"); right.className = "h-meta"; right.textContent = h.meta;
      btn.appendChild(left); btn.appendChild(right); box.appendChild(btn);
    });
  }
  function handleSearchHit(val) {
    const parts = String(val).split(":");
    const type = parts[0], id = parts[1];
    if (type === "phrase") { openShow(id); }
    else if (type === "station") { openStation(id); }
    else if (type === "app") {
      switchTab("apps", { scroll: false });
      const el = $("#app-" + id);
      if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    }
  }

  /* ───────────────────────── calculator ───────────────────────── */
  const fmt = (n) => (isFinite(n) ? Math.round(n).toLocaleString("ja-JP") : "—");
  const digits = (s) => String(s || "").replace(/[^0-9]/g, "").slice(0, 10);
  let calcRate = 829; // 100 JPY = 829 KRW (2026-12-21 매매기준율 828.87)
  let lastEdited = "krw";

  function calculate(source) {
    const rateEl = $("#rateInput");
    let rate = parseFloat(digits(rateEl.value)) || 0;
    if (rate <= 0) rate = 829;
    calcRate = rate;
    const krwEl = $("#krwInput");
    const jpyEl = $("#jpyInput");
    let krw = 0;
    if (source === "jpy") {
      const jpy = parseFloat(digits(jpyEl.value)) || 0;
      krw = jpy * rate / 100;
      krwEl.value = krw ? fmt(krw) : "";
    } else if (source === "rate") {
      const rawK = parseFloat(digits(krwEl.value)) || 0;
      krw = rawK;
      jpyEl.value = rawK ? fmt(rawK / rate * 100) : "";
    } else {
      krw = parseFloat(digits(krwEl.value)) || 0;
      jpyEl.value = krw ? fmt(krw / rate * 100) : "";
    }
    const jpy = krw / rate * 100;
    $("#jpyResult").innerHTML = "";
    const numStr = fmt(jpy) || "0";
    const small = document.createElement("small"); small.textContent = "¥";
    $("#jpyResult").appendChild(small);
    $("#jpyResult").appendChild(document.createTextNode(" " + numStr));
    $("#calcSub").textContent = krw
      ? fmt(krw) + " ウォン ÷ 100 × " + fmt(rate) + "（100円レート）＝ 約 " + fmt(jpy) + " 円"
      : "ウォンの金額を入力すると、円に換算します（レートは手動で変更可）。";
    updateTenX(krw, rate);
    const raw = digits(krwEl.value);
    const badge = $("#digitBadge");
    if (raw) {
      const man = Math.floor((parseFloat(raw) || 0) / 10000);
      badge.textContent = "入力した桁数：" + raw.length + "桁" + (man >= 1 ? "（約 " + fmt(man) + " 万ウォン）" : "") + " / 0の数：" + ((raw.match(/0/g) || []).length);
    } else {
      badge.textContent = "例：15,000 → 5桁（1万5千ウォン）／150,000 → 6桁（15万ウォン）";
    }
  }
  function updateTenX(krw, rate) {
    const base = krw > 0 ? krw : 15000;
    const ten = base * 10;
    $("#tenxNormal").textContent = fmt(base) + " ₩";
    $("#tenxNormalJp").textContent = "約 ¥" + fmt(base / rate * 100);
    $("#tenxRisk").textContent = fmt(ten) + " ₩";
    $("#tenxRiskJp").textContent = "約 ¥" + fmt(ten / rate * 100) + "（10倍！）";
    $("#tenxLabel").textContent = krw > 0 ? "いま入力した金額と、0が1つ多い金額の比較" : "例：15,000₩ と 150,000₩ の比較";
  }

  /* ───────────────────────── checklist ───────────────────────── */
  function initChecklist() {
    const box = $("#checkList");
    if (!box) return;
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem("ao_kr_check_v1") || "{}"); } catch (e) { saved = {}; }
    box.innerHTML = "";
    D.CHECKLIST.forEach((c) => {
      const lab = document.createElement("label"); lab.className = "check-item"; lab.setAttribute("for", "chk_" + c.id);
      const inp = document.createElement("input"); inp.type = "checkbox"; inp.id = "chk_" + c.id; inp.checked = !!saved[c.id];
      const bx = document.createElement("span"); bx.className = "check-box"; bx.textContent = "✓";
      const body = document.createElement("span"); body.className = "check-body";
      const title = document.createElement("span"); title.className = "check-title"; title.style.display = "block"; title.textContent = c.text;
      const sub = document.createElement("span"); sub.className = "check-sub"; sub.style.display = "block"; sub.textContent = c.sub;
      if (c.link) {
        sub.appendChild(document.createTextNode(" "));
        const a = document.createElement("a"); a.href = c.link; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = c.linkText; a.addEventListener("click", (ev) => ev.stopPropagation());
        sub.appendChild(a);
      }
      body.appendChild(title); body.appendChild(sub);
      lab.appendChild(inp); lab.appendChild(bx); lab.appendChild(body);
      inp.addEventListener("change", () => {
        saved[c.id] = inp.checked;
        try { localStorage.setItem("ao_kr_check_v1", JSON.stringify(saved)); } catch (e) {}
        updateCheckProgress();
      });
      box.appendChild(lab);
    });
    updateCheckProgress();
  }
  function updateCheckProgress() {
    const el = $("#checkProgress");
    if (!el) return;
    const total = D.CHECKLIST.length;
    const done = $$("#checkList input:checked").length;
    el.textContent = "チェック済み " + done + " / " + total + (done === total ? "　🎉 準備完了！楽しい韓国旅行を！" : "");
  }

  /* ───────────────────────── board (Supabase) ───────────────────────── */
  const SUPABASE_URL = "https://vpgtraznyfkyysbweuqd.supabase.co";
  const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZwZ3RyYXpueWZreXlzYndldXFkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc4MzgzNzEsImV4cCI6MjExMzQxNDM3MX0.Lb0K8b8821z5RAyYWOFqTj2Y829mBmA5DlVfbV1oDrU";
  const CATS = {
    "혼밥정보": { label: "ひとりごはん情報", cls: "solo" },
    "동행모집": { label: "同行者募集", cls: "buddy" },
    "현지팁": { label: "現地のヒント", cls: "tip" }
  };
  const BANNED = ["시발", "씨발", "ㅅㅂ", "병신", "애미", "개새끼", "좆", "창녀", "死ね", "クソ", "エロ", "fuck", "shit", "bitch", "asshole", "porn"];
  const ALLOWED_CONTACT = /^https:\/\/(www\.)?(x\.com|twitter\.com|instagram\.com|open\.kakao\.com)\/[A-Za-z0-9_./?=&%~-]{1,170}$/i;
  const URL_IN_TEXT = /(https?:\/\/|www\.)|[a-z0-9-]+\.(com|net|org|kr|ly|me|io)\b/i;
  let postsCache = [];
  let boardFilter = "all";
  let boardLoading = false;

  function sbHeaders() {
    return { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + SUPABASE_ANON_KEY, "Content-Type": "application/json" };
  }
  function timeAgo(iso) {
    const t = new Date(iso).getTime();
    if (!t) return "";
    const sec = Math.max(0, Math.floor((Date.now() - t) / 1000));
    if (sec < 60) return "たった今";
    if (sec < 3600) return Math.floor(sec / 60) + "分前";
    if (sec < 86400) return Math.floor(sec / 3600) + "時間前";
    if (sec < 86400 * 7) return Math.floor(sec / 86400) + "日前";
    const d = new Date(t);
    return (d.getMonth() + 1) + "/" + d.getDate();
  }
  function contactInfo(url) {
    if (!url) return null;
    try {
      const u = new URL(url);
      const h = u.hostname.replace(/^www\./, "");
      if (h === "x.com" || h === "twitter.com") return { label: "𝕏 プロフィール", cls: "x" };
      if (h === "instagram.com") return { label: "📷 Instagram", cls: "ig" };
      if (h === "open.kakao.com") return { label: "💬 オープンチャット", cls: "kakao" };
    } catch (e) {}
    return null;
  }
  function getReported() {
    try { return JSON.parse(localStorage.getItem("ao_kr_reported_v1") || "[]"); } catch (e) { return []; }
  }
  function setReported(arr) { try { localStorage.setItem("ao_kr_reported_v1", JSON.stringify(arr)); } catch (e) {} }

  async function loadPosts() {
    const list = $("#postList");
    if (!list || boardLoading) return;
    boardLoading = true;
    const status = $("#boardStatus");
    if (status) status.textContent = "読み込み中…";
    try {
      const res = await fetch(SUPABASE_URL + "/rest/v1/posts?select=id,nickname,category,area,visit_date,body,contact_url,report_count,created_at&order=created_at.desc&limit=100", { headers: sbHeaders(), cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      postsCache = Array.isArray(data) ? data : [];
      if (status) status.textContent = "最終更新：" + new Date().toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" }) + "（30秒ごとに自動更新）";
      renderPosts();
    } catch (e) {
      if (status) status.textContent = "読み込みに失敗しました。通信環境を確認して「更新」を押してください。";
      if (!postsCache.length && list) {
        list.innerHTML = '<div class="board-empty">掲示板を読み込めませんでした。<br><button type="button" class="btn small" id="boardRetry">再読み込み</button></div>';
        const r = $("#boardRetry"); if (r) r.addEventListener("click", loadPosts);
      }
    } finally {
      boardLoading = false;
    }
  }

  function renderPosts() {
    const list = $("#postList");
    if (!list) return;
    const filter = boardFilter;
    const items = postsCache.filter((p) => filter === "all" || p.category === filter);
    $("#boardCount").textContent = "現在 " + items.length + " 件の投稿" + (filter === "all" ? "" : "（" + (CATS[filter] ? CATS[filter].label : filter) + "）");
    list.innerHTML = "";
    if (!items.length) {
      list.innerHTML = '<div class="board-empty">まだ投稿がありません。最初のひとことを投稿してみませんか？</div>';
      return;
    }
    const reportedIds = getReported();
    items.forEach((p) => {
      const cat = CATS[p.category] || { label: p.category, cls: "tip" };
      const card = document.createElement("article"); card.className = "post-card"; card.setAttribute("data-post-id", p.id);
      const top = document.createElement("div"); top.className = "post-top";
      const badge = document.createElement("span"); badge.className = "cat-badge " + cat.cls; badge.textContent = cat.label;
      const area = document.createElement("span"); area.className = "post-area"; area.textContent = "📍 " + p.area;
      const date = document.createElement("span"); date.className = "post-date";
      date.textContent = (p.visit_date ? "🗓 " + p.visit_date.replace(/-/g, "/") + " 頃" : "🗓 日付未定") + " · " + timeAgo(p.created_at);
      top.appendChild(badge); top.appendChild(area); top.appendChild(date);
      const body = document.createElement("p"); body.className = "post-body"; body.textContent = p.body;
      const foot = document.createElement("div"); foot.className = "post-foot";
      const author = document.createElement("span"); author.className = "post-author"; author.textContent = "投稿者：" + p.nickname;
      const actions = document.createElement("div"); actions.className = "post-actions";
      const ci = contactInfo(p.contact_url);
      if (ci) {
        const a = document.createElement("a"); a.className = "contact-link"; a.href = p.contact_url; a.target = "_blank"; a.rel = "noopener noreferrer nofollow ugc"; a.textContent = ci.label;
        actions.appendChild(a);
      }
      const rep = document.createElement("button"); rep.type = "button"; rep.className = "report-btn"; rep.setAttribute("data-report", String(p.id));
      const already = reportedIds.indexOf(p.id) >= 0;
      rep.textContent = already ? "通報済み" : "⚠️ 通報" + (p.report_count ? "（" + p.report_count + "）" : "");
      rep.disabled = already;
      if (already) card.classList.add("reported");
      actions.appendChild(rep);
      foot.appendChild(author); foot.appendChild(actions);
      card.appendChild(top); card.appendChild(body); card.appendChild(foot);
      list.appendChild(card);
    });
  }

  async function reportPost(id) {
    const ok = window.confirm("この投稿を不適切（スパム・迷惑・危険）として通報しますか？");
    if (!ok) return;
    const btn = $('.report-btn[data-report="' + id + '"]');
    if (btn) btn.disabled = true;
    try {
      const res = await fetch(SUPABASE_URL + "/rest/v1/rpc/report_post", { method: "POST", headers: sbHeaders(), body: JSON.stringify({ p_id: id }) });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const reported = getReported();
      if (reported.indexOf(id) < 0) reported.push(id);
      setReported(reported);
      toast("通報しました。ご協力ありがとうございます。");
      loadPosts();
    } catch (e) {
      if (btn) btn.disabled = false;
      toast("通報に失敗しました。時間をおいてお試しください。");
    }
  }

  function validatePost(payload) {
    if (!payload.nickname) return "ニックネームを入力してください。";
    if (payload.nickname.length > 20) return "ニックネームは20文字以内で入力してください。";
    if (!CATS[payload.category]) return "カテゴリを選んでください。";
    if (!payload.area) return "エリア（例：弘大・明洞・聖水）を入力してください。";
    if (payload.area.length > 30) return "エリアは30文字以内で入力してください。";
    if (!payload.body) return "本文を入力してください。";
    if (payload.body.length > 500) return "本文は500文字以内で入力してください。";
    const text = (payload.nickname + " " + payload.area + " " + payload.body).toLowerCase();
    if (URL_IN_TEXT.test(text)) return "本文にはリンクやURLを書けません。連絡先は「連絡先URL」欄にX・Instagram・オープンチャットのリンクだけを入れてください。";
    for (let i = 0; i < BANNED.length; i++) {
      if (text.indexOf(BANNED[i].toLowerCase()) >= 0) return "不適切な言葉が含まれています。内容を見直してください。";
    }
    if (/(.)\1{11,}/.test(text)) return "同じ文字を繰り返しすぎています。";
    if (payload.contact_url) {
      if (!ALLOWED_CONTACT.test(payload.contact_url)) return "連絡先は X（x.com）・Instagram（instagram.com）・オープンチャット（open.kakao.com）のリンクのみ入力できます。";
    }
    return null;
  }

  async function submitPost(ev) {
    ev.preventDefault();
    const btn = $("#postSubmit");
    const nickname = $("#pNick").value.trim();
    const category = $("#pCat").value;
    const area = $("#pArea").value.trim();
    const visit_date = $("#pDate").value || null;
    const body = $("#pBody").value.trim();
    let contact = $("#pContact").value.trim();
    if (contact && !/^https?:\/\//i.test(contact)) contact = "https://" + contact;
    const payload = { nickname, category, area, visit_date, body, contact_url: contact || null };
    const err = validatePost(payload);
    if (err) { toast(err); return; }
    if (btn) { btn.disabled = true; btn.textContent = "投稿中…"; }
    try {
      const res = await fetch(SUPABASE_URL + "/rest/v1/posts", { method: "POST", headers: Object.assign({}, sbHeaders(), { Prefer: "return=representation" }), body: JSON.stringify(payload) });
      if (!res.ok) {
        let msg = "";
        try { const j = await res.json(); msg = j.message || j.hint || ""; } catch (e) {}
        throw new Error(msg || ("HTTP " + res.status));
      }
      try { localStorage.setItem("ao_kr_nick", nickname); } catch (e) {}
      $("#postForm").reset();
      const nickEl = $("#pNick"); if (nickEl) nickEl.value = nickname;
      updateBodyCounter();
      boardFilter = "all";
      $$('.chip[data-filter-group="board"]').forEach((c) => c.classList.toggle("active", c.getAttribute("data-filter-value") === "all"));
      toast("投稿しました！ありがとうございます。");
      await loadPosts();
    } catch (e) {
      const m = String(e && e.message ? e.message : "");
      let userMsg = m;
      if (/링크|금칙어|연락 수단|반복|연속|duplicate|Failed to fetch/i.test(m)) { /* keep Korean/JP message */ }
      else if (!m || /HTTP 5/.test(m)) userMsg = "投稿に失敗しました。時間をおいてお試しください。";
      else if (/Failed to fetch/i.test(m)) userMsg = "通信エラーで投稿できませんでした。通信環境を確認してください。";
      toast(userMsg || "投稿に失敗しました。");
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = "投稿する"; }
    }
  }

  function updateBodyCounter() {
    const b = $("#pBody");
    const c = $("#bodyCount");
    if (b && c) c.textContent = b.value.length + " / 500";
  }

  function initBoard() {
    const form = $("#postForm");
    if (!form) return;
    try { const n = localStorage.getItem("ao_kr_nick"); if (n) $("#pNick").value = n; } catch (e) {}
    form.addEventListener("submit", submitPost);
    $("#pBody").addEventListener("input", updateBodyCounter);
    updateBodyCounter();
    $$('.chip[data-filter-group="board"]').forEach((chip) => {
      chip.addEventListener("click", () => {
        boardFilter = chip.getAttribute("data-filter-value");
        $$('.chip[data-filter-group="board"]').forEach((c) => c.classList.toggle("active", c === chip));
        renderPosts();
      });
    });
    const refresh = $("#boardRefresh");
    if (refresh) refresh.addEventListener("click", () => loadPosts());
    const list = $("#postList");
    if (list) list.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-report]");
      if (b && !b.disabled) reportPost(parseInt(b.getAttribute("data-report"), 10));
    });
    loadPosts();
    setInterval(() => { if (currentTab === "board" && document.visibilityState === "visible") loadPosts(); }, 30000);
  }

  /* ───────────────────────── request form ───────────────────────── */
  function initRequestForm() {
    const form = $("#reqForm");
    if (!form) return;
    const iframe = $("#gformTarget");
    let pending = false;
    form.addEventListener("submit", () => {
      const txt = $("#reqText").value.trim();
      if (!txt) { toast("リクエスト内容を入力してください。"); return; }
      pending = true;
      const btn = $("#reqSubmit");
      if (btn) { btn.disabled = true; btn.textContent = "送信中…"; }
      setTimeout(() => {
        if (!pending) return;
        pending = false;
        form.reset();
        if (btn) { btn.disabled = false; btn.textContent = "リクエストを送信する"; }
        toast("送信しました！内容を確認して、できるだけ早くサイトに反映します。");
      }, 1800);
    });
    if (iframe) iframe.addEventListener("load", () => {
      if (!pending) return;
      pending = false;
      form.reset();
      const btn = $("#reqSubmit");
      if (btn) { btn.disabled = false; btn.textContent = "リクエストを送信する"; }
      toast("送信しました！内容を確認して、できるだけ早くサイトに反映します。");
    });
  }

  /* ───────────────────────── init ───────────────────────── */
  function bootstrap() {
    // phrase renders
    renderGroup("orderPhrases", ["order", "taste", "table", "pay", "self"]);
    renderGroup("calcPhrases", ["calc"]);
    renderGroup("paymentPhrases", ["payment"]);
    renderGroup("pharmPhrases", ["pharm"]);
    renderGroup("taxiPhrases", ["taxi", "delivery"]);
    renderGroup("emergencyPhrases", ["emergency"]);
    renderGroup("subwayPhrases", ["subway"]);
    tagCards("shop", ["pharmPhrases"]);
    tagCards("taxi", ["taxiPhrases"]);
    renderSigns();
    tagCards("order", ["orderPhrases"]);
    renderStations();
    renderApps();
    initChecklist();
    initBoard();
    initRequestForm();

    // search
    const search = $("#searchInput");
    if (search) {
      let t = null;
      search.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => runSearch(search.value), 120); });
      search.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); runSearch(search.value); } });
    }

    // calculator
    const krwEl = $("#krwInput"), jpyEl = $("#jpyInput"), rateEl = $("#rateInput");
    if (krwEl) {
      krwEl.addEventListener("input", () => { lastEdited = "krw"; calculate("krw"); });
      jpyEl.addEventListener("input", () => { lastEdited = "jpy"; calculate("jpy"); });
      rateEl.addEventListener("input", () => { calculate(lastEdited === "jpy" ? "jpy" : "krw"); });
      $$(".quick-amounts .chip").forEach((c) => c.addEventListener("click", () => {
        krwEl.value = fmt(parseInt(c.getAttribute("data-amount"), 10));
        lastEdited = "krw";
        calculate("krw");
      }));
      calculate("krw");
    }

    // tabs from hash
    let hash = (location.hash || "").replace(/^#/, "");
    if (hash.indexOf("subway/") === 0) {
      const sid = hash.split("/")[1];
      switchTab("subway", { scroll: false });
      const card = $('.station-card[data-station="' + sid + '"]');
      if (card) { card.classList.add("open"); const h = $(".station-head", card); if (h) h.setAttribute("aria-expanded", "true"); }
    } else {
      switchTab(TAB_IDS.indexOf(hash) >= 0 ? hash : "home", { scroll: false });
    }
    window.addEventListener("hashchange", () => {
      const h = (location.hash || "").replace(/^#/, "");
      if (h.indexOf("subway/") === 0) { openStation(h.split("/")[1]); }
      else if (TAB_IDS.indexOf(h) >= 0 && h !== currentTab) switchTab(h, { scroll: false });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bootstrap);
  else bootstrap();
})();
