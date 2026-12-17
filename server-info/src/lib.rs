//! Server Info: right click a server for its details and every role's
//! permissions.

use std::cell::RefCell;

use exports::sunbird::plugin::ui_handler::Event;
use sunbird::plugin::{
   discord,
   host::current_user,
   json::{
      Kind,
      Value,
   },
   log::{
      Level,
      write,
   },
   stores::{
      Cell,
      Rows,
      sql,
   },
   types::{
      Icon,
      Place,
   },
   ui::{
      Action,
      Align,
      Button,
      ButtonStyle,
      Choice,
      Component,
      Image,
      MenuTarget,
      MessageAction,
      Mounted,
      Node,
      Scroll,
      Space,
      Stack,
      Text,
      TextStyle,
      add_menu_action,
      choose,
      copy,
      open_page,
      toast,
   },
};

#[derive(Clone, Copy, PartialEq, Eq, sunbird_sdk::Tag)]
enum Hook {
   Menu,
   Dialog,
   TabInfo,
   TabRoles,
   RoleSelect,
   Copy,
}

const ADMINISTRATOR: u32 = 3;

const GROUPS: [(&str, &[(u32, &str)]); 3] = [
   ("General", &[
      (10, "View Channels"),
      (4, "Manage Channels"),
      (28, "Manage Roles"),
      (43, "Create Expressions"),
      (30, "Manage Expressions"),
      (7, "View Audit Log"),
      (19, "View Server Insights"),
      (41, "View Server Subscription Insights"),
      (29, "Manage Webhooks"),
      (5, "Manage Server"),
      (0, "Create Invite"),
      (26, "Change Nickname"),
      (27, "Manage Nicknames"),
      (1, "Kick, Approve, and Reject Members"),
      (2, "Ban Members"),
      (40, "Timeout Members"),
      (44, "Create Events"),
      (33, "Manage Events"),
      (3, "Administrator"),
   ]),
   ("Text", &[
      (11, "Send Messages"),
      (38, "Send Messages in Threads"),
      (35, "Create Public Threads"),
      (36, "Create Private Threads"),
      (14, "Embed Links"),
      (15, "Attach Files"),
      (6, "Add Reactions"),
      (18, "Use External Emoji"),
      (37, "Use External Stickers"),
      (17, "Mention @everyone, @here, and All Roles"),
      (13, "Manage Messages"),
      (51, "Pin Messages"),
      (52, "Bypass Slowmode"),
      (34, "Manage Threads"),
      (16, "Read Message History"),
      (12, "Send Text-to-Speech Messages"),
      (46, "Send Voice Messages"),
      (49, "Create Polls"),
      (31, "Use Application Commands"),
      (50, "Use External Apps"),
   ]),
   ("Voice", &[
      (20, "Connect"),
      (21, "Speak"),
      (9, "Video"),
      (39, "Use Activities"),
      (42, "Use Soundboard"),
      (45, "Use External Sounds"),
      (25, "Use Voice Activity"),
      (8, "Priority Speaker"),
      (22, "Mute Members"),
      (23, "Deafen Members"),
      (24, "Move Members"),
      (48, "Set Voice Channel Status"),
      (32, "Request to Speak"),
   ]),
];

const GREEN: u32 = 0x7fd9a8;
const RED: u32 = 0xf07a9a;

// ---------------------------------------------------------------- data

#[derive(Clone)]
struct Role {
   id:          u64,
   name:        String,
   position:    i64,
   permissions: u64,
   color:       Option<u32>,
}

struct Data {
   name:     String,
   icon:     Option<String>,
   members:  String,
   owner_avatar: Option<String>,
   info:     Vec<(String, String)>,
   roles:    Vec<Role>,
   guild_id: u64,
   selected: u64,
}

// ---------------------------------------------------------------- helpers

