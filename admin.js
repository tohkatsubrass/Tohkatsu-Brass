```javascript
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

      <label class="tb-field" id="tb-event-date-field">
        開催日（任意）
        <input id="tb-event-date" type="date">
      </label>

      <label class="tb-field">
        タイトル
        <input id="tb-post-title" type="text" required>
      </label>

      <label class="tb-field">
        本文
        <textarea id="tb-post-body" required></textarea>
      </label>

      <div class="tb-row">
        <button class="tb-btn" type="submit">保存する</button>
        <button class="tb-btn secondary" type="button" id="tb-post-cancel">キャンセル</button>
      </div>
    </form>

    <div class="tb-row" style="justify-content:space-between">
      <h3>お知らせ一覧</h3>
      <button class="tb-btn" type="button" id="tb-post-add">新規追加</button>
    </div>

    <div class="tb-list" id="tb-post-list"></div>
  `;

  const form = $("#tb-post-form", root);

  $("#tb-post-add", root).addEventListener("click", () => {
    form.reset();
    $("#tb-post-id", root).value = "";
    $("#tb-post-form-title", root).textContent = "記事を追加";
    $("#tb-post-date", root).value = new Date().toISOString().slice(0, 10);
    form.hidden = false;
  });

  $("#tb-post-cancel", root).addEventListener("click", () => {
    form.hidden = true;
  });

  form.addEventListener("submit", async e => {
    e.preventDefault();

    const id = $("#tb-post-id", root).value;
    const categories = $$('input[name="tb-post-category"]:checked', root)
      .map(input => input.value);

    const data = {
      date: $("#tb-post-date", root).value,
      categories,
      category: categories[0] || "",
      eventDate: $("#tb-event-date", root).value || "",
      title: $("#tb-post-title", root).value.trim(),
      body: $("#tb-post-body", root).value.trim(),
      updatedAt: serverTimestamp()
    };

    if (!data.date || !data.title || !data.body) {
      setStatus("投稿日・タイトル・本文を入力してください。", true);
      return;
    }

    if (!categories.length) {
      setStatus("カテゴリーを1つ以上選択してください。", true);
      return;
    }

    try {
      if (id) {
        await updateDoc(doc(db, "posts", id), data);
      } else {
        data.createdAt = serverTimestamp();
        await addDoc(collection(db, "posts"), data);
      }

      form.hidden = true;
      await refreshAll();
      setStatus("保存しました。");

    } catch (error) {
      setStatus(`保存に失敗しました: ${error.message}`, true);
    }
  });

  renderPostList(root);
}

function renderPostList(root) {
  const list = $("#tb-post-list", root);
  list.replaceChildren();

  state.posts.forEach(post => {
    const item = el("div", { class: "tb-item" });

    const main = el("div", { class: "tb-item-main" });
    main.append(
      el("strong", { text: post.title || "（タイトルなし）" }),
      el("small", {
        text: `${post.date || ""}　${getPostCategories(post).join("・")}`
      })
    );

    const edit = el("button", {
      class: "tb-btn secondary",
      type: "button",
      text: "編集"
    });

    edit.addEventListener("click", () => {
      const form = $("#tb-post-form", root);
      form.hidden = false;

      $("#tb-post-form-title", root).textContent = "記事を編集";
      $("#tb-post-id", root).value = post.id;
      $("#tb-post-date", root).value = post.date || "";
      $("#tb-event-date", root).value = post.eventDate || "";
      $("#tb-post-title", root).value = post.title || "";
      $("#tb-post-body", root).value = post.body || "";

      const selectedCategories = getPostCategories(post);

      $$('input[name="tb-post-category"]', root).forEach(input => {
        input.checked = selectedCategories.includes(input.value);
      });
    });

    const remove = el("button", {
      class: "tb-btn danger",
      type: "button",
      text: "削除"
    });

    remove.addEventListener("click", async () => {
      if (!confirm(`「${post.title}」を削除しますか？`)) return;

      try {
        await deleteDoc(doc(db, "posts", post.id));
        await refreshAll();
        setStatus("削除しました。");

      } catch (error) {
        setStatus(`削除に失敗しました: ${error.message}`, true);
      }
    });

    const actions = el("div", { class: "tb-row" });
    actions.append(edit, remove);
    item.append(main, actions);
    list.append(item);
  });
}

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

      <label class="tb-field" id="tb-event-date-field">
        開催日（任意）
        <input id="tb-event-date" type="date">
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

    main.append(
      el("strong", { text: post.title || "（無題）" }),
      el("small", {
        text: `${post.date || ""}　${categories.join("・")}`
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
      eventDate: $("#tb-event-date", root).value || "",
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
  $("#tb-event-date", root).value = post.eventDate || "";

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

      const meta = el("div", {
        class: "tb-news-meta"
      });

      meta.append(
        el("time", {
          text: `${post.date || ""}　${categories.join("・")}`
        })
      );

      // 「お知らせ」と「お知らせ一覧」では、開催日を投稿日付の横に表示
      if (
        (container === homeNews || container === allNews) &&
        post.eventDate
      ) {
        meta.append(
          el("span", {
            class: "tb-event-date-badge",
            text: `開催日 ${post.eventDate.replaceAll("-", "/")}`
          })
        );
      }

      const title = el("h3", {
        text: post.title || ""
      });

      // 開催日はホームの「演奏会情報」欄だけに表示
      if (
        container === concertNews &&
        categories.includes("演奏会情報") &&
        post.eventDate
      ) {
        const eventDate = new Date(`${post.eventDate}T00:00:00`);

        if (!Number.isNaN(eventDate.getTime())) {
          const dateBox = el("div", {
            class: "concert-event-date"
          });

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

          const content = el("div", {
            class: "concert-event-content"
          });

          content.append(meta, title);

          article.classList.add("concert-event-article");
          article.append(dateBox, content);

        } else {
          article.append(meta, title);
        }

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
