//! Server Roles: right click a server (on a phone, hold a message in it) to see
//! every role, what it allows and who has it, plus the roles that hold risky
//! permissions.

use std::cell::RefCell;

use exports::sunbird::plugin::ui_handler::Event;
use sunbird::plugin::{
   discord,
   entities::Message,
   host::running_on,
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
      Platform,
   },
   ui::{
      Action,
      Align,
      Badge,
      Button,
      ButtonStyle,
      Choice,
      Component,
      Dialog,
      DialogSize,
      Image,
      MenuTarget,
      MessageAction,
      Mounted,
      Node,
      Scroll,
      Select,
      SelectEntry,
      Space,
      Stack,
      Text,
      TextStyle,
      add_menu_action,
      add_message_action,
      copy,
      open_dialog,
      open_url,
      toast,
   },
};

// ---------------------------------------------------------------- tags

const MENU: u32 = 1;
const DIALOG: u32 = 2;
const MAIN_TABS: u32 = 3;
const ROLE_TABS: u32 = 4;
const COPY: u32 = 5;
/// Back to the role list, on a phone.
const BACK: u32 = 6;
/// Role buttons in the left pane: ROLE + index.
const ROLE: u32 = 1 << 16;
/// Member rows: MEMBER + index.
const MEMBER: u32 = 1 << 20;

/// How many member rows a role shows at most.
const MAX_ROWS: usize = 200;

// ---------------------------------------------------------------- permissions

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

/// Permissions that let a role hurt the server, most dangerous first.
const RISKY: [(u32, &str); 11] = [
   (3, "Administrator"),
   (5, "Manage Server"),
   (28, "Manage Roles"),
   (4, "Manage Channels"),
   (29, "Manage Webhooks"),
   (2, "Ban Members"),
   (1, "Kick Members"),
   (40, "Timeout Members"),
   (13, "Manage Messages"),
   (27, "Manage Nicknames"),
   (17, "Mention @everyone"),
];

const GREEN: u32 = 0x7fd9a8;
const RED: u32 = 0xf07a9a;
const GREY: u32 = 0x99aab5;

// ---------------------------------------------------------------- data

struct Role {
   id:          u64,
   name:        String,
   position:    i64,
   permissions: u64,
   color:       Option<u32>,
   hoist:       bool,
   mentionable: bool,
   managed:     bool,
}

struct Member {
   id:     u64,
   name:   String,
   avatar: String,
   roles:  Vec<u64>,
}

struct Data {
   guild:   u64,
   name:    String,
   roles:   Vec<Role>,
   members: Vec<Member>,
}

impl Data {
   fn admin(&self, role: &Role) -> bool {
      role.permissions & (1 << ADMINISTRATOR) != 0
   }

   fn holders(&self, role: &Role) -> Vec<&Member> {
      if role.id == self.guild {
         return self.members.iter().collect();
      }
      self.members.iter().filter(|m| m.roles.contains(&role.id)).collect()
   }

   fn label(&self, role: &Role) -> String {
      if role.id == self.guild {
         "@everyone".to_owned()
      } else {
         role.name.clone()
      }
   }
}

// ---------------------------------------------------------------- helpers

fn pad(id: u64) -> String {
   format!("{id:020}")
}

fn cell_text(cell: Option<&Cell>) -> Option<String> {
   match cell? {
      Cell::Text(text) => Some(text.clone()),
      Cell::Blob(bytes) => String::from_utf8(bytes.clone()).ok(),
      Cell::Integer(value) => Some(value.to_string()),
      Cell::Real(value) => Some(value.to_string()),
      Cell::Null => None,
   }
}

fn first(rows: &Rows) -> Option<String> {
   cell_text(rows.rows.first()?.first())
}

fn big(value: Option<Value>) -> u64 {
   value.and_then(|v| v.unsigned()).unwrap_or(0)
}

