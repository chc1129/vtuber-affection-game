// 画面の表示と操作。ルールは engine.js、文章は data.js にあります。
(function () {
  const { config: C, data: D, engine: E, avatar } = globalThis.Game;
  const app = document.getElementById("app");
  const SAVE = "listener30.save";
  const NAME = "listener30.name";
  const FOUND = "listener30.endings";

  // 保存が禁止されている環境でも遊べるように、失敗したらメモリに置く
  const memory = {};
  const store = {
    get(key) {
      try { return localStorage.getItem(key); } catch { return memory[key] ?? null; }
    },
    set(key, value) {
      try { localStorage.setItem(key, value); } catch { memory[key] = value; }
    },
  };

  let state = null;
  let shown = 0; // ログのうち表示済みの件数(新しい行だけ動かすため)
  let name = store.get(NAME) || C.defaultName;

  const yen = (n) => `${n.toLocaleString("ja-JP")}円`;
  const foundEndings = () => {
    try {
      const list = JSON.parse(store.get(FOUND));
      return Array.isArray(list) ? list.filter((k) => D.endings[k]) : [];
    } catch { return []; }
  };

  // 入力された名前などをHTMLとして扱わないよう、文字は必ず textContent で入れる
  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (key === "class") node.className = value;
      else if (key === "onclick") node.addEventListener("click", value);
      else if (key === "html") node.innerHTML = value; // 固定のSVGだけに使う
      else node.setAttribute(key, value);
    }
    node.append(...children.filter((c) => c !== null && c !== undefined));
    return node;
  }
  const button = (label, onclick, cls = "", note = null, disabled = false) => {
    const b = el("button", { type: "button", class: cls, onclick }, el("span", {}, label), note && el("small", {}, note));
    b.disabled = disabled;
    return b;
  };

  function act(fn) {
    fn();
    store.set(SAVE, JSON.stringify(state));
    if (state.phase === "ended") {
      const found = foundEndings();
      if (!found.includes(state.ending)) store.set(FOUND, JSON.stringify([...found, state.ending]));
    }
    render();
  }

  function start(saved) {
    state = saved || E.newGame();
    shown = saved ? state.log.length : 0;
    act(() => {});
  }

  function renderTitle() {
    const saved = E.restore(store.get(SAVE));
    const resumable = saved && saved.phase !== "ended";
    const input = el("input", { id: "name", maxlength: "16", autocomplete: "off", value: name });
    const begin = (game) => {
      name = input.value.trim() || C.defaultName;
      store.set(NAME, name);
      start(game);
    };
    let confirming = false;
    const fresh = button("はじめから", () => {
      if (resumable && !confirming) {
        confirming = true;
        fresh.firstChild.textContent = `${saved.day}日目の記録を消して始める`;
        return;
      }
      begin(null);
    }, resumable ? "" : "primary");
    app.className = "title";
    app.replaceChildren(
      el("div", { class: "hero", html: avatar("up", "fine") }),
      el("section", { class: "intro" },
        el("h1", {}, "30日間の配信リスナー"),
        el("p", {}, "あなたは、あるVTuberのリスナー。1日1回の配信に通い、コメントとスパチャで少しずつ仲良くなっていきます。相手の様子をよく見て、ほどよい距離で。"),
        el("label", { for: "name" }, "配信者の名前"), input,
        el("div", { class: "stack" },
          resumable ? button("つづきから", () => begin(saved), "primary", `${saved.day}日目`) : null, fresh),
        collection(),
        el("p", { class: "fine" }, "スパチャはゲーム内のお金だけを使います。実際の支払いはありません。")));
  }

  function collection() {
    const found = foundEndings();
    const keys = Object.keys(D.endings);
    return el("details", { class: "collection" },
      el("summary", {}, `見つけた結末 ${found.length} / ${keys.length}`),
      el("ul", {}, ...keys.map((key) => {
        const e = D.endings[key];
        const has = found.includes(key);
        return el("li", { class: has ? "has" : "" }, el("b", {}, has ? `${e.icon} ${e.title}` : "？？？"), el("span", {}, e.hint));
      })));
  }

  function renderGame() {
    // 体調が画面から読み取れるのは、配信が始まってから
    const waiting = state.phase === "plan";
    const hearts = Math.round(state.affection);
    const feed = el("div", { class: "feed", role: "log", "aria-label": "コメント欄", tabindex: "0" },
      ...state.log.map((entry, i) => logLine(entry, i >= shown)));
    app.className = "game";
    app.replaceChildren(
      el("header", {},
        el("div", { class: "day" }, el("b", {}, String(state.day)), ` / ${C.days}日目`),
        el("div", { class: "meter" },
          el("span", {}, `好感度 ${hearts}`),
          el("div", { class: "bar", role: "progressbar", "aria-label": "好感度", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(hearts) },
            el("i", { style: `width:${hearts}%` }))),
        el("div", { class: "money" }, yen(state.money))),
      el("section", { class: `stage ${waiting || state.phase === "result" ? "off" : ""} theme-${state.theme}` },
        waiting
          ? el("p", { class: "standby" }, "配信開始を待っています")
          : el("div", { class: "screen", html: avatar(state.face, state.health) }),
        el("div", { class: "caption" },
          el("span", { class: "live" }, waiting ? "待機中" : state.phase === "result" ? "終了" : "LIVE"),
          el("span", {}, `${name}「${D.themes[state.theme].title}」`))),
      feed,
      el("section", { class: "actions" }, ...actions()));
    shown = state.log.length;
    feed.scrollTop = feed.scrollHeight;
  }

  function logLine(entry, fresh) {
    const who = { streamer: name, me: "あなた", crowd: "リスナー", gift: "あなた" }[entry.kind];
    const tier = entry.kind === "gift" ? ` tier-${entry.amount}` : "";
    const points = Math.round((entry.delta || 0) * 10) / 10;
    return el("p", { class: `line ${entry.kind}${tier}${fresh ? " fresh" : ""}` },
      who ? el("b", {}, who) : null,
      entry.kind === "gift" ? el("strong", {}, yen(entry.amount)) : null,
      el("span", {}, entry.text),
      points ? el("em", { class: points > 0 ? "plus" : "minus" }, `好感度 ${points > 0 ? "+" : "−"}${Math.abs(points)}`) : null);
  }

  function actions() {
    if (state.phase === "plan") {
      return [el("h2", {}, "配信までの時間、どう過ごす？"),
        ...Object.entries(C.plans).map(([key, p]) => button(p.label, () => act(() => E.choosePlan(state, key)), "", p.note))];
    }
    if (state.phase === "chat") {
      return [el("h2", {}, "なんてコメントする？"),
        ...E.options(state).map((o, i) => button(o.text, () => act(() => E.choose(state, i))))];
    }
    if (state.phase === "gift") {
      const left = C.maxGiftsPerDay - state.giftsToday;
      return [el("h2", {}, left ? "スパチャを送る？" : "今日のスパチャはここまで"),
        el("div", { class: "gifts" }, ...Object.keys(C.gifts).map(Number).map((amount) =>
          button(yen(amount), () => act(() => E.sendGift(state, amount)), `tier-${amount}`, null, !E.canGift(state, amount)))),
        button(state.giftsToday ? "配信を見届ける" : "送らずに配信を見届ける", () => act(() => E.finishStream(state)), "primary")];
    }
    const change = Math.round((state.affection - state.dayStart) * 10) / 10;
    const text = change > 0 ? `今日の好感度は +${change}` : change < 0 ? `今日の好感度は −${Math.abs(change)}` : "今日の好感度は変わらず";
    return [el("h2", {}, "配信が終わりました"), el("p", { class: "summary" }, `${text}。所持金は${yen(state.money)}です。`),
      button(state.day >= C.days ? "結末を見る" : "次の日へ", () => act(() => {
        E.nextDay(state);
        shown = 0;
      }), "primary")];
  }

  function renderEnding() {
    const e = D.endings[state.ending];
    const stat = (label, value) => el("div", {}, el("dt", {}, label), el("dd", {}, value));
    app.className = "ending";
    app.replaceChildren(
      el("div", { class: "hero", html: avatar(["block", "watched"].includes(state.ending) ? "down" : "up", "fine") }),
      el("section", { class: "intro" },
        el("p", { class: "fine" }, state.day >= C.days ? "30日間の結末" : `${state.day}日目で終了`),
        el("h1", {}, `${e.icon} ${e.title}`),
        el("p", {}, e.text),
        el("dl", {},
          stat("好感度", String(Math.round(state.affection))),
          stat("厄介度(隠し)", String(Math.round(state.trouble))),
          stat("スパチャ合計", yen(state.totalGifts))),
        el("div", { class: "stack" },
          button("もう一度あそぶ", () => start(null), "primary"),
          button("タイトルへ", () => { state = null; renderTitle(); })),
        collection()));
  }

  function render() {
    if (state.phase === "ended") renderEnding();
    else renderGame();
  }

  renderTitle();
})();
