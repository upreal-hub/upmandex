export const stageStyles = `
*{box-sizing:border-box}
html{background:#817b9d}
body{margin:0;display:grid;place-items:center;min-height:100vh;color:#fff8f0;font-family:"Arial Rounded MT Bold","Trebuchet MS",system-ui,sans-serif;font-weight:800}
main{position:relative;isolation:isolate;overflow:hidden;width:min(100vw,177.7778vh);aspect-ratio:16/9;container-type:size;background:radial-gradient(ellipse at 53% 34%,#9b90af 0%,transparent 48%),linear-gradient(155deg,#657d99 8%,#817b9d 57%,#a18b9f);font-size:1.23cqw}
h1,h2,p,ol{margin:0}
[hidden]{display:none!important}
.ambience{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:-1}
.cloud{position:absolute;width:16cqw;height:4cqw;border-radius:100px;background:linear-gradient(#bcb1cc,#8e87a7);box-shadow:0 .65cqw 1.5cqw #8580bf28;animation:drift 14s ease-in-out infinite alternate}
.cloud::before,.cloud::after{content:"";position:absolute;border-radius:50%;background:inherit}
.cloud::before{width:44%;height:170%;left:14%;bottom:0}.cloud::after{width:38%;height:130%;right:14%;bottom:0}
.cloud:nth-child(1){left:-4%;top:11%}.cloud:nth-child(2){right:-3%;top:10%;animation-duration:22s;animation-delay:-8s}.cloud:nth-child(3){left:36%;bottom:1%;animation-duration:27s}.cloud:nth-child(4){right:2%;bottom:4%;animation-duration:18s;animation-delay:-4s}
.spark{position:absolute;color:#f1d4a6;opacity:.35;font-size:1.7cqw;animation:twinkle 5s ease-in-out infinite alternate}
.spark:nth-of-type(1){left:18.8%;top:7%}.spark:nth-of-type(2){left:27%;top:4%;animation-delay:-4s}.spark:nth-of-type(3){right:17%;top:7%;animation-delay:-2s}.spark:nth-of-type(4){right:6%;top:68%;animation-delay:-3s}.spark:nth-of-type(5){left:2%;top:6%;animation-delay:-2s}
header{position:absolute;left:20.1042%;width:59.7917%;top:1.4%;height:11%;text-align:center;display:grid;place-content:center}
header p{font-size:.9cqw;letter-spacing:.18em;text-transform:uppercase;color:#ffe9c2}
h1{font-size:4.25cqw;line-height:.98;letter-spacing:-.07em;color:#fff4dc;text-shadow:0 .15cqw #bcb1cc,0 .36cqw #bba6e1;font-weight:1000}
h1 span{color:#ffe0ae}
#stage{position:absolute;inset:0;pointer-events:none}
.zone,#board,.player{border:.21cqw solid #a399b3;border-radius:2cqw;box-shadow:0 .30cqw #3d334734,0 .50cqw 1.2cqw #3d334738}
.zone{position:absolute;background:#67608466}
.zone h2{position:absolute;top:-1.15cqw;left:50%;transform:translateX(-50%);white-space:nowrap;padding:.38cqw 1.1cqw;border-radius:100px;background:#4c405d;box-shadow:0 .18cqw #b49bd2;color:#fff4dc;font-size:1.12cqw;letter-spacing:.1em;z-index:1}
#chat-zone{left:1.458333%;top:10.740741%;width:17.083333%;height:85.37037%;background:#625d7d70}
#host-zone{left:81.458333%;top:14.444444%;width:17.083333%;height:51.111111%;background:linear-gradient(#726d9160,#816a8777)}
#host-zone::before,#host-zone::after{content:"";position:absolute;bottom:0;width:48%;height:12%;background:#a19ab8b8;border-radius:50% 60% 0 0;pointer-events:none}
#host-zone::after{right:0}
.source-space{position:absolute;inset:1.1cqw .55cqw .55cqw;border-radius:1.25cqw;display:grid;place-content:center;text-align:center}
.source-space span{display:none}
html[data-guides="on"] .source-space{outline:.14cqw dashed #76519b;background:#4f435eec}
html[data-guides="on"] .source-space span{display:block;font-size:1.1cqw;color:#fff4dc}
#board{position:absolute;left:20.104167%;top:13.333333%;width:59.791667%;height:54.074074%;isolation:isolate;background:linear-gradient(157deg,#595770,#4c4966);display:grid;grid-template-rows:6.05cqw minmax(0,1fr);gap:.85cqw;padding:1.05cqw 1.45cqw 1.3cqw}
#prompt-wrap{position:relative;border-radius:1.3cqw;background:linear-gradient(110deg,#736681,#a18b9f);box-shadow:inset 0 -.22cqw #cbb3e66b;display:grid;align-content:center;gap:.2cqw;padding:.5cqw 1cqw;text-align:center;min-width:0}
#counter{font-size:.88cqw;letter-spacing:.15em;text-transform:uppercase;color:#ffe2a5}
#prompt{font-size:clamp(13px,1.85cqw,38px);line-height:1.15;overflow-wrap:anywhere}
#prompt.long-prompt,#prompt-out{font-size:1.34cqw;overflow-wrap:anywhere}
#prompt-out{position:absolute;inset:.35cqw .8cqw;display:grid;place-content:center;background:#635674;border-radius:1cqw;opacity:0;pointer-events:none;z-index:2}
#tiles{display:grid;grid-auto-flow:column;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(4,minmax(0,1fr));gap:.65cqw .85cqw;min-height:0}
.tile{display:grid;grid-template-columns:2.2cqw minmax(0,1fr) auto;align-items:center;gap:.55cqw;padding:.45cqw .62cqw;border:.12cqw solid #bcb1cc;border-radius:1.2cqw;background:linear-gradient(160deg,#716285,#655873);box-shadow:inset 0 -.25cqw #c0a8e650,0 .18cqw .48cqw #71589229;font-size:1.55cqw;line-height:1.12}
.tile:nth-child(n+5){background:linear-gradient(160deg,#58728f,#516680)}
.tile.open{background:linear-gradient(155deg,#557c72,#3d665c);box-shadow:inset 0 -.25cqw #78be9d55,0 .2cqw .5cqw #5a7d6b30}
.tile>span:first-child,.tile strong{background:#4f435eec;border-radius:100px;text-align:center;padding:.28cqw .45cqw;min-width:2cqw}
.answer-caption{display:grid;min-width:0;overflow-wrap:anywhere;line-height:1.2}
.answer-caption>span{display:block}
.answer-stat{display:grid;color:#ffecbf;font-size:.85cqw;line-height:1.14;margin-top:.23cqw}
.answer-stat span+span{font-size:.66cqw;color:#fff3e2}
.tile:has(.answer-stat){font-size:1.27cqw}
.tile:has(.answer-stat span+span){font-size:1.12cqw;padding-block:.3cqw}
.tile:has(.answer-stat span+span) .answer-stat{font-size:.76cqw;margin-top:.12cqw}
.tile.long-answer:has(.answer-stat){font-size:1cqw}
.tile.long-answer{font-size:.96cqw}
.tile strong:empty{display:none}.tile.open strong{color:#f7eedc}
#player-strip{position:absolute;left:20.104167%;top:70.37037%;width:78.4375%;height:25.925926%;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.75cqw}
.player{--accent:#a38bd6;--candy:#817b9d;position:relative;background:linear-gradient(#71648566,var(--candy));min-width:0;text-align:center}
.player:nth-child(2){--accent:#6aa5d2;--candy:#657d99}.player:nth-child(3){--accent:#d781ad;--candy:#a18b9f}.player:nth-child(4){--accent:#68ad93;--candy:#5b897a}
.player::before{content:"";position:absolute;inset:-.24cqw;border:.23cqw solid #d49726;border-radius:inherit;opacity:0;pointer-events:none;transition:opacity .25s}
.player.active::before{opacity:1;animation:turn-glow 1.05s ease-in-out infinite alternate}
.player .source-space{inset:2.45cqw .55cqw 4.05cqw}
.player-number,.turn-label{position:absolute;top:.55cqw;left:.68cqw;padding:.25cqw .65cqw;border-radius:100px;background:#433853;color:#fff5e3;font-size:1.15cqw;box-shadow:0 .13cqw var(--accent)}
.turn-label{left:auto;right:.68cqw;opacity:0;background:#e6c47f;color:#402d43;font-size:.85cqw;letter-spacing:.06em;transition:opacity .24s}
.player.active .turn-label{opacity:1}
.player-info{position:absolute;inset:auto .55cqw .5cqw;min-height:3.3cqw;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.35cqw;align-items:center;padding:.36cqw .5cqw;border-radius:1.2cqw;background:#443a58ef;border:.12cqw solid #bcb1cc}
.player strong{font-size:1.45cqw;line-height:1.05;overflow-wrap:anywhere}.score{white-space:nowrap;border-radius:100px;background:var(--candy);padding:.22cqw .5cqw;font-variant-numeric:tabular-nums;font-size:1.25cqw}
.player.long-name strong{font-size:1.05cqw}
.award{position:absolute;left:35%;bottom:4cqw;z-index:3;opacity:0;border-radius:100px;background:#e6c47f;color:#593e19;padding:.26cqw .6cqw;pointer-events:none;white-space:nowrap}
#status{position:absolute;left:20.104167%;top:67.75%;width:59.791667%;text-align:center;font-size:.95cqw;overflow-wrap:anywhere}
#demo{position:absolute;left:21%;top:9.4%;font-size:.8cqw;color:#fff4dc}
#enable-audio{position:absolute;right:1.45%;top:67.75%;border:.1cqw solid #bcb1cc;border-radius:100px;background:#58465e;color:#fff5e3;padding:.2cqw .65cqw;font:inherit;font-size:.85cqw}
#wrong,#show-card,#round-note,#burst{position:absolute;inset:0;display:grid;place-items:center;z-index:5;pointer-events:none;border-radius:1.8cqw}
#wrong{opacity:0;color:#ff809d;font-size:12cqw;line-height:1;text-shadow:.16cqw .28cqw #bcb1cc,0 .5cqw #75374d}
#wrong::before{content:"";position:absolute;z-index:-1;width:18cqw;height:11cqw;border-radius:50%;background:#4f435eec;box-shadow:-3cqw 1cqw #a597b4aa,3cqw 1cqw #a597b4aa}
#show-card{opacity:0;overflow:hidden;background:#71648566;color:#fff4dc;font-size:6.5cqw;font-weight:1000;text-shadow:0 .25cqw white;isolation:isolate}
#show-card i{position:absolute;width:68%;height:83%;top:9%;border-radius:55%;background:radial-gradient(ellipse at 35% 24%,white,#817b9d);z-index:-1;box-shadow:0 .5cqw 1cqw #7f62ab32}
#show-card i:first-child{left:-10%}#show-card i:nth-child(2){right:-10%}
#round-note{inset:auto 32% .65cqw;min-height:2cqw;border-radius:100px;background:#e6c47f;color:#402d43;font-size:1cqw;opacity:0;z-index:4}
#burst{z-index:6;overflow:hidden}#burst span{position:absolute;left:50%;top:49%;color:#b65388;opacity:0}#burst span:nth-child(3n){color:#9265cd}#burst span:nth-child(3n + 1){color:#c18519}
#wheel{position:absolute;z-index:4;inset:0;display:grid;place-items:center;border-radius:1.8cqw;background:#514760fa}
#wheel-frame{position:relative;display:grid;place-items:center}
#wheel-frame::before{content:"";position:absolute;top:-.3cqw;left:50%;z-index:2;transform:translateX(-50%);border:.8cqw solid transparent;border-top-color:#fff4dc}
#disc{width:20.4cqw;aspect-ratio:1;border:.42cqw solid #bcb1cc;border-radius:50%;position:relative;background:conic-gradient(from -45deg,#817b9d 25%,#657d99 0 50%,#a18b9f 0 75%,#5b897a 0);box-shadow:0 .38cqw #b39ad4,0 .75cqw 1.5cqw #76599950}
#disc.spinning{animation:spin 3s cubic-bezier(.52,.07,.21,1) both}
.wheel-label{position:absolute;display:grid;place-content:center;width:34%;height:28%;transform:translate(-50%,-50%);text-align:center;font-size:1.08cqw;line-height:1.05;overflow-wrap:anywhere}.wheel-text{display:grid;justify-items:center;gap:.22cqw;max-width:100%;padding:.22cqw;border-radius:.5cqw;color:#fff8eb;text-shadow:0 1px 3px #382d45}
.wheel-text strong{background:#473954;border-radius:50%;min-width:1.5cqw;padding:.15cqw;color:#fff8eb}
.wheel-text.long{font-size:.77cqw}
.landed .wheel-text{transform:rotate(var(--label-angle,0deg))}
.wheel-label.selected .wheel-text{background:#473954;outline:.1cqw solid #e6c47f}
#wheel-frame::after{content:"";position:absolute;width:2.05cqw;aspect-ratio:1;border-radius:50%;background:#e6c47f;color:#402d43;border:.2cqw solid #806c8c;pointer-events:none}
.wheel-label:nth-child(1){left:50%;top:22%}.wheel-label:nth-child(2){left:78%;top:50%}.wheel-label:nth-child(3){left:50%;top:78%}.wheel-label:nth-child(4){left:22%;top:50%}
#roulette-result{position:absolute;bottom:3%;padding:.37cqw .88cqw;border-radius:100px;background:#e6c47f;color:#402d43;border:.15cqw solid #bcb1cc;text-align:center;max-width:94%;overflow-wrap:anywhere;font-size:1.35cqw}
#winners{grid-row:1;align-self:center;text-align:center;color:#fff4dd;font-size:1.94cqw;padding:0 .5cqw;overflow-wrap:anywhere}
#board:has(#winners:not([hidden])) #prompt-wrap,#board:has(#winners:not([hidden])) #tiles{display:none}
#rank{grid-row:2;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));align-items:end;gap:.62cqw;list-style:none;padding:0}
#rank:empty{display:none}
#rank li{position:relative;min-height:8cqw;padding:1cqw .52cqw;border-radius:1.2cqw 1.2cqw .48cqw .48cqw;background:linear-gradient(#726383,#544662);border:.17cqw solid white;display:grid;place-content:center;text-align:center;overflow-wrap:anywhere;font-size:1.43cqw;box-shadow:0 .26cqw #bca4db}
#rank li[data-place="2"]{min-height:10cqw}#rank li[data-place="3"]{min-height:9cqw}
#rank li.first{min-height:13cqw;color:#30243c;background:linear-gradient(#8a6f55,#e6c47f);box-shadow:0 .3cqw #c3994b}
#rank li.first::before{content:"♛";position:absolute;bottom:100%;inset-inline:0;color:#a77318;font-size:3cqw;line-height:1}
#rank.celebrate li{animation:enter .65s both}#rank li:nth-child(2){animation-delay:.1s}#rank li:nth-child(3){animation-delay:.2s}#rank li:nth-child(4){animation-delay:.3s}
.tile.is-entering{animation:enter .42s both;animation-delay:var(--delay)}
.tile.reveal-wave .answer-caption,.tile.reveal-wave strong{animation:answer-in .46s both;animation-delay:var(--delay)}
.tile{--delay:0ms}.tile:nth-child(2){--delay:55ms}.tile:nth-child(3){--delay:110ms}.tile:nth-child(4){--delay:165ms}.tile:nth-child(5){--delay:220ms}.tile:nth-child(6){--delay:275ms}.tile:nth-child(7){--delay:330ms}.tile:nth-child(8){--delay:385ms}
@keyframes spin{to{transform:rotate(1800deg)}}
@keyframes enter{from{opacity:0;transform:translateY(1cqw) scale(.91)}75%{opacity:1;transform:translateY(-.15cqw) scale(1.025)}to{transform:none}}
@keyframes answer-in{from{opacity:0;transform:translateY(.4cqw) scale(.95)}to{opacity:1;transform:none}}
@keyframes drift{to{transform:translate(3cqw,-.64cqw)}}@keyframes twinkle{from{opacity:.12;transform:scale(.78)}to{opacity:.62;transform:scale(1.13)}}
@keyframes turn-glow{to{box-shadow:0 0 1.35cqw #d69a37}}
html[data-motion="off"] *,html[data-motion="off"] *::before,html[data-motion="off"] *::after{animation:none!important;transition:none!important}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
`;

export const ambienceMarkup = '<div class="ambience" aria-hidden="true"><i class="cloud"></i><i class="cloud"></i><i class="cloud"></i><i class="cloud"></i><span class="spark">✦</span><span class="spark">✧</span><span class="spark">✦</span><span class="spark">✧</span><span class="spark">✦</span></div>';

export const stageMarkup = `<p id="winners" hidden></p><div id="show-card" aria-hidden="true"><i></i><i></i><span>Gartic Feud</span></div>
<div id="round-note" aria-hidden="true">Question complete</div>
<div id="burst" aria-hidden="true">${Array.from({ length: 24 }, (_, i) => '<span>' + (i % 2 ? '✦' : '✧') + '</span>').join("")}</div>`;

export const playerMarkup = Array.from({ length: 4 }, (_, i) => `
<div class="player" id="player${i}"><span class="player-number">${i + 1}</span><span class="turn-label">YOUR TURN</span>
<div class="source-space" aria-hidden="true"><span>Player ${i + 1} avatar</span></div>
<div class="player-info"><strong class="player-name"></strong><span class="score"></span></div><span class="award" aria-hidden="true"></span></div>`).join("");
