# Mayu's Sunbird plugins

Plugins for [Sunbird](https://sunbird.tools), the client mod for Discord Phoenix.

| Plugin | What it does |
|---|---|
| [Server Info](server-info) | Right click a server: its details and every role's permissions |

## Preview

**Server Info**

![Server Info](server-info/screenshots/server-info.png)

## Install

1. Download the plugin's `.wasm` from [Releases](../../releases).
2. In Discord, open **Sunbird > Plugins > Install from file** and pick the file.
3. Turn the plugin on.

To update, install the new `.wasm` the same way: it replaces the old one.

Plugins installed from a file show as unverified: that's normal. The source of
each one is in its folder, so you can read exactly what it does, or build it
yourself (below).

## Build

Needs the Rust toolchain in `rust-toolchain.toml`, binaryen's `wasm-opt`, and
`plugin-pack` from the Sunbird commit pinned in `Cargo.toml`:

```sh
cargo install --locked --git https://github.com/sunbird-tools/sunbird --rev ad03d8db1b5c075e0254d4c4a801d752c4f7d028 plugin-pack
plugin-pack */ --out dist
```

Each plugin ends up as `dist/<name>.wasm`.

Publishing a release on GitHub builds every plugin and attaches the `.wasm`
files to it (see `.github/workflows/release.yml`).

## License

MIT