fn text_of(value: Option<Value>) -> Option<String> {
   value.and_then(|v| v.text()).filter(|t| !t.is_empty())
}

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
            hoist:       item.get("hoist").and_then(|v| v.boolean()).unwrap_or(false),
            mentionable: item.get("mentionable").and_then(|v| v.boolean()).unwrap_or(false),
            managed:     item.get("managed").and_then(|v| v.boolean()).unwrap_or(false),
         })
      })
      .collect();
   roles.sort_by_key(|role| std::cmp::Reverse(role.position));
   roles
}

async fn load(guild: u64) -> Result<Data, String> {
   let mut value = None;
   if let Ok(rows) = sql(
      "SELECT CAST(v AS TEXT) FROM guilds WHERE k = ? LIMIT 1".to_owned(),
      vec![pad(guild)],
   )
   .await
   {
      value = first(&rows).and_then(|t| Value::parse(&t));
   }
   if value.as_ref().is_none_or(|v| parse_roles(v).is_empty())
      && let Ok(response) = discord::get(format!("/guilds/{guild}")).await
      && response.status == 200
   {
      value = Value::parse(&response.body).or(value);
   }
   let value = value.ok_or("This server is not in Phoenix's cache yet. Open it once, then try again.")?;
   let roles = parse_roles(&value);
   if roles.is_empty() {
      return Err("Couldn't read this server's roles.".to_owned());
   }
   let name = text_of(field(&value, "name")).unwrap_or_else(|| "Server".to_owned());

   // Every member Phoenix has loaded for this server, with their name and avatar.
   let mut members = Vec::new();
   if let Ok(rows) = sql(
      "SELECT substr(m.k, 22), json_extract(CAST(m.v AS TEXT), '$.roles'), \
       COALESCE(NULLIF(json_extract(CAST(m.v AS TEXT), '$.nick'), ''), \
       NULLIF(json_extract(CAST(u.v AS TEXT), '$.global_name'), ''), \
       json_extract(CAST(u.v AS TEXT), '$.username')), json_extract(CAST(u.v AS TEXT), '$.avatar') \
       FROM members m LEFT JOIN users u ON u.k = substr(m.k, 22) WHERE m.k LIKE ?"
         .to_owned(),
      vec![format!("{}:%", pad(guild))],
   )
   .await
   {
      for row in &rows.rows {
         let Some(id) = cell_text(row.first()).and_then(|k| k.trim_start_matches('0').parse::<u64>().ok())
         else {
            continue;
         };
         let roles = cell_text(row.get(1))
            .and_then(|t| Value::parse(&t))
            .map(|v| list_of(Some(v)).iter().filter_map(|r| r.unsigned()).collect())
            .unwrap_or_default();
         let name = cell_text(row.get(2)).filter(|n| !n.is_empty()).unwrap_or_else(|| id.to_string());
         let avatar = match cell_text(row.get(3)).filter(|h| !h.is_empty()) {
            Some(hash) => format!("https://cdn.discordapp.com/avatars/{id}/{hash}.png?size=64"),
            None => format!("https://cdn.discordapp.com/embed/avatars/{}.png", (id >> 22) % 6),
         };
         members.push(Member { id, name, avatar, roles });
      }
   }
   members.sort_by_key(|m| m.name.to_lowercase());
   Ok(Data {
      guild,
      name,
      roles,
      members,
   })
}

// ---------------------------------------------------------------- UI helpers

fn stack(gap: Space, align: Align) -> Stack {
   Stack {
      gap,
      align,
      wrap: false,
   }
}

fn node(component: Component) -> Option<Node> {
   match Node::create(0, &component) {
      Ok(node) => Some(node),
      Err(err) => {
         write(Level::Warn, &format!("server-roles: {}", err.name()));
         None
      },
   }
}

fn text(value: &str, style: TextStyle, color: Option<u32>) -> Option<Node> {
   node(Component::Text(Text {
      value: value.to_owned(),
      style,
      color,
   }))
}

fn column(gap: Space) -> Option<Node> {
   node(Component::Column(stack(gap, Align::Stretch)))
}

fn row(gap: Space) -> Option<Node> {
   node(Component::Row(stack(gap, Align::Center)))
}

fn badge(label: &str, color: Option<u32>) -> Option<Node> {
   Node::create_badge(0, &Badge {
      text: label.to_owned(),
      color,
   })
   .ok()
}

