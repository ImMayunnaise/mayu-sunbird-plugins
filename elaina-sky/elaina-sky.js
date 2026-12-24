// @description For the Elaina themes: the Ashen Wanderer accent follows the sky, and Skyward's message effects come only from the server you're in
// @version 1.2.0
// @author Mayu
// @platform desktop
// @min-sunbird 0.8.6
// @permissions gateway

// Hours where the sky changes, the same as the theme's background.
// Between two of them the accent blends smoothly.
const settings = phoenix.settings.define({
  enabled: {
    type: "switch",
    title: "Follow the sky (Ashen Wanderer)",
    description: "Turn off to keep the accent you picked in the theme's settings. Skyward keeps its own pink.",
    default: true,
  },
  sunset: { type: "color", title: "Sunset (18:30)", default: "#f0a070" },
  dusk: { type: "color", title: "Dusk (20:00)", default: "#8a76f2" },
  night: { type: "color", title: "Night (22:00 to 05:00)", default: "#6f86f0" },
  dawn: { type: "color", title: "Dawn (07:00)", default: "#f08ab8" },
  day: { type: "color", title: "Day (09:30 to 16:30)", default: "#78a8f0" },
  pings: {
    type: "switch",
    title: "Skyward: effects for this server's messages",
    description: "Tells Skyward when someone writes in the server you have open, for its \"this server\" setting",
    default: true,
  },
  restore: {
    type: "button",
    title: "Put back the theme's violet",
    onPress() {
      settings.enabled = false;
      setAccent("#8a76f2");
      phoenix.ui.toast("Accent back to violet");
    },
  },
});

const PARAM = "accent";
const DEFAULT = "#8a76f2";

// Fixed hours for the theme's own "Time of day" setting.
const FIXED = { sunset: 18.5, dusk: 20, night: 0, dawn: 6.2, day: 13 };

/** The Elaina theme in use: the active one when there are several. */
function themeId() {
  const themes = (phoenix.themes?.list() ?? []).filter(
    (t) => /elaina/i.test(t.name) || /elaina/i.test(t.id),
  );
  return (themes.find((t) => t.active) ?? themes[0])?.id;
}

/** @type {Map<string, Set<string>>} each theme's params, read once a minute */
const paramNames = new Map();

/** @param {string} id */
function hasParam(id, name) {
  if (!paramNames.has(id)) {
    try {
      paramNames.set(id, new Set((phoenix.themes?.params?.(id) ?? []).map((p) => p.name)));
    } catch (_) {
      paramNames.set(id, new Set());
    }
  }
  return paramNames.get(id)?.has(name) ?? false;
}

/** Ashen Wanderer follows the sky; Skyward, which has its own light, doesn't. */
function followsSky(id) {
  return !hasParam(id, "ping");
}

function hex(color) {
  const n = parseInt(color.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(/** @type {number[]} */ [r, g, b]) {
  return "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
}

function mix(a, b, t) {
  const x = hex(a);
  const y = hex(b);
  return toHex(x.map((v, i) => v + (y[i] - v) * t));
}

function smooth(t) {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}

/// The accent for an hour of the day, 0 to 24.
function accentAt(h) {
  const s = settings;
  const steps = [
    [5, s.night],
    [7, s.dawn],
    [9.5, s.day],
    [16.5, s.day],
    [18.5, s.sunset],
    [20, s.dusk],
    [22, s.night],
  ];
  if (h < steps[0][0] || h >= steps[steps.length - 1][0]) return s.night;
  for (let i = 0; i < steps.length - 1; i++) {
    const [h0, c0] = /** @type {[number, string]} */ (steps[i]);
    const [h1, c1] = /** @type {[number, string]} */ (steps[i + 1]);
    if (h >= h0 && h < h1) return mix(c0, c1, smooth((h - h0) / (h1 - h0)));
  }
  return s.night;
}

/// The hour the theme shows: the clock, or the one fixed in its settings.
function themeHour(id) {
  try {
    const sky = phoenix.themes.params?.(id)?.find((p) => p.name === "sky_time");
    if (sky && typeof sky.value === "string" && sky.value in FIXED) return FIXED[/** @type {keyof typeof FIXED} */ (sky.value)];
  } catch (_) {}
  const now = new Date();
  return now.getHours() + now.getMinutes() / 60;
}

let last = null;
let lastId = null;

/** @param {string} color */
function setAccent(color) {
  const id = themeId();
  if (!id || !phoenix.themes?.setParam || !followsSky(id)) return;
  // switching to another Elaina theme writes its accent too
  if (color === last && id === lastId) return;
  try {
    phoenix.themes.setParam(id, PARAM, color);
    last = color;
    lastId = id;
  } catch (err) {
    phoenix.log.warn(`elaina-sky: couldn't set the accent: ${err}`);
  }
}

function update() {
  if (!settings.enabled) return;
  const id = themeId();
  if (!id) return;
  setAccent(accentAt(themeHour(id)));
}

// ---------- Skyward: messages in the server you have open ----------
// The theme can't tell servers apart, so for its "this server" setting the
// plugin bumps its `ping` param when someone else writes there, at most once
// every 3 seconds (each change is a small write to themes.json).

let pingValue = 0;
let lastPing = 0;

function onMessage(/** @type {any} */ m) {
  if (!settings.pings || !m?.guild_id) return;
  const here = phoenix.here?.();
  if (!here || m.guild_id !== here.guildId || m.author?.id === here.userId) return;
  const now = Date.now();
  if (now - lastPing < 3000) return;
  const id = themeId();
  if (!id || !phoenix.themes?.setParam || !hasParam(id, "ping")) return;
  lastPing = now;
  pingValue = (pingValue % 999) + 1;
  try {
    phoenix.themes.setParam(id, "ping", pingValue);
  } catch (err) {
    phoenix.log.warn(`elaina-sky: couldn't tell the theme: ${err}`);
  }
}

if (phoenix.gateway?.messageCreate) {
  phoenix.on(phoenix.gateway.messageCreate, onMessage);
}

let running = true;
phoenix.onUnload(() => {
  running = false;
  setAccent(DEFAULT);
});

if (!themeId()) {
  phoenix.ui.toast("Elaina Sky: put an Elaina theme in your themes folder first");
}

(async () => {
  while (running) {
    paramNames.clear();
    update();
    // Checked every minute, so a newly picked Elaina theme follows quickly; the
    // theme's file is only rewritten when the color actually changes.
    await phoenix.sleep(60 * 1000);
  }
})();
