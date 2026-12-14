// Original V30 vector artwork, retained independently of preview state.
const cosmeticWorlds19={
  collector:["archives","#b8b8e4","crystal","Archive"],
  explorer:["voyage","#a5daff","feather","Voyager"],
  duplicates:["echo","#b7afff","echo","Echo"],
  creations:["studio","#f0b3d3","flame","Artist"],
  first:["dawn","#ffca86","solar","Dawn"],
  check:["clock","#f7c18d","runes","Daybreak"],
  activities:["village","#90dac3","leaf","Companion"],
  breach:["rift","#c8a9ff","rift","Rift"],
  event:["festival","#ffd195","solar","Festival"],
  classic:["mystery","#a9d8f5","runes","Detective"],
  pixel:["pixel","#9ee8f5","pixel","Mosaic"],
  Common:["clover","#9ef1bd","leaf","Clover"],
  Rare:["lapis","#92d8ff","crystal","Lapis"],
  Epic:["amethyst","#d9a8ff","runes","Amethyst"],
  Legendary:["gold","#ffe49b","solar","Golden"],
  Mythic:["nebula","#eeb6ff","orbit","Nebula"]
};
const cosmeticSymbols19={
  leaf:"❧", crystal:"◆", runes:"✧", solar:"✦", orbit:"◉", echo:"◌",
  rift:"ϟ", feather:"❯", flame:"♨", pixel:"▪"
};
const cosmeticGlowCache=new Map();
// One vector silhouette is shared by the gallery, profile and fixed PNG composition.
function cosmeticGlow19(effect,level,color){
  const key=[effect,level,color].join(":");
  if(cosmeticGlowCache.has(key)) return cosmeticGlowCache.get(key);
  const n=8+level*2;
  const intensity=.58+level*.075;
  const spectrum={leaf:"#37dc92",crystal:"#429bff",runes:"#b35aff",solar:"#ffb934",orbit:"#ad53ff",echo:"#8a69ff",rift:"#b757ff",feather:"#45afff",flame:"#ff72bb",pixel:"#43e1ff"};
  const energy=spectrum[effect] || color;
  const ring=(rx,ry,angle=0)=>'<ellipse cx="100" cy="75" rx="'+rx+'" ry="'+ry+'" transform="rotate('+angle+' 100 75)"/>';
  const motif={
    leaf:'<path d="M-7 4Q-7-8 7-7 8 6-7 7Z M-6 7 5-4"/>',
    crystal:'<path d="M0-9 5-4 4 5 0 9-5 4-5-4Z M0-9V9 M-5-4 5-4"/>',
    runes:'<path d="M-5 6V-6L4-2-5 2M0 4 5 7"/>',
    solar:'<path d="M0-10V-6M0 6V10M-10 0H-6M6 0H10 M0-5 2-2 5 0 2 2 0 5-2 2-5 0-2-2Z"/>',
    orbit:'<circle r="5"/><path d="M-8 2Q-8-4 0-3T8 1Q7 5 0 4T-8 2"/>',
    echo:'<circle cx="-3" r="4"/><circle cx="3" r="4"/>',
    rift:'<path d="m-4-7 7 3-5 4 7 2-7 6"/>',
    feather:'<path d="M-6 7 5-6 M-4 5Q-10-1 6-8 9 2-4 5Z"/>',
    flame:'<path d="M0-9Q8-2 5 5T-6 4Q-7 0-3-3-3 2 0 0Z"/>',
    pixel:'<path d="M-6-6h5v5h-5zM1 1h5v5H1zM2-6h4v4H2z"/>'
  }[effect];
  const marks=Array.from({length:n},(_,i)=>{
    const angle=i*360/n;
    return '<g transform="translate('+Math.cos(i*2*Math.PI/n)*77+' '+Math.sin(i*2*Math.PI/n)*57+') rotate('+angle+')">'+motif+'</g>';
  }).join("");
  const curves=effect==="orbit" ? ring(83,31,-22)+ring(79,35,29) :
    effect==="echo" ? ring(76,45,-17)+ring(76,45,17) :
    effect==="rift" ? '<path stroke-dasharray="14 8 4 7" d="M17 75C18 1 184 4 183 75S16 145 17 75Z"/>' :
    effect==="runes" || effect==="solar" ? ring(68,49)+ring(74,54) :
    effect==="flame" ? '<path d="M20 97Q70 130 170 90M30 108Q105 151 177 89"/>' : ring(75,53);
  const prestige=level>=2 ? '<g opacity=".66" stroke-dasharray="2 6">'+ring(90,64)+'</g>' : '';
  const sparks=Array.from({length:level ? 8+level*4 : 4},(_,i)=>{
    const angle=i*2.39996, radius=65+(i%4)*5;
    const x=(100+Math.cos(angle)*radius).toFixed(1),y=(75+Math.sin(angle)*radius*.73).toFixed(1);
    return '<circle cx="'+x+'" cy="'+y+'" r="'+(i%4===0 ? 1.65 : .8)+'" opacity="'+(.43+i%3*.17)+'"/>';
  }).join("");
  const lines=curves+'<g transform="translate(100 75)">'+marks+'</g>'+prestige;
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="220" height="166" viewBox="-10 -8 220 166" preserveAspectRatio="none">'+
    '<defs><radialGradient id="a"><stop stop-color="'+color+'" stop-opacity="'+intensity+'"/><stop offset=".48" stop-color="'+energy+'" stop-opacity="'+(intensity*.78)+'"/><stop offset=".78" stop-color="'+energy+'" stop-opacity=".24"/><stop offset="1" stop-color="'+energy+'" stop-opacity="0"/></radialGradient></defs>'+
    '<ellipse cx="100" cy="75" rx="105" ry="78" fill="url(#a)"/>'+
    '<g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="'+energy+'" stroke-width="'+(7+level*.63)+'" opacity=".23">'+lines+'</g><g stroke="#101c42" stroke-width="'+(3.9+level*.28)+'" opacity=".56">'+lines+'</g><g stroke="'+color+'" stroke-width="'+(2.15+level*.25)+'">'+lines+'</g></g>'+
    '<g fill="#f3faff" stroke="'+energy+'" stroke-width=".55">'+sparks+'</g></svg>';
  const source="data:image/svg+xml,"+encodeURIComponent(svg).replaceAll("'","%27").replaceAll("(","%28").replaceAll(")","%29");
  cosmeticGlowCache.set(key,source);
  return source;
}

