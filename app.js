"use strict";

const page = document.body.dataset.page;
const main = document.querySelector("main");
const dialog = document.querySelector("dialog");
const params = new URLSearchParams(location.search);
const maxCompare = 4;
const money = n => "$" + n.toLocaleString("en-US");
const esc = s => String(s).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const emptyState = {saved:[], compare:[], posts:[], replies:{}, votes:[], bookmarks:[], messages:[], chats:{}, preferences:{}};
let state = {...emptyState};
try {
  const stored = JSON.parse(localStorage.getItem("ann-arbor-rental-v1") || "{}");
  state = {...state, ...stored};
} catch {}
const areas = [...new Set(apartments.map(a => a.area))].sort();
const categories = ["All topics","Advice","Neighborhoods","Landlords","Roommates"];
let category = "All topics";
let noticeTimer;

function store() {
  try { localStorage.setItem("ann-arbor-rental-v1", JSON.stringify(state)); } catch {}
}
function notify(text) {
  const status = document.querySelector("#status");
  status.textContent = text;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { status.textContent = ""; }, 2800);
}
function link(href,label,primary=false) {
  return '<a class="btn'+(primary?' primary':'')+'" href="./'+href+'">'+label+'</a>';
}
function button(action,label,id="",primary=false) {
  return '<button type="button" class="btn'+(primary?' primary':'')+'" data-action="'+action+'" data-id="'+esc(id)+'">'+label+'</button>';
}
function url(file,id) {
  return file + ".html?id=" + encodeURIComponent(id);
}
function navLink(file, label, active) {
  return '<a href="./'+file+'.html"'+(active?' aria-current="page"':'')+'>'+label+'</a>';
}
function header() {
  document.querySelector("#header").innerHTML = '<div class="wrap nav"><a class="brand" href="./index.html"><img width="39" height="39" src="./assets/mark.svg" alt=""><span>Arbor &amp; Key</span></a><nav aria-label="Main navigation">'
    +navLink("index","Apartments",["index","details","compare"].includes(page))
    +navLink("roommates","Roommates",page==="roommates")+navLink("community","Community",page==="community")
    +'</nav><div class="nav-tools">'+navLink("compare",'Compare '+(state.compare.length?'<span class="count">'+state.compare.length+'</span>':''),page==="compare")
    +navLink("messages","Messages",page==="messages")+navLink("profile","Profile",page==="profile")+'</div></div>';
}
function head(eyebrow,title,sub,action="",back="index.html") {
  return link(back,"‹ Back")+'<div class="spread pagehead"><div><p class="eyebrow">'+eyebrow+'</p><h1>'+title+'</h1><p>'+sub+'</p></div>'+action+'</div>';
}
function select(name, label, first, values) {
  const options = values.map(v => Array.isArray(v)?v:[v,v]);
  return '<label class="field">'+label+'<select name="'+name+'"><option value="">'+first+'</option>'
    +options.map(([value,text])=>'<option value="'+esc(value)+'">'+esc(text)+'</option>').join("")+'</select></label>';
}
function check(name,label) { return '<label><input name="'+name+'" type="checkbox"> '+label+'</label>'; }
function chips(items) { return '<div class="chips">'+items.map(t=>'<span class="chip">'+esc(t)+'</span>').join("")+'</div>'; }
function photo(a, controls="", eager=false) {
  const loading=eager?"eager":"lazy";
  return '<div class="listing-photo"><img src="./assets/'+a.id+'.webp" alt="'+esc(listingNotes[a.id].photo)+'" width="512" height="512" loading="'+loading+'" decoding="async">'+controls+'</div>';
}
function card(a) {
  const saved = state.saved.includes(a.id);
  const added = state.compare.includes(a.id);
  return '<article class="card">'+photo(a,(a.tag?'<b class="tag">'+a.tag+'</b>':'')
    +'<button class="heart" aria-label="Save '+a.name+'" aria-pressed="'+saved+'" data-action="save" data-id="'+a.id+'">'+(saved?"♥":"♡")+'</button>')
    +'<div class="card-body"><div class="line"><span class="price">'+money(a.rent)+'<small> / mo</small></span><span class="mini">★ '+a.rating.toFixed(1)+'</span></div>'
    +'<h3><a href="./'+url("details",a.id)+'">'+a.name+'</a></h3><p>'+a.area+' · '+a.distance+' mi to campus</p><div class="card-facts">'+a.beds+' <span>·</span> '+listingNotes[a.id].bath+' bath <span>·</span> '+listingNotes[a.id].size+' sq ft</div>'
    +chips(a.features)+'<div class="split">'+button("compare",added?"✓ Added":"⇆ Compare",a.id,added)+link(url("details",a.id),"View details",true)+'</div></div></article>';
}
function tray() {
  document.querySelector(".tray")?.remove();
  if (["compare","messages"].includes(page) || state.compare.length===0) return;
  const aside = document.createElement("aside");
  aside.className="tray spread";
  const n=state.compare.length;
  aside.innerHTML='<strong>'+n+' apartment'+(n===1?'':'s')+' selected</strong><div class="actions">'+button("clear-compare","Clear")+link("compare.html","Compare now ›",true)+'</div>';
  document.body.append(aside);
}
function housing() {
  main.innerHTML='<section class="hero"><div class="hero-image" aria-hidden="true"></div><div class="wrap hero-inner"><p class="eyebrow">A guide for first-time renters</p><h1>Find your first place<br>in Ann Arbor.</h1><p>Explore neighborhoods, estimate the full cost of renting, and take your next step with confidence.</p><form id="search" class="searchbar"><input name="query" type="search" aria-label="Search by apartment, address, or neighborhood" placeholder="Apartment or neighborhood"><button class="btn primary">Search apartments <span aria-hidden="true">↗</span></button></form><small class="hero-note">Interactive rental demo · Sample listings and estimates</small></div></section>'
    +'<div class="wrap body-grid"><aside class="filters"><div class="spread"><h3>Filters</h3><button class="text-button" data-action="reset">Reset all</button></div><form id="filters">'
    +select("rent","Monthly rent","Any price",[[1100,"Up to $1,100"],[1300,"Up to $1,300"],[1500,"Up to $1,500"]])
    +select("area","Neighborhood","All areas",areas)+select("beds","Home type","Any type",["Studio","1 bed","2 beds"])
    +'<label class="field">Move-in date<input name="move" type="date"></label><div class="checks">'+check("pet","Pet friendly")+check("furnished","Furnished")+check("parking","Parking included")+'</div></form></aside>'
    +'<section><div class="section-head"><div><p class="eyebrow">Apartment recommendations</p><h2 id="results" aria-live="polite"></h2></div><label>Sort by <select id="sort"><option value="recommended">Recommended</option><option value="rent">Lowest rent</option><option value="distance">Closest to campus</option><option value="rating">Highest rated</option></select></label></div><div id="listings" class="cards"></div></section></div>';
  const filters = document.querySelector("#filters");
  const search = document.querySelector("#search");
  const sort = document.querySelector("#sort");
  filters.addEventListener("change", listingResults);
  sort.addEventListener("change", listingResults);
  search.addEventListener("submit", event => { event.preventDefault(); listingResults(); });
  search.elements.query.addEventListener("input", listingResults);
  main.insertAdjacentHTML("beforeend",'<section class="wrap pathway"><article><p class="eyebrow">Sharing a place?</p><h2>Find a compatible roommate</h2><p>Compare budgets, locations and daily routines before you reach out.</p>'+link("roommates.html","Explore roommate profiles ↗")+'</article><article><p class="eyebrow">New to renting?</p><h2>Know what to ask on a tour</h2><p>Get a checklist for tours, deposits, lease terms and move-in day.</p>'+button("guide","Open renter checklist ↗")+'</article></section>');
  listingResults();
}
function listingResults() {
  const f = new FormData(document.querySelector("#filters"));
  const q = document.querySelector("#search").elements.query.value.trim().toLowerCase();
  const sort = document.querySelector("#sort").value;
  const filtered=apartments.filter(a=>[a.name,a.address,a.area].join(" ").toLowerCase().includes(q)
    && (!f.get("rent")||a.rent<=Number(f.get("rent"))) && (!f.get("area")||a.area===f.get("area"))
    && (!f.get("beds")||a.beds===f.get("beds")) && (!f.get("move")||a.available<=f.get("move"))
    && (!f.has("pet")||a.pet) && (!f.has("furnished")||a.furnished) && (!f.has("parking")||a.parking==="Included"));
  if (sort==="rating") filtered.sort((a,b)=>b.rating-a.rating);
  else if (sort!=="recommended") filtered.sort((a,b)=>a[sort]-b[sort]);
  document.querySelector("#results").textContent=filtered.length===1?"1 place matches your search":filtered.length+" places match your search";
  document.querySelector("#listings").innerHTML=filtered.map(card).join("") || '<p class="empty">No apartments match these filters. Try widening your search.</p>';
}
function details() {
  const key=params.get("id");
  const a=key?apartments.find(item=>item.id===key):apartments[0];
  if (!a) {
    main.innerHTML='<div class="wrap inside">'+head("Apartment details","Listing unavailable","Browse sample apartments to find another listing.")+'</div>';
    return;
  }
  const note=listingNotes[a.id];
  const cost=a.rent+note.utilities;
  const moveIn=a.rent+note.deposit;
  const date=new Intl.DateTimeFormat("en-US",{dateStyle:"medium",timeZone:"UTC"}).format(new Date(a.available));
  main.innerHTML='<div class="wrap inside">'+head(a.area,a.name,a.address+' · '+a.distance+' mi to campus')+
    '<div class="detail-grid"><div class="stack"><figure class="detail-photo">'+photo(a,button("view-photo","View full photo",a.id),true)+'<figcaption>AI-generated example interior</figcaption></figure>'+
    '<section class="panel detail-section"><h2>About this apartment</h2><div class="facts"><b>'+a.beds+'</b><b>'+note.bath+' bath</b><b>'+note.size+' sq ft</b><b>'+note.lease+' lease</b></div><p>'+note.about+'</p></section>'+
    '<section class="panel detail-section"><h2>Features and amenities</h2><ul class="amenities">'+note.included.map(label=>'<li>'+label+'</li>').join("")+'</ul></section>'+
    '<section class="panel detail-section"><h2>Getting to know '+a.area+'</h2><p>'+note.areaNote+'</p><h3>What to ask on a tour</h3><p>'+note.tour+'</p></section></div>'+
    '<aside class="stack detail-sidebar"><section class="panel listing-summary"><p class="eyebrow">Expected monthly cost</p><span class="price">'+money(cost)+'<small> / month</small></span>'+
    '<dl class="costs"><div><dt>Base rent</dt><dd>'+money(a.rent)+'</dd></div><div><dt>Estimated utilities</dt><dd>'+money(note.utilities)+'</dd></div><div><dt>Parking</dt><dd>'+(note.parkingCost?money(note.parkingCost)+' optional':'Included')+'</dd></div></dl>'+
    '<p class="available">Example availability <time datetime="'+a.available+'">'+date+'</time></p>'+
    '<div class="listing-actions">'+button("compose","Chat with leasing",a.id,true)+button("save",state.saved.includes(a.id)?"♥ Saved":"♡ Save apartment",a.id)+button("compare",state.compare.includes(a.id)?"✓ Added to comparison":"⇆ Add to comparison",a.id)+'</div></section>'+
    '<section class="panel"><h2>Estimated move-in</h2><p>First month’s rent plus the sample security deposit of '+money(note.deposit)+' comes to <strong>'+money(moveIn)+'</strong>. Other fees may apply in an actual lease.</p></section></aside></div></div>';
}
function yes(value) { return value?"Yes":"No"; }
function comparison() {
  const selected=state.compare.map(id=>apartments.find(a=>a.id===id)).filter(Boolean);
  const fields=[["Monthly rent",a=>money(a.rent)],["Estimated rent + utilities",a=>money(a.rent+listingNotes[a.id].utilities)],["Size",a=>listingNotes[a.id].size+" sq ft"],["Distance to campus",a=>a.distance+" mi"],["Home type",a=>a.beds],["Renter rating",a=>a.rating.toFixed(1)+" / 5"],["In-unit laundry",a=>yes(a.laundry)],["Furnished",a=>yes(a.furnished)],["Parking",a=>a.parking]];
  main.innerHTML='<div class="wrap inside">'+head("Side by side","Apartment comparison","Compare up to four Ann Arbor apartments at a glance.",button("pick","+ Add apartment"))
    +(selected.length?'<div class="table-scroll"><table><thead><tr><th scope="col">Comparing '+selected.length+' of '+maxCompare+'</th>'
    +selected.map(a=>'<th scope="col">'+photo(a,'<button class="btn remove" aria-label="Remove '+a.name+'" data-action="compare" data-id="'+a.id+'">×</button>')+'<p>'+a.name+'</p>'+link(url("details",a.id),"View details")+'</th>').join("")
    +'</tr></thead><tbody>'+fields.map(([label,get])=>'<tr><th scope="row">'+label+'</th>'+selected.map(a=>'<td>'+get(a)+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>'
    :'<div class="empty"><p>Choose apartments to compare rent, location, and amenities.</p><br>'+link("index.html","Browse apartments",true)+'</div>')+'</div>';
}
function roomPage() {
  main.innerHTML='<div class="wrap inside">'+head("Roommate matching","Find someone you can live with.","Discover compatible renters based on budget, location, and everyday habits.",button("preferences","Edit my preferences"))
    +'<form class="bar" id="room-filters">'+select("budget","Monthly budget","Any budget",[[1100,"Up to $1,100"],[1200,"Up to $1,200"]])
    +select("area","Preferred area","All areas",areas)+select("habit","Lifestyle","Any lifestyle",["Quiet","Social"])+'</form><p class="mini" id="matches" aria-live="polite"></p><div class="room-grid" id="room-grid"></div></div>';
  const form=document.querySelector("#room-filters");
  Object.entries(state.preferences).forEach(([key,value])=>{if(form.elements[key]) form.elements[key].value=value;});
  form.addEventListener("change",roomResults);
  roomResults();
}
function roomResults() {
  const form = new FormData(document.querySelector("#room-filters"));
  const list = roommates.filter(r=>(!form.get("budget")||r.budget<=Number(form.get("budget"))) && (!form.get("area")||r.area===form.get("area")) && (!form.get("habit")||r.habit===form.get("habit")));
  document.querySelector("#matches").textContent=list.length+" matches found";
  document.querySelector("#room-grid").innerHTML=list.map(r=>'<article class="room panel"><div class="line"><img class="room-avatar" width="64" height="64" loading="lazy" src="./assets/'+r.id+'.webp" alt=""><span class="chip">'+r.match+'% match</span></div><h2>'+r.name+', '+r.age+'</h2><p>'+r.bio+'</p><div class="facts mini"><b>'+money(r.budget)+' / month budget</b><span>'+r.area+'</span><span>'+r.month+'</span></div>'+'<p class="room-intro">'+roommateNotes[r.id].intro+'</p>'+chips(r.tags)
    +'<div class="split">'+button("room-profile","View profile",r.id)+button("compose","Message",r.id,true)+'</div></article>').join("")||'<p class="empty">No roommates match these filters.</p>';
}
function community() {
  main.innerHTML='<div class="wrap inside">'+head("Community","Ann Arbor renter discussions","Ask questions, share experiences, and learn from local renters.",button("new-post","+ Start a discussion","",true))
    +'<div class="community-controls"><input id="post-search" type="search" placeholder="Search discussions" aria-label="Search discussions"><div class="actions" id="categories"></div></div>'
    +'<div class="community-grid"><section class="card"><div class="panel spread"><strong>Popular conversations</strong><span class="mini" id="post-count"></span></div><div id="posts"></div></section>'
    +'<aside class="stack"><div class="panel"><p class="eyebrow">New to renting?</p><h2>Start with the basics</h2><p>Prepare for tours, compare full monthly costs, and plan your move.</p>'+button("guide","Open renter guide")+'</div><div class="panel"><h3>Community guidelines</h3><p>Be kind and respectful. Protect personal information. Share firsthand experiences.</p></div></aside></div></div>';
  document.querySelector("#post-search").addEventListener("input",postResults);
  postResults();
  if (params.has("id")) openThread(params.get("id"));
}
function allPosts() { return [...state.posts,...seedPosts]; }
function postResults() {
  const query=document.querySelector("#post-search").value.trim().toLowerCase();
  const posts=allPosts().filter(p=>(category==="All topics"||p.category===category) && [p.title,p.text,p.category].join(" ").toLowerCase().includes(query));
  document.querySelector("#categories").innerHTML=categories.map(c=>'<button class="btn" aria-pressed="'+(category===c)+'" data-action="category" data-id="'+esc(c)+'">'+esc(c)+'</button>').join("");
  document.querySelector("#post-count").textContent=posts.length+" discussions";
  document.querySelector("#posts").innerHTML=posts.map(p=>{
    const voted=state.votes.includes(p.id);
    const bookmarked=state.bookmarks.includes(p.id);
    return '<article class="post"><button class="vote" aria-label="Upvote '+esc(p.title)+'" aria-pressed="'+voted+'" data-action="vote" data-id="'+esc(p.id)+'">↑<br>'+(p.votes+Number(voted))+'</button><div><span class="chip">'+esc(p.category)+'</span><h3><button data-action="thread" data-id="'+esc(p.id)+'">'+esc(p.title)+'</button></h3><p>'+esc(p.text)+'</p><p class="mini">'+esc(p.author)+' · '+comments(p).length+' replies</p></div>'
      +'<button class="btn" aria-label="Bookmark '+esc(p.title)+'" aria-pressed="'+bookmarked+'" data-action="bookmark" data-id="'+esc(p.id)+'">'+(bookmarked?"★":"☆")+'</button></article>';
  }).join("") || '<p class="empty">No discussions match your search.</p>';
}
function comments(post) { return [...post.comments,...(state.replies[post.id]||[])]; }
function setDialog(title, body) {
  dialog.innerHTML='<div class="spread"><h2 id="dialog-title">'+title+'</h2><button class="btn" aria-label="Close dialog" data-action="close">×</button></div>'+body;
  dialog.setAttribute("aria-labelledby","dialog-title");
  if (!dialog.open) dialog.showModal();
}
function openThread(id) {
  const post=allPosts().find(p=>p.id===id);
  if (!post) return;
  setDialog(esc(post.title),'<p>'+esc(post.text)+'</p><ul class="comments">'+comments(post).map(c=>'<li>'+esc(c)+'</li>').join("")+'</ul>'
    +'<form class="form" data-form="reply" data-id="'+esc(id)+'"><label class="field">Reply<textarea name="text" rows="3" maxlength="600" required></textarea></label><button class="btn primary">Post reply</button></form>');
}
function profile() {
  const saved=apartments.filter(a=>state.saved.includes(a.id));
  const bookmarks=allPosts().filter(p=>state.bookmarks.includes(p.id));
  main.innerHTML='<div class="wrap inside">'+head("Your activity","Your renter profile","Your saved apartments and discussions.")
    +'<section class="stack"><h2>Saved apartments</h2><div class="cards">'+(saved.map(card).join("")||'<div class="empty"><h2>Save places to shortlist</h2><p>Click the heart on a listing to keep it here.</p><div class="actions empty-actions">'+link("index.html","Browse apartments",true)+'</div></div>')+'</div><h2>Bookmarked discussions</h2><div class="actions">'
    +(bookmarks.map(p=>link(url("community",p.id),esc(p.title))).join("")||'<p>No bookmarked discussions yet.</p>')+'</div></section></div>';
}
function changeList(key,id) {
  if (state[key].includes(id)) state[key]=state[key].filter(item=>item!==id);
  else state[key].push(id);
  store();
}
function refresh() {
  header();
  tray();
  if (page==="index") listingResults();
  if (page==="details") details();
  if (page==="compare") comparison();
  if (page==="community") postResults();
  if (page==="profile") profile();
}
function preserveFocus(action,id) {
  const actionButton=Array.from(document.querySelectorAll("main [data-action]")).find(node=>node.dataset.action===action && node.dataset.id===id);
  actionButton?.focus({preventScroll:true});
}
document.addEventListener("click",event=>{
  const target=event.target.closest("[data-action]");
  if (!target) return;
  const {action,id}=target.dataset;
  switch (action) {
    case "save":
      changeList("saved",id);
      refresh();
      preserveFocus(action,id);
      notify(state.saved.includes(id)?"Apartment saved.":"Apartment removed from saved.");
      break;
    case "compare":
      if (!state.compare.includes(id) && state.compare.length>=maxCompare) {notify("Compare up to four apartments.");break;}
      changeList("compare",id);
      refresh();
      preserveFocus(action,id);
      break;
    case "clear-compare":
      state.compare=[];
      store();
      refresh();
      break;
    case "reset":
      document.querySelector("#filters").reset();
      document.querySelector("#search").reset();
      document.querySelector("#sort").value="recommended";
      listingResults();
      break;
    case "pick":
      setDialog("Add apartments",'<form class="form" data-form="pick"><p>Select up to four apartments.</p><div class="picker">'
        +apartments.map(a=>'<label><input type="checkbox" name="selected" value="'+a.id+'"'+(state.compare.includes(a.id)?" checked":"")+'> '+a.name+' · '+money(a.rent)+'</label>').join("")
        +'</div><button class="btn primary">Update comparison</button></form>');
      break;
    case "preferences":
      setDialog("Edit roommate preferences",'<form class="form" data-form="preferences">'
        +select("budget","Monthly budget","Any budget",[[1100,"Up to $1,100"],[1200,"Up to $1,200"]])+select("area","Preferred area","All areas",areas)
        +select("habit","Lifestyle","Any lifestyle",["Quiet","Social"])+'<button class="btn primary">Save preferences</button></form>');
      Object.entries(state.preferences).forEach(([key,value])=>{ const field=dialog.querySelector("form").elements[key]; if(field) field.value=value; });
      break;
    case "room-profile": {
      const entry=roommates.find(r=>r.id===id);
      const notes=roommateNotes[id];
      setDialog(entry.name+', '+entry.age,'<p>'+entry.bio+' · '+entry.area+' · '+money(entry.budget)+' monthly budget</p><p class="room-intro">'+notes.intro+'</p><dl class="costs"><div><dt>Typical schedule</dt><dd>'+notes.schedule+'</dd></div><div><dt>Sharing preferences</dt><dd>'+notes.sharing+'</dd></div></dl>'+chips(entry.tags)+button("compose","Message",id,true));
      break;
    }
    case "compose":
      location.href="./"+url("messages",id);
      break;
    case "category": category=id; postResults(); preserveFocus(action,id); break;
    case "vote": changeList("votes",id); postResults(); preserveFocus(action,id); break;
    case "bookmark": changeList("bookmarks",id); postResults(); preserveFocus(action,id); break;
    case "thread": openThread(id); break;
    case "new-post":
      setDialog("Start a discussion",'<form class="form" data-form="post"><label class="field">Title<input name="title" maxlength="100" required></label>'
        +select("category","Topic","Choose a topic",categories.slice(1)).replace("<select ","<select required ")
        +'<label class="field">Post<textarea name="text" rows="4" maxlength="1000" required></textarea></label><button class="btn primary">Post discussion</button></form>');
      break;
    case "view-photo": {
      const entry=apartments.find(item=>item.id===id);
      setDialog("Illustrative interior",'<img class="full-photo" src="./assets/'+entry.id+'.webp" width="512" height="512" alt="'+esc(listingNotes[id].photo)+'">');
      break;
    }
    case "guide":
      setDialog("First apartment checklist",'<ol class="guide">'+renterGuide.map(([title,description])=>'<li><h3>'+title+'</h3><p>'+description+'</p></li>').join("")+'</ol>');
      break;
    case "close": dialog.close(); break;
  }
});
dialog.addEventListener("submit",event=>{
  event.preventDefault();
  const data=new FormData(event.target);
  const {form,id}=event.target.dataset;
  const body=String(data.get("text")||"").trim();
  const title=String(data.get("title")||"").trim();
  if (["post","reply"].includes(form) && (!body || (form==="post"&&!title))) { notify("Enter text before submitting."); return; }
  if (form==="pick") {
    const selected=data.getAll("selected");
    if (selected.length>maxCompare) { notify("Choose up to four apartments."); return; }
    state.compare=selected;
    comparison();
  }
  if (form==="preferences") { state.preferences=Object.fromEntries(data); roomPage(); }
  if (form==="post") {
    state.posts.unshift({id:"demo-"+Date.now(),title,text:body,category:data.get("category"),author:"You",votes:0,comments:[]});
    category="All topics";
    document.querySelector("#post-search").value="";
    postResults();
  }
  if (form==="reply") {
    state.replies[id]=[...(state.replies[id]||[]),body];
    store();
    postResults();
    openThread(id);
    return;
  }
  store();
  header();
  dialog.close();
});

const renderers={index:housing,details,compare:comparison,roommates:roomPage,community,profile};
header();
document.querySelector("#footer").innerHTML='<div class="wrap footer-main"><div><a class="brand" href="./index.html"><img src="./assets/mark.svg" width="38" height="38" alt=""><span>Arbor &amp; Key</span></a><p>A first-time renter’s guide to Ann Arbor.</p></div><nav aria-label="Footer navigation">'+navLink("index","Apartments",false)+navLink("roommates","Roommates",false)+navLink("community","Community",false)+'</nav><div class="footer-note"><strong>About this demo</strong><p>Listings, profiles, pricing and photos are illustrative. Messages and activity are stored in this browser.</p></div></div>';
if (page==="messages") initMessages();
else renderers[page]();
tray();

