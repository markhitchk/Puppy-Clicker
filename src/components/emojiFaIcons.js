// Emoji-to-Font-Awesome mapping for icon data that still travels as an
// emoji string: engine catalogs (achievements, upgrades, goals, casino
// symbols) and server/monthly goal payloads keep their emoji field for
// save and cross-platform compatibility, but every surface renders the
// matching fas fa glyph instead of the emoji itself. Website pages use
// the name in an <i className="fas ...">; the shared game tree resolves
// it through GameIcon's registry, so new entries here must also be
// registered there (tests/game-icon-registry.test.js enforces it).
export const EMOJI_FA_ICONS={
 "🐾":"fa-paw","🐶":"fa-dog","🐕":"fa-dog","🦮":"fa-dog","🐺":"fa-dog","👃":"fa-dog",
 "🍪":"fa-cookie","🦴":"fa-bone","🪙":"fa-coins","💰":"fa-sack-dollar",
 "🎟️":"fa-ticket","🎫":"fa-ticket","🎁":"fa-gift","💖":"fa-heart","💙":"fa-heart",
 "💜":"fa-heart","🩷":"fa-heart","💞":"fa-heart","❤️":"fa-heart","♥":"fa-heart",
 "⚡":"fa-bolt","⭐":"fa-star","🌟":"fa-star","✨":"fa-wand-magic-sparkles",
 "🎰":"fa-clover","🎲":"fa-dice","🎡":"fa-compact-disc","🎠":"fa-compact-disc",
 "🃏":"fa-diamond","💎":"fa-gem","💠":"fa-gem","🔒":"fa-lock","🔐":"fa-lock",
 "🛡️":"fa-shield-halved","🛡":"fa-shield-halved","👁️":"fa-eye","👁":"fa-eye",
 "🙈":"fa-eye-slash","🔍":"fa-magnifying-glass","🔎":"fa-magnifying-glass",
 "⚙️":"fa-gear","⚙":"fa-gear","🔔":"fa-bell","🎒":"fa-suitcase",
 "🛍️":"fa-bag-shopping","🎨":"fa-palette","💬":"fa-comments","🏆":"fa-trophy",
 "🏅":"fa-medal","🎖️":"fa-award","🏵️":"fa-award","🎉":"fa-champagne-glasses",
 "🎯":"fa-bullseye","🔥":"fa-fire","🌙":"fa-moon","☁️":"fa-cloud",
 "❄":"fa-snowflake","❄️":"fa-snowflake","🎄":"fa-tree","🌳":"fa-tree",
 "🌱":"fa-seedling","🎀":"fa-ribbon","👑":"fa-crown","🧣":"fa-shirt",
 "🧸":"fa-paw","🥣":"fa-bowl-food","🍀":"fa-clover","📯":"fa-bullhorn",
 "📣":"fa-bullhorn","🏭":"fa-industry","🍖":"fa-drumstick-bite",
 "🍗":"fa-drumstick-bite","🎾":"fa-baseball","🫧":"fa-soap","🧼":"fa-soap",
 "🛁":"fa-bath","🤝":"fa-handshake","🤗":"fa-heart","😴":"fa-bed",
 "🛌":"fa-bed","💤":"fa-moon","👤":"fa-user","👥":"fa-users","🧒":"fa-child-reaching",
 "🖥️":"fa-desktop","📱":"fa-mobile-screen-button","📋":"fa-clipboard-list",
 "🌐":"fa-globe","📈":"fa-chart-line","📊":"fa-chart-column","🗂️":"fa-folder-open",
 "📜":"fa-scroll","🔗":"fa-link","✏️":"fa-pen","🔑":"fa-key","✉️":"fa-envelope",
 "📨":"fa-envelope-open-text","🛟":"fa-life-ring","🚫":"fa-ban","✓":"fa-check",
 "✕":"fa-xmark","☰":"fa-bars","⬆️":"fa-arrow-up","💪":"fa-dumbbell",
 "👆":"fa-hand-pointer","🔁":"fa-repeat","🔄":"fa-arrows-rotate",
 "💥":"fa-burst","☄️":"fa-meteor","🌈":"fa-rainbow","🌌":"fa-star",
 "🧺":"fa-basket-shopping","💊":"fa-pills","📅":"fa-calendar-days",
 "🗓️":"fa-calendar-days","🚀":"fa-rocket","🧪":"fa-flask","⏳":"fa-hourglass-half",
 "⚠️":"fa-triangle-exclamation","📌":"fa-thumbtack","🗑":"fa-trash-can",
 "🗑️":"fa-trash-can","💡":"fa-lightbulb","🎮":"fa-gamepad","🕹️":"fa-gamepad",
 "🤖":"fa-robot","🔵":"fa-circle","🟢":"fa-circle","🟣":"fa-circle",
 "🟡":"fa-circle","⚪":"fa-circle","✦":"fa-star","✧":"fa-star",
};
export const faIconForEmoji=(emoji,fallback="fa-paw")=>
 EMOJI_FA_ICONS[String(emoji||"").trim()]||fallback;
