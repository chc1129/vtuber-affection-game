// ゲームの進行とルール。画面には触れないので、Node.jsだけでテストできます。
// phase: plan(配信前) → chat(会話) → gift(スパチャ) → result(1日の終わり) → … → ended
(function (root) {
  if (typeof module !== "undefined") {
    require("./config.js");
    require("./data.js");
  }
  const Game = (root.Game = root.Game || {});
  const C = Game.config;
  const D = Game.data;
  const VERSION = 1;

  const clamp = (n) => Math.max(0, Math.min(100, n));

  // 乱数の種も状態に含め、再読み込みで結果が変わらないようにする
  function random(s) {
    s.seed = (s.seed + 0x6d2b79f5) | 0;
    let t = s.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const pick = (s, list) => list[Math.floor(random(s) * list.length)];
  function weighted(s, weights) {
    const entries = Object.entries(weights);
    let r = random(s) * entries.reduce((sum, [, w]) => sum + w, 0);
    for (const [key, w] of entries) if ((r -= w) < 0) return key;
    return entries[entries.length - 1][0];
  }
  function shuffle(s, list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(random(s) * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function newGame(seed = Date.now()) {
    const s = {
      version: VERSION, seed: seed | 0, day: 0, phase: "plan", ...C.start,
      mood: "calm", health: "fine", theme: null, themeBag: [], talkBags: {},
      plan: null, chatsLeft: 0, talk: null, order: [], log: [], dayStart: C.start.affection,
      giftsToday: 0, giftStreak: 0, bigGiftDays: [], totalGifts: 0, warned: 0, face: "calm", ending: null,
    };
    startDay(s);
    return s;
  }

  function startDay(s) {
    const lastChange = s.affection - s.dayStart;
    s.day += 1;
    s.dayStart = s.affection;
    s.phase = "plan";
    s.plan = null;
    s.talk = null;
    s.log = [];
    s.giftsToday = 0;

    const moods = { up: 30, calm: 40, down: 30 };
    moods[s.mood] += 15;
    if (lastChange <= -4) moods.down += 20;
    s.mood = weighted(s, moods);
    s.health = weighted(s, s.health === "tired" ? { fine: 50, tired: 25, sick: 25 } : { fine: 60, tired: 28, sick: 12 });
    s.face = s.mood;

    if (!s.themeBag.length) {
      const bag = shuffle(s, Object.keys(D.themes));
      if (bag[bag.length - 1] === s.theme) bag.reverse();
      s.themeBag = bag;
    }
    s.theme = s.themeBag.pop();
  }

  function choosePlan(s, key) {
    if (s.phase !== "plan" || !C.plans[key]) return false;
    const plan = C.plans[key];
    s.plan = key;
    s.money += plan.pay;
    s.chatsLeft = plan.chats;
    s.phase = "chat";
    shuffle(s, D.crowd).slice(0, 2).forEach((text) => s.log.push({ kind: "crowd", text }));
    if (key === "overtime") s.log.push({ kind: "system", text: "急いで帰ったけれど、配信はもう半分終わっていた。" });
    s.log.push({ kind: "scene", text: pick(s, D.openings[s.mood]) });
    s.log.push({ kind: "scene", text: pick(s, D.conditions[s.health]) });
    if (key === "early") {
      s.log.push({ kind: "system", text: `待機中の様子から分かったこと: 機嫌は「${D.labels.mood[s.mood]}」、体調は「${D.labels.health[s.health]}」` });
    }
    nextTalk(s, true);
    return true;
  }

  function nextTalk(s, first) {
    if (first && D.specials[s.day]) {
      s.talk = { special: s.day };
    } else {
      // 同じテーマの会話を一巡するまで、同じ話は出ない
      if (!s.talkBags[s.theme]?.length) s.talkBags[s.theme] = shuffle(s, D.themes[s.theme].talks.map((_, i) => i));
      s.talk = { theme: s.theme, index: s.talkBags[s.theme].pop() };
    }
    const talk = currentTalk(s);
    s.order = shuffle(s, talk.options.map((_, i) => i));
    s.log.push({ kind: "streamer", text: talk.line });
  }

  function currentTalk(s) {
    if (!s.talk) return null;
    return s.talk.special ? D.specials[s.talk.special] : D.themes[s.talk.theme].talks[s.talk.index];
  }

  function options(s) {
    return s.phase === "chat" ? s.order.map((i) => currentTalk(s).options[i]) : [];
  }

  function reactionTo(s, type) {
    if (type === "pushy" && s.mood === "up" && s.health !== "sick" && s.affection >= C.pushyOk.affection) return C.pushyOk.gain;
    return C.affection[type][s.mood] + C.affection[type][s.health];
  }

  // 上がる分だけ、親しさと厄介度で目減りさせる。実際に動いた量を返す
  function addAffection(s, amount) {
    if (amount > 0) {
      amount *= C.gainRate * (1 - s.affection / C.closeness);
      if (s.trouble >= C.coldAt) amount *= 0.5;
    }
    const before = s.affection;
    s.affection = clamp(before + amount);
    return s.affection - before;
  }

  function addTrouble(s, amount) {
    s.trouble = clamp(s.trouble + amount);
    if (s.trouble >= C.blockAt) {
      s.phase = "ended";
      s.ending = "block";
      s.face = "down";
      return;
    }
    if (s.trouble >= C.coldAt && s.warned < 2) {
      s.warned = 2;
      s.log.push({ kind: "system", text: D.notices.cold });
    } else if (s.trouble >= C.warnAt && s.warned < 1) {
      s.warned = 1;
      s.log.push({ kind: "mod", text: D.notices.warn });
    }
  }

  function choose(s, position) {
    const option = options(s)[position];
    if (!option) return null;
    const raw = reactionTo(s, option.type);
    const good = raw > 0;
    s.log.push({ kind: "me", text: option.text });
    const delta = addAffection(s, raw);
    s.log.push({ kind: "streamer", text: good ? option.good : option.bad, delta });
    if (good) s.log.push({ kind: "crowd", text: pick(s, D.crowdAfter) });
    s.face = good ? "up" : "down";

    let trouble = option.type === "pushy" && good ? C.trouble.pushyOk : C.trouble[option.type];
    if (option.type === "tease" && !good) trouble += C.trouble.teaseMiss;
    addTrouble(s, trouble);

    if (s.phase !== "ended") {
      s.chatsLeft -= 1;
      if (s.chatsLeft > 0) nextTalk(s, false);
      else {
        s.phase = "gift";
        s.talk = null;
      }
    }
    return { delta, good };
  }

  function canGift(s, amount) {
    return s.phase === "gift" && amount in C.gifts && s.money >= amount && s.giftsToday < C.maxGiftsPerDay;
  }

  function sendGift(s, amount) {
    if (!canGift(s, amount)) return null;
    const big = amount === C.bigGift;
    const recentBig = s.bigGiftDays.some((d) => s.day - d < C.bigGiftCooldown);
    let raw = C.gifts[amount];
    let trouble = 0;
    let text = pick(s, D.gifts[amount]);

    if (big && recentBig) {
      [raw, trouble, text] = [-6, 12, D.gifts.worry];
    } else if (s.giftsToday === 2) {
      [raw, trouble, text] = [-3, 6, D.gifts.tooMany];
    } else if (s.giftsToday === 1) {
      [raw, trouble, text] = [raw / 2, 2, D.gifts.repeat];
    } else if (s.giftStreak >= C.giftStreak) {
      [raw, text] = [raw / 2, D.gifts.streak];
    } else if (s.mood === "down" && !big) {
      [raw, text] = [raw + 1, D.gifts.soft];
    }

    s.money -= amount;
    s.totalGifts += amount;
    s.giftsToday += 1;
    if (big) s.bigGiftDays.push(s.day);
    s.log.push({ kind: "gift", amount, text: "スーパーチャットを送った" });
    const delta = addAffection(s, raw);
    s.log.push({ kind: "streamer", text, delta });
    s.face = raw > 0 ? "up" : "down";
    addTrouble(s, trouble);
    return { delta, good: raw > 0 };
  }

  function finishStream(s) {
    if (s.phase !== "gift") return false;
    s.giftStreak = s.giftsToday ? s.giftStreak + 1 : 0;
    s.trouble = clamp(s.trouble - C.troubleDecay);
    s.phase = "result";
    return true;
  }

  function nextDay(s) {
    if (s.phase !== "result") return false;
    if (s.day >= C.days) {
      s.phase = "ended";
      s.ending = decideEnding(s);
    } else startDay(s);
    return true;
  }

  function decideEnding(s) {
    const e = C.ending;
    if (s.trouble >= C.blockAt) return "block";
    if (s.trouble >= e.trouble) return "watched";
    if (s.affection >= e.best) return s.trouble < e.modTrouble ? "moderator" : "famous";
    if (s.totalGifts >= e.tycoonSpent) return "tycoon";
    if (s.affection >= e.good) return "veteran";
    if (s.affection >= e.normal) return "regular";
    return "lurker";
  }

  // 保存データが壊れていたり古かったりしたら null を返す
  function restore(json) {
    try {
      const s = JSON.parse(json);
      const numbers = ["seed", "day", "affection", "trouble", "money"];
      if (s?.version !== VERSION || !numbers.every((k) => Number.isFinite(s[k])) || !D.themes[s.theme]) return null;
      if (s.phase === "chat" && !currentTalk(s)) return null;
      if (s.phase === "ended" && !D.endings[s.ending]) return null;
      return s;
    } catch {
      return null;
    }
  }

  Game.engine = { newGame, choosePlan, options, choose, canGift, sendGift, finishStream, nextDay, decideEnding, reactionTo, restore };
  if (typeof module !== "undefined") module.exports = Game;
})(globalThis);
