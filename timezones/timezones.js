// @description Give someone a timezone (right click them on PC, hold one of their messages on a phone): their local time shows next to their name
// @version 1.2.1
// @author Mayu
// @permissions gateway
// @min-sunbird 0.8.6

// QuickJS has no time zone database, so each zone is its standard offset plus
// the daylight saving rule its region follows.
/** @type {{ label: string, offset: number, dst?: "eu" | "us" | "au" | "nz" | "cl" | "py" }[]} */
const ZONES = [
  { label: "Hawaii (UTC-10)", offset: -10 },
  { label: "Alaska (UTC-9, DST)", offset: -9, dst: "us" },
  { label: "US Pacific: Los Angeles (UTC-8, DST)", offset: -8, dst: "us" },
  { label: "US Mountain: Denver (UTC-7, DST)", offset: -7, dst: "us" },
  { label: "Arizona (UTC-7)", offset: -7 },
  { label: "US Central: Chicago, Dallas (UTC-6, DST)", offset: -6, dst: "us" },
  { label: "US Eastern: New York, Toronto (UTC-5, DST)", offset: -5, dst: "us" },
  { label: "Atlantic: Halifax (UTC-4, DST)", offset: -4, dst: "us" },
  { label: "Brazil: São Paulo, Buenos Aires (UTC-3)", offset: -3 },
  { label: "UTC", offset: 0 },
  { label: "UK, Ireland, Portugal: London (UTC+0, DST)", offset: 0, dst: "eu" },
  { label: "Central Europe: Paris, Brussels, Berlin (UTC+1, DST)", offset: 1, dst: "eu" },
  { label: "West/Central Africa: Lagos, Algiers (UTC+1)", offset: 1 },
  { label: "Eastern Europe: Athens, Kyiv, Bucharest (UTC+2, DST)", offset: 2, dst: "eu" },
  { label: "Egypt, South Africa (UTC+2)", offset: 2 },
  { label: "Turkey, Moscow, Saudi Arabia (UTC+3)", offset: 3 },
  { label: "Dubai (UTC+4)", offset: 4 },
  { label: "Pakistan (UTC+5)", offset: 5 },
  { label: "India (UTC+5:30)", offset: 5.5 },
  { label: "Bangladesh (UTC+6)", offset: 6 },
  { label: "Thailand, Vietnam, Jakarta (UTC+7)", offset: 7 },
  { label: "China, Singapore, Philippines (UTC+8)", offset: 8 },
  { label: "Japan, Korea (UTC+9)", offset: 9 },
  { label: "Australia East: Sydney, Melbourne (UTC+10, DST)", offset: 10, dst: "au" },
  { label: "Queensland: Brisbane (UTC+10)", offset: 10 },
  { label: "New Zealand (UTC+12, DST)", offset: 12, dst: "nz" },
];

// Phones have no right click menu on people and draw no text in message
// headers, so there the timezone is set from a message's long-press menu, and
// the time shows after the message's timestamp and on the profile.
const PHONE = phoenix.platform === "android" || phoenix.platform === "ios";
const HOW = PHONE ? "Hold one of their messages > Set timezone" : "Right click someone > Set timezone";

const settings = phoenix.settings.define({
  hour12: {
    type: "switch",
    title: "12-hour clock",
    description: "3:04 PM instead of 15:04",
    default: false,
    onChange() {
      redraw();
    },
  },
  headers: {
    type: "switch",
    title: "Show in message headers",
    description: "Also next to names above messages (on a phone: after the time of each message)",
    default: true,
    onChange() {
      redraw();
    },
  },
  list: {
    type: "button",
    title: "Show everyone with a timezone",
    onPress() {
      const ids = phoenix.storage.keys();
      const lines = ids.map((id) => {
        const zone = zoneOf(id);
        return `${id}  ${zone ? `${timeIn(zone)}  ${zone.label}` : "?"}`;
      });
      phoenix.ui.showSheet?.({
        title: "Timezones",
        text: lines.length ? lines.join("\n") : `Nobody yet. ${HOW}.`,
        monospace: true,
      });
    },
  },
});

/** @param {number} y @param {number} m month 0-11 @param {number} n 1st, 2nd... or -1 for last */
function sunday(y, m, n) {
  if (n > 0) {
    const first = new Date(Date.UTC(y, m, 1)).getUTCDay();
    return 1 + ((7 - first) % 7) + 7 * (n - 1);
  }
  const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const last = new Date(Date.UTC(y, m, days)).getUTCDay();
  return days - last;
}

/** Whether daylight saving is on at `ms` (UTC) for a zone of standard offset `offset`. */
function inDst(rule, offset, ms) {
  const y = new Date(ms).getUTCFullYear();
  /** @param {number} m @param {number} n @param {number} hourUtc */
  const at = (m, n, hourUtc) => Date.UTC(y, m, sunday(y, m, n), hourUtc);
  switch (rule) {
    // Last Sunday of March to last Sunday of October, at 01:00 UTC.
    case "eu":
      return ms >= at(2, -1, 1) && ms < at(9, -1, 1);
    // Second Sunday of March to first Sunday of November, at 02:00 local.
    case "us":
      return ms >= at(2, 2, 2 - offset) && ms < at(10, 1, 2 - offset - 1);
    // Southern summer: first Sunday of October to first Sunday of April, at 02:00/03:00 local.
    case "au":
      return ms >= at(9, 1, 2 - offset) || ms < at(3, 1, 3 - offset - 1);
    // Last Sunday of September to first Sunday of April.
    case "nz":
      return ms >= at(8, -1, 2 - offset) || ms < at(3, 1, 3 - offset - 1);
    default:
      return false;
  }
}

