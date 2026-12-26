"""Writes dist/external.json: the plugin index Sunbird reads when someone adds
this repo (ImMayunnaise/majo-atelier) under Plugins > Repositories. Each entry
points at the file beside it in the release, with its SHA-256, so installed
plugins update from here.

python3 index.py DIST WASM_MANIFESTS
  DIST            folder with the built .js and .wasm plugins
  WASM_MANIFESTS  plugin-pack's output, one JSON line per .wasm plugin
"""
import hashlib, json, pathlib, re, sys

dist = pathlib.Path(sys.argv[1])
manifests = {}
for line in pathlib.Path(sys.argv[2]).read_text().splitlines():
    line = line.strip()
    if line.startswith("{"):
        data = json.loads(line)
        manifests[data["name"]] = data["manifest"]

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

entries = []
for path in sorted(dist.glob("*.js")):
    head = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        m = re.match(r"//\s*@(\w[\w-]*)\s+(.*)", line)
        if m:
            head.setdefault(m.group(1), m.group(2).strip())
        elif line.strip() and not line.startswith("//"):
            break
    entry = {"name": path.stem, "version": head.get("version"), "description": head.get("description", ""),
             "format": "js", "sha256": sha(path)}
    if "platform" in head:
        targets = head["platform"].replace(",", " ").split()
        entry["platform"] = targets[0] if len(targets) == 1 else targets
    entries.append(entry)
for path in sorted(dist.glob("*.wasm")):
    manifest = manifests.get(path.stem, {})
    entry = {"name": path.stem, "version": manifest.get("version"), "description": manifest.get("description", ""),
             "format": "wasm", "sha256": sha(path)}
    if manifest.get("platform"):
        entry["platform"] = manifest["platform"]
    entries.append(entry)
entries = [{k: v for k, v in e.items() if v is not None} for e in entries]
(dist / "external.json").write_text(json.dumps(entries, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print(f"external.json: {len(entries)} plugins")
