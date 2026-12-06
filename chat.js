"use strict";

const chatContacts = [...apartments, ...roommates];
const replyRules = [
  [/\b(tour|visit|viewing|schedule|see it|appointment)\b|看房|预约/i,
    "Happy to help with a tour. What day and time work for you? It’s worth noting anything you’d like to see in person, such as the exact unit, parking, or laundry.",
    "I’d be up for touring a place together. Which neighborhood are you looking at, and what times usually work for you?"],
  [/\b(rent|budget|cost|deposit|price|utilities|fees)\b|租金|预算|押金|费用/i,
    null, null],
  [/\b(availability|available|move[ -]?in|lease|august|september)\b|入住|租期|还有房/i,
    null, null],
  [/\b(pets?|dogs?|cats?)\b|宠物|养狗|养猫/i,
    null, "Let’s talk about pets before we choose a place. Do you have a pet, and are there any building rules or allergies we should plan around?"],
];
let activeChat;
let chatTimer;
let chatting = false;
const drafts = new Map();

function isRental(contact) {
  return typeof contact.rent === "number";
}

function chatLabel(contact) {
  return isRental(contact) ? "Leasing · " + contact.area : "Roommate · " + contact.area;
}

function chatAvatar(contact, size="") {
  return '<img class="chat-avatar '+size+'" src="./assets/'+contact.id+'.webp" width="44" height="44" alt="">';
}

function bubble(from, text, time=Date.now()) {
  return {from,text,time};
}

function welcome(contact) {
  if (isRental(contact)) {
    return "Hi! Thanks for checking out "+contact.name+". I can help with a tour, monthly costs, or your move-in date. What would you like to know?";
  }
  return "Hey, I’m "+contact.name.split(" ")[0]+"! I’m looking around "+contact.area+". What are you hoping for in a roommate or a place?";
}

function initMessages() {
  if (!Object.keys(state.chats).length) {
    const yesterday=Date.now()-86400000;
    state.chats.yard=[
      bubble("them","Hi! Thanks for checking out The Yard Ann Arbor. Let me know if you have questions about the apartment or want to plan a tour.",yesterday),
      bubble("me","I’d love to see the one-bedroom. Is there anything I should bring to the tour?",yesterday+600000),
      bubble("them","Bring your questions and a rough move-in date. You can also ask to see the exact layout and check what comes with the furnished package.",yesterday+900000),
    ];
    state.chats.sofia=[
      bubble("them","Hey, I’m Sofia! I’m looking for a place near North Campus. Are you looking in that area too?",yesterday-1800000),
    ];
  }

  const matching=state.messages.filter(message=>chatContacts.some(contact=>contact.name===message.to));
  for (const message of [...matching].reverse()) {
    const contact=chatContacts.find(entry=>entry.name===message.to);
    (state.chats[contact.id] ||= []).push(bubble("me",message.text));
  }
  state.messages=state.messages.filter(message=>!matching.includes(message));
  store();
  openChatFromUrl();
  window.addEventListener("popstate",openChatFromUrl);
  main.addEventListener("click", event=>{
    const open=event.target.closest("[data-chat]");
    if (open) {
      event.preventDefault();
      goToChat(open.dataset.chat);
    }
    if (event.target.closest("[data-chat-back]")) goToChat("");
  });
  main.addEventListener("input",event=>{
    if(event.target.name==="chat-text") drafts.set(activeChat.id,event.target.value);
    if(event.target.id==="chat-search") renderChatList();
  });
  main.addEventListener("keydown",event=>{
    if (event.target.name==="chat-text" && event.key==="Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      event.target.form.requestSubmit();
    }
  });
  main.addEventListener("submit",sendChat);
}

function goToChat(id) {
  const next=id?"#chat="+encodeURIComponent(id):"#conversations";
  history.pushState(null,"",next);
  openChatFromUrl();
  if (id) main.querySelector("[name=chat-text]").focus({preventScroll:true});
  else main.querySelector("#chat-search").focus({preventScroll:true});
}

