// 数値の調整はこのファイルだけで済むようにまとめています。
(function (root) {
  const Game = (root.Game = root.Game || {});
  Game.config = {
    defaultName: "配信者さん", // 仮の名前。タイトル画面で変更できます
    days: 30,
    start: { affection: 15, trouble: 0, money: 3000 },

    // 配信前の過ごし方
    plans: {
      work: { label: "いつも通りバイト", pay: 2000, chats: 2, note: "+2,000円。配信には間に合う" },
      overtime: { label: "長めにバイト", pay: 4500, chats: 1, note: "+4,500円。遅刻して会話は1回だけ" },
      early: { label: "早めに待機", pay: 0, chats: 2, note: "収入なし。機嫌と体調がはっきり分かる" },
    },

    // コメントの種類ごとの好感度。機嫌の値と体調の値を足して決まります
    affection: {
      cheer: { up: 4, calm: 3, down: 1, fine: 0, tired: 0, sick: -5 },
      care: { up: -1, calm: 1, down: 4, fine: 0, tired: 3, sick: 4 },
      tease: { up: 5, calm: 2, down: -4, fine: 0, tired: -1, sick: -4 },
      pushy: { up: -1, calm: -2, down: -5, fine: 0, tired: -1, sick: -7 },
      quiet: { up: 0.5, calm: 1, down: 1, fine: 0, tired: 0.5, sick: 0.5 },
    },
    pushyOk: { affection: 60, gain: 6 }, // 仲良くなって機嫌がいい日だけ、踏み込みが通る

    // 厄介度(画面には出さない)
    trouble: { cheer: 0, care: -1, tease: 0, pushy: 10, pushyOk: 5, quiet: -3, teaseMiss: 4 },
    troubleDecay: 1,
    warnAt: 35,
    coldAt: 65, // ここから好感度の上がり方が半分になる
    blockAt: 100,

    // スパチャ
    gifts: { 500: 1, 2000: 2.5, 10000: 5 },
    maxGiftsPerDay: 3,
    bigGift: 10000,
    bigGiftCooldown: 3, // この日数のうちに高額を重ねると心配される
    giftStreak: 3, // これ以上続けて投げると、ありがたみが薄れる

    // 好感度が高いほど上がりにくくする
    closeness: 112,
    gainRate: 0.75, // 全体の上がりやすさ。大きくすると簡単になる

    ending: { trouble: 55, modTrouble: 20, best: 80, good: 55, normal: 30, tycoonSpent: 50000 },
  };
  if (typeof module !== "undefined") module.exports = Game;
})(globalThis);
