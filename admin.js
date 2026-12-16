import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged,
  setPersistence, inMemoryPersistence
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getFirestore, collection, getDocs, addDoc, updateDoc, deleteDoc,
  doc, query, orderBy, serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { firebaseConfig, ADMIN_UID } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// 再読み込み時に認証状態を引き継がない
await setPersistence(auth, inMemoryPersistence);
await signOut(auth);

const db = getFirestore(app);

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const state = { user: null, posts: [] };

const css = `
#tb-admin-login-trigger{font:inherit;font-size:9px;letter-spacing:.06em;color:rgba(255,255,255,.55);background:none;border:0;border-bottom:1px solid rgba(255,255,255,.35);padding:3px 0;cursor:pointer}
#tb-admin-login-trigger:hover{color:#e2c9a9;border-color:#e2c9a9}
.tb-overlay{position:fixed;inset:0;z-index:5000;background:rgba(8,20,26,.72);display:none;align-items:center;justify-content:center;padding:18px;overflow:auto}
.tb-overlay.is-open{display:flex}
.tb-dialog{background:#f6f5f0;color:#1b3039;width:min(760px,100%);max-height:92dvh;overflow:auto;padding:clamp(20px,4vw,36px);box-shadow:0 20px 70px #0004}
.tb-dialog h2{font-size:22px;letter-spacing:.08em;margin:0 0 20px}
.tb-dialog h3{font-size:15px;margin:20px 0 10px}
.tb-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.tb-tabs{display:flex;gap:6px;flex-wrap:wrap;border-bottom:1px solid #d8ddd9;padding-bottom:12px;margin-bottom:18px}
.tb-btn{border:1px solid #1b3039;background:#1b3039;color:#fff;padding:9px 14px;font:inherit;font-size:12px;cursor:pointer}
.tb-btn.secondary{background:transparent;color:#1b3039}
.tb-btn.danger{background:#8d3939;border-color:#8d3939}
.tb-btn:disabled{opacity:.5;cursor:not-allowed}
.tb-field{display:grid;gap:5px;margin:12px 0;font-size:12px}
.tb-field input,.tb-field textarea,.tb-field select{width:100%;padding:10px;border:1px solid #cbd1cd;background:#fff;color:#1b3039;font:inherit;font-size:14px}
.tb-field textarea{min-height:150px;resize:vertical}
#tb-post-categories .tb-category-options{display:grid;gap:10px}
#tb-post-categories .tb-category-options label{display:inline-flex!important;flex-direction:row!important;align-items:center!important;justify-content:flex-start!important;gap:9px!important;width:max-content!important;max-width:100%;margin:0!important;cursor:pointer}
#tb-post-categories .tb-category-options label span{display:inline!important;margin:0!important;padding:0!important;white-space:normal}
#tb-post-categories .tb-category-options input[type="checkbox"]{display:inline-block!important;width:16px!important;height:16px!important;min-width:16px!important;max-width:16px!important;padding:0!important;margin:0!important;flex:0 0 16px!important;vertical-align:middle;accent-color:#1b3039}
.tb-list{display:grid;gap:9px}
.tb-item{display:flex;gap:12px;align-items:center;border:1px solid #d8ddd9;padding:9px}
.tb-item img{width:76px;height:60px;object-fit:cover;background:#ddd}
.tb-item-main{min-width:0;flex:1}
.tb-item-main strong{display:block;font-size:13px;overflow-wrap:anywhere}
.tb-item-main small{color:#788287;font-size:10px}
.tb-status{font-size:12px;color:#788287;min-height:1.5em;margin:8px 0}
.tb-news-filter{display:flex;align-items:center;justify-content:flex-end;gap:12px;margin:0 0 22px;font-size:11px;color:#788287}
.tb-news-filter select{min-width:190px;max-width:100%;padding:9px 32px 9px 12px;border:1px solid #d8ddd9;border-radius:0;background:#f6f5f0;color:#1b3039;font:inherit;font-size:12px;cursor:pointer}
.tb-news-filter select:focus-visible{outline:2px solid #a27b52;outline-offset:3px}
.tb-event-date-badge{display:inline-flex!important;align-items:center!important;justify-content:center!important;vertical-align:middle!important;margin-left:9px;padding:0!important;border:0!important;background:none!important;box-shadow:none!important;outline:0!important;border-radius:0!important;color:#765332;font-size:10px;font-weight:700;letter-spacing:.04em;white-space:nowrap;line-height:1!important;min-height:1em;position:relative;top:0}
.tb-item-main .tb-event-date-badge{margin:5px 0 0 8px}
.tb-concert-facts{display:flex;align-items:center;gap:22px;flex-wrap:wrap;margin:8px 0 2px;color:#1b3039}
.tb-concert-heading{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.tb-concert-fact{display:inline-flex;align-items:center;gap:9px;font-size:clamp(14px,2vw,18px);font-weight:600;letter-spacing:.02em;vertical-align:middle;line-height:1.2;overflow:visible}
.tb-concert-fact svg{display:block;width:.65em!important;height:.65em!important;min-width:.65em!important;min-height:.65em!important;max-width:.65em!important;max-height:.65em!important;flex:0 0 .65em!important;overflow:visible!important;color:#1b3039;align-self:center;transform:none!important}
.tb-concert-fact-label{color:#a27b52;font-size:.72em;font-weight:700;letter-spacing:.08em;margin-right:2px}
.tb-concert-heading .tb-concert-fact{gap:5px;font-size:12px;font-weight:500;letter-spacing:0}
.tb-concert-heading .tb-concert-fact svg{width:.65em!important;height:.65em!important;min-width:.65em!important;min-height:.65em!important;max-width:.65em!important;max-height:.65em!important;flex:0 0 .65em!important}
.tb-concert-heading .tb-concert-fact-label{font-size:10px}
.concert-event-content{min-width:0;flex:1}
.concert-event-content h3{margin:0}
/* 会場などの付帯情報はホバー時も色を変えず、見出しだけを強調 */
#concert-news .concert-event-article:hover{color:inherit!important}
#concert-news .concert-event-article:hover .tb-concert-heading h3{color:var(--accent)!important}
#concert-news .concert-event-article .tb-concert-heading .tb-concert-fact{color:#1b3039!important}
#concert-news .concert-event-article .tb-concert-heading .tb-concert-fact-label{color:#a27b52!important}
#concert-news .concert-event-article .tb-concert-heading .tb-concert-fact svg{color:#1b3039!important}
@media(max-width:600px){.tb-news-filter{justify-content:flex-start;flex-wrap:wrap}.tb-news-filter select{flex:1;min-width:0}}
.tb-close{float:right;border:0;background:none;font-size:22px;cursor:pointer;color:#1b3039}
@media(max-width:600px){.tb-item{align-items:flex-start}.tb-item img{width:64px;height:58px}.tb-item .tb-row{flex-direction:column;align-items:stretch}}
`;