function openChatFromUrl() {
  const hash=location.hash;
  const id=hash==="#conversations"?"":new URLSearchParams(hash.slice(1)).get("chat")||new URLSearchParams(location.search).get("id");
  const direct=chatContacts.find(contact=>contact.id===id);
  chatting=Boolean(direct);
  const latest=chatContacts.filter(contact=>state.chats[contact.id]?.length)
    .sort((a,b)=>lastMessage(b.id).time-lastMessage(a.id).time)[0];
  activeChat=direct || latest || chatContacts[0];
  if (!state.chats[activeChat.id]?.length) {
    state.chats[activeChat.id]=[bubble("them",welcome(activeChat))];
    store();
  }

  main.innerHTML='<div class="wrap inside chat-page"><div class="pagehead chat-pagehead"><h1>Messages</h1><p>Demo chat with leasing contacts and potential roommates.</p></div>'+
    '<div class="chat-shell'+(chatting?' is-chatting':'')+'"><aside class="chat-sidebar" aria-label="Conversations"><label class="chat-search" for="chat-search">Conversations<input id="chat-search" type="search" placeholder="Search by name or apartment"></label><div id="chat-list" class="chat-list"></div></aside>'+
    '<section class="chat-panel" aria-label="Conversation with '+esc(activeChat.name)+'"><div class="chat-heading"><button type="button" class="btn chat-back" data-chat-back aria-label="Back to conversations">‹</button>'+
    chatAvatar(activeChat)+'<div><h2>'+esc(activeChat.name)+'</h2><p>'+esc(chatLabel(activeChat))+'</p></div><span class="chat-demo">Demo replies</span></div>'+
    '<div class="chat-log" role="log" aria-label="Message history" tabindex="0"><div class="chat-history"></div><div class="chat-typing" role="status"></div></div>'+
    '<form class="chat-composer"><label for="chat-text" class="sr-only">Message</label><textarea id="chat-text" name="chat-text" rows="2" maxlength="800" placeholder="Write a message…" required></textarea><button class="btn primary" type="submit">Send <span aria-hidden="true">↗</span></button></form></section></div></div>';
  main.querySelector("#chat-text").value=drafts.get(activeChat.id)||"";
  updateChat();
}

function visibleMessages(id) {
  const now=Date.now();
  return (state.chats[id]||[]).filter(message=>message.time<=now).sort((a,b)=>a.time-b.time);
}

function lastMessage(id) {
  return visibleMessages(id).at(-1);
}

function renderChatList() {
  const query=main.querySelector("#chat-search").value.trim().toLowerCase();
  const matches=chatContacts.filter(contact=>[contact.name,chatLabel(contact)].join(" ").toLowerCase().includes(query));
  const threads=matches.filter(contact=>state.chats[contact.id]?.length)
    .sort((a,b)=>(lastMessage(b.id)?.time||0)-(lastMessage(a.id)?.time||0));
  const other=matches.filter(contact=>!state.chats[contact.id]?.length);
  const rows=contacts=>contacts.map(contact=>{
    const message=lastMessage(contact.id);
    const current=contact.id===activeChat.id;
    return '<a class="chat-row" href="./'+url("messages",contact.id)+'" data-chat="'+contact.id+'"'+(current?' aria-current="page"':'')+'>'+
      chatAvatar(contact,'small')+'<div class="chat-row-text"><strong>'+esc(contact.name)+'</strong><span>'+
      (message?(message.from==="me"?"You: ":"")+esc(message.text):esc(chatLabel(contact)))+'</span></div>'+
      (message?'<time datetime="'+new Date(message.time).toISOString()+'">'+shortTime(message.time)+'</time>':'')+'</a>';
  }).join("");
  main.querySelector("#chat-list").innerHTML=rows(threads)+(other.length?'<p class="chat-directory-label">Start a conversation</p>'+rows(other):"")+
    (!matches.length?'<p class="chat-directory-label">No contacts match that search.</p>':"");
}

function shortTime(time) {
  const date=new Date(time);
  return date.toDateString()===new Date().toDateString()
    ? date.toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"})
    : date.toLocaleDateString("en-US",{month:"short",day:"numeric"});
}

