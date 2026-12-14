"""Prepare *offline* copies of the actual OBS/Streamer.bot files for Lot 7.

No installation, secrets, network calls, or changes to the active scenes/actions.
Output lives under ignored .next; re-run before installation if necessary.
"""
import base64
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HOME = Path.home()
OBS = HOME / "Desktop/UPMANDEX-OBS"
CHAT = HOME / "Documents/UPMANDEX-Chat"
ACTION_FILE = HOME / "Desktop/Streamer.bot-x64-1.0.4/data/actions.json"
OUT = ROOT / ".next/lot7-integrations"
OLD = "https://upmandex-git-anniversary-upreal-s-projects.vercel.app"
NEW = "https://upmandex.com"


def replace_once(text, old, new):
    if text.count(old) != 1:
        raise ValueError("Unexpected source structure; review the affected file manually")
    return text.replace(old, new, 1)


def save(name, text):
    path = OUT / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    print(name)


def action(name):
    matches = [a for a in actions if a["name"] == name]
    if len(matches) != 1:
        raise ValueError("Action missing or ambiguous")
    subs = [a for a in matches[0]["subActions"] if a.get("byteCode")]
    if len(subs) != 1:
        raise ValueError("Execute Code missing or ambiguous")
    return base64.b64decode(subs[0]["byteCode"]).decode("utf-8")


def guard_code(src):
    # Only known integration code with external credential lookup is staged.
    # Do not print the code or its contents. Never include the action database.
    if re.search(r'(?i)\b(?:apiSecret|bearer|token|secret)\s*=\s*"[^"]+"', src):
        raise ValueError("Possible literal credential; stopped staging")
    return src


actions = json.loads(ACTION_FILE.read_text(encoding="utf-8-sig"))["actions"]
for name, target in [("First", "First.cs"), ("check in", "check-in.cs")]:
    src = guard_code(action(name))
    src = replace_once(src, OLD + "/api/twitch-achievement-events", NEW + "/api/twitch-achievement-events")
    save("streamerbot/" + target, src)

src = guard_code(action("UPMANDEX - TTS"))
old_cs = r'^/api/submission-media/[a-z0-9]+[?]stream=1$'
new_cs = r'^/api/(?:submission-media/[a-z0-9]+|upman-art/revision-[a-f0-9]{64})[?]stream=1$'
save("streamerbot/tts.cs", replace_once(src, old_cs, new_cs))

src = guard_code(action("drop"))
src = replace_once(src, OLD, NEW)
start = src.index("    private bool IsAllowedImage(string value)")
end = src.index("    private bool TryGetObjectProperty(", start)
src = src[:start] + '''    private bool IsAllowedImage(string value)
    {
        if (string.IsNullOrWhiteSpace(value)) return false;
        Uri url;
        if (!Uri.TryCreate(new Uri(SITE_URL), value.Trim(), out url) ||
            url.Scheme != Uri.UriSchemeHttps || !url.IsDefaultPort ||
            !string.IsNullOrEmpty(url.UserInfo) || !string.IsNullOrEmpty(url.Fragment)) return false;
        bool sprite = Regex.IsMatch(url.AbsolutePath, @"^/upmans/[a-z0-9_-]+[.]png$", RegexOptions.IgnoreCase);
        bool streamed = Regex.IsMatch(url.AbsolutePath, @"^/api/(?:submission-media/[a-z0-9]+|upman-art/revision-[a-f0-9]{64})$", RegexOptions.IgnoreCase);
        if (url.Host.Equals("upmandex.com", StringComparison.OrdinalIgnoreCase))
            return (sprite && url.Query == "") || (streamed && url.Query == "?stream=1");
        return url.Host.Equals("e4pburhj5wrv8agh.public.blob.vercel-storage.com", StringComparison.OrdinalIgnoreCase)
            && url.Query == "" && (sprite || Regex.IsMatch(url.AbsolutePath,@"^/upman-submissions/[a-z0-9]+/[a-z0-9-]+[.]png$",RegexOptions.IgnoreCase));
    }

''' + src[end:]
save("streamerbot/drop.cs", src)

src = guard_code(action("UPMANDEX - Chat Identity"))
src = replace_once(src, '["accent"] = profile["accent"]?.DeepClone(),',
    '["accent"] = profile["accent"]?.DeepClone(),\n'
    '            ["chatCrop"] = profile["chatCrop"]?.DeepClone(),\n'
    '            ["questGlow"] = profile["questGlow"]?.DeepClone(),')