const style = document.createElement("style");
style.textContent = css;
document.head.append(style);

function el(tag, attrs = {}, content = "") {
  const node = document.createElement(tag);

  Object.entries(attrs).forEach(([k, v]) => {
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else node.setAttribute(k, v);
  });

  if (content) node.textContent = content;
  return node;
}

function safeDate(value) {
  if (!value) return "";
  const d = value.toDate ? value.toDate() : new Date(value);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("ja-JP");
}

function makeConcertFact(type, label, value) {
  if (!value) return null;
  const fact = el("span", { class: "tb-concert-fact" });
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("viewBox", "0 0 48 48");
  icon.setAttribute("aria-hidden", "true");
  icon.setAttribute("fill", "none");
  icon.setAttribute("stroke", "currentColor");
  icon.setAttribute("stroke-width", "4");
  icon.setAttribute("stroke-linecap", "round");
  icon.setAttribute("stroke-linejoin", "round");
  icon.setAttribute("style", "display:block;width:.65em!important;height:.65em!important;min-width:.65em!important;min-height:.65em!important;max-width:.65em!important;max-height:.65em!important;flex:0 0 .65em!important;overflow:visible!important;align-self:center;transform:none!important;");
  if (type === "date") {
    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    circle.setAttribute("cx", "24"); circle.setAttribute("cy", "24"); circle.setAttribute("r", "19");
    const hand1 = document.createElementNS("http://www.w3.org/2000/svg", "path");
    hand1.setAttribute("d", "M24 12v13l11 7");
    icon.append(circle, hand1);
  } else {
    const pin = document.createElementNS("http://www.w3.org/2000/svg", "path");
    pin.setAttribute("d", "M24 46C18.5 39.5 7 27.5 7 18A17 17 0 1 1 41 18C41 27.5 29.5 39.5 24 46Z");
    const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    dot.setAttribute("cx", "24"); dot.setAttribute("cy", "18"); dot.setAttribute("r", "5");
    icon.append(pin, dot);
  }
  const caption = el("span", { class: "tb-concert-fact-label", text: label });
  const text = el("span", { text: value });
  fact.append(icon, caption, text);
  return fact;
}

