// 仮のキャラクター。特定の人物やVTuberに似せていない、差し替え前提の絵です。
(function (root) {
  const Game = (root.Game = root.Game || {});
  const line = 'fill="none" stroke="#3b2a3f" stroke-width="4" stroke-linecap="round"';
  const openEye = (x, drop) => `
    <ellipse cx="${x}" cy="152" rx="11" ry="15" fill="#3b2a3f"/>
    <ellipse cx="${x}" cy="157" rx="8" ry="8" fill="#2f8f83"/>
    <circle cx="${x + 4}" cy="146" r="4" fill="#fff"/>
    ${drop ? `<path d="M${x - 14} 134h28v${drop}h-28z" fill="#ffe3d3"/><path d="M${x - 13} ${134 + drop}h26" ${line}/>` : ""}`;

  Game.avatar = function (face, health) {
    const drop = health === "fine" ? (face === "down" ? 7 : 0) : 12;
    const eyes = face === "up" && health === "fine"
      ? `<path d="M107 156q12-17 24 0M169 156q12-17 24 0" ${line}/>`
      : openEye(119, drop) + openEye(181, drop);
    const brows = {
      up: "M106 124q12-8 25-3M169 121q13-5 25 3",
      calm: "M106 127q12-5 25-2M169 125q13-3 25 2",
      down: "M106 130q14-4 25-10M169 120q11 6 25 10",
    }[face];
    const mouth = {
      up: '<path d="M136 180q14 4 28 0q-2 20-14 20t-14-20z" fill="#b8434f"/>',
      calm: `<path d="M140 184q10 8 20 0" ${line}/>`,
      down: `<path d="M141 190q9-7 18 0" ${line}/>`,
    }[face];
    const blush = health === "sick" ? 0.85 : 0.4;
    return `<svg viewBox="0 0 300 300" class="avatar ${health}" role="img" aria-label="配信者のアバター">
      <path d="M68 150C56 60 110 34 150 34s94 26 82 116c-3 40 10 78 0 104H68c-10-26 3-64 0-104z" fill="#274e63"/>
      <path d="M78 300c0-46 34-66 72-66s72 20 72 66z" fill="#f4b73f"/>
      <path d="M128 212h44v24q-22 24-44 0z" fill="#f5cdb9"/>
      <path d="M118 238q32 34 64 0l8 10q-40 42-80 0z" fill="#fff7ea"/>
      <path d="M88 138c0-48 28-66 62-66s62 18 62 66c0 50-30 86-62 86s-62-36-62-86z" fill="#ffe3d3"/>
      <ellipse cx="102" cy="176" rx="13" ry="7" fill="#f08a80" opacity="${blush}"/>
      <ellipse cx="198" cy="176" rx="13" ry="7" fill="#f08a80" opacity="${blush}"/>
      ${eyes}<path d="${brows}" ${line}/>${mouth}
      <path d="M82 148c-4-62 30-92 70-92 42 0 72 30 66 92-10-14-18-26-22-44-12 10-30 14-46 12 4-4 8-8 10-14-22 16-48 20-60 18-6 8-12 16-18 28z" fill="#326179"/>
      <path d="M72 128q-12-64 46-84" fill="none" stroke="#e2543f" stroke-width="9" stroke-linecap="round"/>
      <rect x="56" y="124" width="26" height="46" rx="13" fill="#e2543f"/>
      <path d="M68 170q6 34 46 34" fill="none" stroke="#3b2a3f" stroke-width="5" stroke-linecap="round"/>
      <circle cx="117" cy="204" r="7" fill="#3b2a3f"/>
    </svg>`;
  };
})(globalThis);