fn cell_text(cell: Option<&Cell>) -> Option<String> {
   match cell? {
      Cell::Text(text) => Some(text.clone()),
      Cell::Blob(bytes) => String::from_utf8(bytes.clone()).ok(),
      Cell::Integer(value) => Some(value.to_string()),
      Cell::Real(value) => Some(value.to_string()),
      Cell::Null => None,
   }
}

fn first(rows: &Rows, column: usize) -> Option<String> {
   cell_text(rows.rows.first()?.get(column))
}

fn pad(id: u64) -> String {
   format!("{id:020}")
}

fn big(value: Option<Value>) -> u64 {
   value.and_then(|v| v.unsigned()).unwrap_or(0)
}

fn text_of(value: Option<Value>) -> Option<String> {
   value.and_then(|v| v.text()).filter(|t| !t.is_empty())
}

/// A field from the guild, read at its top level or under `properties`.
fn field(guild: &Value, key: &str) -> Option<Value> {
   guild
      .get(key)
      .filter(|v| v.kind() != Kind::Null)
      .or_else(|| guild.get("properties").and_then(|p| p.get(key)))
      .filter(|v| v.kind() != Kind::Null)
}

fn list_of(value: Option<Value>) -> Vec<Value> {
   match value {
      Some(v) if v.kind() == Kind::Array => v.items(),
      Some(v) if v.kind() == Kind::Object => v.entries().into_iter().map(|(_, v)| v).collect(),
      _ => Vec::new(),
   }
}

async fn guild_cache(guild_id: u64) -> Option<Value> {
   let rows = sql(
      "SELECT CAST(v AS TEXT) FROM guilds WHERE k = ? LIMIT 1".to_owned(),
      vec![pad(guild_id)],
   )
   .await
   .ok()?;
   Value::parse(&first(&rows, 0)?)
}

async fn rest(path: String) -> Option<Value> {
   let response = discord::get(path).await.ok()?;
   if response.status != 200 {
      return None;
   }
   Value::parse(&response.body)
}

async fn user_name(user_id: u64) -> Option<String> {
   let rows = sql(
      "SELECT json_extract(CAST(v AS TEXT), '$.global_name'), json_extract(CAST(v AS TEXT), \
       '$.username') FROM users WHERE k = ? LIMIT 1"
         .to_owned(),
      vec![pad(user_id)],
   )
   .await
   .ok()?;
   let row = rows.rows.first()?;
   let global = cell_text(row.first()).filter(|t| !t.is_empty());
   let username = cell_text(row.get(1)).filter(|t| !t.is_empty());
   match (global, username) {
      (Some(g), Some(u)) => Some(format!("{g} (@{u})")),
      (None, Some(u)) => Some(format!("@{u}")),
      (Some(g), None) => Some(g),
      _ => None,
   }
}

/// The owner's avatar on Discord's CDN, or Discord's default one.
async fn user_avatar(user_id: u64) -> String {
   let hash = sql(
      "SELECT json_extract(CAST(v AS TEXT), '$.avatar') FROM users WHERE k = ? LIMIT 1".to_owned(),
      vec![pad(user_id)],
   )
   .await
   .ok()
   .and_then(|rows| first(&rows, 0))
   .filter(|h| !h.is_empty());
   match hash {
      Some(hash) => format!("https://cdn.discordapp.com/avatars/{user_id}/{hash}.png?size=64"),
      None => format!("https://cdn.discordapp.com/embed/avatars/{}.png", (user_id >> 22) % 6),
   }
}

fn civil(days: i64) -> (i64, i64, i64) {
   let z = days + 719_468;
   let era = z.div_euclid(146_097);
   let doe = z - era * 146_097;
   let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
   let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
   let mp = (5 * doy + 2) / 153;
   let d = doy - (153 * mp + 2) / 5 + 1;
   let m = if mp < 10 { mp + 3 } else { mp - 9 };
   let y = yoe + era * 400 + i64::from(m <= 2);
   (y, m, d)
}