function setStatus(message, isError = false) {
  const target = $("#tb-status");

  if (target) {
    target.textContent = message;
    target.style.color = isError ? "#a33" : "#788287";
  }
}

function makeOverlay(id, inner) {
  const overlay = el("div", {
    class: "tb-overlay",
    id,
    role: "dialog",
    "aria-modal": "true"
  });

  const box = el("div", { class: "tb-dialog" });
  box.innerHTML = inner;
  overlay.append(box);

  overlay.addEventListener("click", e => {
    if (e.target === overlay) overlay.classList.remove("is-open");
  });

  $("body").append(overlay);

  $(".tb-close", box)?.addEventListener("click", () => {
    overlay.classList.remove("is-open");
  });

  return overlay;
}

const loginOverlay = makeOverlay("tb-login-overlay", `
  <button class="tb-close" aria-label="閉じる">×</button>
  <div class="eyebrow">ADMINISTRATOR</div>
  <h2>管理者ログイン</h2>
  <form id="tb-login-form">
    <label class="tb-field">
      メールアドレス
      <input id="tb-email" type="email" autocomplete="username" required>
    </label>
    <label class="tb-field">
      パスワード
      <input id="tb-password" type="password" autocomplete="current-password" required>
    </label>
    <p class="tb-status" id="tb-login-status" aria-live="polite"></p>
    <button class="tb-btn" type="submit">ログイン</button>
  </form>
`);

const panelOverlay = makeOverlay("tb-admin-overlay", `
  <button class="tb-close" aria-label="閉じる">×</button>
  <div class="eyebrow">TOHKATSU BRASS / CMS</div>
  <div class="tb-row" style="justify-content:space-between">
    <h2>管理画面</h2>
    <button class="tb-btn secondary" id="tb-logout">ログアウト</button>
  </div>
  <div class="tb-tabs">
    <button class="tb-btn" data-tab="posts">お知らせ</button>
  </div>
  <div id="tb-admin-content"></div>
  <p class="tb-status" id="tb-status" aria-live="polite"></p>
`);

const footer = $(".foot-bottom");

if (footer) {
  const loginButton = el("button", {
    id: "tb-admin-login-trigger",
    type: "button",
    text: "管理者ログイン"
  });

  loginButton.style.position = "absolute";
  loginButton.style.right = "0";
  loginButton.style.top = "50%";
  loginButton.style.transform = "translateY(-50%)";

  footer.append(loginButton);

  loginButton.addEventListener("click", () => {
    if (state.user && state.user.uid === ADMIN_UID) {
      panelOverlay.classList.add("is-open");
      showTab("posts");
    } else {
      loginOverlay.classList.add("is-open");
    }
  });
}

