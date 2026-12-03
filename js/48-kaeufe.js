/* Kaeufe: Wuerfelkerne ueber Google Play.
   ------------------------------------------------------------------
   Die Android-Huelle haengt window.DiceDuelBilling an (BillingBridge.java).
   Ohne sie (Browser) bleiben die Kaufknoepfe gesperrt.

   Es gibt keinen Server und kein eigenes Konto: der Kauf haengt am
   Google-Play-Konto, die Kerne landen im lokalen Spielstand beim Profil,
   das beim Kauf im Shop ausgewaehlt war (Play merkt sich die Profil-ID).

   Ablauf, damit jeder Kauf genau einmal zaehlt:
   1. Play meldet einen bezahlten Kauf (sofort oder beim naechsten Start).
   2. Steht sein Token schon in saveData.kaeufe.offen, wurde er bereits
      gutgeschrieben: nur noch verbrauchen.
   3. Sonst Kerne gutschreiben, Token merken, speichern. Klappt das
      Speichern nicht, wird alles zurueckgenommen und der Kauf bleibt offen.
   4. Erst dann bei Play verbrauchen. Bestaetigt Play das, faellt der Token
      aus "offen" heraus; im Verlauf bleibt nur die Bestellnummer.
   Ein Kauf, der nie verbraucht wird, erstattet Google nach drei Tagen;
   deshalb fragt das Spiel bei jedem Start und beim Zurueckkehren in die
   App nach offenen Kaeufen. */