fn date(ms: u64) -> String {
   let secs = ms as i64 / 1000;
   let (y, m, d) = civil(secs.div_euclid(86_400));
   let rem = secs.rem_euclid(86_400);
   format!("{d:02}/{m:02}/{y} {:02}:{:02} UTC", rem / 3600, rem % 3600 / 60)
}

fn iso_ms(text: &str) -> Option<u64> {
   let y: i64 = text.get(0..4)?.parse().ok()?;
   let mo: i64 = text.get(5..7)?.parse().ok()?;
   let d: i64 = text.get(8..10)?.parse().ok()?;
   let h: i64 = text.get(11..13)?.parse().ok()?;
   let mi: i64 = text.get(14..16)?.parse().ok()?;
   let s: i64 = text.get(17..19)?.parse().ok()?;
   let shift = (14 - mo) / 12;
   let years = y + 4800 - shift;
   let months = mo + 12 * shift - 3;
   let days = d + (153 * months + 2) / 5 + 365 * years + years / 4 - years / 100 + years / 400
      - 32045
      - 2_440_588;
   u64::try_from((days * 86_400 + h * 3600 + mi * 60 + s) * 1000).ok()
}

fn snowflake_ms(id: u64) -> u64 {
   (id >> 22) + 1_420_070_400_000
}

fn feature_name(feature: &str) -> String {
   feature
      .split('_')
      .map(|word| {
         let lower = word.to_lowercase();
         let mut chars = lower.chars();
         match chars.next() {
            Some(c) => c.to_uppercase().collect::<String>() + chars.as_str(),
            None => String::new(),
         }
      })
      .collect::<Vec<_>>()
      .join(" ")
}

fn parse_roles(guild: &Value) -> Vec<Role> {
   let mut roles: Vec<Role> = list_of(field(guild, "roles"))
      .iter()
      .filter_map(|item| {
         Some(Role {
            id:          item.get("id")?.unsigned()?,
            name:        text_of(item.get("name")).unwrap_or_default(),
            position:    item.get("position").and_then(|v| v.integer()).unwrap_or(0),
            permissions: big(item.get("permissions")),
            color:       item
               .get("color")
               .and_then(|v| v.unsigned())
               .filter(|c| *c != 0)
               .map(|c| c as u32),
         })
      })
      .collect();
   roles.sort_by_key(|role| std::cmp::Reverse(role.position));
   roles
}

// ---------------------------------------------------------------- loading