$("#tb-login-form").addEventListener("submit", async e => {
  e.preventDefault();

  const status = $("#tb-login-status");
  status.textContent = "ログインしています…";

  try {
    const credential = await signInWithEmailAndPassword(
      auth,
      $("#tb-email").value.trim(),
      $("#tb-password").value
    );

    if (credential.user.uid !== ADMIN_UID) {
      await signOut(auth);
      throw new Error("このアカウントには管理者権限がありません。");
    }

    loginOverlay.classList.remove("is-open");
    panelOverlay.classList.add("is-open");

    await refreshAll();
    showTab("posts");

  } catch (error) {
    status.textContent = error.message || "ログインできませんでした。";
  }
});

$("#tb-logout").addEventListener("click", async () => {
  await signOut(auth);
  panelOverlay.classList.remove("is-open");
});

onAuthStateChanged(auth, user => {
  state.user = user;

  if (user && user.uid !== ADMIN_UID) {
    signOut(auth);
  }
});

async function loadCollection(name) {
  const q = query(
    collection(db, name),
    orderBy("createdAt", "desc")
  );

  const snap = await getDocs(q);

  return snap.docs.map(d => ({
    id: d.id,
    ...d.data()
  }));
}

async function refreshAll() {
  try {
    state.posts = await loadCollection("posts");
    renderPosts();
    setStatus("お知らせを読み込みました。");

  } catch (error) {
    setStatus(`読み込みに失敗しました: ${error.message}`, true);
  }
}

function showTab() {
  $$(".tb-tabs [data-tab]").forEach(b => {
    b.classList.remove("secondary");
  });

  const root = $("#tb-admin-content");
  root.replaceChildren();

  renderPostManager(root);
  setStatus("");
}

const POST_CATEGORIES = [
  "お知らせ",
  "演奏会情報",
  "活動報告",
  "各種コンクール",
  "東葛ブラスの日常"
];

function getPostCategories(post) {
  const value = post?.categories ?? post?.category ?? [];
  const values = Array.isArray(value) ? value : [value];

  return [...new Set(
    values
      .map(category => String(category || "").trim())
      .filter(Boolean)
  )];
}