(() => {
  "use strict";

  // Produkt-IDs in der Play Console -> Kerne je Paket.
  const MENGEN=Object.freeze({kerne_1:35,kerne_2:200,kerne_3:500,kerne_4:1500});
  const VERLAUF_MAX=100;

  const tr=value=>window.t?window.t(String(value)):String(value);
  const bruecke=()=>{
    const b=window.DiceDuelBilling;
    return b&&typeof b.kaufen==="function"?b:null;
  };

  const preise={};          // produkt -> lokalisierter Preis aus Play
  let laeuft=null;          // Produkt, dessen Kaufdialog gerade offen ist
  let meldung=null;         // {text,art} fuer den Shop
  const beobachter=new Set();

  function buch(){
    if(typeof saveData!=="object"||!saveData) return null;
    const k=saveData.kaeufe&&typeof saveData.kaeufe==="object"&&!Array.isArray(saveData.kaeufe)?saveData.kaeufe:{};
    if(!k.offen||typeof k.offen!=="object"||Array.isArray(k.offen)) k.offen={};
    if(!Array.isArray(k.verlauf)) k.verlauf=[];
    saveData.kaeufe=k;
    return k;
  }
  const speichern=()=>typeof saveGameData==="function"?saveGameData()!==false:false;
  const melde=(text,art="info")=>{meldung={text,art};aendern();};
  function aendern(){
    beobachter.forEach(f=>{try{f();}catch(_err){}});
  }

  function zielProfil(profilId){
    if(typeof getProfile!=="function"||!Array.isArray(saveData?.profiles)) return null;
    const direkt=profilId?getProfile(profilId):null;
    if(direkt) return direkt;
    // Profil inzwischen geloescht oder Kauf ohne Profil-ID: das im Shop
    // gewaehlte Profil, sonst das erste.
    const gewaehlt=document.getElementById("prestigeShopProfileSelect")?.value;
    return (gewaehlt&&getProfile(gewaehlt))||saveData.profiles[0]||null;
  }

  function mengeVon(e){
    const anzahl=Math.max(1,Math.floor(Number(e.anzahl)||1));
    return (Array.isArray(e.produkte)?e.produkte:[]).reduce((s,id)=>s+(MENGEN[id]||0),0)*anzahl;
  }

  function gutschreiben(e){
    const b=buch(),br=bruecke();
    if(!b||!br||!e.token) return;
    if(b.offen[e.token]){br.verbrauchen(e.token);return;}
    const menge=mengeVon(e);
    if(!menge) return;
    const profil=zielProfil(e.profilId);
    if(!profil){
      // Ohne Profil kein Guthaben: der Kauf bleibt bei Play offen und wird
      // nachgeholt, sobald es ein Profil gibt.
      melde(tr("Kauf erhalten. Erstelle ein Profil, dann werden die Würfelkerne gutgeschrieben."),"warnung");
      return;
    }
    const w=window.WDShop?.wallet?window.WDShop.wallet(profil):null;
    if(!w) return;
    const eintrag={produkt:(e.produkte||[]).join(","),menge,profilId:profil.id,bestellung:String(e.bestellung||""),zeit:Number(e.zeit)||Date.now()};
    w.kerne+=menge;
    b.offen[e.token]=eintrag;
    b.verlauf.unshift(eintrag);
    if(b.verlauf.length>VERLAUF_MAX) b.verlauf.length=VERLAUF_MAX;
    if(!speichern()){
      w.kerne-=menge;
      delete b.offen[e.token];
      b.verlauf.shift();
      melde(tr("Der Spielstand konnte nicht gespeichert werden. Der Kauf wird beim nächsten Start nachgeholt."),"warnung");
      return;
    }
    br.verbrauchen(e.token);
    try{if(typeof renderProfiles==="function") renderProfiles();}catch(_err){}
    melde(`+${menge} ${tr("Würfelkerne für")} ${profil.name}`,"erfolg");
  }

  function verbraucht(e){
    const b=buch();
    if(!b||!e.token||!b.offen[e.token]) return;
    if(!e.ok) return; // bleibt offen, naechster Abgleich versucht es erneut
    delete b.offen[e.token];
    speichern();
  }

  function fehlertext(e){
    if(e.grund==="schon_gekauft") return tr("Ein früherer Kauf war noch offen und wird jetzt gutgeschrieben. Danach kannst du erneut kaufen.");
    if(e.grund==="setup"||e.code===3) return tr("Google Play ist gerade nicht erreichbar. Bitte versuche es später erneut.");
    if(e.code===2||e.code===-1||e.code===6) return tr("Verbindung zu Google Play unterbrochen. Bitte versuche es erneut.");
    return `${tr("Kauf nicht möglich")} (${tr("Code")} ${e.code??"?"}).`;
  }

  // Einstieg fuer BillingBridge.java.
  function _event(e){
    if(!e||typeof e!=="object") return;
    switch(e.typ){
      case "produkte":
        (e.produkte||[]).forEach(p=>{if(MENGEN[p.produkt]&&p.preis) preise[p.produkt]=String(p.preis);});
        aendern();
        break;
      case "kauf":
        laeuft=null;
        gutschreiben(e);
        aendern();
        break;
      case "verbraucht":
        verbraucht(e);
        break;
      case "ausstehend":
        laeuft=null;
        melde(tr("Die Zahlung ist noch nicht abgeschlossen. Die Würfelkerne kommen, sobald Google Play sie bestätigt."),"info");
        break;
      case "abbruch":
        laeuft=null;
        meldung=null;
        aendern();
        break;
      case "fehler": {
        const warKauf=!!laeuft;
        laeuft=null;
        // Fehler beim stillen Abgleich im Hintergrund nicht anzeigen.
        if(warKauf||e.grund==="schon_gekauft") melde(fehlertext(e),"warnung");
        else aendern();
        break;
      }
    }
  }

  function kaufe(produkt,profilId){
    const br=bruecke();
    if(!br||!MENGEN[produkt]||!preise[produkt]||laeuft) return false;
    laeuft=produkt;
    meldung=null;
    aendern();
    try{br.kaufen(produkt,String(profilId||""));}
    catch(_err){laeuft=null;melde(fehlertext({}),"warnung");return false;}
    return true;
  }

  function abgleichen(){
    const br=bruecke();
    if(!br) return;
    try{
      if(Object.keys(preise).length<Object.keys(MENGEN).length) br.produkteLaden();
      br.offeneKaeufe();
    }catch(_err){}
  }

  window.WDKaeufe=Object.freeze({
    MENGEN,
    verfuegbar:()=>!!bruecke(),
    preis:produkt=>preise[produkt]||"",
    laeuft:()=>laeuft,
    meldung:()=>meldung,
    meldungLeeren:()=>{meldung=null;},
    kaufe,
    abgleichen,
    beobachte:f=>{beobachter.add(f);return()=>beobachter.delete(f);},
    _event
  });

  if(bruecke()){
    if(document.readyState==="complete") setTimeout(abgleichen,0);
    else window.addEventListener("load",()=>setTimeout(abgleichen,0),{once:true});
    document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible") abgleichen();});
  }
})();