async fn load(guild_id: u64) -> Result<Data, String> {
   let cached = guild_cache(guild_id).await;
   let fetched = rest(format!("/guilds/{guild_id}?with_counts=true")).await;
   let guild = match (&fetched, &cached) {
      (Some(g), _) => g,
      (None, Some(g)) => g,
      _ => return Err("This server is not in Phoenix's cache yet. Open it once, then try again.".to_owned()),
   };
   // Roles come from the cache when it has them, it holds the same list.
   let mut roles = cached.as_ref().map(parse_roles).unwrap_or_default();
   if roles.is_empty() {
      roles = parse_roles(guild);
   }
   let name = text_of(field(guild, "name"))
      .or_else(|| cached.as_ref().and_then(|g| text_of(field(g, "name"))))
      .unwrap_or_else(|| "Server".to_owned());
   let owner = big(field(guild, "owner_id"))
      .max(cached.as_ref().map(|g| big(field(g, "owner_id"))).unwrap_or(0));
   let me = current_user().unwrap_or(0);

   // My member entry, for the date I joined: the cache, else Discord.
   let mut member = None;
   if let Ok(rows) = sql(
      "SELECT CAST(v AS TEXT) FROM members WHERE k = ? LIMIT 1".to_owned(),
      vec![format!("{}:{}", pad(guild_id), pad(me))],
   )
   .await
   {
      member = first(&rows, 0).and_then(|t| Value::parse(&t));
   }
   if member.is_none() {
      member = rest(format!("/users/@me/guilds/{guild_id}/member")).await;
   }
   // ---- info
   let mut info = Vec::new();
   let owner_label = if owner == 0 {
      "-".to_owned()
   } else {
      user_name(owner).await.unwrap_or_else(|| owner.to_string())
   };
   info.push(("Server Owner".to_owned(), owner_label));
   let owner_avatar = if owner == 0 { None } else { Some(user_avatar(owner).await) };
   let icon = text_of(field(guild, "icon"))
      .or_else(|| cached.as_ref().and_then(|g| text_of(field(g, "icon"))))
      .map(|hash| format!("https://cdn.discordapp.com/icons/{guild_id}/{hash}.png?size=128"));
   info.push(("Created At".to_owned(), date(snowflake_ms(guild_id))));
   let joined = member
      .as_ref()
      .and_then(|m| text_of(m.get("joined_at")))
      .or_else(|| cached.as_ref().and_then(|g| text_of(field(g, "joined_at"))))
      .and_then(|t| iso_ms(&t))
      .map(date)
      .unwrap_or_else(|| "-".to_owned());
   info.push(("Joined At".to_owned(), joined));
   let members = big(field(guild, "approximate_member_count"))
      .max(big(field(guild, "member_count")));
   let online = big(field(guild, "approximate_presence_count"));
   info.push((
      "Members".to_owned(),
      match (members, online) {
         (0, _) => "-".to_owned(),
         (m, 0) => m.to_string(),
         (m, o) => format!("{m} ({o} online)"),
      },
   ));
   let boosts = big(field(guild, "premium_subscription_count"));
   let tier = big(field(guild, "premium_tier"));
   info.push(("Server Boosts".to_owned(), format!("{boosts} (Level {tier})")));
   info.push((
      "Vanity Link".to_owned(),
      text_of(field(guild, "vanity_url_code"))
         .map(|c| format!("discord.gg/{c}"))
         .unwrap_or_else(|| "-".to_owned()),
   ));
   info.push((
      "Verification Level".to_owned(),
      match big(field(guild, "verification_level")) {
         0 => "None",
         1 => "Low",
         2 => "Medium",
         3 => "High",
         4 => "Highest",
         _ => "-",
      }
      .to_owned(),
   ));
   info.push((
      "Preferred Locale".to_owned(),
      text_of(field(guild, "preferred_locale")).unwrap_or_else(|| "-".to_owned()),
   ));
   info.push((
      "NSFW Level".to_owned(),
      match big(field(guild, "nsfw_level")) {
         1 => "Explicit",
         2 => "Safe",
         3 => "Age Restricted",
         _ => "Default",
      }
      .to_owned(),
   ));

   // ---- channels: their types from the cache, else from Discord
   let mut kinds: Vec<u64> = Vec::new();
   if let Ok(rows) = sql(
      "SELECT json_extract(CAST(v AS TEXT), '$.type') FROM channels WHERE k LIKE ?".to_owned(),
      vec![format!("{}:%", pad(guild_id))],
   )
   .await
   {
      kinds = rows
         .rows
         .iter()
         .filter_map(|row| cell_text(row.first())?.parse().ok())
         .collect();
   }
   if kinds.is_empty()
      && let Some(list) = rest(format!("/guilds/{guild_id}/channels")).await
   {
      kinds = list_of(Some(list)).iter().map(|c| big(c.get("type"))).collect();
   }
   // Threads (10 to 12) are not counted.
   kinds.retain(|kind| !matches!(kind, 10..=12));
   info.push((
      "Channels".to_owned(),
      kinds.iter().filter(|kind| **kind != 4).count().to_string(),
   ));
   info.push(("Categories".to_owned(), kinds.iter().filter(|kind| **kind == 4).count().to_string()));
   info.push(("Roles".to_owned(), roles.len().to_string()));
   let emojis = list_of(field(guild, "emojis")).len();
   let stickers = list_of(field(guild, "stickers")).len();
   if emojis > 0 || stickers > 0 {
      info.push(("Emojis / Stickers".to_owned(), format!("{emojis} / {stickers}")));
   }
   info.push(("Server ID".to_owned(), guild_id.to_string()));
   let features: Vec<String> = list_of(field(guild, "features"))
      .iter()
      .filter_map(|f| f.text())
      .map(|f| feature_name(&f))
      .collect();
   if let Some(description) = text_of(field(guild, "description")) {
      info.push(("Description".to_owned(), description));
   }
   if !features.is_empty() {
      info.push(("Features".to_owned(), features.join(", ")));
   }

   let members_line = info
      .iter()
      .find(|(l, _)| l == "Members")
      .map(|(_, v)| format!("{v} members"))
      .unwrap_or_default();
   Ok(Data {
      name,
      icon,
      members: members_line,
      owner_avatar,
      info,
      selected: roles.first().map(|r| r.id).unwrap_or(guild_id),
      roles,
      guild_id,
   })
}

