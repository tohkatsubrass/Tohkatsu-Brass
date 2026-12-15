import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getFirestore, collection, getDocs, addDoc, updateDoc, deleteDoc,
  doc, query, orderBy, serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import {
  getStorage, ref, uploadBytes, getDownloadURL, deleteObject
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-storage.js";
import { firebaseConfig, ADMIN_UID } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const state = { user: null, posts: [], carousel: [], carouselManaged: false, gallery: [], slide: 0, timer: null };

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
.tb-list{display:grid;gap:9px}
.tb-item{display:flex;gap:12px;align-items:center;border:1px solid #d8ddd9;padding:9px}
.tb-item img{width:76px;height:60px;object-fit:cover;background:#ddd}
.tb-item-main{min-width:0;flex:1}
.tb-item-main strong{display:block;font-size:13px;overflow-wrap:anywhere}
.tb-item-main small{color:#788287;font-size:10px}
.tb-status{font-size:12px;color:#788287;min-height:1.5em;margin:8px 0}
.tb-close{float:right;border:0;background:none;font-size:22px;cursor:pointer;color:#1b3039}
.tb-gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px;margin-top:20px}
.tb-gallery figure{margin:0}
.tb-gallery img{width:100%;height:145px;object-fit:cover;display:block}
.tb-gallery figcaption{font-size:11px;padding-top:5px;color:#788287}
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
    <button class="tb-btn secondary" data-tab="carousel">カルーセル</button>
    <button class="tb-btn secondary" data-tab="gallery">ギャラリー</button>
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
    const [posts, carouselRows, gallery] = await Promise.all([
      loadCollection("posts"),
      loadCollection("carousel"),
      loadCollection("gallery")
    ]);

    state.posts = posts;
    state.carouselManaged = carouselRows.some(item => item.managed === true);
    state.carousel = carouselRows.filter(item => item.url);
    state.gallery = gallery;

    renderPosts();
    renderCarousel();
    renderGallery();

    setStatus("データを読み込みました。");

  } catch (error) {
    renderCarousel();
    setStatus(`読み込みに失敗しました: ${error.message}`, true);
  }
}

function showTab(tab) {
  $$(".tb-tabs [data-tab]").forEach(b => {
    b.classList.toggle("secondary", b.dataset.tab !== tab);
  });

  const root = $("#tb-admin-content");
  root.replaceChildren();

  if (tab === "posts") renderPostManager(root);
  if (tab === "carousel") renderImageManager(root, "carousel", state.carousel);
  if (tab === "gallery") renderImageManager(root, "gallery", state.gallery);

  setStatus("");
}

$$(".tb-tabs [data-tab]").forEach(b => {
  b.addEventListener("click", () => showTab(b.dataset.tab));
});

function renderPostManager(root) {
  root.innerHTML = `
    <div class="tb-row" style="justify-content:space-between">
      <h3>お知らせ一覧</h3>
      <button class="tb-btn" id="tb-new-post">＋ 新しい記事</button>
    </div>

    <div class="tb-list" id="tb-post-list"></div>

    <form id="tb-post-form" hidden>
      <h3 id="tb-post-form-title">記事を追加</h3>
      <input type="hidden" id="tb-post-id">

      <label class="tb-field">
        投稿日
        <input id="tb-post-date" type="date" required>
      </label>

      <label class="tb-field">
        カテゴリー
        <input id="tb-post-category" placeholder="演奏会・活動報告・お知らせ" required>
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
  `;

  const list = $("#tb-post-list", root);

  state.posts.forEach(post => {
    const item = el("div", { class: "tb-item" });
    const main = el("div", { class: "tb-item-main" });

    main.append(
      el("strong", { text: post.title || "（無題）" }),
      el("small", {
        text: `${post.date || ""}　${post.category || ""}`
      })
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

  $("#tb-new-post", root).addEventListener("click", () => {
    $("#tb-post-form", root).hidden = false;
    $("#tb-post-form", root).reset();
    $("#tb-post-id", root).value = "";
    $("#tb-post-form-title", root).textContent = "記事を追加";
    $("#tb-post-date", root).value = new Date().toISOString().slice(0, 10);
  });

  $("#tb-cancel-post", root).addEventListener("click", () => {
    $("#tb-post-form", root).hidden = true;
  });

  $("#tb-post-form", root).addEventListener("submit", async e => {
    e.preventDefault();

    const data = {
      date: $("#tb-post-date", root).value,
      category: $("#tb-post-category", root).value.trim(),
      title: $("#tb-post-title", root).value.trim(),
      body: $("#tb-post-body", root).value.trim(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    try {
      const id = $("#tb-post-id", root).value;

      if (id) {
        delete data.createdAt;
        await updateDoc(doc(db, "posts", id), data);
      } else {
        await addDoc(collection(db, "posts"), data);
      }

      await refreshAll();
      showTab("posts");

    } catch (error) {
      setStatus(`保存できませんでした: ${error.message}`, true);
    }
  });
}

function fillPostForm(post) {
  const root = $("#tb-admin-content");

  $("#tb-post-form", root).hidden = false;
  $("#tb-post-form-title", root).textContent = "記事を編集";
  $("#tb-post-id", root).value = post.id;
  $("#tb-post-date", root).value = post.date || "";
  $("#tb-post-category", root).value = post.category || "";
  $("#tb-post-title", root).value = post.title || "";
  $("#tb-post-body", root).value = post.body || "";

  $("#tb-post-form", root).scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

function renderImageManager(root, type, items) {
  root.innerHTML = `
    <h3>${type === "carousel" ? "カルーセル写真" : "ギャラリー写真"}</h3>

    <form id="tb-image-form">
      <label class="tb-field">
        写真ファイル（JPEG・PNG・WebP、10MB未満）
        <input id="tb-image-file" type="file"
          accept="image/jpeg,image/png,image/webp" required>
      </label>

      <label class="tb-field">
        説明・代替テキスト
        <input id="tb-image-caption" maxlength="120" placeholder="写真の説明">
      </label>

      <button class="tb-btn" type="submit">写真を追加</button>
    </form>

    <div class="tb-list" id="tb-image-list"></div>
  `;

  const list = $("#tb-image-list", root);

  items.forEach(item => {
    const row = el("div", { class: "tb-item" });
    const img = el("img", {
      src: item.url,
      alt: item.caption || ""
    });

    const main = el("div", { class: "tb-item-main" });

    main.append(
      el("strong", { text: item.caption || "説明なし" }),
      el("small", { text: item.fileName || "" })
    );

    const del = el("button", {
      class: "tb-btn danger",
      text: "削除"
    });

    del.addEventListener("click", async () => {
      if (!confirm("この写真を削除しますか？")) return;

      try {
        if (item.path) {
          await deleteObject(ref(storage, item.path));
        }

        await deleteDoc(doc(db, type, item.id));
        await refreshAll();
        showTab(type);

      } catch (e) {
        setStatus(`削除できませんでした: ${e.message}`, true);
      }
    });

    row.append(img, main, del);
    list.append(row);
  });

  $("#tb-image-form", root).addEventListener("submit", async e => {
    e.preventDefault();

    const file = $("#tb-image-file", root).files[0];
    if (!file) return;

    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size >= 10 * 1024 * 1024
    ) {
      setStatus("JPEG・PNG・WebPの10MB未満の画像を選択してください。", true);
      return;
    }

    const button = $("button[type=submit]", e.currentTarget);
    button.disabled = true;
    button.textContent = "アップロード中…";

    try {
      const safeName = `${Date.now()}-${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const path = `site-images/${type}/${safeName}`;
      const fileRef = ref(storage, path);

      await uploadBytes(fileRef, file, {
        contentType: file.type
      });

      const url = await getDownloadURL(fileRef);

      if (type === "carousel" && !state.carouselManaged) {
        await addDoc(collection(db, "carousel"), {
          managed: true,
          createdAt: serverTimestamp()
        });

        state.carouselManaged = true;
      }

      await addDoc(collection(db, type), {
        url,
        path,
        fileName: file.name,
        caption: $("#tb-image-caption", root).value.trim(),
        createdAt: serverTimestamp()
      });

      await refreshAll();
      showTab(type);

    } catch (error) {
      setStatus(`アップロードできませんでした: ${error.message}`, true);
      button.disabled = false;
      button.textContent = "写真を追加";
    }
  });
}

/* 記事一覧と個別記事ページの生成 */
function renderPosts() {
  const targets = [
    $("#news .news"),
    $("#all-news .news")
  ].filter(Boolean);

  const main = document.querySelector("main.wrap");

  targets.forEach(container => {
    container.replaceChildren();

    state.posts.forEach(post => {
      const pageId = `tb-post-${post.id}`;

      const article = el("article", {
        tabindex: "0",
        role: "link",
        "data-page": pageId
      });

      article.append(
        el("time", {
          text: `${post.date || ""}　${post.category || ""}`
        })
      );

      article.append(
        el("h3", {
          text: post.title || "（無題）"
        })
      );

      container.append(article);
    });
  });

  if (!main) return;

  main.querySelectorAll(".tb-post-detail").forEach(page => {
    page.remove();
  });

  state.posts.forEach(post => {
    const page = el("section", {
      id: `tb-post-${post.id}`,
      class: "detail-page page-view tb-post-detail",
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
        text: `${post.date || ""}　${post.category || ""}`
      })
    );

    page.append(
      el("h1", {
        text: post.title || "（無題）"
      })
    );

    const body = el("div", {
      class: "detail-body"
    });

    body.style.whiteSpace = "pre-wrap";
    body.textContent = post.body || "";

    page.append(body);

    const back = el("a", {
      class: "back-link",
      href: "#all-news",
      text: "← お知らせ一覧に戻る"
    });

    page.append(back);
    main.append(page);
  });
}

/* カルーセル */
let carouselSlides = [];

function renderCarousel() {
  const track = $(".carousel-track");
  const dots = $(".carousel-indicators");

  if (!track || !dots) return;

  clearInterval(state.timer);

  if (state.carouselManaged) {
    track.replaceChildren();

    state.carousel.forEach(item => {
      const slide = el("div", {
        class: "carousel-slide"
      });

      slide.append(
        el("img", {
          src: item.url,
          alt: item.caption || "吹奏楽部の写真"
        })
      );

      track.append(slide);
    });
  }

  carouselSlides = [...track.querySelectorAll(".carousel-slide")];

  dots.replaceChildren();

  const hasSlides = carouselSlides.length > 0;

  $(".carousel-prev")?.toggleAttribute("hidden", !hasSlides);
  $(".carousel-next")?.toggleAttribute("hidden", !hasSlides);
  dots.toggleAttribute("hidden", !hasSlides);

  function showSlide(index) {
    if (!carouselSlides.length) return;

    state.slide = (index + carouselSlides.length) % carouselSlides.length;

    track.style.transform = `translateX(-${state.slide * 100}%)`;

    $$(".carousel-indicators button").forEach((b, i) => {
      b.setAttribute("aria-current", String(i === state.slide));
    });
  }

  carouselSlides.forEach((_, i) => {
    const dot = el("button", {
      type: "button",
      "aria-label": `${i + 1}枚目を表示`
    });

    dot.addEventListener("click", () => {
      showSlide(i);
      restartCarouselTimer();
    });

    dots.append(dot);
  });

  if (!renderCarousel.controlsReady) {
    $(".carousel-prev")?.addEventListener("click", () => {
      showSlide(state.slide - 1);
      restartCarouselTimer();
    });

    $(".carousel-next")?.addEventListener("click", () => {
      showSlide(state.slide + 1);
      restartCarouselTimer();
    });

    $(".carousel")?.addEventListener("mouseenter", () => {
      clearInterval(state.timer);
    });

    $(".carousel")?.addEventListener("mouseleave", restartCarouselTimer);

    renderCarousel.controlsReady = true;
  }

  showSlide(0);
  restartCarouselTimer();

  function restartCarouselTimer() {
    clearInterval(state.timer);

    if (carouselSlides.length > 1) {
      state.timer = setInterval(() => {
        showSlide(state.slide + 1);
      }, 5000);
    }
  }
}

/* ギャラリー */
function renderGallery() {
  let host = $("#tb-public-gallery");

  if (!host) {
    const anchor = $("#gallery");
    if (!anchor) return;

    host = el("div", {
      id: "tb-public-gallery",
      class: "tb-gallery"
    });

    anchor.insertAdjacentElement("afterend", host);
  }

  host.replaceChildren();

  state.gallery.forEach(item => {
    const figure = el("figure");

    const img = el("img", {
      src: item.url,
      alt: item.caption || "活動写真",
      loading: "lazy"
    });

    figure.append(
      img,
      el("figcaption", {
        text: item.caption || ""
      })
    );

    host.append(figure);
  });
}

refreshAll();