const questRarityConcepts = {
  Common:["Clover","Meadow","Seed","grove","#61d8a1"],
  Rare:["Sapphire","Tide","Wave","ocean","#6bb9ff"],
  Epic:["Amethyst","Nebula","Prism","cosmos","#be90ff"],
  Mythic:["Rose Nebula","Dream","Comet","cosmos","#ff8ac9"],
  Legendary:["Sunstone","Crown","Flare","dawn","#ffc66a"]
};
const questArt = {
  explorer:["dawn","#78c9ff"],collector:["grove","#7ae2bb"],duplicates:["mirror","#b3a5ff"],
  creations:["studio","#ff9ec2"],first:["dawn","#ffbd69"],check:["dawn","#f6a880"],
  activities:["grove","#72d9c6"],breach:["rift","#aa8bff"],event:["studio","#ffbc78"],
  classic:["studio","#e7ae94"],pixel:["pixel","#7ec9ff"]
};
const questIconShapes = {
  explorer:'<circle cx="32" cy="31" r="20" fill="#314e8c"/><path d="m42 19-5 16-15 8 6-16Z" fill="#ffdf91"/><path d="m42 19-10 12 5 4Z" fill="#fff"/>',
  collector:'<path d="M12 19q13-5 20 3 8-8 20-3v26q-12-3-20 3-8-6-20-3Z" fill="#fff0b4"/><path d="M32 22v26m-14-20 8 2m12 0 8-2"/>',
  duplicates:'<path d="M19 18v15a13 13 0 0 0 26 0V18h-8v15a5 5 0 0 1-10 0V18Z" fill="#f69ad5"/><circle cx="13" cy="46" r="6" fill="#aee9ff"/><circle cx="51" cy="46" r="6" fill="#aee9ff"/>',
  creations:'<path d="m22 34 22-20 7 6-22 22Z" fill="#ffd58d"/><path d="M25 35q-12-2-11 9l-3 6q18 1 18-11Z" fill="#e6abfa"/>',
  first:'<path d="M11 45a21 21 0 0 1 42 0Z" fill="#ffbd72"/><path d="m32 9 4 10 10 4-10 4-4 10-4-10-10-4 10-4Z" fill="#fff5b7"/><path d="M10 50h44"/>',
  check:'<rect x="14" y="18" width="36" height="33" rx="5" fill="#a8d5ff"/><path d="M14 28h36M23 13v11m18-11v11m-17 15 5 5 11-11"/>',
  activities:'<path d="M32 49 15 33q-8-9 0-16 8-6 17 4 9-10 17-4 8 7 0 16Z" fill="#ffaddc"/><path d="m22 31 5 4 5-7 5 7 5-4"/>',
  breach:'<ellipse cx="32" cy="32" rx="17" ry="24" fill="#403076"/><path d="m34 9-9 17 6 5-11 18 17-11-3-6 11-14-10 3Z" fill="#dabcff"/>',
  event:'<path d="M13 18q20 23 39 5" fill="none"/><path d="m18 24 11 5-10 10Zm15 6 11 0-5 12Z" fill="#ffbd82"/><path d="m51 8 2 5 5 2-5 2-2 6-2-6-5-2 5-2Z" fill="#fff1ab"/>',
  classic:'<path d="M14 17h36v31H14z" fill="#ffd8a9"/><path d="M20 42q10-14 17-8l7 8Z" fill="#83b6aa"/><circle cx="34" cy="26" r="4" fill="#fff2b1"/>',
  pixel:'<path d="M18 18h13v13H18zm14 14h13v13H32zm0-14h13v13H32z" fill="#9ee6f9"/><path d="M14 38h10v10H14zm32-7h8v8h-8z" fill="#d4b0ff"/>',
  discover:'<path d="m32 12 16 17-16 21-16-21Z" fill="var(--emblem-ink,#9edbfa)"/><path d="m16 29 16 5 16-5M32 12l-7 17 7 21 7-21Z"/>',
  repeat:'<path d="M19 30a12 12 0 0 1 21-8l4 4m0-9v9h-9M45 34a12 12 0 0 1-21 8l-4-4m0 9v-9h9" fill="none" stroke="var(--emblem-ink,#9edbfa)" stroke-width="4"/>'
};

const questFamilyIcons = {Collection:"collector",Pulls:"explorer",Community:"activities",Events:"event",Garticdle:"classic",Creations:"creations",Stream:"first","Cloud Breach":"breach",Legacy:"event"};
export { cosmeticWorlds19, cosmeticSymbols19, cosmeticGlow19, questRarityConcepts, questArt, questIconShapes, questFamilyIcons };

