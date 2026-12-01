/* Werbung: nur belohnte Videos (AdMob ueber AdsBridge.java).
   ------------------------------------------------------------------
   Die Android-Huelle haengt window.DiceDuelWerbung an. Ohne sie (Browser)
   gibt es keine Werbeknoepfe. Eine Werbung startet nur, wenn der Spieler
   einen Knopf fuer eine Belohnung tippt.

   Belohnungen (Vorgabe Seb 01.12.):
   - Tageskisten: GRATIS_PRO_TAG kleine Common-Kisten pro Tag im Shop.
   - Zeitkiste: alle ZEITKISTE_STUNDEN eine Common-Kiste in der Kampagne.
   Die Zaehler gelten fuer das Geraet (saveData.werbung), nicht pro Profil,
   sonst liessen sie sich mit Zweitprofilen vervielfachen.

   Datenschutz: Die EU-Einwilligung fragt die Huelle beim Start (Google
   UMP). In den Einstellungen steht ein Knopf, um sie zu aendern, sobald
   UMP das verlangt. */
(() => {
  "use strict";
  const GRATIS_PRO_TAG=2;
  const ZEITKISTE_STUNDEN=4;
  const ZEITKISTE_MS=ZEITKISTE_STUNDEN*3600*1000;

  const tr=value=>window.t?window.t(String(value)):String(value);
  const esc=s=>typeof escapeHtml==="function"?escapeHtml(String(s)):String(s);
  const artwork=kind=>typeof window.WDButtonArtwork==="function"?window.WDButtonArtwork(kind):"";
  const rev=()=>typeof ASSET_REV!=="undefined"?ASSET_REV:"0";
  const bruecke=()=>{
    const b=window.DiceDuelWerbung;
    return b&&typeof b.zeigen==="function"?b:null;
  };

  /* ---------- Kern: Video zeigen ---------- */
  let laufend=null; // {zweck,belohnt,beiBelohnung,fertig}
  const beobachter=new Set();
  const aendern=()=>beobachter.forEach(f=>{try{f();}catch(_err){}});

  function bereit(){
    const b=bruecke();
    try{return !!b&&!laufend&&!!b.bereit();}catch(_err){return false;}
  }
  function laden(){try{bruecke()?.laden?.();}catch(_err){}}

  /* Zeigt ein Video. beiBelohnung laeuft, sobald AdMob die Belohnung
     meldet (noch waehrend das Video offen ist); fertig(belohnt) laeuft,
     wenn es geschlossen ist. */
  function zeige(zweck,beiBelohnung,fertig){
    const b=bruecke();
    if(!b||laufend||!bereit()) return false;
    laufend={zweck,belohnt:false,beiBelohnung,fertig};
    aendern();
    try{b.zeigen(String(zweck));}
    catch(_err){laufend=null;aendern();return false;}
    return true;
  }

  function _event(e){
    if(!e||typeof e!=="object") return;
    const l=laufend;
    if(e.typ==="belohnung"&&l&&e.zweck===l.zweck&&!l.belohnt){
      l.belohnt=true;
      try{l.beiBelohnung?.();}catch(err){console.warn("[DiceDuel] Belohnung",err);}
      return;
    }
    if((e.typ==="geschlossen"||e.typ==="fehler")&&l&&e.zweck===l.zweck){
      laufend=null;
      if(e.typ==="fehler") meldung=tr("Das Video konnte nicht gestartet werden. Bitte versuche es gleich noch einmal.");
      try{l.fertig?.(l.belohnt);}catch(err){console.warn("[DiceDuel] Werbung",err);}
    }
    aendern();
  }

  /* ---------- Zaehler im Spielstand ---------- */
  const heute=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;};
  function stand(){
    if(typeof saveData!=="object"||!saveData) return {tag:heute(),tageskisten:0,zeitkiste:0};
    const w=saveData.werbung&&typeof saveData.werbung==="object"&&!Array.isArray(saveData.werbung)?saveData.werbung:{};
    if(w.tag!==heute()){w.tag=heute();w.tageskisten=0;}
    w.tageskisten=Math.max(0,Math.floor(Number(w.tageskisten)||0));
    w.zeitkiste=Math.max(0,Number(w.zeitkiste)||0);
    // Uhr zurueckgestellt: Zeitkiste nicht ewig sperren.
    if(w.zeitkiste>Date.now()+ZEITKISTE_MS) w.zeitkiste=0;
    saveData.werbung=w;
    return w;
  }
  const tageskistenUebrig=()=>Math.max(0,GRATIS_PRO_TAG-stand().tageskisten);
  const zeitkisteIn=()=>Math.max(0,stand().zeitkiste+ZEITKISTE_MS-Date.now());
  function dauerText(ms){
    const min=Math.ceil(ms/60000),h=Math.floor(min/60),m=min%60;
    return h?`${h} h ${String(m).padStart(2,"0")} min`:`${m} min`;
  }

  /* ---------- Gratis-Kiste ---------- */
  let meldung="";
  function gratisKiste(art,profil,nachher){
    if(!profil||!window.WDShop) return;
    if(art==="tag"&&tageskistenUebrig()<=0) return;
    if(art==="zeit"&&zeitkisteIn()>0) return;
    meldung="";
    let ergebnis=null;
    const ok=zeige(art==="tag"?"tageskiste":"zeitkiste",()=>{
      // Belohnung sofort buchen und speichern, die Kiste oeffnet nach dem Video.
      const w=stand();
      ergebnis=window.WDShop.ziehe(profil,"common");
      if(!ergebnis) return;
      if(art==="tag") w.tageskisten++;
      else w.zeitkiste=Date.now();
      if(typeof saveGameData==="function") saveGameData();
    },()=>{
      if(!ergebnis){nachher?.();return;}
      try{if(typeof renderProfiles==="function") renderProfiles();}catch(_err){}
      window.WDKiste?.oeffne?.({
        modus:"shop",stufe:"common",titel:tr("Gratis-Kiste"),
        karten:[{key:ergebnis.designKey,name:ergebnis.name,bild:ergebnis.bild?`${ergebnis.bild}?v=${rev()}`:"",seltenheit:ergebnis.seltenheit,duplikat:ergebnis.duplikat,rueckgabe:ergebnis.rueckgabe,rueckfall:ergebnis.rueckfall}],
        beimSchliessen:()=>{nachher?.();aendern();}
      });
    });
    if(!ok){meldung=tr("Das Video lädt noch. Bitte versuche es gleich noch einmal.");laden();aendern();}
  }

  /* HTML fuer eine Gratis-Kisten-Karte. art: "tag" (Shop) oder "zeit"
     (Kampagne). Leer ohne Werbung (Browser). */
  function karte(art){
    if(!bruecke()) return "";
    let unter,frei;
    if(art==="tag"){
      const rest=tageskistenUebrig();
      frei=rest>0;
      unter=frei?`${rest} / ${GRATIS_PRO_TAG} ${tr("heute übrig")}`:tr("Morgen gibt es neue Gratis-Kisten.");
    }else{
      const warten=zeitkisteIn();
      frei=warten<=0;
      unter=frei?tr(`Alle ${ZEITKISTE_STUNDEN} Stunden eine neue Kiste`):`${tr("Nächste Gratis-Kiste in")} ${dauerText(warten)}`;
    }
    const fertig=frei&&bereit();
    if(frei&&!fertig) laden();
    const knopfText=laufend?tr("Video läuft …"):!frei?tr("Noch nicht bereit"):fertig?tr("Video ansehen"):tr("Video lädt …");
    return `<div class="werbung-gratis" data-gratis="${art}">
        <img class="werbung-gratis-bild" src="assets/ui/v28/png/chests/common/chest-common-closed.webp?v=${rev()}" alt="" draggable="false" aria-hidden="true">
        <div class="werbung-gratis-text"><strong>${tr("Gratis-Kiste")}</strong><span>${esc(unter)}</span>${meldung?`<em role="status">${esc(meldung)}</em>`:""}</div>
        ${art==="tag"
          ?`<button type="button" class="prestige-item-action prestige-item-buy werbung-gratis-knopf" data-gratis-knopf="tag" ${fertig?"":"disabled"}>${artwork("gold")}<span>▶ ${esc(knopfText)}</span></button>`
          :frei?`<button type="button" class="good werbung-gratis-knopf" data-gratis-knopf="zeit" ${fertig?"":"disabled"}>▶ ${esc(knopfText)}</button>`:""}
      </div>`;
  }
  function binde(container,art,profilFn,nachher){
    container?.querySelectorAll(`[data-gratis-knopf="${art}"]`).forEach(b=>b.onclick=e=>{
      e.preventDefault();
      gratisKiste(art,profilFn(),nachher);
    });
  }

  /* ---------- Kampagne: Zeitkiste ---------- */
  const kampagne=document.getElementById("campaignScreen");
  const kampagnenProfil=()=>{
    const id=document.getElementById("campaignProfileSelect")?.value;
    return typeof getProfile==="function"&&id?getProfile(id):null;
  };
  function renderKampagne(){
    if(!kampagne||kampagne.classList.contains("hidden")) return;
    let box=document.getElementById("werbungZeitkiste");
    const html=kampagnenProfil()?karte("zeit"):"";
    if(!html){box?.remove();return;}
    if(!box){
      box=document.createElement("div");box.id="werbungZeitkiste";
      const ziel=document.getElementById("campaignPath");
      if(ziel) ziel.before(box); else kampagne.appendChild(box);
    }
    box.innerHTML=html;
    binde(box,"zeit",kampagnenProfil,renderKampagne);
  }

  /* ---------- Kampagne: Wiederbelebung ----------
     Fallen alle Helden, fragt js/06-campaign.js (checkCampaignWinner) hier
     nach, bevor der Kampf als verloren zaehlt. Einmal pro Kampf: nach einem
     Video kommen alle Helden mit halben Lebenspunkten zurueck und der
     naechste Zug beginnt. Nicht im Boss Rush. */
  const benutzt=new WeakSet(); // players-Arrays, deren Kampf schon wiederbelebt hat
  let wiederOffen=false,wiederFenster=null;
  const heldenIndizes=()=>players.map((p,i)=>p.campaignTeam==="hero"?i:null).filter(i=>i!=null);

  function wiederFensterBauen(){
    if(wiederFenster) return wiederFenster;
    wiederFenster=document.createElement("div");
    wiederFenster.id="wiederbelebungOverlay";
    wiederFenster.className="utility-overlay wiederbelebung-overlay hidden";
    wiederFenster.setAttribute("role","dialog");wiederFenster.setAttribute("aria-modal","true");
    document.body.appendChild(wiederFenster);
    return wiederFenster;
  }
  function wiederFensterZeigen(){
    const el=wiederFensterBauen(),mehrere=heldenIndizes().length>1;
    const fertig=bereit();
    if(!fertig) laden();
    el.innerHTML=`<div class="utility-panel wiederbelebung-panel">
        <div class="utility-kicker">${tr("Zweite Chance")}</div>
        <div class="utility-title">${tr("Weiterkämpfen?")}</div>
        <p>${tr(mehrere?"Sieh dir ein kurzes Video an und eure Helden kommen mit halben Lebenspunkten zurück.":"Sieh dir ein kurzes Video an und dein Held kommt mit halben Lebenspunkten zurück.")} ${tr("Einmal pro Kampf.")}</p>
        <div class="utility-actions">
          <button type="button" class="good" data-wieder="ja" ${fertig&&!laufend?"":"disabled"}>▶ ${tr(laufend?"Video läuft …":fertig?"Video ansehen":"Video lädt …")}</button>
          <button type="button" class="secondary" data-wieder="nein" ${laufend?"disabled":""}>${tr("Aufgeben")}</button>
        </div>
      </div>`;
    el.querySelector('[data-wieder="ja"]').onclick=wiederAnsehen;
    el.querySelector('[data-wieder="nein"]').onclick=()=>wiederEnde(false);
    el.classList.remove("hidden");
  }
  function wiederAnsehen(){
    let belohnt=false;
    const ok=zeige("wiederbelebung",()=>{belohnt=true;},()=>wiederEnde(belohnt));
    if(!ok){laden();wiederFensterZeigen();}
  }
  function wiederEnde(belohnt){
    if(!wiederOffen) return;
    wiederOffen=false;
    wiederFenster?.classList.add("hidden");
    if(belohnt){
      const helden=heldenIndizes();
      helden.forEach(i=>{
        const p=players[i];
        const max=typeof maxHpForPlayer==="function"?maxHpForPlayer(p):(p.maxHp||p.hp||20);
        p.hp=Math.max(1,Math.ceil(max/2));
        const pos=roundEliminationOrder.indexOf(i);
        if(pos>=0) roundEliminationOrder.splice(pos,1);
      });
      if(helden.includes(lastPlaceIndex)) lastPlaceIndex=roundEliminationOrder[0]??null;
      try{addLog(`💖 ${tr("Zweite Chance")}: ${helden.map(i=>players[i].name).join(", ")} ${tr("kämpfen weiter.")}`);}catch(_err){}
      try{renderPlayers();}catch(_err){}
      advanceTurn();
    }else{
      checkWinner(); // jetzt ohne Angebot: Kampf regulär verloren
    }
  }
  /* Gibt true zurueck, wenn die Wiederbelebung angeboten wird (oder schon
     offen ist); dann darf die Niederlage noch nicht gebucht werden. */
  function wiederbelebungAnbieten(){
    if(wiederOffen) return true;
    if(!bruecke()||typeof players==="undefined"||!Array.isArray(players)) return false;
    if(window.WDBossRush?.isActive?.()||window.WDTrioBossRush?.isActive?.()) return false;
    if(benutzt.has(players)) return false;
    benutzt.add(players);
    wiederOffen=true;
    try{clearBotAutomation();}catch(_err){}
    wiederFensterZeigen();
    return true;
  }
  beobachter.add(()=>{if(wiederOffen&&!laufend&&wiederFenster&&!wiederFenster.classList.contains("hidden")) wiederFensterZeigen();});

  /* ---------- Einstellungen: Einwilligung aendern ---------- */
  function renderEinstellungen(){
    const b=bruecke(),screen=document.getElementById("settingsScreen");
    if(!b||!screen) return;
    let noetig=false;
    try{noetig=!!b.datenschutzNoetig();}catch(_err){}
    let zeile=document.getElementById("werbungDatenschutz");
    if(!noetig){zeile?.remove();return;}
    if(zeile) return;
    const karte=screen.querySelector(".menu-info-card");
    if(!karte) return;
    zeile=document.createElement("div");zeile.id="werbungDatenschutz";zeile.className="setting-row";
    zeile.innerHTML=`<div><div class="setting-label">${tr("Datenschutz und Werbung")}</div><div class="setting-desc">${tr("Einwilligung für personalisierte Werbung ansehen oder ändern.")}</div></div><button type="button" class="secondary">${tr("Ändern")}</button>`;
    zeile.querySelector("button").onclick=()=>{try{b.datenschutzOeffnen();}catch(_err){}};
    karte.appendChild(zeile);
  }

  if(bruecke()){
    const sichtbar=el=>el&&!el.classList.contains("hidden");
    const settings=document.getElementById("settingsScreen");
    const obs=new MutationObserver(()=>{
      if(sichtbar(kampagne)) renderKampagne();
      if(sichtbar(settings)) renderEinstellungen();
    });
    [kampagne,settings].filter(Boolean).forEach(el=>obs.observe(el,{attributes:true,attributeFilter:["class"]}));
    kampagne?.addEventListener("change",e=>{if(e.target?.id==="campaignProfileSelect") renderKampagne();});
    beobachter.add(renderKampagne);
    // Countdown und "Video bereit" nachziehen, solange die Kampagne offen ist.
    setInterval(()=>{if(sichtbar(kampagne)) renderKampagne();},30000);
  }

  window.WDWerbung=Object.freeze({
    GRATIS_PRO_TAG,ZEITKISTE_STUNDEN,
    verfuegbar:()=>!!bruecke(),
    bereit,laden,zeige,karte,binde,wiederbelebungAnbieten,
    beobachte:f=>{beobachter.add(f);return()=>beobachter.delete(f);},
    _event
  });
})();