// ---------------------------------------------------------------- UI

#[derive(Clone, Copy, PartialEq, Eq)]
enum Tab {
   Info,
   Roles,
}

struct Open {
   _dialog: Mounted,
   tabs:    [Node; 2],
   content: Node,
   shown:   Vec<Node>,
   tab:     Tab,
   data:    Data,
}

thread_local! {
   static ACTION: RefCell<Option<Action>> = const { RefCell::new(None) };
   static OPEN: RefCell<Option<Open>> = const { RefCell::new(None) };
}

fn stack(gap: Space, align: Align, wrap: bool) -> Stack {
   Stack { gap, align, wrap }
}

fn node(tag: u32, component: Component) -> Option<Node> {
   match Node::create(tag, &component) {
      Ok(node) => Some(node),
      Err(err) => {
         write(Level::Warn, &format!("server-info: {}", err.name()));
         None
      },
   }
}

fn text(value: &str, style: TextStyle, color: Option<u32>) -> Option<Node> {
   node(0, Component::Text(Text {
      value: value.to_owned(),
      style,
      color,
   }))
}

fn image(url: &str, size: u32) -> Option<Node> {
   node(0, Component::Image(Image {
      url:    url.to_owned(),
      width:  size,
      height: size,
   }))
}

fn tab_button(tag: Hook, label: &str, active: bool) -> Component {
   let _ = tag;
   Component::Button(Button {
      label: label.to_owned(),
      icon: None,
      style: ButtonStyle::Pill,
      active,
      disabled: false,
   })
}

const TABS: [(Hook, &str, Tab); 2] = [
   (Hook::TabInfo, "Server Info", Tab::Info),
   (Hook::TabRoles, "Roles & Permissions", Tab::Roles),
];