// 記事管理画面
function renderPostManager(root) {
  root.innerHTML = `
    <form id="tb-post-form" hidden>
      <h3 id="tb-post-form-title">記事を追加</h3>
      <input type="hidden" id="tb-post-id">

      <label class="tb-field">
        投稿日
        <input id="tb-post-date" type="date" required>
      </label>

      <fieldset class="tb-field" id="tb-post-categories">
        <legend>カテゴリー（複数選択可・1つ以上）</legend>
        <div class="tb-category-options">
          ${POST_CATEGORIES.map(category => `
            <label>
              <input type="checkbox" name="tb-post-category" value="${category}">
              <span>${category}</span>
            </label>
          `).join("")}
        </div>
      </fieldset>

      <label class="tb-field" id="tb-event-name-field">
        演奏会（任意）
        <input id="tb-event-name" type="text" maxlength="120" placeholder="例：第○回定期演奏会">
      </label>

      <label class="tb-field" id="tb-event-date-field">
        開催日（任意）
        <input id="tb-event-date" type="date">
      </label>

      <label class="tb-field" id="tb-event-location-field">
        会場（任意）
        <input id="tb-event-location" type="text" maxlength="120" placeholder="例：千葉県文化会館">
      </label>

      <label class="tb-field">
        タイトル
        <input id="tb-post-title" maxlength="100" required>
      </label>

      <label class="tb-field">
        本文
        <textarea id="tb-post-body" required></textarea>
      </label>

      <div class="tb-row">
        <button class="tb-btn" type="submit">保存</button>
        <button class="tb-btn secondary" id="tb-cancel-post" type="button">キャンセル</button>
      </div>
    </form>

    <div class="tb-row" style="justify-content:space-between">
      <h3>お知らせ一覧</h3>
      <button class="tb-btn" id="tb-new-post">＋ 新しい記事</button>
    </div>

    <div class="tb-list" id="tb-post-list"></div>
  `;

  const list = $("#tb-post-list", root);

  state.posts.forEach(post => {
    const item = el("div", { class: "tb-item" });
    const main = el("div", { class: "tb-item-main" });
    const categories = getPostCategories(post);

    const postMeta = el("small", {
      text: `${post.date || ""}　${categories.join("・")}`
    });
    if (post.eventDate) {
      postMeta.append(el("span", {
        class: "tb-event-date-badge",
        style: "all:unset!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;vertical-align:middle!important;margin-left:9px!important;padding:0!important;border:0!important;background:transparent!important;box-shadow:none!important;outline:none!important;border-radius:0!important;color:#765332!important;font-size:10px!important;font-weight:700!important;letter-spacing:.04em!important;white-space:nowrap!important;line-height:1!important;min-height:1em!important;position:relative!important;top:0!important;",
        text: `開催日 ${post.eventDate.replaceAll("-", ".")}`
      }));
    }

    main.append(
      el("strong", { text: post.title || "（無題）" }),
      postMeta
    );

    const actions = el("div", { class: "tb-row" });

    const edit = el("button", {
      class: "tb-btn secondary",
      text: "編集"
    });

    edit.addEventListener("click", () => fillPostForm(post));

    const del = el("button", {
      class: "tb-btn danger",
      text: "削除"
    });

    del.addEventListener("click", async () => {
      if (!confirm(`「${post.title}」を削除しますか？`)) return;

      try {
        await deleteDoc(doc(db, "posts", post.id));
        await refreshAll();
        showTab("posts");

      } catch (e) {
        setStatus(e.message, true);
      }
    });

    actions.append(edit, del);
    item.append(main, actions);
    list.append(item);
  });

  // 新規記事
  $("#tb-new-post", root).addEventListener("click", () => {
    $("#tb-post-form", root).hidden = false;
    $("#tb-post-form", root).reset();
    $("#tb-post-id", root).value = "";
    $("#tb-post-form-title", root).textContent = "記事を追加";
    $("#tb-post-date", root).value = new Date().toISOString().slice(0, 10);

  });

  // キャンセル
  $("#tb-cancel-post", root).addEventListener("click", () => {
    $("#tb-post-form", root).hidden = true;
  });

  // 保存
  $("#tb-post-form", root).addEventListener("submit", async e => {
    e.preventDefault();

    const categories = $$(
      'input[name="tb-post-category"]:checked',
      root
    ).map(input => input.value);

    const data = {
      date: $("#tb-post-date", root).value,
      categories,
      title: $("#tb-post-title", root).value.trim(),
      body: $("#tb-post-body", root).value.trim(),
      eventName: $("#tb-event-name", root).value.trim(),
      eventDate: $("#tb-event-date", root).value || "",
      eventLocation: $("#tb-event-location", root).value.trim(),
      updatedAt: serverTimestamp()
    };

    if (!data.categories.length) {
      setStatus("カテゴリーを1つ以上選択してください。", true);
      return;
    }

    try {
      const id = $("#tb-post-id", root).value;

      if (id) {
        await updateDoc(doc(db, "posts", id), data);
      } else {
        data.createdAt = serverTimestamp();
        await addDoc(collection(db, "posts"), data);
      }

      await refreshAll();
      showTab("posts");

    } catch (error) {
      setStatus(`保存できませんでした: ${error.message}`, true);
    }
  });
}