function updateChat() {
  renderChatList();
  const log=main.querySelector(".chat-log");
  const historyNode=log.querySelector(".chat-history");
  const shouldScroll=!historyNode.children.length || log.scrollHeight-log.scrollTop-log.clientHeight<100;
  let day="";
  historyNode.innerHTML=visibleMessages(activeChat.id).map(message=>{
    const date=new Date(message.time);
    const dateKey=date.toDateString();
    const marker=dateKey===day?"":'<p class="chat-date">'+(dateKey===new Date().toDateString()?"Today":date.toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"}))+'</p>';
    day=dateKey;
    const mine=message.from==="me";
    return marker+'<div class="chat-turn '+(mine?'is-mine':'')+'">'+(mine?"":chatAvatar(activeChat,'tiny'))+
      '<div><span class="sr-only">'+(mine?"You":esc(activeChat.name))+': </span><p class="chat-bubble">'+esc(message.text)+'</p><time datetime="'+date.toISOString()+'">'+date.toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"})+'</time></div></div>';
  }).join("");
  const now=Date.now();
  const pending=(state.chats[activeChat.id]||[]).some(message=>message.from==="them" && message.time>now);
  log.querySelector(".chat-typing").textContent=pending?activeChat.name+" is typing…":"";
  if (shouldScroll) log.scrollTop=log.scrollHeight;
  clearTimeout(chatTimer);
  const due=Object.values(state.chats).flat().filter(message=>message.time>now).map(message=>message.time);
  if (due.length) chatTimer=setTimeout(updateChat,Math.min(...due)-now+35);
}

function simulatedReply(contact, text) {
  const rental=isRental(contact);
  const rule=replyRules.findIndex(([pattern])=>pattern.test(text));
  if (rule===1) {
    if (!rental) return "My monthly budget is around "+money(contact.budget)+". Does that fit what you had in mind? I’d like to talk about how we’d split utilities, too.";
    const notes=listingNotes[contact.id];
    return "The sample base rent is "+money(contact.rent)+" per month. With estimated utilities it’s about "+money(contact.rent+notes.utilities)+", before any optional fees. The sample deposit is "+money(notes.deposit)+".";
  }
  if (rule===2) {
    if (!rental) return "I’m hoping to move in around "+contact.month+". What timing works for you? I can be a little flexible if we find a good fit.";
    const date=new Date(contact.available+"T00:00:00Z").toLocaleDateString("en-US",{dateStyle:"long",timeZone:"UTC"});
    return "This sample listing shows "+date+" as the earliest move-in date. The example lease is "+listingNotes[contact.id].lease+". What date are you aiming for?";
  }
  if (rule===3 && rental) {
    return contact.pet?"This example apartment is listed as pet friendly. In a real lease, ask about pet rent, deposits and any restrictions.":"This example listing doesn’t show a pet-friendly option. I’d confirm the policy before planning around it.";
  }
  if (rule!==-1) return replyRules[rule][rental?1:2];

  const followUps=rental?[
    "Thanks for reaching out. What matters most for your search: monthly cost, the move-in date, or seeing the apartment in person?",
    "That’s helpful. If you’re comparing homes, I can also talk through what’s included in the rent or what to check on a tour.",
    "Got it. Are there any must-haves for your apartment, such as parking, laundry, or space to work from home?",
  ]:[
    "Thanks for the message! I’d love to hear what a typical week looks like for you and what you want in a shared home.",
    "That’s helpful to know. I usually prefer "+roommateNotes[contact.id].schedule.toLowerCase()+". How does that fit with your schedule?",
    "Sounds good. Would you want to compare a few neighborhoods or talk through chores, guests and shared expenses first?",
  ];
  const sent=state.chats[contact.id].filter(message=>message.from==="me").length;
  return followUps[sent%followUps.length];
}

function sendChat(event) {
  if (!event.target.matches(".chat-composer")) return;
  event.preventDefault();
  const input=event.target.elements["chat-text"];
  const text=input.value.trim();
  if (!text) { input.focus(); return; }
  const thread=state.chats[activeChat.id];
  const now=Date.now();
  const lastReply=thread.at(-1)?.time||0;
  thread.push(bubble("me",text,now),bubble("them",simulatedReply(activeChat,text),Math.max(now+1200,lastReply+600)));
  drafts.delete(activeChat.id);
  input.value="";
  store();
  updateChat();
  const log=main.querySelector(".chat-log");
  log.scrollTop=log.scrollHeight;
  input.focus({preventScroll:true});
}