/// Builds the nodes of `tab`, to go in the content column.
fn build(tab: Tab, data: &Data) -> Vec<Node> {
   let mut out = Vec::new();
   match tab {
      Tab::Info => {
         if let Some(grid) = node(0, Component::Scroll(Scroll {
            max_height: None,
            columns:    3,
         })) {
            for (label, value) in data.info.iter().filter(|(l, _)| l != "Features" && l != "Description") {
               if let Some(cell) = node(0, Component::Column(stack(Space::Xs, Align::Start, false))) {
                  if let Some(t) = text(label, TextStyle::Label, None) {
                     cell.insert(&t, None);
                  }
                  let avatar = if label == "Server Owner" { data.owner_avatar.as_deref() } else { None };
                  if let Some(url) = avatar
                     && let Some(line) = node(0, Component::Row(stack(Space::Sm, Align::Center, false)))
                  {
                     if let Some(img) = image(url, 20) {
                        line.insert(&img, None);
                     }
                     if let Some(t) = text(value, TextStyle::Body, None) {
                        line.insert(&t, None);
                     }
                     cell.insert(&line, None);
                  } else if let Some(t) = text(value, TextStyle::Body, None) {
                     cell.insert(&t, None);
                  }
                  grid.insert(&cell, None);
               }
            }
            out.push(grid);
         }
         for (label, value) in data.info.iter().filter(|(l, _)| l == "Description" || l == "Features") {
            out.extend(text(label, TextStyle::Label, None));
            out.extend(text(value, TextStyle::Muted, None));
         }
      },
      Tab::Roles => {
         let current = data
            .roles
            .iter()
            .find(|r| r.id == data.selected)
            .map(|r| role_label(r, data.guild_id))
            .unwrap_or_else(|| "@everyone".to_owned());
         if let Some(pick) = node(u32::from(Hook::RoleSelect), Component::Button(Button {
            label:    format!("{current}  ▾  (pick a role)"),
            icon:     None,
            style:    ButtonStyle::Secondary,
            active:   false,
            disabled: data.roles.is_empty(),
         })) {
            out.push(pick);
         }
         let Some(role) = data.roles.iter().find(|r| r.id == data.selected) else {
            out.extend(text("This server's roles are not in Phoenix's cache yet.", TextStyle::Muted, None));
            return out;
         };
         let admin = role.permissions & (1 << ADMINISTRATOR) != 0;
         let mut head = format!("{} permissions", known_count(role.permissions));
         if admin {
            head = "Administrator: this role has every permission".to_owned();
         }
         out.extend(text(&head, TextStyle::Muted, role.color));
         for (group, perms) in GROUPS {
            out.extend(text(group, TextStyle::Label, None));
            for (bit, name) in perms {
               let on = admin || role.permissions & (1 << bit) != 0;
               out.extend(text(
                  &format!("{}  {name}", if on { "✓" } else { "✕" }),
                  TextStyle::Body,
                  Some(if on { GREEN } else { RED }),
               ));
            }
         }
      },
   }
   out
}

fn role_label(role: &Role, guild_id: u64) -> String {
   if role.id == guild_id { "@everyone".to_owned() } else { role.name.clone() }
}

fn known_count(value: u64) -> usize {
   GROUPS
      .iter()
      .flat_map(|(_, p)| p.iter())
      .filter(|(bit, _)| value & (1 << bit) != 0)
      .count()
}

fn show(open: &mut Open, tab: Tab) {
   for old in open.shown.drain(..) {
      open.content.remove(&old);
   }
   for node in build(tab, &open.data) {
      open.content.insert(&node, None);
      open.shown.push(node);
   }
   for (i, (hook, label, t)) in TABS.iter().enumerate() {
      let _ = open.tabs[i].update(&tab_button(*hook, label, *t == tab));
   }
   open.tab = tab;
}

fn copy_text(data: &Data) -> String {
   let mut out = format!("{}\n", data.name);
   for (label, value) in &data.info {
      out.push_str(&format!("{label}: {value}\n"));
   }
   out
}

fn open_for(data: Data) -> Result<(), String> {
   let root = node(u32::from(Hook::Dialog), Component::Column(stack(Space::Md, Align::Stretch, false)))
      .ok_or("root")?;
   // Header: the server's icon, name and member count
   if let Some(head) = node(0, Component::Row(stack(Space::Md, Align::Center, false))) {
      if let Some(url) = &data.icon
         && let Some(img) = image(url, 56)
      {
         head.insert(&img, None);
      }
      if let Some(lines) = node(0, Component::Column(stack(Space::Xs, Align::Start, false))) {
         if let Some(t) = text(&data.name, TextStyle::Heading, None) {
            lines.insert(&t, None);
         }
         if !data.members.is_empty()
            && let Some(t) = text(&data.members, TextStyle::Muted, None)
         {
            lines.insert(&t, None);
         }
         head.insert(&lines, None);
      }
      root.insert(&head, None);
   }
   let bar = node(0, Component::Row(stack(Space::Sm, Align::Center, true))).ok_or("bar")?;
   let tabs = TABS.map(|(hook, label, tab)| {
      Node::create(u32::from(hook), &tab_button(hook, label, tab == Tab::Info))
         .expect("tab button")
   });
   for t in &tabs {
      bar.insert(t, None);
   }
   if let Some(copy) = node(u32::from(Hook::Copy), Component::Button(Button {
      label:    "Copy".to_owned(),
      icon:     None,
      style:    ButtonStyle::Ghost,
      active:   false,
      disabled: false,
   })) {
      bar.insert(&copy, None);
   }
   root.insert(&bar, None);
   if let Some(divider) = node(0, Component::Divider) {
      root.insert(&divider, None);
   }
   let scroll = node(0, Component::Scroll(Scroll {
      max_height: Some(560),
      columns:    1,
   }))
   .ok_or("scroll")?;
   let content = node(0, Component::Column(stack(Space::Sm, Align::Stretch, false))).ok_or("content")?;
   scroll.insert(&content, None);
   root.insert(&scroll, None);
   let dialog = open_page(&data.name, &root).map_err(|err| err.name().to_owned())?;
   let mut open = Open {
      _dialog: dialog,
      tabs,
      content,
      shown: Vec::new(),
      tab: Tab::Info,
      data,
   };
   show(&mut open, Tab::Info);
   OPEN.set(Some(open));
   Ok(())
}