// 記事編集
function fillPostForm(post) {
  const root = $("#tb-admin-content");

  $("#tb-post-form", root).hidden = false;
  $("#tb-post-form-title", root).textContent = "記事を編集";
  $("#tb-post-id", root).value = post.id;
  $("#tb-post-date", root).value = post.date || "";

  const selectedCategories = getPostCategories(post);

  $$('input[name="tb-post-category"]', root).forEach(input => {
    input.checked = selectedCategories.includes(input.value);
  });

  $("#tb-post-title", root).value = post.title || "";
  $("#tb-post-body", root).value = post.body || "";
  $("#tb-event-name", root).value = post.eventName || "";
  $("#tb-event-date", root).value = post.eventDate || "";
  $("#tb-event-location", root).value = post.eventLocation || "";

  $("#tb-post-form", root).scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

// 記事をホーム・一覧に表示
function renderPosts() {
  const homeNews = $("#news .news");
  const concertNews = $("#concert-news");
  const allNews = $("#all-news .news");
  const main = $("main");

  $$('section[id^="tb-post-"]', main).forEach(page => page.remove());

  // お知らせ一覧のカテゴリー絞り込み
  if (allNews) {
    const allNewsPage = $("#all-news");
    let filter = $("#tb-news-filter");

    if (!filter) {
      filter = el("div", {
        class: "tb-news-filter",
        id: "tb-news-filter"
      });

      const label = el("label", {
        for: "tb-news-category",
        text: "カテゴリーで絞り込む"
      });

      const select = el("select", {
        id: "tb-news-category",
        "aria-label": "カテゴリーで絞り込む"
      });

      filter.append(label, select);
      allNewsPage.insertBefore(filter, allNews);
    }

    const select = $("#tb-news-category", filter);
    const previousCategory = select.value || "all";
    const categories = POST_CATEGORIES;

    select.replaceChildren(
      el("option", { value: "all", text: "すべて" })
    );

    categories.forEach(category => {
      select.append(
        el("option", { value: category, text: category })
      );
    });

    const hashValue = location.hash.slice(1);
    const [hashPage, hashQuery = ""] = hashValue.split("?");

    const requestedCategory = hashPage === "all-news"
      ? new URLSearchParams(hashQuery).get("category")
      : null;

    const initialCategory = requestedCategory || previousCategory;

    select.value = categories.includes(initialCategory)
      ? initialCategory
      : "all";

    select.onchange = () => {
      applyNewsCategoryFilter(allNews, select.value);
    };
  }

  // 記事一覧を生成する関数
  const renderList = (
    container,
    categoryFilter = null,
    isAllNews = false,
    limit = Infinity
  ) => {
    if (!container) return;

    container.replaceChildren();

    let visiblePosts = state.posts;

    if (categoryFilter) {
      visiblePosts = visiblePosts.filter(post =>
        getPostCategories(post).includes(categoryFilter)
      );
    }

    // ホームの演奏会情報は、開催日が今日より前のものを表示しない。
    // 今日開催の演奏会は当日中も表示し、一覧ページ側の表示には影響させない。
    if (container === concertNews) {
      const now = new Date();
      const today = [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0")
      ].join("-");

      visiblePosts = visiblePosts.filter(post => {
        const eventDate = post.eventDate || "";
        if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) return true;

        const parsedDate = new Date(`${eventDate}T00:00:00`);
        if (Number.isNaN(parsedDate.getTime()) ||
            parsedDate.getFullYear() !== Number(eventDate.slice(0, 4)) ||
            parsedDate.getMonth() + 1 !== Number(eventDate.slice(5, 7)) ||
            parsedDate.getDate() !== Number(eventDate.slice(8, 10))) {
          return true;
        }

        return eventDate >= today;
      });
    }

    if (Number.isFinite(limit)) {
      visiblePosts = visiblePosts.slice(0, limit);
    }

    visiblePosts.forEach(post => {
      const categories = getPostCategories(post);

      const article = el("article", {
        tabindex: "0",
        role: "link",
        "data-tb-post": post.id,
        "data-categories": JSON.stringify(categories),
        "aria-label": `${post.title || "記事"}を読む`
      });

      const meta = el("time", {
        text: `${post.date || ""}　${categories.join("・")}`
      });

      if (post.eventDate && (container === homeNews || container === allNews)) {
        meta.append(el("span", {
          class: "tb-event-date-badge",
          style: "all:unset!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;vertical-align:middle!important;margin-left:9px!important;padding:0!important;border:0!important;background:transparent!important;box-shadow:none!important;outline:none!important;border-radius:0!important;color:#765332!important;font-size:10px!important;font-weight:700!important;letter-spacing:.04em!important;white-space:nowrap!important;line-height:1!important;min-height:1em!important;position:relative!important;top:0!important;",
          text: `開催日 ${post.eventDate.replaceAll("-", ".")}`
        }));
      }

      const title = el("h3", {
        text: post.title || ""
      });

      // ホームの演奏会情報：開催日は従来どおり左側に大きく表示し、会場は見出し横に小さく表示
      if (container === concertNews && categories.includes("演奏会情報")) {
        const content = el("div", { class: "concert-event-content" });
        const heading = el("div", { class: "tb-concert-heading" });
        const concertTitle = el("h3", {
          text: post.eventName || post.title || ""
        });
        heading.append(concertTitle);
        const placeFact = makeConcertFact("place", "会場", post.eventLocation || "");
        if (placeFact) heading.append(placeFact);
        content.append(meta, heading);

        let dateBox = null;
        if (post.eventDate) {
          const eventDate = new Date(`${post.eventDate}T00:00:00`);
          if (!Number.isNaN(eventDate.getTime())) {
            dateBox = el("div", { class: "concert-event-date" });
            dateBox.append(
              el("span", {
                class: "concert-event-year",
                text: String(eventDate.getFullYear())
              }),
              el("span", {
                class: "concert-event-month",
                text: String(eventDate.getMonth() + 1).padStart(2, "0")
              }),
              el("span", {
                class: "concert-event-day",
                text: String(eventDate.getDate()).padStart(2, "0")
              })
            );
          }
        }

        article.classList.add("concert-event-article");
        if (dateBox) article.append(dateBox, content);
        else article.append(content);
      } else {
        article.append(meta, title);
      }

      container.append(article);
    });

    if (categoryFilter) {
      applyNewsCategoryFilter(container, categoryFilter);

    } else if (isAllNews) {
      applyNewsCategoryFilter(
        container,
        $("#tb-news-category")?.value || "all"
      );
    }
  };

  // ホームのお知らせは最新5件のみ
  renderList(homeNews, null, false, 5);

  // ホームの演奏会情報は最新3件のみ
  renderList(concertNews, "演奏会情報", false, 3);

  // お知らせ一覧
  renderList(allNews, null, true);

  // 個別記事ページを生成
  state.posts.forEach(post => {
    const page = el("section", {
      class: "detail-page page-view",
      id: `tb-post-${post.id}`,
      hidden: ""
    });

    page.append(
      el("div", {
        class: "eyebrow",
        text: "INFORMATION"
      })
    );

    page.append(
      el("time", {
        text: `${post.date || ""}　${getPostCategories(post).join("・")}`
      })
    );

    page.append(
      el("h1", {
        text: post.title || ""
      })
    );

    if (getPostCategories(post).includes("演奏会情報")) {
      const facts = el("div", { class: "tb-concert-facts" });
      const dateFact = makeConcertFact(
        "date", "開催日", post.eventDate ? post.eventDate.replaceAll("-", ".") : ""
      );
      const placeFact = makeConcertFact("place", "会場", post.eventLocation || "");
      if (dateFact) facts.append(dateFact);
      if (placeFact) facts.append(placeFact);
      if (facts.childElementCount) page.append(facts);
    }

    const body = el("div", {
      class: "detail-body"
    });

    body.style.whiteSpace = "pre-wrap";
    body.textContent = post.body || "";

    page.append(body);

    page.append(
      el("a", {
        class: "back-link",
        href: "#all-news",
        text: "← お知らせ一覧に戻る"
      })
    );

    main.append(page);
  });
}