fn ghost(tag: u32, label: &str, active: bool) -> Option<Node> {
   Node::create(tag, &Component::Button(Button {
      label: label.to_owned(),
      icon: None,
      style: ButtonStyle::Ghost,
      active,
      disabled: false,
   }))
   .ok()
}

fn tabs(tag: u32, entries: &[(&str, String)], selected: &str) -> Option<Node> {
   Node::create_tabs(tag, &Select {
      entries:  entries
         .iter()
         .map(|(value, label)| SelectEntry {
            value: (*value).to_owned(),
            label: label.clone(),
         })
         .collect(),
      selected: Some(selected.to_owned()),
   })
   .ok()
}

fn member_row(index: usize, member: &Member) -> Option<Node> {
   let button = ghost(MEMBER + index as u32, &member.name, false)?;
   let line = row(Space::Md)?;
   if let Some(img) = node(Component::Image(Image {
      url:    member.avatar.clone(),
      width:  32,
      height: 32,
   })) {
      line.insert(&img, None);
   }
   if let Some(t) = text(&member.name, TextStyle::Body, None) {
      line.insert(&t, None);
   }
   button.insert(&line, None);
   Some(button)
}

// ---------------------------------------------------------------- views

#[derive(Clone, Copy, PartialEq, Eq)]
enum Main {
   Roles,
   Risky,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Detail {
   Permissions,
   Members,
}

struct Page {
   _mounted: Mounted,
   root:     Node,
   body:     Node,
   main:     Main,
   detail:   Detail,
   selected: usize,
   /// On a phone the role list and a role's details take turns: whether a
   /// role is open.
   opened:   bool,
   /// The members listed on the right, for clicks on their rows.
   shown:    Vec<u64>,
   data:     Data,
}

thread_local! {
   static ACTION: RefCell<Option<Action>> = const { RefCell::new(None) };
   static PAGE: RefCell<Option<Page>> = const { RefCell::new(None) };
}

fn role_button(index: usize, data: &Data, role: &Role, active: bool) -> Option<Node> {
   let count = data.holders(role).len();
   let button = ghost(ROLE + index as u32, &data.label(role), active)?;
   let line = row(Space::Sm)?;
   if let Some(dot) = badge("", Some(role.color.unwrap_or(GREY))) {
      line.insert(&dot, None);
   }
   if let Some(t) = text(&data.label(role), TextStyle::Body, role.color) {
      line.insert(&t, None);
   }
   if let Some(t) = text(&count.to_string(), TextStyle::Muted, None) {
      line.insert(&t, None);
   }
   button.insert(&line, None);
   Some(button)
}

fn role_detail(page: &mut Page) -> Option<Node> {
   let data = &page.data;
   let role = data.roles.get(page.selected)?;
   let holders = data.holders(role);
   let out = column(Space::Sm)?;

   let head = row(Space::Sm)?;
   if let Some(t) = text(&data.label(role), TextStyle::Heading, role.color) {
      head.insert(&t, None);
   }
   if data.admin(role)
      && let Some(b) = badge("ADMIN", Some(RED))
   {
      head.insert(&b, None);
   }
   for (on, label) in [
      (role.hoist, "Shown separately"),
      (role.mentionable, "Mentionable"),
      (role.managed, "Bot / integration"),
   ] {
      if on && let Some(b) = badge(label, None) {
         head.insert(&b, None);
      }
   }
   out.insert(&head, None);
   if let Some(t) = text(
      &format!(
         "Role ID {} · {} loaded member{}",
         role.id,
         holders.len(),
         if holders.len() == 1 { "" } else { "s" }
      ),
      TextStyle::Muted,
      None,
   ) {
      out.insert(&t, None);
   }

   let detail_tabs = [
      ("permissions", "Permissions".to_owned()),
      ("members", format!("Members ({})", holders.len())),
   ];
   let picked = if page.detail == Detail::Members { "members" } else { "permissions" };
   if let Some(t) = tabs(ROLE_TABS, &detail_tabs, picked) {
      out.insert(&t, None);
   }

   page.shown.clear();
   match page.detail {
      Detail::Permissions => {
         let admin = data.admin(role);
         if admin && let Some(t) = text("Administrator: this role has every permission.", TextStyle::Muted, None) {
            out.insert(&t, None);
         }
         for (group, perms) in GROUPS {
            if let Some(t) = text(group, TextStyle::Label, None) {
               out.insert(&t, None);
            }
            for (bit, name) in perms {
               let on = admin || role.permissions & (1 << bit) != 0;
               if let Some(t) = text(
                  &format!("{}  {name}", if on { "✓" } else { "✕" }),
                  TextStyle::Body,
                  Some(if on { GREEN } else { RED }),
               ) {
                  out.insert(&t, None);
               }
            }
         }
      },
      Detail::Members => {
         if holders.is_empty() {
            if let Some(t) = text(
               "Nobody with this role among the members Phoenix has loaded. Big servers only send \
                the members you've seen (online list, messages, voice).",
               TextStyle::Muted,
               None,
            ) {
               out.insert(&t, None);
            }
         }
         for (i, member) in holders.iter().take(MAX_ROWS).enumerate() {
            if let Some(r) = member_row(i, member) {
               out.insert(&r, None);
               page.shown.push(member.id);
            }
         }
         if holders.len() > MAX_ROWS
            && let Some(t) = text(&format!("…and {} more.", holders.len() - MAX_ROWS), TextStyle::Muted, None)
         {
            out.insert(&t, None);
         }
      },
   }
   Some(out)
}

fn phone() -> bool {
   matches!(running_on(), Platform::Android | Platform::Ios)
}

fn roles_view(page: &mut Page) -> Option<Node> {
   // Phones have no side-by-side panes: the list, and a role on its own.
   if phone() {
      let out = column(Space::Sm)?;
      if page.opened {
         if let Some(b) = ghost(BACK, "← All roles", false) {
            out.insert(&b, None);
         }
         if let Some(detail) = role_detail(page) {
            out.insert(&detail, None);
         }
      } else {
         page.shown.clear();
         for (i, role) in page.data.roles.iter().enumerate() {
            if let Some(b) = role_button(i, &page.data, role, false) {
               out.insert(&b, None);
            }
         }
      }
      return Some(out);
   }
   let panes = Node::create_panes(0, 260, 520).ok()?;
   let list = column(Space::None)?;
   for (i, role) in page.data.roles.iter().enumerate() {
      if let Some(b) = role_button(i, &page.data, role, i == page.selected) {
         list.insert(&b, None);
      }
   }
   panes.insert(&list, None);
   if let Some(detail) = role_detail(page) {
      panes.insert(&detail, None);
   }
   Some(panes)
}

fn risky_view(data: &Data) -> Option<Node> {
   let scroll = node(Component::Scroll(Scroll {
      max_height: Some(520),
      columns:    1,
   }))?;
   let out = column(Space::Md)?;
   if let Some(t) = text(
      "Roles that can change, delete or moderate things in this server. Administrator roles count \
       for every line.",
      TextStyle::Muted,
      None,
   ) {
      out.insert(&t, None);
   }
   for (bit, name) in RISKY {
      let holders: Vec<&Role> = data
         .roles
         .iter()
         .filter(|r| r.id != data.guild || r.permissions & (1 << bit) != 0)
         .filter(|r| data.admin(r) || r.permissions & (1 << bit) != 0)
         .collect();
      let block = column(Space::Xs)?;
      if let Some(t) = text(&format!("{name} ({})", holders.len()), TextStyle::Label, None) {
         block.insert(&t, None);
      }
      let line = node(Component::Row(Stack {
         gap:   Space::Xs,
         align: Align::Center,
         wrap:  true,
      }))?;
      if holders.is_empty() {
         if let Some(t) = text("No role", TextStyle::Muted, None) {
            line.insert(&t, None);
         }
      }
      for role in holders {
         if let Some(b) = badge(&data.label(role), role.color) {
            line.insert(&b, None);
         }
      }
      block.insert(&line, None);
      out.insert(&block, None);
   }
   scroll.insert(&out, None);
   Some(scroll)
}

fn redraw(page: &mut Page) {
   let body = match page.main {
      Main::Roles => roles_view(page),
      Main::Risky => risky_view(&page.data),
   };
   if let Some(body) = body {
      page.root.remove(&page.body);
      page.root.insert(&body, None);
      page.body = body;
   }
}

fn copy_text(data: &Data) -> String {
   let mut out = format!("{} roles\n", data.name);
   for role in &data.roles {
      let perms: Vec<&str> = GROUPS
         .iter()
         .flat_map(|(_, p)| p.iter())
         .filter(|(bit, _)| data.admin(role) || role.permissions & (1 << bit) != 0)
         .map(|(_, name)| *name)
         .collect();
      out.push_str(&format!(
         "\n{} ({} loaded members)\n  {}\n",
         data.label(role),
         data.holders(role).len(),
         if perms.is_empty() { "no permissions".to_owned() } else { perms.join(", ") }
      ));
   }
   out
}

fn open(data: Data) -> Result<(), String> {
   let root = Node::create(DIALOG, &Component::Column(stack(Space::Md, Align::Stretch)))
      .map_err(|e| e.name().to_owned())?;
   let head = row(Space::Md).ok_or("head")?;
   if let Ok(icon) = Node::create_server_icon(0, data.guild, 50) {
      head.insert(&icon, None);
   }
   let title = node(Component::Column(stack(Space::Xs, Align::Start))).ok_or("title")?;
   if let Some(t) = text(&data.name, TextStyle::Heading, None) {
      title.insert(&t, None);
   }
   let admins = data.roles.iter().filter(|r| data.admin(r)).count();
   if let Some(t) = text(
      &format!(
         "{} roles · {} admin role{} · {} members loaded",
         data.roles.len(),
         admins,
         if admins == 1 { "" } else { "s" },
         data.members.len()
      ),
      TextStyle::Muted,
      None,
   ) {
      title.insert(&t, None);
   }
   head.insert(&title, None);
   root.insert(&head, None);

   let bar = row(Space::Md).ok_or("bar")?;
   let risky = data
      .roles
      .iter()
      .filter(|r| RISKY.iter().any(|(bit, _)| r.permissions & (1 << bit) != 0))
      .count();
   if let Some(t) = tabs(
      MAIN_TABS,
      &[("roles", "Roles".to_owned()), ("risky", format!("Risky permissions ({risky})"))],
      "roles",
   ) {
      bar.insert(&t, None);
   }
   if let Ok(button) = Node::create(COPY, &Component::Button(Button {
      label:    "Copy".to_owned(),
      icon:     None,
      style:    ButtonStyle::Secondary,
      active:   false,
      disabled: false,
   })) {
      bar.insert(&button, None);
   }
   root.insert(&bar, None);

   let placeholder = column(Space::None).ok_or("body")?;
   root.insert(&placeholder, None);
   let mounted = open_dialog(
      &Dialog {
         title:    "Server Roles".to_owned(),
         subtitle: None,
         size:     DialogSize::Large,
      },
      &root,
      None,
   )
   .map_err(|e| e.name().to_owned())?;
   let mut page = Page {
      _mounted: mounted,
      root,
      body: placeholder,
      main: Main::Roles,
      detail: Detail::Permissions,
      selected: 0,
      opened: false,
      shown: Vec::new(),
      data,
   };
   redraw(&mut page);
   PAGE.set(Some(page));
   Ok(())
}

/// The server a message was sent in. Phones may hand over a message without
/// it, so it is looked up in Phoenix's cache: messages are kept as
/// `<channel>:<message>` and channels as `<server>:<channel>` (server zero
/// for DMs), all padded to 20 digits.
async fn guild_of(message: &Message) -> Option<u64> {
   if let Some(guild) = message.guild().filter(|&g| g != 0) {
      return Some(guild);
   }
   let mut channel = message.channel();
   if channel.is_none() {
      let id = message.id()?;
      let rows = sql(
         "SELECT k FROM messages WHERE k LIKE ? LIMIT 1".to_owned(),
         vec![format!("%:{}", pad(id))],
      )
      .await
      .ok()?;
      channel = first(&rows)?.split(':').next()?.parse().ok();
   }
   let rows = sql(
      "SELECT k FROM channels WHERE k LIKE ? LIMIT 1".to_owned(),
      vec![format!("%:{}", pad(channel?))],
   )
   .await
   .ok()?;
   let guild: u64 = first(&rows)?.split(':').next()?.parse().ok()?;
   (guild != 0).then_some(guild)
}

/// Loads a server's roles and opens the window (a page of its own on a phone).
async fn show(id: u64) {
   PAGE.set(None);
   match load(id).await {
      Ok(data) => {
         if let Err(err) = open(data) {
            write(Level::Warn, &format!("server-roles: open failed: {err}"));
            toast("Server Roles couldn't open its window");
         }
      },
      Err(reason) => toast(&reason),
   }
}

fn with_page(f: impl FnOnce(&mut Page)) {
   PAGE.with_borrow_mut(|page| {
      if let Some(page) = page.as_mut() {
         f(page);
      }
   });
}

// ---------------------------------------------------------------- plugin

struct ServerRoles;

#[sunbird_sdk::plugin(
   grants: [gateway, discord_read],
   description: "Right click a server (on a phone, hold a message in it): every role, its permissions and members, and the roles with risky permissions",
   version: "1.1.1",
   author: "Mayu",
)]
impl Plugin for ServerRoles {
   async fn init() -> Result<(), String> {
      let row = MessageAction {
         row:         Choice {
            label:  "Server Roles".to_owned(),
            icon:   Some(Icon::Mana("Shield".to_owned())),
            danger: false,
         },
         priority:    0,
         conditional: false,
         children:    vec![],
      };
      // Phones have no right click menu on servers: there the row goes in the
      // long-press menu of messages sent in a server.
      let action = if phone() {
         // Desktop's Mana icon names mean nothing to the phone menu.
         add_message_action(MENU, &MessageAction {
            row: Choice { icon: None, ..row.row },
            ..row
         })
      } else {
         add_menu_action(MENU, MenuTarget::Guild, &row)
      }
      .map_err(|err| err.name())?;
      ACTION.set(Some(action));
      Ok(())
   }

