// 実行方法: node --test
const test = require("node:test");
const assert = require("node:assert/strict");
const { config: C, data: D, engine: E } = require("../js/engine.js");

const at = (changes) => Object.assign(E.newGame(1), changes);
const pickType = (s, type) => E.choose(s, E.options(s).findIndex((o) => o.type === type));

// decide(s) は選択肢の番号、gifts(s) は送る金額の配列を返す
function play(seed, decide, gifts = () => [], plan = "work") {
  const s = E.newGame(seed);
  for (let steps = 0; s.phase !== "ended"; steps++) {
    assert.ok(steps < 1000, "ゲームが終わらない");
    if (s.phase === "plan") E.choosePlan(s, plan);
    else if (s.phase === "chat") E.choose(s, decide(s));
    else if (s.phase === "gift") {
      gifts(s).forEach((g) => E.sendGift(s, g));
      E.finishStream(s);
    } else E.nextDay(s);
    assert.ok(s.affection >= 0 && s.affection <= 100 && s.trouble >= 0 && s.trouble <= 100 && s.money >= 0);
  }
  return s;
}
const bestChoice = (s) => {
  const scores = E.options(s).map((o) => E.reactionTo(s, o.type));
  return scores.indexOf(Math.max(...scores));
};

test("同じ選択肢でも機嫌と体調で反応が変わる", () => {
  assert.ok(E.reactionTo(at({ mood: "up", health: "fine" }), "tease") > 0);
  assert.ok(E.reactionTo(at({ mood: "down", health: "fine" }), "tease") < 0);
  assert.ok(E.reactionTo(at({ mood: "calm", health: "fine" }), "cheer") > 0);
  assert.ok(E.reactionTo(at({ mood: "calm", health: "sick" }), "cheer") < 0);
});

test("どの状態でも、上がるか下がるかがはっきりし、見守りは外れない", () => {
  for (const mood of ["up", "calm", "down"]) for (const health of ["fine", "tired", "sick"]) {
    for (const type of Object.keys(C.affection)) assert.notEqual(E.reactionTo(at({ mood, health }), type), 0);
    assert.ok(E.reactionTo(at({ mood, health }), "quiet") > 0);
  }
});

test("踏み込みは仲良くなってからの上機嫌な日だけ通る", () => {
  assert.ok(E.reactionTo(at({ mood: "up", health: "fine", affection: 30 }), "pushy") < 0);
  assert.ok(E.reactionTo(at({ mood: "up", health: "fine", affection: 70 }), "pushy") > 0);
});

test("高額スパチャは上がるが、重ねると下がって厄介度が増える", () => {
  const s = at({ phase: "gift", money: 30000, affection: 50 });
  assert.ok(E.sendGift(s, 10000).delta > 0);
  assert.ok(E.sendGift(s, 10000).delta < 0);
  assert.ok(s.trouble > 0);
  assert.equal(s.money, 10000);
});

test("所持金や回数の上限を超えて送れない", () => {
  assert.equal(E.sendGift(at({ phase: "gift", money: 400 }), 500), null);
  const s = at({ phase: "gift", money: 9000 });
  for (let i = 0; i < C.maxGiftsPerDay; i++) assert.ok(E.sendGift(s, 500));
  assert.equal(E.sendGift(s, 500), null);
});

test("厄介度が上限に達すると、その場でブロックされる", () => {
  const s = E.newGame(1); // 1日目の会話には踏み込みの選択肢がある
  E.choosePlan(s, "work");
  s.trouble = 95;
  pickType(s, "pushy");
  assert.equal(s.phase, "ended");
  assert.equal(s.ending, "block");
});

test("結末の条件", () => {
  const ending = (affection, trouble, totalGifts = 0) => E.decideEnding({ affection, trouble, totalGifts });
  assert.equal(ending(90, 100), "block");
  assert.equal(ending(90, 60), "watched");
  assert.equal(ending(90, 5), "moderator");
  assert.equal(ending(90, 30), "famous");
  assert.equal(ending(60, 5, 60000), "tycoon");
  assert.equal(ending(60, 5), "veteran");
  assert.equal(ending(40, 5), "regular");
  assert.equal(ending(10, 5), "lurker");
});

test("30日で必ず終わり、遊び方で結末が変わる", () => {
  for (let seed = 0; seed < 200; seed++) {
    const good = play(seed, bestChoice);
    assert.equal(good.day, C.days);
    assert.ok(["moderator", "famous", "veteran"].includes(good.ending), good.ending);
    const pushy = play(seed, (s) => Math.max(0, E.options(s).findIndex((o) => o.type === "pushy")));
    assert.ok(["block", "watched"].includes(pushy.ending), pushy.ending);
    play(seed, () => 0, () => [10000, 2000, 500], "overtime");
  }
});

test("保存した状態から同じ続きになり、壊れた保存は無視する", () => {
  const s = E.newGame(42);
  E.choosePlan(s, "early");
  const copy = E.restore(JSON.stringify(s));
  for (const g of [s, copy]) { E.choose(g, 0); E.choose(g, 0); E.finishStream(g); E.nextDay(g); }
  assert.deepEqual(copy, s);
  for (const bad of [null, "", "{", "{}", '{"version":1}']) assert.equal(E.restore(bad), null);
});

test("会話データの形がそろっている", () => {
  const talks = [...Object.values(D.themes).flatMap((t) => t.talks), ...Object.values(D.specials)];
  for (const t of talks) {
    assert.equal(t.options.length, 3, t.line);
    assert.equal(new Set(t.options.map((o) => o.type)).size, 3, t.line);
    for (const o of t.options) assert.ok(C.affection[o.type] && o.text && o.good && (o.bad || o.type === "quiet"), o.text);
  }
});
