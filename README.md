# Mayu's Sunbird plugins

Plugins for [Sunbird](https://sunbird.tools), the client mod for Discord Phoenix.
They need Sunbird 0.8.6 or newer.

| Plugin | What it does | Kind | Works on |
|---|---|---|---|
| [Server Roles](server-roles) | Every role of a server, its permissions and members, and the roles with risky permissions | `.wasm` | 🖥️ PC · 📱 Phone |
| [Timezones](timezones) | Give someone a timezone: their local time shows next to their name | `.js` | 🖥️ PC · 📱 Phone |
| [Text Moods](text-moods) | Talk in a mood: UwU, Shy, Neko, Tsundere, Yandere or Mommy, in French or English | `.js` | 🖥️ PC · 📱 Phone |
| [Elaina Sky](elaina-sky) | For the Elaina themes: Ashen Wanderer's accent follows the sky, Skyward's message effects follow the server you're in | `.js` | 🖥️ PC |

On a phone, the right click menus don't exist: Server Roles and Timezones are in the menu you get
by holding a message instead.

## Preview

**Server Roles**

![Server Roles](server-roles/screenshots/roles.png)

**Timezones**

![Timezones](timezones/screenshots/result.png)

**Text Moods**

![Text Moods](text-moods/screenshots/examples.png)

**Elaina Sky**

![Elaina Sky](elaina-sky/screenshots/settings.png)

## Install

**From a file:** download the plugin's `.wasm` or `.js` from [Releases](../../releases), then in
Discord open **Sunbird > Plugins**, press **+ File** and pick it.

**From a link** (`.js` plugins): press **+ URL** and paste the plugin's raw link, for example
`https://raw.githubusercontent.com/ImMayunnaise/mayu-sunbird-plugins/main/timezones/timezones.js`.

To update, install the new file the same way: it replaces the old one.

## Themes

| Theme | Works on |
|---|---|
| [Elaina - Skyward (phone)](themes/elaina-skyward-phone.theme.css): icy night blue, sky blue text and the pink of Elaina's ribbon | 📱 Phone |

Phones only take a theme's colors (no pictures or layout). To install one, in **Sunbird > Themes**
import its raw link:
`https://raw.githubusercontent.com/ImMayunnaise/mayu-sunbird-plugins/main/themes/elaina-skyward-phone.theme.css`

<p>
<img src="themes/screenshots/phone-chat.jpg" width="240" alt="A chat with the phone theme">
<img src="themes/screenshots/phone-channels.jpg" width="240" alt="The channel list with the phone theme">
<img src="themes/screenshots/phone-members.jpg" width="240" alt="The member list with the phone theme">
</p>

Plugins installed from a file show as unverified: that's normal. The source of each one is in its
folder, so you can read exactly what it does.

## Build

The `.js` plugins need no build. The `.wasm` ones need the Rust toolchain in
`rust-toolchain.toml`, binaryen's `wasm-opt`, and `plugin-pack` from the Sunbird commit pinned in
`Cargo.toml`:

```sh
cargo install --locked --git https://github.com/sunbird-tools/sunbird --rev 9db86e4db7684ae6e87b6b57312d87974348c622 plugin-pack
plugin-pack server-roles/ --out dist
```

Publishing a release on GitHub builds the `.wasm` plugins and attaches them, with the `.js` ones,
to it (see `.github/workflows/release.yml`).

## License

MIT