// ホームのお知らせのmoreを開くたび、カテゴリーを「すべて」に戻す
document.addEventListener("click", event => {
  const moreLink = event.target.closest(
    '#news .news-more a[href="#all-news"]'
  );

  if (!moreLink) return;

  const select = document.getElementById("tb-news-category");
  const allNews = document.querySelector("#all-news .news");

  if (select) {
    select.value = "all";
    applyNewsCategoryFilter(allNews, "all");
  }

  if (location.hash === "#all-news") {
    document.getElementById("all-news")?.scrollIntoView();
  }
});

// ホームの演奏会情報のmoreを開くたび、カテゴリーを演奏会情報に戻す
document.addEventListener("click", event => {
  const moreLink = event.target.closest(
    '#concert .news-more a[href^="#all-news"]'
  );

  if (!moreLink) return;

  const select = document.getElementById("tb-news-category");
  const allNews = document.querySelector("#all-news .news");

  if (select) {
    select.value = "演奏会情報";
    applyNewsCategoryFilter(allNews, "演奏会情報");
  }

  if (location.hash.startsWith("#all-news")) {
    document.getElementById("all-news")?.scrollIntoView();
  }
});

// カテゴリー絞り込み
function applyNewsCategoryFilter(container, selectedCategory) {
  if (!container) return;

  $$("article[data-tb-post]", container).forEach(article => {
    const categories = JSON.parse(
      article.dataset.categories || "[]"
    );

    article.hidden = selectedCategory !== "all"
      && !categories.includes(selectedCategory);
  });
}