save("streamerbot/chat-identity.cs", src)

old_js = r'^\/api\/submission-media\/[a-z0-9]+$'
new_js = r'^\/api\/(?:submission-media\/[a-z0-9]+|upman-art\/revision-[a-f0-9]{64})$'

crop_js = '''      const crop = profile?.chatCrop;
      const validCrop = crop && Number.isInteger(crop.size) && crop.size >= 80 && crop.size <= 120 &&
        Number.isInteger(crop.zoom) && crop.zoom >= 100 && crop.zoom <= 200 &&
        Number.isInteger(crop.x) && crop.x >= 0 && crop.x <= 100 &&
        Number.isInteger(crop.y) && crop.y >= 0 && crop.y <= 100;
      if (validCrop && (crop.zoom !== 100 || crop.x !== 50 || crop.y !== 50) && backgroundResult?.accepted && profile?.background?.kind === "custom") {
        bubble.style.setProperty("--cloud-size", crop.zoom + "%");
        bubble.style.setProperty("--cloud-position", crop.x + "% " + crop.y + "%");
      }
      if (image) {
        image.style.transformOrigin = "center bottom";
        image.style.transform = validCrop ? "scale(" + crop.size / 100 + ")" : "";
      }
'''
for name in ("upmandex-chat.html", "upmandex-gartic-chat.html", "upmandex-tts.html"):
    src = (CHAT / name).read_text(encoding="utf-8-sig")
    src = replace_once(src, old_js, new_js)
    if name != "upmandex-tts.html":
        src = replace_once(src, 'const key = profile?.accent?.styleKey || "default";',
            'if (typeof profile?.questGlow === "string" && /^#[a-f0-9]{6}$/i.test(profile.questGlow)) return profile.questGlow; const key = profile?.accent?.styleKey || "default";')
        marker = '      const imageUrl = getUpmanImage(profile);'
        src = replace_once(src, marker, crop_js + marker)
    save("chat/" + name, src)

src = (OBS / "shared/obs-sprites.js").read_text(encoding="utf-8-sig")
save("obs/shared/obs-sprites.js", replace_once(src, old_js, new_js))

src = (OBS / "scenes/brb.html").read_text(encoding="utf-8-sig")
save("obs/scenes/brb.html", replace_once(src, old_js, new_js))

src = (OBS / "overlays/upmandex-effects.js").read_text(encoding="utf-8-sig")
src = replace_once(src, r'^\/api\/submission-media\/[a-z0-9]+\?stream=1$',
    r'^\/api\/(?:submission-media\/[a-z0-9]+|upman-art\/revision-[a-f0-9]{64})\?stream=1$')
# Keep card design and timings; use the current public sprite rather than a stale local copy.
src = replace_once(src, 'if(local)return image(local[1],className);',
    'if(local && /^\\/upmans\\/[a-z0-9_-]+\\.png$/i.test(source))source="https://upmandex.com"+source;else if(local && !/^https:\\/\\//.test(source))return image(local[1],className);')
src = replace_once(src, 'applyCardBackground(el,card.background);',
    'applyCardBackground(el,card.background);var crop=card.crop,validCrop=crop&&Number.isInteger(crop.size)&&crop.size>=80&&crop.size<=120&&Number.isInteger(crop.zoom)&&crop.zoom>=100&&crop.zoom<=200&&Number.isInteger(crop.x)&&crop.x>=0&&crop.x<=100&&Number.isInteger(crop.y)&&crop.y>=0&&crop.y<=100;if(validCrop&&(crop.zoom!==100||crop.x!==50||crop.y!==50)&&card.background&&card.background.kind==="custom"){el.style.backgroundSize=crop.zoom+"%";el.style.backgroundPosition=crop.x+"% "+crop.y+"%";}if(typeof card.questGlow==="string"&&/^#[a-f0-9]{6}$/i.test(card.questGlow))el.style.borderColor=card.questGlow;')
src = replace_once(src, 'upmanImage.addEventListener("error",function(){this.remove();});',
    'if(validCrop){upmanImage.style.transformOrigin="center bottom";upmanImage.style.transform="scale("+crop.size/100+")";}upmanImage.addEventListener("error",function(){this.remove();});')
save("obs/overlays/upmandex-effects.js", src)