// ---------------------------------------------------------------- plugin

struct ServerInfo;

#[sunbird_sdk::plugin(
   grants: [gateway, discord_read],
   tags: Hook,
   description: "Right click a server: its details and every role's permissions",
   version: "1.2.0",
   author: "Mayu",
)]
impl Plugin for ServerInfo {
   async fn init() -> Result<(), String> {
      let action = add_menu_action(u32::from(Hook::Menu), MenuTarget::Guild, &MessageAction {
         row:         Choice {
            label:  "Server Info".to_owned(),
            icon:   Some(Icon::Mana("CircleInformation".to_owned())),
            danger: false,
         },
         priority:    0,
         conditional: false,
         children:    vec![],
      })
      .map_err(|err| err.name())?;
      ACTION.set(Some(action));
      Ok(())
   }

   async fn menu_action(_tag: Hook, _child: Option<u32>, _target: MenuTarget, id: u64) {
      OPEN.set(None);
      match load(id).await {
         Ok(data) => {
            if let Err(err) = open_for(data) {
               write(Level::Warn, &format!("server-info: open failed: {err}"));
               toast("Server Info couldn't open its window");
            }
         },
         Err(reason) => toast(&reason),
      }
   }

   async fn ui_event(tag: Hook, event: Event, _place: Place) {
      match (tag, event) {
         (Hook::Dialog, Event::Dismissed) => OPEN.set(None),
         (Hook::TabInfo | Hook::TabRoles, Event::Press) => {
            let tab = match tag {
               Hook::TabInfo => Tab::Info,
               _ => Tab::Roles,
            };
            OPEN.with_borrow_mut(|open| {
               if let Some(open) = open.as_mut() {
                  show(open, tab);
               }
            });
         },
         (Hook::RoleSelect, Event::Press) => {
            let (ids, labels): (Vec<u64>, Vec<String>) = OPEN.with_borrow(|open| {
               open
                  .as_ref()
                  .map(|open| {
                     open
                        .data
                        .roles
                        .iter()
                        .map(|r| (r.id, role_label(r, open.data.guild_id)))
                        .unzip()
                  })
                  .unwrap_or_default()
            });
            if ids.is_empty() {
               return;
            }
            let options = labels
               .into_iter()
               .map(|label| Choice { label, icon: None, danger: false })
               .collect();
            if let Some(index) = choose(Some("Roles".to_owned()), None, options).await
               && let Some(id) = ids.get(index as usize)
            {
               OPEN.with_borrow_mut(|open| {
                  if let Some(open) = open.as_mut() {
                     open.data.selected = *id;
                     show(open, Tab::Roles);
                  }
               });
            }
         },
         (Hook::Copy, Event::Press) => {
            OPEN.with_borrow(|open| {
               if let Some(open) = open.as_ref() {
                  copy(&copy_text(&open.data));
                  toast("Copied");
               }
            });
         },
         _ => {},
      }
   }
}