   async fn menu_action(_tag: u32, _child: Option<u32>, _target: MenuTarget, id: u64) {
      show(id).await;
   }

   async fn message_action(_tag: u32, _child: Option<u32>, message: &Message) {
      match guild_of(message).await {
         Some(id) => show(id).await,
         None => toast("Hold a message in a server to see its roles"),
      }
   }

   async fn ui_event(tag: u32, event: Event, _place: Place) {
      match (tag, event) {
         (DIALOG, Event::Dismissed) => PAGE.set(None),
         (MAIN_TABS, Event::Input(value)) => with_page(|page| {
            page.main = if value == "risky" { Main::Risky } else { Main::Roles };
            redraw(page);
         }),
         (BACK, Event::Press) => with_page(|page| {
            page.opened = false;
            redraw(page);
         }),
         (ROLE_TABS, Event::Input(value)) => with_page(|page| {
            page.detail = if value == "members" { Detail::Members } else { Detail::Permissions };
            redraw(page);
         }),
         (COPY, Event::Press) => {
            PAGE.with_borrow(|page| {
               if let Some(page) = page.as_ref() {
                  copy(&copy_text(&page.data));
                  toast("Copied");
               }
            });
         },
         (tag, Event::Press) if (MEMBER..MEMBER + MAX_ROWS as u32).contains(&tag) => {
            let id = PAGE.with_borrow(|page| page.as_ref()?.shown.get((tag - MEMBER) as usize).copied());
            if let Some(id) = id {
               let _ = open_url(&format!("discord://-/users/{id}"));
            }
         },
         (tag, Event::Press) if (ROLE..MEMBER).contains(&tag) => with_page(|page| {
            let index = (tag - ROLE) as usize;
            if index < page.data.roles.len() {
               page.selected = index;
               page.opened = true;
               redraw(page);
            }
         }),
         _ => {},
      }
   }
}