// URLハッシュで一覧ページへ移動した場合も表示状態を更新
window.addEventListener("hashchange", () => {
  const [pageId, queryString = ""] = location.hash.slice(1).split("?");

  if (pageId !== "all-news") return;

  const params = new URLSearchParams(queryString);
  const category = params.get("category") || "all";

  const select = document.getElementById("tb-news-category");
  const allNews = document.querySelector("#all-news .news");

  if (select) {
    select.value = category;
  }

  applyNewsCategoryFilter(allNews, category);
});

// URLのカテゴリー指定を再同期する
function syncNewsCategoryFromUrl() {
  const [pageId, queryString = ""] = location.hash.slice(1).split("?");

  if (pageId !== "all-news") return;

  const params = new URLSearchParams(queryString);
  const category = params.get("category") || "all";

  const select = document.getElementById("tb-news-category");
  const allNews = document.querySelector("#all-news .news");

  if (select) {
    select.value = category;
  }

  applyNewsCategoryFilter(allNews, category);
}

// 記事一覧の描画後・ページ遷移後にカテゴリーを再同期
document.addEventListener("click", event => {
  const newsMore = event.target.closest(
    '#news .news-more a[href="#all-news"], #concert .news-more a[href^="#all-news"]'
  );

  if (!newsMore) return;

  const isConcertMore = newsMore.closest("#concert") !== null;
  const category = isConcertMore ? "演奏会情報" : "all";

  const url = new URL(window.location.href);

  url.hash = category === "all"
    ? "all-news"
    : `all-news?category=${encodeURIComponent(category)}`;

  event.preventDefault();
  window.location.href = url.toString();

  if (location.hash === url.hash) {
    const select = document.getElementById("tb-news-category");
    const allNews = document.querySelector("#all-news .news");

    if (select) select.value = category;

    applyNewsCategoryFilter(allNews, category);
    document.getElementById("all-news")?.scrollIntoView();
  }
});

// 記事をクリックすると個別記事ページへ移動
document.addEventListener("click", e => {
  const article = e.target.closest("[data-tb-post]");

  if (!article) return;

  const postId = article.dataset.tbPost;

  if (!state.posts.some(post => post.id === postId)) return;

  e.preventDefault();

  const [currentPage, currentQuery = ""] = location.hash.slice(1).split("?");

  const currentCategory = currentPage === "all-news"
    ? new URLSearchParams(currentQuery).get("category")
    : null;

  location.hash = `tb-post-${postId}${currentCategory ? `?category=${encodeURIComponent(currentCategory)}` : ""}`;
});

// キーボード操作にも対応
document.addEventListener("keydown", e => {
  const article = e.target.closest?.("[data-tb-post]");

  if (!article || (e.key !== "Enter" && e.key !== " ")) return;

  e.preventDefault();

  const postId = article.dataset.tbPost;

  if (state.posts.some(post => post.id === postId)) {
    const [currentPage, currentQuery = ""] = location.hash.slice(1).split("?");

    const currentCategory = currentPage === "all-news"
      ? new URLSearchParams(currentQuery).get("category")
      : null;

    location.hash = `tb-post-${postId}${currentCategory ? `?category=${encodeURIComponent(currentCategory)}` : ""}`;
  }
});

refreshAll();