/** @param {string} id */
function zoneOf(id) {
  const index = phoenix.storage.get(id);
  return typeof index === "number" ? ZONES[index] : undefined;
}

/** @param {(typeof ZONES)[number]} zone */
function timeIn(zone) {
  const now = Date.now();
  const offset = zone.offset + (zone.dst && inDst(zone.dst, zone.offset, now) ? 1 : 0);
  const local = new Date(now + offset * 3600_000);
  let h = local.getUTCHours();
  const m = String(local.getUTCMinutes()).padStart(2, "0");
  if (!settings.hour12) return `${String(h).padStart(2, "0")}:${m}`;
  const suffix = h < 12 ? "AM" : "PM";
  h = h % 12 || 12;
  return `${h}:${m} ${suffix}`;
}

// ARGB as a positive number: Phoenix reads a negative one as fully transparent.
const MUTED = 0xffa19cd0;

/** @param {{ userId: string }} ctx */
function render(ctx) {
  const zone = zoneOf(ctx.userId);
  if (!zone) return null;
  return { text: `🕐 ${timeIn(zone)}`, color: MUTED };
}

// PC: after names in the member list, DMs and message headers.
// Phones: after the display name on profiles (the member decoration), and
// after each message's timestamp.
const member = phoenix.ui.addMemberDecoration?.({ priority: 10, render });
const header = PHONE
  ? undefined
  : phoenix.ui.addMessageHeaderDecoration?.({
      priority: 10,
      render: (ctx) => (settings.headers ? render(ctx) : null),
    });
/** Who wrote each message, read once from Phoenix's cache. @type {Map<string, string | null>} */
const authors = new Map();

/**
 * Phones hand a message's accessory its id but not the message, so the author
 * comes from Phoenix's cache (keys are `<channel>:<message>`, padded to 20).
 * @param {string} messageId
 */
async function authorOf(messageId) {
  if (authors.has(messageId)) return authors.get(messageId) ?? null;
  let author = null;
  try {
    const rows = await phoenix.stores.sql(
      "SELECT json_extract(CAST(v AS TEXT), '$.author.id') AS a FROM messages WHERE k LIKE ? LIMIT 1",
      `%:${messageId.padStart(20, "0")}`,
    );
    author = rows[0]?.a ? String(rows[0].a) : null;
  } catch (err) {
    phoenix.log.warn(`timezones: reading the cache: ${err}`);
  }
  if (authors.size > 5000) authors.clear();
  authors.set(messageId, author);
  return author;
}

const accessory = PHONE
  ? phoenix.ui.addMessageAccessory({
      placement: "header",
      priority: 10,
      async render(ctx) {
        if (!settings.headers || phoenix.storage.keys().length === 0) return null;
        const author = ctx.message?.author?.id ?? (ctx.messageId ? await authorOf(ctx.messageId) : null);
        return author ? render({ userId: author }) : null;
      },
    })
  : undefined;

function redraw() {
  member?.update?.();
  header?.update?.();
  accessory?.update?.();
}

/** @param {string} id */
function redrawUser(id) {
  member?.update?.(id);
  header?.update?.(id);
  // accessories are kept per message, not per person
  accessory?.update?.();
}

/** Asks for someone's timezone. @param {string} id @param {string} [name] */
async function pickZone(id, name) {
  const current = zoneOf(id);
  const options = [...ZONES.map((z) => z.label), ...(current ? ["Remove timezone"] : [])];
  const who = name ? `${name}'s timezone` : "Their timezone";
  const picked = await phoenix.ui.choose({
    title: current ? `${who}: ${current.label}` : who,
    options,
  });
  if (picked < 0) return;
  if (picked >= ZONES.length) {
    phoenix.storage.delete(id);
    phoenix.ui.toast("Timezone removed");
  } else {
    phoenix.storage.set(id, picked);
    phoenix.ui.toast(`It's ${timeIn(ZONES[picked])} for ${name ?? "them"}`);
  }
  redrawUser(id);
}

if (PHONE) {
  phoenix.ui.addMessageAction({
    label: "Set timezone",
    icon: "res://ic_mana_settings",
    visible: (ctx) => !!ctx.message?.author?.id,
    onPress(ctx) {
      const author = ctx.message?.author;
      if (!author?.id) {
        phoenix.ui.toast("Couldn't tell who wrote this message");
        return;
      }
      pickZone(author.id, author.global_name ?? author.username);
    },
  });
} else {
  phoenix.ui.addMenuAction?.({
    target: "user",
    label: "Set timezone",
    icon: "Clock",
    onPress(ctx) {
      pickZone(ctx.userId ?? ctx.id);
    },
  });
}

// The decorations keep what they drew, so redraw them when the minute changes.
let running = true;
phoenix.onUnload(() => {
  running = false;
});
(async () => {
  while (running) {
    await phoenix.sleep(60_000 - (Date.now() % 60_000) + 50);
    if (running) redraw();
  }
})();
