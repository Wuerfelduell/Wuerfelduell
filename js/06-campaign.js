  // Im Kampf entscheidet der Modus; auf der Karte müssen auch Start/Refresh routen.
  // Ausgenommen refreshButton: der Knopf gehört zum Bildschirm, nicht zum Modus.
  // js/15-app.js rendert beide Karten nacheinander, und dabei liefert der
  // Verteiler beide Male dasselbe Modul - der zweite Knopf bliebe stehen.
  Object.defineProperty(window,"WDBossRush",{get(){
    if(trioCampaignMode||(!campaignMode&&gameContext?.returnScreen==="trio"))return window.WDTrioBossRush;
    if(duoCampaignMode||(!campaignMode&&gameContext?.returnScreen==="duo"))return window.WDDuoBossRush;
    return null;
  }});
  function currentEncounterObject(){
    const rushEncounter=(duoCampaignMode||trioCampaignMode)?window.WDBossRush?.currentEncounter?.():null;
    return rushEncounter||(trioCampaignMode?trioEncounterById(trioCampaignEncounterId):(duoCampaignMode?duoEncounterById(duoCampaignEncounterId):campaignEncounterById(campaignEncounterId)));
  }
  function tx(s){ if(s==null||s==="") return s; try{ return window.t ? window.t(String(s)) : String(s); } catch{ return String(s); } }

  function resetEncounterRuntime(encounter){encounterRuntime={ruleIds:[...(ENCOUNTER_SPECIAL_RULES[encounter?.id]||[])],phaseRuleIds:[],phaseTriggered:false,phaseTriggeredIds:[],firstStrikeUsed:new Set(),armorUsed:new Set(),turnStarts:{},enemyTurnCount:0,lastHeroAttacker:null,markedHero:null,markTurns:0,markSource:null,escalationLevel:0,precisionUsed:new Set(),lastLightUsed:new Set(),arcaneUsed:new Set(),pendingOneShotDamage:{},worldMomentum:{}};}
  function encounterRuleActive(id){return !!campaignMode && (encounterRuntime.ruleIds.includes(id)||encounterRuntime.phaseRuleIds.includes(id));}
  function encounterRuleText(encounter){const ids=ENCOUNTER_SPECIAL_RULES[encounter?.id]||[];return ids.map(id=>SPECIAL_RULES[id]).filter(Boolean);}
  function bossPhaseFor(encounter){
    if(encounter&&Object.prototype.hasOwnProperty.call(encounter,"bossRushPhase"))return encounter.bossRushPhase||null;
    return BOSS_PHASES[encounter?.id]||null;
  }
  function soloCampaignHpBonusThreshold(){return 15;}
  function duoCampaignHpBonusThreshold(){return 15;}
  function trioCampaignHpBonusThreshold(){return 15;}
  function soloCampaignHpBonusSlot(encounter){return encounter?.hpBonusSlot===3?3:2;}
  function campaignGrantedSecondAbility(encounter){
    const id=Number(encounter?.grantedSecondAbility);
    return REAL_ABILITY_IDS.includes(id)?id:null;
  }

  // V27.1: Challenge-relevante Fähigkeiten werden als Encounter-Ausrüstung gestellt.
  // Explizite Ability-Challenges sind eindeutig; HP-Kosten nutzen Loaded Dice/Blutpreis
  // und Heil-Challenges Lifesteal/Fähigkeit 12 als sinnvolle Standard-Werkzeuge.
  function campaignChallengeAbilityGroups(rule){
    const groups=[];
    const add=ids=>{const clean=[...new Set(ids.map(Number).filter(id=>REAL_ABILITY_IDS.includes(id)))];if(clean.length)groups.push(clean);};
    const walk=r=>{
      if(!r)return;
      if(r.type==="all"&&Array.isArray(r.rules))r.rules.forEach(walk);
      if(["ability_use","ability_success","each_hero_ability_use","each_hero_ability_success"].includes(r.type))add([r.ability]);
      else if(r.type==="twelve_triggers_min")add([22]);
      else if(["voluntary_hp_min","team_voluntary_hp_min","each_hero_voluntary_hp_min","self_damage_min","team_self_damage_min","each_hero_self_damage_min"].includes(r.type))add([18,11]);
      else if(["healed_min","team_healed_min","each_hero_healed_min"].includes(r.type))add([2,22]);
    };
    walk(rule);
    return groups;
  }
  function campaignChallengeGrantedAbility(encounter,already=[]){
    const owned=new Set((already||[]).map(Number).filter(Boolean));
    for(const group of campaignChallengeAbilityGroups(encounter?.challenge)){
      if(group.some(id=>owned.has(id)))continue;
      const pick=group.find(id=>REAL_ABILITY_IDS.includes(id));
      if(pick!=null)return pick;
    }
    return null;
  }
  function campaignChallengeDefaultAbility(encounter){
    return campaignChallengeGrantedAbility(encounter,[]);
  }
  function campaignPrimaryAbilityPool(ids,encounter){
    const standard=campaignChallengeDefaultAbility(encounter);
    const pool=(ids||[]).filter(id=>id!==standard);
    return pool.length?pool:[...(ids||[])];
  }
  function profileCosmeticTitle(profile){const id=profile?.prestigeCosmetics?.selectedTitle;const item=PRESTIGE_SHOP_ITEMS.find(x=>x.id===id&&x.type==="title");return item?.value||"";}
  function profileCosmeticFrame(profile){const id=profile?.prestigeCosmetics?.selectedFrame;const item=PRESTIGE_SHOP_ITEMS.find(x=>x.id===id&&x.type==="frame");return item?.value||"";}
  function playerCosmeticsFromProfile(profile){return {cosmeticTitle:profileCosmeticTitle(profile),cosmeticFrame:profileCosmeticFrame(profile),attackFx:profile?.selectedAttackFx||"classic"};}
  function encounterVoluntaryCost(base){return Math.max(0,base+(encounterRuleActive("blood_tax")?1:0));}
  function encounterHealAmount(index,base){return Math.max(0,base+(campaignMode&&encounterRuleActive("blood_moon")?1:0));}
  // Das Rahmenbild der Regelleiste traegt zwei Endornamente und oben wie
  // unten eine Mittelkrone. Als gedehnter Hintergrund (center/100% 100%)
  // wurden genau diese Ornamente mitgestreckt, sobald eine lange Weltregel
  // zweizeilig wurde - die Leiste wuchs, das Bild wurde flach gequetscht.
  // Das Kachelgitter zeigt die Ornamente im Originalmassstab und dehnt nur
  // die glatten Zwischenstuecke; dieselbe Technik wie bei den Shopbuttons.
  // Die Schnitte liegen bewusst in ruhigen Bildspalten bzw. -zeilen: die
  // seitlichen Edelsteine (y 78..96) und die Kronen bleiben ungedehnt.
  function bossBarArtwork(){
    // Sechs Grenzen ergeben fuenf Zeilen, genau die fuenf Rasterzeilen im
    // Stylesheet. Mit nur fuenf Grenzen blieb die letzte Zeile leer und die
    // untere Rahmenleiste rutschte eine Spur nach oben in den Text.
    const cols=[0,88,190,322,424,512],rows=[37,70,78,96,102,130];
    const tiles=rows.slice(0,-1).flatMap((y,j)=>cols.slice(0,-1).map((x,i)=>`<svg viewBox="${x} ${y} ${cols[i+1]-x} ${rows[j+1]-y}" preserveAspectRatio="none" focusable="false"><image href="assets/ui/v28/png/frames/boss.webp?v=${ASSET_REV}" width="512" height="171"/></svg>`)).join("");
    return `<span class="encounter-rule-art" aria-hidden="true">${tiles}</span>`;
  }
  function renderEncounterRuleBanner(){
    if(!encounterRuleBanner) return;
    if(!campaignMode){encounterRuleBanner.classList.add("hidden");encounterRuleBanner.innerHTML="";return;}
    const enc=currentEncounterObject(),staticRules=encounterRuleText(enc),phase=bossPhaseFor(enc);
    // Ohne Symbol: die Leiste steht seit V28.12.28 im Infos-Blatt, und dort
    // ist Text Text - ein Zahnrad davor war nur Dekoration.
    const parts=staticRules.map(r=>`<strong>${escapeHtml(r.name)}:</strong> ${escapeHtml(r.desc)}`);
    for(const mechanic of campaignMechanicSummary?.(enc)||[]){
      if(mechanic.kind==="mutator")continue;
      const label=mechanic.kind==="rule"?tx("Weltregel"):tx("Aktive Mechanik");
      // Im mobilen Combat-HUD bleibt nur das aktive Label; die vollständige
      // Erklärung steht bereits in Welt- und Encounter-Detail.
      parts.push(`<strong>${escapeHtml(label)} · ${escapeHtml(tx(mechanic.name))}</strong>`);
    }
    // Im Boss Rush bleiben nur die Weltregeln stehen. Stufe, Boss, XP und die
    // Phasenzeile standen zusaetzlich in der Leiste und machten sie auf dem
    // Handy hoeher als den Spielbereich; die Angaben stehen ohnehin auf den
    // Karten und im Abschlussfenster.
    const bossRush=!!window.WDBossRush?.isActive?.();
    if(phase&&!bossRush){
      const phases=Array.isArray(phase.phases)?phase.phases:[phase];
      const triggered=new Set(encounterRuntime.phaseTriggeredIds||[]);
      const next=phases.map((entry,index)=>({entry,index})).filter(item=>!triggered.has(item.index)).sort((a,b)=>(b.entry.threshold||.5)-(a.entry.threshold||.5))[0];
      const currentNumber=Math.min(phases.length+1,triggered.size+1);
      if(next){
        parts.push(`<span class="phase-live">${escapeHtml(tx(`Phase ${currentNumber}`))} · ${escapeHtml(tx("Nächster Übergang"))}: ${Math.round((next.entry.threshold||.5)*100)} % · ${escapeHtml(next.entry.title)}</span>`);
      }else{
        parts.push(`<span class="phase-live">${escapeHtml(tx("Finalphase aktiv"))}</span>`);
      }
    }
    // Ein Wrapper, weil die Leiste ein Flex-Container ist: ohne ihn wird jedes
    // <strong> zu einem eigenen Flex-Element neben dem Beschreibungstext, und
    // Regelname und Erklärung stehen nebeneinander statt in einem Textfluss.
    encounterRuleBanner.classList.toggle("hidden",parts.length===0);
    if(!parts.length){encounterRuleBanner.innerHTML="";return;}
    // renderAll() ruft die Leiste bei jedem Wurf neu auf. Das Rahmengitter
    // bleibt deshalb stehen und nur der Text wird ersetzt; sonst baut der
    // Browser pro Zug 25 SVG-Kacheln neu auf.
    let text=encounterRuleBanner.querySelector(":scope > .encounter-rule-text");
    if(!text||!encounterRuleBanner.querySelector(":scope > .encounter-rule-art")){
      encounterRuleBanner.innerHTML=`${bossBarArtwork()}<span class="encounter-rule-text"></span>`;
      text=encounterRuleBanner.querySelector(":scope > .encounter-rule-text");
    }
    text.innerHTML=parts.join("<br>");
  }
  function campaignHeroIndices(){
    return players.map((p,i)=>p?.campaignTeam==="hero"?i:null).filter(i=>i!=null);
  }
  function campaignHeroFinisherSlots(){
    const heroes=campaignHeroIndices();
    const slots=[];
    (campaignMetrics.killHeroes||[]).forEach(h=>{
      if(h==null||h==="")return;
      const n=Number(h);
      if(!Number.isInteger(n))return;
      const slot=heroes.indexOf(n)+1;
      if(slot>0)slots.push(slot);
    });
    return slots;
  }

  function campaignAttackSwitchesFor(heroIndex){
    const seq=(campaignMetrics.attackSequence||[]).filter(a=>String(a.hero)===String(heroIndex));
    let n=0;for(let i=1;i<seq.length;i++) if(seq[i].target!==seq[i-1].target) n++;
    return n;
  }

  function campaignFocusPasses(){
    const seq=campaignMetrics.attackSequence||[];let n=0;
    for(let i=1;i<seq.length;i++) if(seq[i].hero!==seq[i-1].hero&&seq[i].target===seq[i-1].target)n++;
    return n;
  }

  function campaignSharedTargetsCount(){
    const ids=campaignHeroIndices();if(ids.length<2)return 0;
    const sets=ids.map(i=>new Set(Object.keys(campaignMetrics.attackTargetsByHero?.[String(i)]||{})));
    return [...sets[0]].filter(k=>sets.slice(1).every(set=>set.has(k))).length;
  }

  function campaignMatchedPrefix(actual,expected){
    let n=0;while(n<actual.length&&n<expected.length&&actual[n]===expected[n])n++;return n;
  }

  function campaignChallengeProgressInfo(c,heroIndex){
    const heroes=campaignHeroIndices(),heroPos=i=>Math.max(0,heroes.indexOf(i))+1;
    const stat=i=>roundStats[i]||{};
    const need=n=>Math.max(0,Number(n)||0);
    const abilityName=id=>ABILITIES[id]?.name||`Fähigkeit ${id}`;
    let label=c?.text||c?.type||"Aufgabe",value="",failed=false;
    if(!c)return {label:tx("Aufgabe"),value:"–",failed:false};
    switch(c.type){
      case "win": label=c.progressLabel||"Encounter gewinnen";value="am Ende";break;
      case "base_over_25": label="Basiswurf über 25";value=campaignMetrics.baseOver25?"geschafft":"offen";break;
      case "turn_damage": label="Rohschaden in einem Zug";value=`${campaignMetrics.maxRawTurnDamage||0} / ${need(c.value)}`;break;
      case "finish_hp": label="HP beim Sieg";value=`aktuell ${Math.max(0,players[heroIndex]?.hp||0)} · Ziel ≥${need(c.value)}`;break;
      case "self_damage_max": {const v=stat(heroIndex).selfDamage||0;label="Eigenschaden maximal";value=`${v} / ${need(c.value)}`;failed=v>need(c.value);break;}
      case "self_damage_min": label="Eigenschaden";value=`${stat(heroIndex).selfDamage||0} / ${need(c.value)}`;break;
      case "voluntary_hp_min": label="Freiwillig bezahlte HP";value=`${stat(heroIndex).voluntaryHp||0} / ${need(c.value)}`;break;
      case "healed_min": label="Geheilte HP";value=`${stat(heroIndex).healed||0} / ${need(c.value)}`;break;
      case "twelve_triggers_min": label="12-Trigger";value=`${stat(heroIndex).twelveTriggers||0} / ${need(c.value)}`;break;
      case "attack_hits_min": label="Bester Angriff · Treffer";value=`${campaignMetrics.maxAttackHits||0} / ${need(c.value)}`;break;
      case "damage_targets_min": {const v=Object.values(campaignMetrics.rawDamageByTarget||{}).filter(x=>(Number(x)||0)>0).length;label="Verschiedene Ziele beschädigt";value=`${v} / ${need(c.value)}`;break;}
      case "kill_first_name": {const first=campaignMetrics.killOrder?.[0];label=`Erster Kill: ${c.name}`;value=first||"offen";failed=!!first&&first!==c.name;break;}
      case "kill_last_name": {const last=campaignMetrics.killOrder?.at(-1);label=`Letzter Kill: ${c.name}`;value=last?`aktuell ${last}`:"offen";break;}
      case "kill_sequence_names": {const actual=campaignMetrics.killOrder||[],expected=c.names||[],m=campaignMatchedPrefix(actual,expected);label="Kill-Reihenfolge";value=`${m} / ${expected.length}`;failed=actual.length>m;break;}
      case "active_ability_uses_max": {const ids=[3,4,11,13,18,20],v=ids.reduce((sum,id)=>sum+(campaignMetrics.abilityUses?.[String(id)]||0),0);label="Aktive Fähigkeiten maximal";value=`${v} / ${need(c.value)}`;failed=v>need(c.value);break;}
      case "ability_use": label=`${abilityName(c.ability)} benutzt`;value=`${campaignMetrics.abilityUses?.[String(c.ability)]||0} / ${need(c.count||1)}`;break;
      case "ability_success": label=`${abilityName(c.ability)} erfolgreich`;value=`${campaignMetrics.abilitySuccesses?.[String(c.ability)]||0} / ${need(c.count||1)}`;break;
      case "secondary_unlocked": label="Bonus-Fähigkeitswahl ausgelöst";value=players[heroIndex]?.campaignBonusDraftUsed?"ja":"nein";break;
      case "each_hero_ability_success": label=`${abilityName(c.ability)} je Spieler`;value=heroes.map((i,n)=>`P${n+1} ${campaignMetrics.abilitySuccessesByHero?.[String(i)]?.[String(c.ability)]||0}/${need(c.count||1)}`).join(" · ");break;
      case "all_heroes_survive": {const alive=heroes.filter(i=>players[i]?.hp>0).length;label="Alle Helden überleben";value=`${alive} / ${heroes.length}`;failed=alive<heroes.length;break;}
      case "each_hero_attack": label="Jeder greift an";value=heroes.map((i,n)=>`P${n+1} ${(campaignMetrics.heroAttacks?.[String(i)]||0)>0?"✓":"0"}`).join(" · ");break;
      case "each_hero_ability_use": label=`${abilityName(c.ability)} je Spieler`;value=heroes.map((i,n)=>`P${n+1} ${campaignMetrics.abilityUsesByHero?.[String(i)]?.[String(c.ability)]||0}/${need(c.count||1)}`).join(" · ");break;
      case "team_healed_min": {const v=heroes.reduce((sum,i)=>sum+(stat(i).healed||0),0);label="Team-Heilung";value=`${v} / ${need(c.value)}`;break;}
      case "team_self_damage_min": {const v=heroes.reduce((sum,i)=>sum+(stat(i).selfDamage||0),0);label="Team-Eigenschaden";value=`${v} / ${need(c.value)}`;break;}
      case "each_hero_self_damage_min": label="Eigenschaden je Spieler";value=heroes.map((i,n)=>`P${n+1} ${stat(i).selfDamage||0}/${need(c.value)}`).join(" · ");break;
      case "each_hero_healed_min": label="Heilung je Spieler";value=heroes.map((i,n)=>`P${n+1} ${stat(i).healed||0}/${need(c.value)}`).join(" · ");break;
      case "all_heroes_secondary_unlocked": label="Bonus-Draft bei allen";value=heroes.map((i,n)=>`P${n+1} ${players[i]?.campaignBonusDraftUsed?"✓":"–"}`).join(" · ");break;
      case "exactly_one_hero_survives": {const alive=heroes.filter(i=>players[i]?.hp>0).length;label="Genau 1 Spieler überlebt";value=`aktuell ${alive}`;break;}
      case "team_voluntary_hp_min": {const v=heroes.reduce((sum,i)=>sum+(stat(i).voluntaryHp||0),0);label="Freiwillige Team-HP";value=`${v} / ${need(c.value)}`;break;}
      case "each_hero_voluntary_hp_min": label="Freiwillige HP je Spieler";value=heroes.map((i,n)=>`P${n+1} ${stat(i).voluntaryHp||0}/${need(c.value)}`).join(" · ");break;
      case "each_hero_turn_damage": label="Zugschaden je Spieler";value=heroes.map((i,n)=>`P${n+1} ${campaignMetrics.maxRawTurnDamageByHero?.[String(i)]||0}/${need(c.value)}`).join(" · ");break;
      case "team_raw_damage": {const v=Object.values(campaignMetrics.rawDamageByHero||{}).reduce((a,b)=>a+(Number(b)||0),0);label="Team-Rohschaden";value=`${v} / ${need(c.value)}`;break;}
      case "each_hero_targets_min": label="Ziele je Spieler";value=heroes.map((i,n)=>`P${n+1} ${Object.keys(campaignMetrics.attackTargetsByHero?.[String(i)]||{}).length}/${need(c.value)}`).join(" · ");break;
      case "shared_targets_min": label="Gemeinsam angegriffene Ziele";value=`${campaignSharedTargetsCount()} / ${need(c.value)}`;break;
      case "each_hero_attack_hits_min": label="Bester Treffer-Angriff je Spieler";value=heroes.map((i,n)=>`P${n+1} ${campaignMetrics.maxAttackHitsByHero?.[String(i)]||0}/${need(c.value)}`).join(" · ");break;
      case "each_hero_kill_min": label="Kills je Spieler";value=heroes.map((i,n)=>`P${n+1} ${campaignMetrics.killsByHero?.[String(i)]||0}/${need(c.value)}`).join(" · ");break;
      case "alternating_hero_kills": {const n=need(c.value||2),seq=(campaignMetrics.killHeroes||[]).slice(0,n),good=seq.every((h,i)=>i===0||h!==seq[i-1]);label="Abwechselnde Kills";value=`${Math.min(seq.length,n)} / ${n}`;failed=seq.length>1&&!good;break;}
      case "hero_attacks_min": label="Eigene Angriffe";value=`${campaignMetrics.heroAttacks?.[String(heroIndex)]||0} / ${need(c.value)}`;break;
      case "each_hero_attacks_min": label="Angriffe je Spieler";value=heroes.map((i,n)=>`P${n+1} ${campaignMetrics.heroAttacks?.[String(i)]||0}/${need(c.value)}`).join(" · ");break;
      case "first_kill_after_targets_min": {const v=campaignMetrics.firstKillDistinctTargets||0;const killed=(campaignMetrics.killOrder||[]).length>0;label="Ziele vor dem ersten Kill";value=`${v} / ${need(c.value)}`;failed=killed&&v<need(c.value);break;}
      case "attack_target_sequence_names": {const seq=(campaignMetrics.attackSequence||[]).filter(a=>String(a.hero)===String(heroIndex)).map(a=>a.name),expected=c.names||[],m=campaignMatchedPrefix(seq,expected);label="Angriffs-Zielreihenfolge";value=`${m} / ${expected.length}`;failed=seq.length>m;break;}
      case "target_switches_min": label="Zielwechsel";value=`${campaignAttackSwitchesFor(heroIndex)} / ${need(c.value)}`;break;
      case "attack_heroes_alternate_min": {const n=need(c.value||2),seq=(campaignMetrics.attackSequence||[]).slice(0,n),good=seq.every((a,i)=>i===0||a.hero!==seq[i-1].hero);label="Abwechselnde Team-Angriffe";value=`${Math.min(seq.length,n)} / ${n}`;failed=seq.length>1&&!good;break;}
      case "focus_passes_min": label="Fokus-Pässe";value=`${campaignFocusPasses()} / ${need(c.value)}`;break;
      case "hero_kill_name": {const wanted=heroes[(c.hero||1)-1],idx=(campaignMetrics.killOrder||[]).indexOf(c.name),killer=idx>=0?campaignMetrics.killHeroes?.[idx]:null;label=`P${c.hero||1} eliminiert ${c.name}`;value=idx<0?"offen":String(killer)===String(wanted)?"geschafft":"falscher Spieler";failed=idx>=0&&String(killer)!==String(wanted);break;}
      case "kill_hero_pattern": {const pat=c.pattern||[],actual=campaignHeroFinisherSlots().slice(0,pat.length),m=campaignMatchedPrefix(actual,pat);label="Finisher-Muster";value=`${m} / ${pat.length}`;failed=actual.length>m;break;}
      case "each_hero_attacked_name": {const seq=campaignMetrics.attackSequence||[];label=`Alle greifen ${c.name} an`;value=heroes.map((i,n)=>`P${n+1} ${seq.some(a=>String(a.hero)===String(i)&&a.name===c.name)?"✓":"–"}`).join(" · ");break;}
      case "team_distinct_abilities_min": {const used=Object.entries(campaignMetrics.abilityUses||{}).filter(([,count])=>(Number(count)||0)>0);label="Verschiedene Fähigkeiten benutzt";value=`${used.length} / ${need(c.value)}`;break;}
      case "attack_hero_pattern": {const pat=Array.isArray(c.pattern)?c.pattern:[],actual=(campaignMetrics.attackSequence||[]).slice(0,pat.length).map(a=>heroes.indexOf(Number(a.hero))+1),m=campaignMatchedPrefix(actual,pat);label="Angriffs-Reihenfolge";value=`${m} / ${pat.length}`;failed=actual.length>m;break;}
    }
    return {label:tx(label),value:tx(value),failed};
  }

  function renderCampaignTaskProgress(){
    if(!campaignTaskProgress)return;
    if(!campaignMode){campaignTaskProgress.classList.add("hidden");campaignTaskProgress.innerHTML="";return;}
    const encounter=currentEncounterObject(),heroIndex=campaignHeroIndices()[0];
    // Im Boss Rush gibt es keine Encounter-Aufgabe zu erfuellen - der Lauf
    // selbst ist die Aufgabe. Die Anzeige waere nur Fuellmaterial.
    if(!encounter?.challenge||heroIndex==null||window.WDBossRush?.isActive?.()){campaignTaskProgress.classList.add("hidden");campaignTaskProgress.innerHTML="";return;}
    const rules=encounter.challenge.type==="all"?(encounter.challenge.rules||[]):[encounter.challenge];
    const rows=rules.map(rule=>{
      const met=campaignChallengeRuleMet(rule,heroIndex),info=campaignChallengeProgressInfo(rule,heroIndex),state=met?"done":info.failed?"failed":"";
      return `<div class="campaign-task-line ${state}"><span class="campaign-task-mark">${met?"✓":info.failed?"✕":"•"}</span><span class="campaign-task-label">${escapeHtml(info.label)}</span><strong>${escapeHtml(info.value||"")}</strong></div>`;
    }).join("");
    const overall=campaignChallengeRuleMet(encounter.challenge,heroIndex);
    campaignTaskProgress.classList.remove("hidden");
    campaignTaskProgress.title=encounter.challenge.text||"";
    campaignTaskProgress.innerHTML=`<div class="campaign-task-head"><span>${tx("🎯 Aufgabenfortschritt")}</span><strong>${overall?tx("ERFÜLLT"):"LIVE"}</strong></div>${rows}`;
  }

  function checkBossPhase(targetIndex,beforeHp,afterHp){
    if(!campaignMode) return false;
    const enc=currentEncounterObject(),definition=bossPhaseFor(enc),target=players[targetIndex];
    if(!definition||!target||target.campaignTeam!=="enemy"||target.name!==definition.boss) return false;
    const phases=Array.isArray(definition.phases)?definition.phases:[definition];
    const maxHp=maxHpForPlayer(target);
    // Alle mit demselben Schadensereignis überschrittenen Schwellen werden vor
    // der Verarbeitung ermittelt. So kann Heilung in Phase I Phase II nicht
    // nachträglich verschlucken.
    const crossed=bossPhaseThresholdsCrossed(phases,encounterRuntime.phaseTriggeredIds,beforeHp,afterHp,maxHp).map(index=>({phase:phases[index],index}));
    if(!crossed.length)return false;

    // Ein tödlicher Phasen-Treffer startet zunächst alle fälligen Übergänge.
    // Der Boss bleibt für die definierte Transition am Leben; Phasenheilung
    // kann anschließend regulär greifen.
    if(target.hp<=0)target.hp=1;
    crossed.forEach(({phase,index:phaseIndex})=>{
      encounterRuntime.phaseTriggered=true;encounterRuntime.phaseTriggeredIds.push(phaseIndex);
      if(phase.rule&&!encounterRuntime.phaseRuleIds.includes(phase.rule)) encounterRuntime.phaseRuleIds.push(phase.rule);
      if(phase.ability!=null) target.ability=phase.ability;
      if(phase.secondAbility!=null) target.secondAbility=phase.secondAbility;
      if(Object.prototype.hasOwnProperty.call(phase,"thirdAbility")) target.thirdAbility=phase.thirdAbility;
      if(phase.heal){const before=target.hp;target.hp=Math.min(maxHpForPlayer(target),target.hp+phase.heal);const healed=target.hp-before;if(healed>0) pendingExtraHealFx.push({target:targetIndex,amount:healed});}
      if(phase.aiProfile)target.aiProfile=phase.aiProfile;
      if(phase.mutator&&ELITE_MUTATORS[phase.mutator])target.mutatorId=phase.mutator;
      if(phase.markTurns){const hero=campaignHeroIndices().filter(i=>players[i]?.hp>0).sort((a,b)=>players[a].hp-players[b].hp)[0];if(hero!=null){encounterRuntime.markedHero=hero;encounterRuntime.markTurns=phase.markTurns;encounterRuntime.markSource="boss_phase";}}
      queueEventPopup(`${tx("PHASENWECHSEL")} · ${phase.title}`,"death");
      addLog(`${tx("PHASENWECHSEL")} – ${phase.title}: ${phase.desc}`);

      if(phase.heroBonusDraft){
        const heroIndex=campaignHeroIndices().find(i=>players[i]?.hp>0);
        if(heroIndex!=null){
          players[heroIndex].thirdAbilityUnlocked=true;
          openAbilityDraftForSlot(heroIndex,3,"3. Fähigkeit","👹 RIFT COLLAPSE: Wähle eine zusätzliche Fähigkeit als Gegenwehr.");
        }
      }

    });
    // Defensive Normalisierung schützt Achievement/UI vor doppelten IDs.
    encounterRuntime.phaseTriggeredIds=[...new Set(encounterRuntime.phaseTriggeredIds)];
    renderEncounterRuleBanner();renderPlayers();
    return true;
  }
  function applyEncounterTurnStartRule(index){
    if(!campaignMode||players[index]?.campaignTeam!=="hero"||!encounterRuleActive("void_clock")) return;
    const key=String(index),count=(encounterRuntime.turnStarts[key]||0)+1;encounterRuntime.turnStarts[key]=count;
    if(count<2||players[index].hp<=1) return;
    const result=applyDamageToPlayer(index,1,"self"),lost=result.lost;
    if(lost>0){recordSelfDamage(index,lost);players[index].damageSinceLastOwnTurn=true;pendingDamage={target:index,amount:lost};addLog(`⌛ Void Clock: ${players[index].name} verliert beim Zugstart ${lost} HP.`);}
  }

  function freshCampaignMetrics(){return {baseOver25:false,maxRawTurnDamage:0,currentRawTurnDamage:0,abilityUses:{},abilitySuccesses:{},abilityUsesByHero:{},abilitySuccessesByHero:{},heroAttacks:{},attackTargetsByHero:{},attackSequence:[],rawDamageByHero:{},rawDamageByTarget:{},currentRawTurnDamageByHero:{},maxRawTurnDamageByHero:{},maxAttackHits:0,maxAttackHitsByHero:{},firstKillDistinctTargets:0,killOrder:[],killHeroes:[],killsByHero:{}};}
  function markCampaignAbilityUse(index,abilityId,amount=1){
    if(!campaignMode || index==null || players[index]?.campaignTeam!=="hero") return;
    const key=String(abilityId),heroKey=String(index),inc=Math.max(0,amount||0);
    campaignMetrics.abilityUses[key]=(campaignMetrics.abilityUses[key]||0)+inc;
    if(!campaignMetrics.abilityUsesByHero[heroKey]) campaignMetrics.abilityUsesByHero[heroKey]={};
    campaignMetrics.abilityUsesByHero[heroKey][key]=(campaignMetrics.abilityUsesByHero[heroKey][key]||0)+inc;
    window.WDMastery?.noteAbilityUse?.(index,abilityId);
  }
  function markCampaignAbilitySuccess(index,abilityId,amount=1){
    if(!campaignMode || index==null || players[index]?.campaignTeam!=="hero") return;
    const key=String(abilityId),heroKey=String(index),inc=Math.max(0,amount||0);
    campaignMetrics.abilitySuccesses[key]=(campaignMetrics.abilitySuccesses[key]||0)+inc;
    if(!campaignMetrics.abilitySuccessesByHero[heroKey]) campaignMetrics.abilitySuccessesByHero[heroKey]={};
    campaignMetrics.abilitySuccessesByHero[heroKey][key]=(campaignMetrics.abilitySuccessesByHero[heroKey][key]||0)+inc;
    window.WDMastery?.noteAbilityUse?.(index,abilityId);
  }
  let campaignMetrics=freshCampaignMetrics();
  let gameContext={mode:"menu",returnScreen:"menu",profileId:null,encounterId:null};
  let pendingCampaignAttackStart=null;


  function duoTeamKey(profile1OrId,profile2OrId){
    const a=typeof profile1OrId==="string"?profile1OrId:profile1OrId?.id;
    const b=typeof profile2OrId==="string"?profile2OrId:profile2OrId?.id;
    if(!a||!b||a===b) return null;
    return [String(a),String(b)].sort().join("::");
  }

  function duoCampaignProgress(profile1,profile2,create=true){
    const key=duoTeamKey(profile1,profile2);
    if(!key) return null;
    if(!saveData.duoCampaigns || typeof saveData.duoCampaigns!=="object" || Array.isArray(saveData.duoCampaigns)) saveData.duoCampaigns={};
    let progress=saveData.duoCampaigns[key];
    if(!progress && create){progress=defaultDuoProgress(profile1.id,profile2.id);saveData.duoCampaigns[key]=progress;}
    if(!progress) return null;
    progress.profileIds=[profile1.id,profile2.id].sort();
    progress.completedEncounters=Array.isArray(progress.completedEncounters)?[...new Set(progress.completedEncounters.map(String).filter(Boolean))]:[];
    progress.wins=Math.max(0,Math.floor(Number(progress.wins)||0));
    progress.losses=Math.max(0,Math.floor(Number(progress.losses)||0));
    progress.campaignVersion=Math.max(Number(progress.campaignVersion)||1,CAMPAIGN_VERSION);
    return progress;
  }

  function profileUnlocksDuo(profile){
    return !!campaignProgress(profile)?.completedEncounters?.includes("black_table");
  }

  function duoCampaignUnlocked(profile1,profile2){
    return !!profile1 && !!profile2 && profile1.id!==profile2.id && profileUnlocksDuo(profile1);
  }

  function duoEncounterById(id){return DUO_CAMPAIGN_ENCOUNTERS.find(e=>e.id===id)||null;}
  function duoWorldById(id){return DUO_CAMPAIGN_WORLDS.find(w=>w.id===id)||null;}
  function duoEncountersForWorld(worldId){return DUO_CAMPAIGN_ENCOUNTERS.filter(e=>(e.world||"covenant")===worldId);}
  function duoWorldUnlocked(profile1,profile2,worldOrId){
    const world=typeof worldOrId==="string"?duoWorldById(worldOrId):worldOrId;
    if(!duoCampaignUnlocked(profile1,profile2)||!world) return false;
    const progress=duoCampaignProgress(profile1,profile2);
    return (world.unlockRequires||[]).every(id=>progress.completedEncounters.includes(id));
  }
  function isDuoWorldComplete(profile1,profile2,worldId){
    const world=duoWorldById(worldId),progress=duoCampaignProgress(profile1,profile2,false);
    return !!world&&!!progress&&progress.completedEncounters.includes(world.finalEncounterId);
  }

  function duoEncounterAvailable(profile1,profile2,encounter){
    if(!duoCampaignUnlocked(profile1,profile2)||!encounter) return false;
    if(!duoWorldUnlocked(profile1,profile2,encounter.world||"covenant")) return false;
    const progress=duoCampaignProgress(profile1,profile2);
    if(progress.completedEncounters.includes(encounter.id)) return true;
    return (encounter.requires||[]).every(id=>progress.completedEncounters.includes(id));
  }

  function defaultDuoEncounter(profile1,profile2,worldId=duoWorldId){
    const world=duoWorldById(worldId)||DUO_CAMPAIGN_WORLDS[0];
    const worldEncounters=duoEncountersForWorld(world.id);
    const progress=duoCampaignProgress(profile1,profile2,false);
    if(!progress) return worldEncounters[0]||null;
    return worldEncounters.find(e=>!progress.completedEncounters.includes(e.id)&&duoEncounterAvailable(profile1,profile2,e))
      || (progress.completedEncounters.includes(world.finalEncounterId)?duoEncounterById(world.finalEncounterId):worldEncounters[0]);
  }

  function trioTeamKey(profile1OrId,profile2OrId,profile3OrId){
    const ids=[profile1OrId,profile2OrId,profile3OrId].map(v=>typeof v==="string"?v:v?.id).filter(Boolean).map(String);
    if(ids.length!==3||new Set(ids).size!==3) return null;
    return ids.sort().join("::");
  }
  function trioCampaignProgress(profile1,profile2,profile3,create=true){
    const key=trioTeamKey(profile1,profile2,profile3);if(!key)return null;
    if(!saveData.trioCampaigns||typeof saveData.trioCampaigns!=="object"||Array.isArray(saveData.trioCampaigns))saveData.trioCampaigns={};
    let progress=saveData.trioCampaigns[key];if(!progress&&create){progress=defaultTrioProgress(profile1.id,profile2.id,profile3.id);saveData.trioCampaigns[key]=progress;}if(!progress)return null;
    progress.profileIds=[profile1.id,profile2.id,profile3.id].sort();progress.completedEncounters=Array.isArray(progress.completedEncounters)?[...new Set(progress.completedEncounters.map(String).filter(Boolean))]:[];progress.wins=Math.max(0,Math.floor(Number(progress.wins)||0));progress.losses=Math.max(0,Math.floor(Number(progress.losses)||0));progress.campaignVersion=Math.max(Number(progress.campaignVersion)||1,CAMPAIGN_VERSION);return progress;
  }
  function trioEncounterById(id){return TRIO_CAMPAIGN_ENCOUNTERS.find(e=>e.id===id)||null;}
  function trioWorldById(id){return TRIO_CAMPAIGN_WORLDS.find(w=>w.id===id)||null;}
  function trioEncountersForWorld(worldId){return TRIO_CAMPAIGN_ENCOUNTERS.filter(e=>(e.world||"trinity")===worldId);}
  function trioWorldUnlocked(profile1,profile2,profile3,worldOrId){
    const world=typeof worldOrId==="string"?trioWorldById(worldOrId):worldOrId;
    if(!profile1||!profile2||!profile3||new Set([profile1.id,profile2.id,profile3.id]).size!==3||!world) return false;
    const progress=trioCampaignProgress(profile1,profile2,profile3);
    return (world.unlockRequires||[]).every(id=>progress.completedEncounters.includes(id));
  }
  function isTrioWorldComplete(profile1,profile2,profile3,worldId){
    const world=trioWorldById(worldId),progress=trioCampaignProgress(profile1,profile2,profile3,false);
    return !!world&&!!progress&&progress.completedEncounters.includes(world.finalEncounterId);
  }
  function trioEncounterAvailable(profile1,profile2,profile3,encounter){if(!profile1||!profile2||!profile3||new Set([profile1.id,profile2.id,profile3.id]).size!==3||!encounter)return false;if(!trioWorldUnlocked(profile1,profile2,profile3,encounter.world||"trinity"))return false;const progress=trioCampaignProgress(profile1,profile2,profile3);if(progress.completedEncounters.includes(encounter.id))return true;return (encounter.requires||[]).every(id=>progress.completedEncounters.includes(id));}
  function defaultTrioEncounter(profile1,profile2,profile3,worldId=trioWorldId){
    const world=trioWorldById(worldId)||TRIO_CAMPAIGN_WORLDS[0];
    const worldEncounters=trioEncountersForWorld(world.id);
    const progress=trioCampaignProgress(profile1,profile2,profile3,false);
    if(!progress) return worldEncounters[0]||null;
    return worldEncounters.find(e=>!progress.completedEncounters.includes(e.id)&&trioEncounterAvailable(profile1,profile2,profile3,e))
      || (progress.completedEncounters.includes(world.finalEncounterId)?trioEncounterById(world.finalEncounterId):worldEncounters[0]);
  }
  function nextTrioCampaignEncounter(profile1,profile2,profile3,currentEncounter){
    if(!profile1||!profile2||!profile3||!currentEncounter)return null;
    const progress=trioCampaignProgress(profile1,profile2,profile3,false),done=new Set(progress?.completedEncounters||[]);
    const worldIndex=TRIO_CAMPAIGN_WORLDS.findIndex(w=>w.id===(currentEncounter.world||"trinity"));
    for(let wi=Math.max(0,worldIndex);wi<TRIO_CAMPAIGN_WORLDS.length;wi++){
      const world=TRIO_CAMPAIGN_WORLDS[wi];
      if(!trioWorldUnlocked(profile1,profile2,profile3,world))continue;
      const list=trioEncountersForWorld(world.id);
      let start=0;
      if(wi===worldIndex){
        const ci=list.findIndex(e=>e.id===currentEncounter.id);
        start=Math.max(0,ci+1);
      }
      for(let i=start;i<list.length;i++){
        const e=list[i];
        if(!done.has(e.id)&&trioEncounterAvailable(profile1,profile2,profile3,e))return e;
      }
    }
    return null;
  }

  function campaignProgress(profile){
    if(!profile) return null;
    if(!profile.campaign) profile.campaign=defaultCampaignProgress();
    return profile.campaign;
  }

  function campaignEncounterById(id){
    return CAMPAIGN_ENCOUNTERS.find(e=>e.id===id)||null;
  }

  function campaignWorldById(id){
    return CAMPAIGN_WORLDS.find(w=>w.id===id)||null;
  }

  function campaignWorldNodeName(world){
    return String(world?.shortName||world?.name||"Welt")
      .replace(/\s+(Circuit|Pact)$/i,"")
      .replace(/^Duo-Welt\s+\d+\s*·\s*/i,"")
      .replace(/^Trio-Welt\s+\d+\s*·\s*/i,"")
      .replace(/^Welt\s+\d+\s*·\s*/i,"");
  }

  function campaignEncountersForWorld(worldId){
    return CAMPAIGN_ENCOUNTERS.filter(e=>(e.world||"house")===worldId);
  }

  function campaignWorldUnlocked(profile,worldOrId){
    const world=typeof worldOrId==="string"?campaignWorldById(worldOrId):worldOrId;
    const progress=campaignProgress(profile);
    if(!world || !progress) return false;
    const requires=Array.isArray(world.unlockRequires)?world.unlockRequires:[];
    return requires.every(id=>progress.completedEncounters.includes(id));
  }

  function campaignEncounterAvailable(profile,encounterOrIndex){
    const progress=campaignProgress(profile);
    const encounter=typeof encounterOrIndex==="number"?CAMPAIGN_ENCOUNTERS[encounterOrIndex]:encounterOrIndex;
    if(!progress || !encounter) return false;
    if(!campaignWorldUnlocked(profile,encounter.world||"house")) return false;
    if(progress.completedEncounters.includes(encounter.id)) return true;
    const requires=Array.isArray(encounter.requires)?encounter.requires:[];
    return requires.every(id=>progress.completedEncounters.includes(id));
  }

  function campaignCurrentCompletedCount(profile,worldId=campaignWorldId){
    const done=new Set(campaignProgress(profile)?.completedEncounters||[]);
    return campaignEncountersForWorld(worldId).reduce((n,e)=>n+(done.has(e.id)?1:0),0);
  }

  function isCampaignWorldComplete(profile,worldId){
    const world=campaignWorldById(worldId);
    if(!world || !campaignWorldUnlocked(profile,world)) return false;
    const done=new Set(campaignProgress(profile)?.completedEncounters||[]);
    return !!world.finalEncounterId && done.has(world.finalEncounterId);
  }

  function isCampaignComplete(profile){
    return CAMPAIGN_WORLDS.every(w=>campaignWorldUnlocked(profile,w) && isCampaignWorldComplete(profile,w.id));
  }

  function defaultCampaignEncounter(profile,worldId=campaignWorldId){
    const worldEncounters=campaignEncountersForWorld(worldId);
    if(!worldEncounters.length) return CAMPAIGN_ENCOUNTERS[0]||null;
    if(!profile) return worldEncounters[0]||null;
    const progress=campaignProgress(profile);
    const openIncomplete=worldEncounters.find(e=>!progress.completedEncounters.includes(e.id)&&campaignEncounterAvailable(profile,e));
    if(openIncomplete) return openIncomplete;
    const world=campaignWorldById(worldId);
    const finalDone=campaignEncounterById(world?.finalEncounterId);
    if(finalDone && progress.completedEncounters.includes(finalDone.id)) return finalDone;
    return worldEncounters.find(e=>progress.completedEncounters.includes(e.id)) || worldEncounters[0] || null;
  }

  function nextSoloCampaignEncounter(profile,currentEncounter){
    if(!profile||!currentEncounter)return null;
    const progress=campaignProgress(profile),done=new Set(progress?.completedEncounters||[]);
    const worldIndex=CAMPAIGN_WORLDS.findIndex(w=>w.id===(currentEncounter.world||"house"));
    for(let wi=Math.max(0,worldIndex);wi<CAMPAIGN_WORLDS.length;wi++){
      const world=CAMPAIGN_WORLDS[wi];
      if(!campaignWorldUnlocked(profile,world))continue;
      const list=campaignEncountersForWorld(world.id);
      let start=0;
      if(wi===worldIndex){
        const ci=list.findIndex(e=>e.id===currentEncounter.id);
        start=Math.max(0,ci+1);
      }
      for(let i=start;i<list.length;i++){
        const e=list[i];
        if(!done.has(e.id)&&campaignEncounterAvailable(profile,e))return e;
      }
    }
    return null;
  }
  function nextDuoCampaignEncounter(profile1,profile2,currentEncounter){
    if(!profile1||!profile2||!currentEncounter)return null;
    const progress=duoCampaignProgress(profile1,profile2,false),done=new Set(progress?.completedEncounters||[]);
    const worldIndex=DUO_CAMPAIGN_WORLDS.findIndex(w=>w.id===(currentEncounter.world||"covenant"));
    for(let wi=Math.max(0,worldIndex);wi<DUO_CAMPAIGN_WORLDS.length;wi++){
      const world=DUO_CAMPAIGN_WORLDS[wi];
      if(!duoWorldUnlocked(profile1,profile2,world))continue;
      const list=duoEncountersForWorld(world.id);
      let start=0;
      if(wi===worldIndex){
        const ci=list.findIndex(e=>e.id===currentEncounter.id);
        start=Math.max(0,ci+1);
      }
      for(let i=start;i<list.length;i++){
        const e=list[i];
        if(!done.has(e.id)&&duoEncounterAvailable(profile1,profile2,e))return e;
      }
    }
    return null;
  }

  function campaignUnlockedAbilities(profile){
    const progress=campaignProgress(profile);
    return progress
      ? [...new Set(progress.unlockedAbilities)].filter(id=>ABILITIES[id]&&!CAMPAIGN_SECONDARY_ONLY_ABILITY_IDS.includes(id))
      : [...CAMPAIGN_START_ABILITIES];
  }

  function campaignUnlockedSecondAbilities(profile){
    const progress=campaignProgress(profile);
    if(!progress) return [...CAMPAIGN_START_ABILITIES];
    return [...new Set([
      ...campaignUnlockedAbilities(profile),
      ...(Array.isArray(progress.unlockedSecondaryAbilities)?progress.unlockedSecondaryAbilities:[])
    ])].filter(id=>ABILITIES[id]);
  }

  function campaignHasAllMainAbilities(profile){
    const owned=new Set(campaignUnlockedAbilities(profile));
    return CAMPAIGN_PRESTIGE_REQUIRED_IDS.every(id=>owned.has(id));
  }

  function campaignAssistAbilityPair(encounter){
    const pair=Array.isArray(encounter?.assistAbilityPair)?encounter.assistAbilityPair.map(Number).filter(id=>REAL_ABILITY_IDS.includes(id)):[];
    return pair.length===2&&pair[0]!==pair[1]?pair:null;
  }

  function campaignAssistThirdAbility(encounter,primaryAbility){
    const pair=campaignAssistAbilityPair(encounter);
    if(!pair||!pair.includes(Number(primaryAbility))) return null;
    return pair.find(id=>id!==Number(primaryAbility))??null;
  }

  function campaignAssistText(encounter){
    const pair=campaignAssistAbilityPair(encounter);
    if(!pair) return "";
    return `Wähle ${ABILITIES[pair[0]]?.name||pair[0]} oder ${ABILITIES[pair[1]]?.name||pair[1]} als Hauptfähigkeit; die jeweils andere wird für diesen Encounter als 3. Fähigkeit gestellt.`;
  }

  function campaignRewardLabel(profile,encounter){
    if(!encounter) return "–";
    const progress=campaignProgress(profile);
    const parts=[];
    if(encounter.rewardAbility){
      const already=!!progress?.unlockedAbilities?.includes(encounter.rewardAbility);
      parts.push(`${already?"✓":"🔓"} ${ABILITIES[encounter.rewardAbility]?.name||`Fähigkeit ${encounter.rewardAbility}`}`);
    }
    if(encounter.rewardSecondaryAbility){
      const already=!!progress?.unlockedSecondaryAbilities?.includes(encounter.rewardSecondaryAbility);
      parts.push(`${already?"✓":"🍀"} ${ABILITIES[encounter.rewardSecondaryAbility]?.name||`Fähigkeit ${encounter.rewardSecondaryAbility}`} · nur Zweitfähigkeit ≤${soloCampaignHpBonusThreshold(encounter)} HP`);
    }
    if(encounter.farmTrophy){
      parts.push("🏆 1 Trophäe pro erfolgreichem Clear");
    }else if(campaignHasAllMainAbilities(profile) || (!encounter.rewardAbility && !encounter.rewardSecondaryAbility)){
      parts.push("🏆 1 Prestige-Trophäe bei erfolgreichem Clear");
    }
    return parts.length?parts.join(" · "):"Fortschritt";
  }

  function campaignMasteryXpReward(mode,encounter,done){
    return Number(window.WDMastery?.xpReward?.(mode,encounter,!done)||0);
  }
  function campaignMasteryXpBadge(mode,encounter,done){
    const xp=campaignMasteryXpReward(mode,encounter,done);
    return xp?`<span class="node-xp-badge">⭐ +${xp}</span>`:"";
  }

  function campaignProfileDisplayName(profile){
    return profile?.name || "Unbekannt";
  }

  function campaignDisplaySubtitle(encounter){
    return String(encounter?.subtitle||"")
      .split("·")
      .map(part=>part.trim())
      .filter(Boolean)
      .filter(part=>!/(?:^|\b)(?:kapitel-?boss|welt-?boss|world\s*boss|duo-?boss|trio-?boss|final\s*boss|trophy\s*farm|farm|farmbar)(?:\b|$)|^\d+\s*(?:gegen|vs\.?|against)\s*\d+$/iu.test(part))
      .join(" · ");
  }

  function campaignSubtitleHtml(encounter){
    const subtitle=campaignDisplaySubtitle(encounter);
    return subtitle?`<div class="node-detail-sub">${escapeHtml(subtitle)}</div>`:"";
  }

  function campaignWorldTabContent(world,index,state){
    return `<span class="campaign-world-kicker">W${index+1}</span><span class="campaign-world-art" aria-hidden="true"></span><span class="campaign-world-copy"><span class="campaign-world-name">${escapeHtml(campaignWorldNodeName(world))}</span><span class="campaign-world-state">${escapeHtml(state)}</span></span>`;
  }

  function renderCampaignWorldBanner(container,world,index,completed,total){
    if(!container||!world)return;
    const english=window.WDI18n?.language==="en";
    const worldLabel=english?"World":"Welt";
    const encounterLabel=english?"encounters":"Encounter";
    const desc=campaignWorldDescription(world);
    container.innerHTML=`<span class="campaign-world-banner-art" aria-hidden="true"></span><span class="campaign-world-banner-copy"><span class="campaign-world-banner-kicker">${worldLabel} ${index+1} · ${completed}/${total} ${encounterLabel}</span><strong>${escapeHtml(campaignWorldNodeName(world))}</strong><span class="campaign-world-banner-desc">${escapeHtml(desc)}</span></span>`;
  }

  function syncCampaignWorldTheme(hub,mode,worldId){
    if(!hub) return;
    const key=`${mode}-${worldId}`;
    if(hub.dataset.worldTheme!==key) hub.dataset.worldTheme=key;
    window.WDCampaignWorldThemes?.applyToHub?.(hub,mode,worldId);
  }

  function renderCampaign(){
    const previous=campaignProfileSelect.value || campaignProfileId || saveData.profiles[0]?.id || "";
    campaignProfileSelect.innerHTML="";
    if(!saveData.profiles.length){
      const opt=document.createElement("option");opt.value="";opt.textContent="Kein Profil vorhanden";campaignProfileSelect.appendChild(opt);
    }else{
      saveData.profiles.forEach(p=>{
        const opt=document.createElement("option");opt.value=p.id;opt.textContent=campaignProfileDisplayName(p);campaignProfileSelect.appendChild(opt);
      });
      campaignProfileSelect.value=getProfile(previous)?previous:saveData.profiles[0].id;
    }

    const profile=getProfile(campaignProfileSelect.value);
    campaignProfileId=profile?.id||null;
    const progress=campaignProgress(profile);

    if(profile && !campaignWorldUnlocked(profile,campaignWorldId)){
      campaignWorldId=CAMPAIGN_WORLDS.find(w=>campaignWorldUnlocked(profile,w))?.id||"house";
      campaignEncounterId=null;
    }
    const world=campaignWorldById(campaignWorldId)||CAMPAIGN_WORLDS[0];
    const worldEncounters=campaignEncountersForWorld(world.id);
    const completed=profile?campaignCurrentCompletedCount(profile,world.id):0;
    const worldComplete=profile?isCampaignWorldComplete(profile,world.id):false;
    const campaignComplete=profile?isCampaignComplete(profile):false;

    campaignWorldTabs.innerHTML=CAMPAIGN_WORLDS.map((w,wi)=>{
      const unlocked=!!profile && campaignWorldUnlocked(profile,w);
      const done=unlocked && isCampaignWorldComplete(profile,w.id);
      const active=w.id===world.id;
      const count=unlocked?campaignCurrentCompletedCount(profile,w.id):0;
      const total=campaignEncountersForWorld(w.id).length;
      const state=unlocked?(done?"✓":`${count}/${total}`):"🔒";
      return `<button type="button" class="campaign-world-btn${active?" active":""}${done?" done":""}" data-world-id="${w.id}" data-world-theme="solo-${w.id}" ${unlocked?"":"disabled"}>${campaignWorldTabContent(w,wi,state)}</button>`;
    }).join("");
    campaignWorldTabs.querySelectorAll("[data-world-id]").forEach(btn=>{
      btn.onclick=()=>{campaignWorldId=btn.dataset.worldId;campaignEncounterId=null;renderCampaign();};
    });
    syncCampaignWorldTheme(campaignScreen,"solo",world.id);
    renderCampaignWorldBanner(campaignWorldDesc,world,CAMPAIGN_WORLDS.indexOf(world),completed,worldEncounters.length);

    campaignProfileSummary.textContent=profile?campaignProfileDisplayName(profile):"Profil erforderlich";
    campaignProgressSummary.textContent=`${completed} / ${worldEncounters.length} Encounter`;

    campaignCompleteBanner.classList.add("hidden");
    campaignCompleteBanner.innerHTML="";

    const unlocked=campaignUnlockedAbilities(profile);
    const oldAbility=+campaignAbilitySelect.value;
    campaignAbilitySelect.innerHTML="";
    unlocked.forEach(id=>{
      const opt=document.createElement("option");opt.value=id;opt.textContent=`${id} · ${ABILITIES[id].name}`;campaignAbilitySelect.appendChild(opt);
    });
    if(unlocked.includes(oldAbility)) campaignAbilitySelect.value=String(oldAbility);
    campaignAbilitySelect.disabled=false;

    let selectedEncounter=campaignEncounterById(campaignEncounterId);
    if(!selectedEncounter || selectedEncounter.world!==world.id || !profile || !campaignEncounterAvailable(profile,selectedEncounter)){
      selectedEncounter=profile?defaultCampaignEncounter(profile,world.id):worldEncounters[0];
      campaignEncounterId=selectedEncounter?.id||null;
    }
    gameContext.profileId=profile?.id||gameContext.profileId;
    gameContext.encounterId=campaignEncounterId||null;

    const forcedHeroAbilityForSelected=Number(selectedEncounter?.forcedHeroAbility);
    if(REAL_ABILITY_IDS.includes(forcedHeroAbilityForSelected)){
      campaignAbilitySelect.value=String(forcedHeroAbilityForSelected);
      campaignAbilitySelect.disabled=true;
    }

    const grantedSecondForSelected=campaignGrantedSecondAbility(selectedEncounter);
    if(grantedSecondForSelected!=null){
      const grantedOpt=[...campaignAbilitySelect.options].find(opt=>Number(opt.value)===grantedSecondForSelected);
      if(grantedOpt){
        grantedOpt.disabled=true;
        grantedOpt.textContent=`${grantedSecondForSelected} · ${ABILITIES[grantedSecondForSelected].name} · wird gestellt`;
      }
      if(Number(campaignAbilitySelect.value)===grantedSecondForSelected){
        const fallback=unlocked.find(id=>id!==grantedSecondForSelected);
        if(fallback!=null) campaignAbilitySelect.value=String(fallback);
      }
    }
    const challengeStandardForSelected=campaignChallengeDefaultAbility(selectedEncounter);
    const selectedAssistPair=campaignAssistAbilityPair(selectedEncounter);
    if(challengeStandardForSelected!=null&&challengeStandardForSelected!==grantedSecondForSelected&&!selectedAssistPair?.includes(challengeStandardForSelected)){
      const challengeOpt=[...campaignAbilitySelect.options].find(opt=>Number(opt.value)===challengeStandardForSelected);
      if(challengeOpt){
        challengeOpt.disabled=true;
        challengeOpt.textContent=`${challengeStandardForSelected} · ${ABILITIES[challengeStandardForSelected].name} · Challenge-Ausrüstung`;
      }
      if(Number(campaignAbilitySelect.value)===challengeStandardForSelected){
        const fallback=unlocked.find(id=>id!==challengeStandardForSelected&&id!==grantedSecondForSelected);
        if(fallback!=null) campaignAbilitySelect.value=String(fallback);
      }
    }

    campaignPath.innerHTML=worldEncounters.map((e,i)=>{
      const done=!!progress?.completedEncounters?.includes(e.id),available=!!profile&&campaignEncounterAvailable(profile,e),current=available&&e.id===campaignEncounterId;
      const num=i+1,isBoss=num===10||num===15,isWorldBoss=num===15,mark=done?"✓":available?(current?"▶":""):"🔒";
      return `<button type="button" class="campaign-node${done?" done":""}${current?" current":""}${available?"":" locked"}${isBoss?" boss":""}${isWorldBoss?" world-boss":""}" data-campaign-id="${e.id}" ${available?"":"disabled"}><span>${num}</span>${mark?`<span class="node-mark">${mark}</span>`:""}${campaignMasteryXpBadge("solo",e,done)}</button>`;
    }).join("");
    campaignPath.querySelectorAll("[data-campaign-id]").forEach(btn=>btn.onclick=()=>{
      const selectedId=String(btn.dataset.campaignId||"");
      const selected=campaignEncounterById(selectedId);
      if(!selected) return;
      campaignEncounterId=selected.id;
      campaignWorldId=selected.world||campaignWorldId;
      gameContext={
        mode:"campaign-map",
        returnScreen:"campaign",
        profileId:campaignProfileId,
        encounterId:selected.id
      };
      renderCampaign();
    });
    if(selectedEncounter){
      const done=!!progress?.completedEncounters?.includes(selectedEncounter.id);
      const available=!!profile&&campaignEncounterAvailable(profile,selectedEncounter);
      const reward=campaignRewardLabel(profile,selectedEncounter);
      const masteryXp=campaignMasteryXpReward("solo",selectedEncounter,done);
      const rules=encounterRuleText(selectedEncounter);
      const phase=bossPhaseFor(selectedEncounter);
      const assistText=campaignAssistText(selectedEncounter);
      const grantedSecond=campaignGrantedSecondAbility(selectedEncounter);
      const grantedText=grantedSecond!=null?`${ABILITIES[grantedSecond]?.name||grantedSecond} startet fest als 2. Fähigkeit.`:"";
      const challengeGear=campaignChallengeGrantedAbility(selectedEncounter,[grantedSecond].filter(x=>x!=null));
      const challengeGearText=challengeGear!=null?`${ABILITIES[challengeGear]?.name||challengeGear} wird zusätzlich zu deiner Hauptfähigkeit gestellt.`:"";
      campaignEncounterDetail.innerHTML=`<div class="node-detail-head"><div><div class="node-detail-title">${escapeHtml(selectedEncounter.title)}</div>${campaignSubtitleHtml(selectedEncounter)}</div><div class="node-detail-state">${done?"✓ GESCHAFFT":available?"OFFEN":"🔒 GESPERRT"}</div></div><div class="node-detail-desc">${escapeHtml(selectedEncounter.desc)}</div><div class="node-detail-row">🎯 <strong>Challenge:</strong> ${escapeHtml(selectedEncounter.challenge.text)}</div><div class="node-detail-row">🎁 <strong>Belohnung:</strong> ${escapeHtml(reward)}</div>${masteryXp?`<div class="node-detail-row node-detail-xp">⭐ <strong>Mastery XP:</strong> +${masteryXp} XP ${done?"bei Wiederholung":"beim Erstclear"}</div>`:""}${assistText?`<div class="node-detail-row node-detail-phase">⚡ <strong>Encounter-Fähigkeit:</strong> ${escapeHtml(assistText)}</div>`:""}${grantedText?`<div class="node-detail-row node-detail-phase">🩸 <strong>Encounter-Fähigkeit:</strong> ${escapeHtml(grantedText)}</div>`:""}${challengeGearText?`<div class="node-detail-row node-detail-phase">🎯 <strong>Challenge-Ausrüstung:</strong> ${escapeHtml(challengeGearText)}</div>`:""}${REAL_ABILITY_IDS.includes(Number(selectedEncounter.forcedHeroAbility))?`<div class="node-detail-row node-detail-phase">⚡ <strong>Startfähigkeit:</strong> ${escapeHtml(ABILITIES[Number(selectedEncounter.forcedHeroAbility)]?.name||String(selectedEncounter.forcedHeroAbility))} ist fest vorgegeben.</div>`:""}${rules.map(r=>`<div class="node-detail-row node-detail-rule">⚙ <strong>${escapeHtml(r.name)}:</strong> ${escapeHtml(r.desc)}</div>`).join("")}${phase?`<div class="node-detail-row node-detail-phase">👹 <strong>Boss-Phase bei ${Math.round((phase.threshold||.5)*100)} %:</strong> ${escapeHtml(phase.title)} · ${escapeHtml(phase.desc)}</div>`:""}`;
    }else campaignEncounterDetail.innerHTML="";

    if(selectedEncounter)campaignEncounterDetail.insertAdjacentHTML("beforeend",campaignMechanicDetailHtml(selectedEncounter));
    const secondaryUnlocked=new Set(progress?.unlockedSecondaryAbilities||[]);
    campaignAbilityGrid.innerHTML=REAL_ABILITY_IDS.map(id=>{
      const secondOnly=CAMPAIGN_SECONDARY_ONLY_ABILITY_IDS.includes(id);
      const on=secondOnly?secondaryUnlocked.has(id):unlocked.includes(id);
      const bonusSlot=soloCampaignHpBonusSlot(selectedEncounter);
      const masteryThreshold=window.WDMastery?.abilityThreshold?.(profile,"solo",selectedEncounter)??soloCampaignHpBonusThreshold(selectedEncounter);
      const suffix=secondOnly?` · nur ${bonusSlot===3?"3. Fähigkeit":"Zweitfähigkeit"} ≤${masteryThreshold} HP`:"";
      return `<span class="campaign-ability-chip${on?"":" locked"}">${on?(secondOnly?"✦":"✓"):"🔒"} ${id} · ${escapeHtml(ABILITIES[id].name)}${suffix}</span>`;
    }).join("");

    const assistPair=campaignAssistAbilityPair(selectedEncounter);
    const assistPrimaryOk=!assistPair||assistPair.includes(+campaignAbilitySelect.value);
    campaignStartBtn.disabled=!profile || !selectedEncounter || !unlocked.length || !assistPrimaryOk;
    campaignStartBtn.title=!assistPrimaryOk?campaignAssistText(selectedEncounter):"";
    window.WDMastery?.refreshCampaignUi?.(profile,selectedEncounter);
  }

  function renderDuoCampaign(){
    const profiles=saveData.profiles||[];
    const old1=duoProfile1Select.value||duoProfile1Id||profiles[0]?.id||"";
    const old2=duoProfile2Select.value||duoProfile2Id||profiles.find(p=>p.id!==old1)?.id||"";
    const fillProfiles=(select,preferred)=>{
      select.innerHTML="";
      if(!profiles.length){const o=document.createElement("option");o.value="";o.textContent="Kein Profil vorhanden";select.appendChild(o);return;}
      profiles.forEach(p=>{const o=document.createElement("option");o.value=p.id;o.textContent=campaignProfileDisplayName(p);select.appendChild(o);});
      select.value=getProfile(preferred)?preferred:profiles[0].id;
    };
    fillProfiles(duoProfile1Select,old1);fillProfiles(duoProfile2Select,old2);
    if(duoProfile2Select.value===duoProfile1Select.value){const alt=profiles.find(p=>p.id!==duoProfile1Select.value);if(alt)duoProfile2Select.value=alt.id;}

    const p1=getProfile(duoProfile1Select.value),p2=getProfile(duoProfile2Select.value);
    duoProfile1Id=p1?.id||null;duoProfile2Id=p2?.id||null;
    const validPair=!!p1&&!!p2&&p1.id!==p2.id;
    const baseUnlocked=validPair&&duoCampaignUnlocked(p1,p2);
    const progress=validPair?duoCampaignProgress(p1,p2):null;

    if(validPair&&baseUnlocked&&!duoWorldUnlocked(p1,p2,duoWorldId)){
      duoWorldId=DUO_CAMPAIGN_WORLDS.find(w=>duoWorldUnlocked(p1,p2,w))?.id||"covenant";duoCampaignEncounterId=null;
    }
    const world=duoWorldById(duoWorldId)||DUO_CAMPAIGN_WORLDS[0];
    const worldUnlocked=validPair&&duoWorldUnlocked(p1,p2,world);
    const worldEncounters=duoEncountersForWorld(world.id);
    const completed=progress?worldEncounters.filter(e=>progress.completedEncounters.includes(e.id)).length:0;
    const worldComplete=validPair&&isDuoWorldComplete(p1,p2,world.id);
    const allComplete=validPair&&DUO_CAMPAIGN_WORLDS.every(w=>duoWorldUnlocked(p1,p2,w)&&isDuoWorldComplete(p1,p2,w.id));

    duoCampaignWorldTabs.innerHTML=DUO_CAMPAIGN_WORLDS.map((w,wi)=>{
      const unlocked=validPair&&duoWorldUnlocked(p1,p2,w),done=unlocked&&isDuoWorldComplete(p1,p2,w.id),active=w.id===world.id;
      const count=unlocked?duoEncountersForWorld(w.id).filter(e=>progress?.completedEncounters?.includes(e.id)).length:0;
      const total=duoEncountersForWorld(w.id).length;
      const state=unlocked?(done?"✓":`${count}/${total}`):"🔒";
      return `<button type="button" class="campaign-world-btn${active?" active":""}${done?" done":""}" data-duo-world-id="${w.id}" data-world-theme="duo-${w.id}" ${unlocked?"":"disabled"}>${campaignWorldTabContent(w,wi,state)}</button>`;
    }).join("");
    duoCampaignWorldTabs.querySelectorAll("[data-duo-world-id]").forEach(btn=>btn.onclick=()=>{duoWorldId=btn.dataset.duoWorldId;duoCampaignEncounterId=null;renderDuoCampaign();});
    syncCampaignWorldTheme(duoCampaignScreen,"duo",world.id);
    renderCampaignWorldBanner(duoCampaignWorldDesc,world,DUO_CAMPAIGN_WORLDS.indexOf(world),completed,worldEncounters.length);

    duoTeamSummary.textContent=validPair?`${p1.name} + ${p2.name}`:(profiles.length<2?"2 Profile erforderlich":"Zwei verschiedene Profile wählen");
    duoProgressSummary.textContent=`${completed} / ${worldEncounters.length} Encounter`;
    duoUnlockSummary.textContent=!baseUnlocked?"🔒 Spieler 1 braucht Black Table":worldUnlocked?"✅ Freigeschaltet":(world.lockedText||"🔒 Gesperrt");
    duoCampaignBanner.classList.add("hidden");
    duoCampaignBanner.innerHTML="";
    if(!baseUnlocked){duoCampaignBanner.classList.remove("hidden");duoCampaignBanner.innerHTML=`🔒 <strong>Duo gesperrt:</strong> Spieler 1 braucht Black Table.`;}
    else if(!worldUnlocked){duoCampaignBanner.classList.remove("hidden");duoCampaignBanner.innerHTML=`🔒 <strong>${escapeHtml(campaignWorldNodeName(world))} gesperrt:</strong> ${escapeHtml(world.lockedText||"Vorherige Welt abschließen")}.`;}

    const sharedDuoAbilityPool=p1?[...CHOOSABLE_ABILITY_IDS]:[];
    const fillAbilities=(select,ids)=>{const old=+select.value;select.innerHTML="";ids.forEach(id=>{const o=document.createElement("option");o.value=id;o.textContent=`${id} · ${ABILITIES[id].name}`;select.appendChild(o);});if(ids.includes(old))select.value=String(old);};
    fillAbilities(duoAbility1Select,sharedDuoAbilityPool);fillAbilities(duoAbility2Select,sharedDuoAbilityPool);

    let encounter=duoEncounterById(duoCampaignEncounterId);
    if(!encounter||(encounter.world||"covenant")!==world.id||!validPair||!duoEncounterAvailable(p1,p2,encounter)){encounter=validPair&&worldUnlocked?defaultDuoEncounter(p1,p2,world.id):worldEncounters[0];duoCampaignEncounterId=encounter?.id||null;}
    const duoPrimaryPool=campaignPrimaryAbilityPool(sharedDuoAbilityPool,encounter);
    fillAbilities(duoAbility1Select,duoPrimaryPool);fillAbilities(duoAbility2Select,duoPrimaryPool);

    duoCampaignPath.innerHTML=worldEncounters.map((e,i)=>{
      const done=!!progress?.completedEncounters?.includes(e.id),available=validPair&&duoEncounterAvailable(p1,p2,e),current=available&&e.id===duoCampaignEncounterId;
      const num=i+1,isBoss=num===10||num===15,isWorldBoss=num===15,mark=done?"✓":available?(current?"▶":""):"🔒";
      return `<button type="button" class="campaign-node${done?" done":""}${current?" current":""}${available?"":" locked"}${isBoss?" boss":""}${isWorldBoss?" world-boss":""}" data-duo-campaign-id="${e.id}" ${available?"":"disabled"}><span>${num}</span>${mark?`<span class="node-mark">${mark}</span>`:""}${campaignMasteryXpBadge("duo",e,done)}</button>`;
    }).join("");
    duoCampaignPath.querySelectorAll("[data-duo-campaign-id]").forEach(btn=>btn.onclick=()=>{duoCampaignEncounterId=btn.dataset.duoCampaignId;duoWorldId=duoEncounterById(duoCampaignEncounterId)?.world||"covenant";renderDuoCampaign();});
    if(encounter){
      const done=!!progress?.completedEncounters?.includes(encounter.id);
      const available=validPair&&duoEncounterAvailable(p1,p2,encounter);
      const masteryXp=campaignMasteryXpReward("duo",encounter,done);
      const worldBoss=encounter.id===world.finalEncounterId;
      const progression=worldBoss?"Duo-Welt abschließen":"Nächsten Duo-Encounter freischalten";
      const trophy=done?(worldBoss?"🏆 +1 Trophäe je Profil pro erfolgreichem Clear":"Erstclear bereits abgeschlossen"):`🏆 +1 Trophäe je Profil beim Erstclear`;
      const reward=`${trophy} · ${progression}`;
      const rules=encounterRuleText(encounter);
      const phase=bossPhaseFor(encounter);
      const challengeGear=campaignChallengeDefaultAbility(encounter);
      duoCampaignEncounterDetail.innerHTML=`<div class="node-detail-head"><div><div class="node-detail-title">${escapeHtml(encounter.title)}</div>${campaignSubtitleHtml(encounter)}</div><div class="node-detail-state">${done?"✓ GESCHAFFT":available?"OFFEN":"🔒 GESPERRT"}</div></div><div class="node-detail-desc">${escapeHtml(encounter.desc)}</div><div class="node-detail-row">🎯 <strong>Challenge:</strong> ${escapeHtml(encounter.challenge.text)}</div><div class="node-detail-row">🤝 <strong>Belohnung:</strong> ${escapeHtml(reward)}</div>${masteryXp?`<div class="node-detail-row node-detail-xp">⭐ <strong>Mastery XP:</strong> +${masteryXp} XP je Profil ${done?"bei Wiederholung":"beim Erstclear"}</div>`:""}${challengeGear!=null?`<div class="node-detail-row node-detail-phase">🎯 <strong>Challenge-Ausrüstung:</strong> ${escapeHtml(ABILITIES[challengeGear]?.name||String(challengeGear))} wird beiden Spielern zusätzlich gestellt.</div>`:""}${rules.map(r=>`<div class="node-detail-row node-detail-rule">⚙ <strong>${escapeHtml(r.name)}:</strong> ${escapeHtml(r.desc)}</div>`).join("")}${phase?`<div class="node-detail-row node-detail-phase">👹 <strong>Boss-Phase bei ${Math.round((phase.threshold||.5)*100)} %:</strong> ${escapeHtml(phase.title)} · ${escapeHtml(phase.desc)}</div>`:""}`;
    }else duoCampaignEncounterDetail.innerHTML="";
    if(encounter)duoCampaignEncounterDetail.insertAdjacentHTML("beforeend",campaignMechanicDetailHtml(encounter));
    duoCampaignStartBtn.disabled=!baseUnlocked||!worldUnlocked||!encounter||!duoEncounterAvailable(p1,p2,encounter)||!duoAbility1Select.value||!duoAbility2Select.value;window.WDMastery?.refreshAll?.();window.WDDuoBossRush?.refreshButton?.();
  }

  function renderTrioCampaign(){
    const profiles=saveData.profiles||[],selects=[trioProfile1Select,trioProfile2Select,trioProfile3Select],stored=[trioProfile1Id,trioProfile2Id,trioProfile3Id];
    const chosen=[];selects.forEach((select,idx)=>{const preferred=select.value||stored[idx]||profiles.find(p=>!chosen.includes(p.id))?.id||profiles[idx]?.id||"";select.innerHTML="";if(!profiles.length){const o=document.createElement("option");o.value="";o.textContent="Kein Profil vorhanden";select.appendChild(o);return;}profiles.forEach(p=>{const o=document.createElement("option");o.value=p.id;o.textContent=campaignProfileDisplayName(p);select.appendChild(o);});const valid=getProfile(preferred)&&!chosen.includes(preferred)?preferred:profiles.find(p=>!chosen.includes(p.id))?.id||profiles[0].id;select.value=valid;chosen.push(valid);});
    const ids=selects.map(x=>x.value);for(let i=1;i<ids.length;i++){if(ids.slice(0,i).includes(ids[i])){const alt=profiles.find(p=>!ids.slice(0,i).includes(p.id));if(alt){selects[i].value=alt.id;ids[i]=alt.id;}}}
    const [p1,p2,p3]=selects.map(x=>getProfile(x.value));trioProfile1Id=p1?.id||null;trioProfile2Id=p2?.id||null;trioProfile3Id=p3?.id||null;const validTeam=!!p1&&!!p2&&!!p3&&new Set([p1.id,p2.id,p3.id]).size===3;const progress=validTeam?trioCampaignProgress(p1,p2,p3):null;
    if(validTeam&&!trioWorldUnlocked(p1,p2,p3,trioWorldId)){
      trioWorldId=TRIO_CAMPAIGN_WORLDS.find(w=>trioWorldUnlocked(p1,p2,p3,w))?.id||"trinity";trioCampaignEncounterId=null;
    }
    const world=trioWorldById(trioWorldId)||TRIO_CAMPAIGN_WORLDS[0];
    const worldUnlocked=validTeam&&trioWorldUnlocked(p1,p2,p3,world);
    const worldEncounters=trioEncountersForWorld(world.id);
    const completed=progress?worldEncounters.filter(e=>progress.completedEncounters.includes(e.id)).length:0;
    const worldComplete=validTeam&&isTrioWorldComplete(p1,p2,p3,world.id);
    if(trioCampaignWorldTabs){
      trioCampaignWorldTabs.innerHTML=TRIO_CAMPAIGN_WORLDS.map((w,wi)=>{
        const unlocked=validTeam&&trioWorldUnlocked(p1,p2,p3,w),done=unlocked&&isTrioWorldComplete(p1,p2,p3,w.id),active=w.id===world.id;
        const count=unlocked?trioEncountersForWorld(w.id).filter(e=>progress?.completedEncounters?.includes(e.id)).length:0;
        const total=trioEncountersForWorld(w.id).length;
        const state=unlocked?(done?"✓":`${count}/${total}`):"🔒";
        return `<button type="button" class="campaign-world-btn${active?" active":""}${done?" done":""}" data-trio-world-id="${w.id}" data-world-theme="trio-${w.id}" ${unlocked?"":"disabled"}>${campaignWorldTabContent(w,wi,state)}</button>`;
      }).join("");
      trioCampaignWorldTabs.querySelectorAll("[data-trio-world-id]").forEach(btn=>btn.onclick=()=>{trioWorldId=btn.dataset.trioWorldId;trioCampaignEncounterId=null;renderTrioCampaign();});
    }
    syncCampaignWorldTheme(trioCampaignScreen,"trio",world.id);
    renderCampaignWorldBanner(trioCampaignWorldDesc,world,TRIO_CAMPAIGN_WORLDS.indexOf(world),completed,worldEncounters.length);
    trioTeamSummary.textContent=validTeam?`${p1.name} + ${p2.name} + ${p3.name}`:(profiles.length<3?"3 Profile erforderlich":"Drei verschiedene Profile wählen");
    trioProgressSummary.textContent=`${completed} / ${worldEncounters.length} Encounter`;
    trioTrophySummary.textContent="🏆 +1 je Profil beim Erstclear";
    trioCampaignBanner.classList.add("hidden");trioCampaignBanner.innerHTML="";
    if(!validTeam){trioCampaignBanner.classList.remove("hidden");trioCampaignBanner.innerHTML=`🔒 <strong>Trio braucht drei verschiedene Profile.</strong>`;}
    else if(!worldUnlocked){trioCampaignBanner.classList.remove("hidden");trioCampaignBanner.innerHTML=`🔒 <strong>${escapeHtml(campaignWorldNodeName(world))} gesperrt:</strong> ${escapeHtml(world.lockedText||"Vorherige Welt abschließen")}.`;}
    else if(worldComplete){trioCampaignBanner.classList.remove("hidden");trioCampaignBanner.innerHTML=`🏆 <strong>${escapeHtml(campaignWorldNodeName(world))} geschafft.</strong>`;}
    const fillAbility=(select,ids=CHOOSABLE_ABILITY_IDS)=>{const old=+select.value;select.innerHTML="";ids.forEach(id=>{const o=document.createElement("option");o.value=id;o.textContent=`${id} · ${ABILITIES[id].name}`;select.appendChild(o);});if(ids.includes(old))select.value=String(old);};[trioAbility1Select,trioAbility2Select,trioAbility3Select].forEach(select=>fillAbility(select));
    let encounter=trioEncounterById(trioCampaignEncounterId);if(!encounter||(encounter.world||"trinity")!==world.id||!validTeam||!trioEncounterAvailable(p1,p2,p3,encounter)){encounter=validTeam&&worldUnlocked?defaultTrioEncounter(p1,p2,p3,world.id):worldEncounters[0];trioCampaignEncounterId=encounter?.id||null;}
    const required=Array.isArray(encounter?.requiredPrimaryAbilities)?encounter.requiredPrimaryAbilities.map(Number):null;
    const trioPrimaryPool=required&&required.length===3?[...CHOOSABLE_ABILITY_IDS]:campaignPrimaryAbilityPool(CHOOSABLE_ABILITY_IDS,encounter);
    [trioAbility1Select,trioAbility2Select,trioAbility3Select].forEach(select=>fillAbility(select,trioPrimaryPool));
    // Pflicht-Loadout direkt einstellen und sperren wie die feste Solo-Fähigkeit;
    // sonst bleibt der Start-Knopf grau und der Grund steht nur im Tooltip.
    const fixedLoadout=required&&required.length===3&&required.every(id=>trioPrimaryPool.includes(id));
    [trioAbility1Select,trioAbility2Select,trioAbility3Select].forEach((select,i)=>{if(fixedLoadout)select.value=String(required[i]);select.disabled=!!fixedLoadout;});
    trioCampaignPath.innerHTML=worldEncounters.map((e,i)=>{const done=!!progress?.completedEncounters?.includes(e.id),available=validTeam&&trioEncounterAvailable(p1,p2,p3,e),current=available&&e.id===trioCampaignEncounterId,num=i+1,isBoss=num===10||num===15,isWorldBoss=num===15,mark=done?"✓":available?(current?"▶":""):"🔒";return `<button type="button" class="campaign-node${done?" done":""}${current?" current":""}${available?"":" locked"}${isBoss?" boss":""}${isWorldBoss?" world-boss":""}" data-trio-campaign-id="${e.id}" ${available?"":"disabled"}><span>${num}</span>${mark?`<span class="node-mark">${mark}</span>`:""}${campaignMasteryXpBadge("trio",e,done)}</button>`;}).join("");trioCampaignPath.querySelectorAll("[data-trio-campaign-id]").forEach(btn=>btn.onclick=()=>{trioCampaignEncounterId=btn.dataset.trioCampaignId;trioWorldId=trioEncounterById(trioCampaignEncounterId)?.world||"trinity";renderTrioCampaign();});
    const abilitySelects=[trioAbility1Select,trioAbility2Select,trioAbility3Select],primaryOk=!required||required.length!==3||required.every((id,i)=>+abilitySelects[i].value===id);
    if(encounter){
      const done=!!progress?.completedEncounters?.includes(encounter.id);
      const available=validTeam&&trioEncounterAvailable(p1,p2,p3,encounter);
      const masteryXp=campaignMasteryXpReward("trio",encounter,done);
      const rules=encounterRuleText(encounter);
      const phase=bossPhaseFor(encounter);
      const grants=Array.isArray(encounter.grantedThirdAbilities)?encounter.grantedThirdAbilities.map((id,i)=>`P${i+1}: ${ABILITIES[id]?.name||id}`).join(" · "):"";
      const reqText=required&&required.length===3?`P1 ${ABILITIES[required[0]]?.name} · P2 ${ABILITIES[required[1]]?.name} · P3 ${ABILITIES[required[2]]?.name}`:"";
      const reward=done?(encounter.farmTrophy?"🏆 +1 Trophäe je Profil pro erfolgreichem Clear":"Erstclear bereits abgeschlossen"):`🏆 +1 Trophäe je Profil beim Erstclear`;
      const challengeGear=campaignChallengeDefaultAbility(encounter);
      const randomSecond=!!encounter.randomStartSecondAbility;
      trioCampaignEncounterDetail.innerHTML=`<div class="node-detail-head"><div><div class="node-detail-title">${escapeHtml(encounter.title)}</div>${campaignSubtitleHtml(encounter)}</div><div class="node-detail-state">${done?"✓ GESCHAFFT":available?"OFFEN":"🔒 GESPERRT"}</div></div><div class="node-detail-desc">${escapeHtml(encounter.desc)}</div><div class="node-detail-row">🎯 <strong>Challenge:</strong> ${escapeHtml(encounter.challenge.text)}</div><div class="node-detail-row">🏆 <strong>Belohnung:</strong> ${escapeHtml(reward)}</div>${masteryXp?`<div class="node-detail-row node-detail-xp">⭐ <strong>Mastery XP:</strong> +${masteryXp} XP je Profil ${done?"bei Wiederholung":"beim Erstclear"}</div>`:""}${challengeGear!=null?`<div class="node-detail-row node-detail-phase">🎯 <strong>Challenge-Ausrüstung:</strong> ${escapeHtml(ABILITIES[challengeGear]?.name||String(challengeGear))} wird allen drei Spielern zusätzlich gestellt.</div>`:""}${randomSecond?`<div class="node-detail-row node-detail-phase">🎲 <strong>Zufalls-Start:</strong> Jeder bekommt zusätzlich zur gewählten Fähigkeit eine zufällige 2. Fähigkeit.</div>`:""}${grants?`<div class="node-detail-row node-detail-phase">🎁 <strong>Extra-Fähigkeiten:</strong> ${escapeHtml(grants)}</div>`:""}${reqText?`<div class="node-detail-row node-detail-rule">🔐 <strong>Pflicht-Loadout:</strong> ${escapeHtml(reqText)}</div>`:""}${rules.map(r=>`<div class="node-detail-row node-detail-rule">⚙ <strong>${escapeHtml(r.name)}:</strong> ${escapeHtml(r.desc)}</div>`).join("")}${phase?`<div class="node-detail-row node-detail-phase">👹 <strong>Boss-Phase bei ${Math.round((phase.threshold||.5)*100)} %:</strong> ${escapeHtml(phase.title)} · ${escapeHtml(phase.desc)}</div>`:""}`;
    }else trioCampaignEncounterDetail.innerHTML="";
    if(encounter)trioCampaignEncounterDetail.insertAdjacentHTML("beforeend",campaignMechanicDetailHtml(encounter));
    trioCampaignStartBtn.disabled=!validTeam||!worldUnlocked||!encounter||!trioEncounterAvailable(p1,p2,p3,encounter)||!primaryOk;trioCampaignStartBtn.title=!primaryOk?"Für diesen Encounter gilt das angezeigte Pflicht-Loadout.":"";window.WDMastery?.refreshAll?.();window.WDTrioBossRush?.refreshButton?.();
  }
  function openTrioCampaignScreen(){clearBotAutomation();tutorialMode=false;campaignMode=false;duoCampaignMode=false;trioCampaignMode=false;campaignMetrics=freshCampaignMetrics();document.body.classList.remove("playing","bot-acting");game.classList.add("hidden");game.classList.remove("campaign-game","trio-game");winnerBox.classList.add("hidden");nextRoundBox.classList.add("hidden");gameContext={mode:"trio-campaign-map",returnScreen:"trio",profileIds:[trioProfile1Id,trioProfile2Id,trioProfile3Id].filter(Boolean),encounterId:trioCampaignEncounterId};renderTrioCampaign();openFrontScreen(trioCampaignScreen);}
  function returnToTrioCampaignMap(){window.WDBossRush?.reset?.({restoreSelection:true});clearBotAutomation();tutorialMode=false;campaignMode=false;duoCampaignMode=false;trioCampaignMode=false;campaignMetrics=freshCampaignMetrics();isAnimating=false;eventPopupQueue=[];eventPopupBusy=false;eventPopup.classList.remove("active","death","win","survive");quitModal.classList.add("hidden");winnerBox.classList.add("hidden");nextRoundBox.classList.add("hidden");document.body.classList.remove("playing","bot-acting");game.classList.add("hidden");game.classList.remove("campaign-game","trio-game");rotatingBoard.style.transform="rotate(0deg) scale(1)";restartBtn.disabled=false;if(trioCampaignEncounterId&&trioEncounterById(trioCampaignEncounterId)) trioWorldId=trioEncounterById(trioCampaignEncounterId).world||"trinity";gameContext={mode:"trio-campaign-map",returnScreen:"trio",profileIds:[trioProfile1Id,trioProfile2Id,trioProfile3Id].filter(Boolean),encounterId:trioCampaignEncounterId};renderTrioCampaign();hideFrontScreens();trioCampaignScreen.classList.remove("hidden");window.scrollTo?.(0,0);}

  function openDuoCampaignScreen(){
    clearBotAutomation();tutorialMode=false;campaignMode=false;duoCampaignMode=false;trioCampaignMode=false;campaignMetrics=freshCampaignMetrics();
    document.body.classList.remove("playing","bot-acting");game.classList.add("hidden");winnerBox.classList.add("hidden");nextRoundBox.classList.add("hidden");
    gameContext={mode:"duo-campaign-map",returnScreen:"duo",profileIds:[duoProfile1Id,duoProfile2Id].filter(Boolean),encounterId:duoCampaignEncounterId};
    renderDuoCampaign();openFrontScreen(duoCampaignScreen);
  }

  function returnToDuoCampaignMap(){
    window.WDBossRush?.reset?.({restoreSelection:true});
    clearBotAutomation();tutorialMode=false;campaignMode=false;duoCampaignMode=false;trioCampaignMode=false;campaignMetrics=freshCampaignMetrics();isAnimating=false;
    eventPopupQueue=[];eventPopupBusy=false;eventPopup.classList.remove("active","death","win","survive");quitModal.classList.add("hidden");winnerBox.classList.add("hidden");nextRoundBox.classList.add("hidden");
    document.body.classList.remove("playing","bot-acting");game.classList.add("hidden");rotatingBoard.style.transform="rotate(0deg) scale(1)";restartBtn.disabled=false;
    if(duoCampaignEncounterId&&duoEncounterById(duoCampaignEncounterId)) duoWorldId=duoEncounterById(duoCampaignEncounterId).world||"covenant";
    gameContext={mode:"duo-campaign-map",returnScreen:"duo",profileIds:[duoProfile1Id,duoProfile2Id].filter(Boolean),encounterId:duoCampaignEncounterId};
    renderDuoCampaign();hideFrontScreens();duoCampaignScreen.classList.remove("hidden");window.scrollTo?.(0,0);
  }

  function returnToCampaignMap(){
    // Der Ergebnis-Button darf nicht von einem alten Bot-/Modal-/Game-State abhängen.
    // Profil und Encounter zuerst sichern, danach den Kampfzustand verlassen.
    const heroProfileId=players.find(p=>p?.campaignTeam==="hero"&&p.profileId)?.profileId||null;
    const keepProfileId=campaignProfileId||gameContext.profileId||heroProfileId||null;
    const keepEncounterId=campaignEncounterId||gameContext.encounterId||null;

    clearBotAutomation();
    tutorialMode=false;
    campaignMode=false;
    duoCampaignMode=false;
    trioCampaignMode=false;
    campaignMetrics=freshCampaignMetrics();
    isAnimating=false;
    eventPopupQueue=[];eventPopupBusy=false;
    eventPopup.classList.remove("active","death","win","survive");
    quitModal.classList.add("hidden");
    winnerBox.classList.add("hidden");
    nextRoundBox.classList.add("hidden");
    document.body.classList.remove("playing","bot-acting");
    game.classList.add("hidden");
    rotatingBoard.style.transform="rotate(0deg) scale(1)";
    restartBtn.disabled=false;

    roundWinnerHandled=false;
    roundWinnerIndex=null;
    lastPlaceIndex=null;
    roundEliminationOrder=[];
    nextRoundAbilityRolls=[];
    secondAbilityDraftBusy=false;
    secondAbilityDraftIndex=null;
    secondAbilityDraftQueue=[];
    deferredBaseAdvance=false;
    pendingCampaignAttackStart=null;
    pendingDamage=null;
    pendingHeal=null;
    pendingExtraDamageFx=[];
    pendingExtraHealFx=[];
    attackFace=null;
    attackTarget=null;
    attackHits=0;
    attackDamage=0;
    phase="idle";

    if(keepProfileId && getProfile(keepProfileId)) campaignProfileId=keepProfileId;
    if(keepEncounterId && campaignEncounterById(keepEncounterId)){
      campaignEncounterId=keepEncounterId;
      campaignWorldId=campaignEncounterById(keepEncounterId).world||"house";
    }
    gameContext={
      mode:"campaign-map",
      returnScreen:"campaign",
      profileId:campaignProfileId||keepProfileId,
      encounterId:campaignEncounterId||null
    };

    renderCampaign();
    hideFrontScreens();
    campaignScreen.classList.remove("hidden");
    window.scrollTo?.(0,0);
  }

  function openCampaignScreen(){
    returnToCampaignMap();
  }

  function campaignChallengeRuleMet(c,heroIndex){
    if(!c) return true;
    if(c.type==="all") return Array.isArray(c.rules) && c.rules.every(rule=>campaignChallengeRuleMet(rule,heroIndex));
    if(c.type==="win") return true;
    if(c.type==="base_over_25") return !!campaignMetrics.baseOver25;
    if(c.type==="turn_damage") return (campaignMetrics.maxRawTurnDamage||0)>=(c.value||0);
    if(c.type==="finish_hp") return (players[heroIndex]?.hp||0)>=(c.value||0);
    if(c.type==="self_damage_max") return (roundStats[heroIndex]?.selfDamage||0)<=(c.value??0);
    if(c.type==="self_damage_min") return (roundStats[heroIndex]?.selfDamage||0)>=(c.value||0);
    if(c.type==="voluntary_hp_min") return (roundStats[heroIndex]?.voluntaryHp||0)>=(c.value||0);
    if(c.type==="healed_min") return (roundStats[heroIndex]?.healed||0)>=(c.value||0);
    if(c.type==="twelve_triggers_min") return (roundStats[heroIndex]?.twelveTriggers||0)>=(c.value||0);
    if(c.type==="attack_hits_min") return (campaignMetrics.maxAttackHits||0)>=(c.value||0);
    if(c.type==="damage_targets_min") return Object.values(campaignMetrics.rawDamageByTarget||{}).filter(v=>(Number(v)||0)>0).length>=(c.value||0);
    if(c.type==="kill_first_name") return (campaignMetrics.killOrder?.[0]||"")===c.name;
    if(c.type==="kill_last_name") return campaignMetrics.killOrder?.length>0 && campaignMetrics.killOrder.at(-1)===c.name;
    if(c.type==="kill_sequence_names"){const seq=campaignMetrics.killOrder||[];return Array.isArray(c.names)&&c.names.every((name,i)=>seq[i]===name)&&seq.length>=c.names.length;}
    if(c.type==="active_ability_uses_max"){const ids=[3,4,11,13,18,20];const used=ids.reduce((sum,id)=>sum+(campaignMetrics.abilityUses?.[String(id)]||0),0);return used<=(c.value??0);}
    if(c.type==="ability_use") return (campaignMetrics.abilityUses?.[String(c.ability)]||0)>=(c.count||1);
    if(c.type==="ability_success") return (campaignMetrics.abilitySuccesses?.[String(c.ability)]||0)>=(c.count||1);
    if(c.type==="secondary_unlocked") return !!players[heroIndex]?.campaignBonusDraftUsed;
    if(c.type==="each_hero_ability_success"){const ids=players.map((p,i)=>p.campaignTeam==="hero"?i:null).filter(i=>i!=null),key=String(c.ability);return ids.length>=2&&ids.every(i=>(campaignMetrics.abilitySuccessesByHero?.[String(i)]?.[key]||0)>=(c.count||1));}
    if(c.type==="all_heroes_survive"){const heroes=players.filter(p=>p.campaignTeam==="hero");return heroes.length>=2&&heroes.every(p=>p.hp>0);}
    if(c.type==="each_hero_attack"){const ids=players.map((p,i)=>p.campaignTeam==="hero"?i:null).filter(i=>i!=null);return ids.length>=2&&ids.every(i=>(campaignMetrics.heroAttacks?.[String(i)]||0)>=1);}
    if(c.type==="each_hero_ability_use"){const ids=players.map((p,i)=>p.campaignTeam==="hero"?i:null).filter(i=>i!=null),key=String(c.ability);return ids.length>=2&&ids.every(i=>(campaignMetrics.abilityUsesByHero?.[String(i)]?.[key]||0)>=(c.count||1));}
    if(c.type==="team_healed_min"){return players.reduce((sum,p,i)=>sum+(p.campaignTeam==="hero"?(roundStats[i]?.healed||0):0),0)>=(c.value||0);}
    if(c.type==="team_self_damage_min"){return players.reduce((sum,p,i)=>sum+(p.campaignTeam==="hero"?(roundStats[i]?.selfDamage||0):0),0)>=(c.value||0);}
    if(c.type==="each_hero_self_damage_min"){const ids=players.map((p,i)=>p.campaignTeam==="hero"?i:null).filter(i=>i!=null);return ids.length>=2&&ids.every(i=>(roundStats[i]?.selfDamage||0)>=(c.value||0));}
    if(c.type==="each_hero_healed_min"){const ids=players.map((p,i)=>p.campaignTeam==="hero"?i:null).filter(i=>i!=null);return ids.length>=2&&ids.every(i=>(roundStats[i]?.healed||0)>=(c.value||0));}
    if(c.type==="all_heroes_secondary_unlocked"){const ids=players.map((p,i)=>p.campaignTeam==="hero"?i:null).filter(i=>i!=null);return ids.length>=2&&ids.every(i=>!!players[i]?.campaignBonusDraftUsed);}
    if(c.type==="exactly_one_hero_survives"){const heroes=players.filter(p=>p.campaignTeam==="hero");return heroes.length>=2&&heroes.filter(p=>p.hp>0).length===1;}
    if(c.type==="team_voluntary_hp_min"){return players.reduce((sum,p,i)=>sum+(p.campaignTeam==="hero"?(roundStats[i]?.voluntaryHp||0):0),0)>=(c.value||0);}
    if(c.type==="each_hero_voluntary_hp_min"){const ids=players.map((p,i)=>p.campaignTeam==="hero"?i:null).filter(i=>i!=null);return ids.length>=2&&ids.every(i=>(roundStats[i]?.voluntaryHp||0)>=(c.value||0));}
    if(c.type==="each_hero_turn_damage"){const ids=players.map((p,i)=>p.campaignTeam==="hero"?i:null).filter(i=>i!=null);return ids.length>=2&&ids.every(i=>(campaignMetrics.maxRawTurnDamageByHero?.[String(i)]||0)>=(c.value||0));}
    if(c.type==="team_raw_damage"){return Object.values(campaignMetrics.rawDamageByHero||{}).reduce((a,b)=>a+(Number(b)||0),0)>=(c.value||0);}
    if(c.type==="each_hero_targets_min"){const ids=players.map((p,i)=>p.campaignTeam==="hero"?i:null).filter(i=>i!=null);return ids.length>=2&&ids.every(i=>Object.keys(campaignMetrics.attackTargetsByHero?.[String(i)]||{}).length>=(c.value||0));}
    if(c.type==="shared_targets_min"){const ids=players.map((p,i)=>p.campaignTeam==="hero"?i:null).filter(i=>i!=null);if(ids.length<2)return false;const sets=ids.map(i=>new Set(Object.keys(campaignMetrics.attackTargetsByHero?.[String(i)]||{})));const common=[...sets[0]].filter(k=>sets.slice(1).every(set=>set.has(k)));return common.length>=(c.value||0);}
    if(c.type==="each_hero_attack_hits_min"){const ids=players.map((p,i)=>p.campaignTeam==="hero"?i:null).filter(i=>i!=null);return ids.length>=2&&ids.every(i=>(campaignMetrics.maxAttackHitsByHero?.[String(i)]||0)>=(c.value||0));}
    if(c.type==="each_hero_kill_min"){const ids=players.map((p,i)=>p.campaignTeam==="hero"?i:null).filter(i=>i!=null);return ids.length>=2&&ids.every(i=>(campaignMetrics.killsByHero?.[String(i)]||0)>=(c.value||0));}
    if(c.type==="alternating_hero_kills"){const need=c.value||2,heroes=(campaignMetrics.killHeroes||[]).slice(0,need);return heroes.length>=need&&heroes.every((h,i)=>i===0||h!==heroes[i-1]);}
    if(c.type==="hero_attacks_min") return (campaignMetrics.heroAttacks?.[String(heroIndex)]||0)>=(c.value||0);
    if(c.type==="each_hero_attacks_min"){const ids=players.map((p,i)=>p.campaignTeam==="hero"?i:null).filter(i=>i!=null);return ids.length>=2&&ids.every(i=>(campaignMetrics.heroAttacks?.[String(i)]||0)>=(c.value||0));}
    if(c.type==="first_kill_after_targets_min") return (campaignMetrics.firstKillDistinctTargets||0)>=(c.value||0);
    if(c.type==="attack_target_sequence_names"){const seq=(campaignMetrics.attackSequence||[]).filter(a=>String(a.hero)===String(heroIndex));return Array.isArray(c.names)&&seq.length>=c.names.length&&c.names.every((name,i)=>seq[i]?.name===name);}
    if(c.type==="target_switches_min"){const seq=(campaignMetrics.attackSequence||[]).filter(a=>String(a.hero)===String(heroIndex));let n=0;for(let i=1;i<seq.length;i++)if(seq[i].target!==seq[i-1].target)n++;return n>=(c.value||0);}
    if(c.type==="attack_heroes_alternate_min"){const need=c.value||2,seq=(campaignMetrics.attackSequence||[]).slice(0,need);return seq.length>=need&&seq.every((a,i)=>i===0||a.hero!==seq[i-1].hero);}
    if(c.type==="focus_passes_min"){const seq=campaignMetrics.attackSequence||[];let n=0;for(let i=1;i<seq.length;i++)if(seq[i].hero!==seq[i-1].hero&&seq[i].target===seq[i-1].target)n++;return n>=(c.value||0);}
    if(c.type==="hero_kill_name"){const ids=players.map((p,i)=>p.campaignTeam==="hero"?String(i):null).filter(Boolean),wanted=ids[(c.hero||1)-1];if(!wanted)return false;return (campaignMetrics.killOrder||[]).some((name,i)=>name===c.name&&String(campaignMetrics.killHeroes?.[i])===wanted);}
    if(c.type==="kill_hero_pattern"){const pat=Array.isArray(c.pattern)?c.pattern:[],actual=campaignHeroFinisherSlots();return pat.length>0&&actual.length>=pat.length&&pat.every((v,i)=>actual[i]===v);}
    if(c.type==="each_hero_attacked_name"){const ids=players.map((p,i)=>p.campaignTeam==="hero"?String(i):null).filter(Boolean),seq=campaignMetrics.attackSequence||[];return ids.length>=2&&ids.every(id=>seq.some(a=>String(a.hero)===id&&a.name===c.name));}
    if(c.type==="team_distinct_abilities_min"){const count=Object.values(campaignMetrics.abilityUses||{}).filter(v=>(Number(v)||0)>0).length;return count>=(c.value||0);}
    if(c.type==="attack_hero_pattern"){const ids=players.map((p,i)=>p.campaignTeam==="hero"?String(i):null).filter(Boolean),pat=Array.isArray(c.pattern)?c.pattern:[],actual=(campaignMetrics.attackSequence||[]).slice(0,pat.length).map(a=>ids.indexOf(String(a.hero))+1);return pat.length>0&&actual.length>=pat.length&&pat.every((v,i)=>actual[i]===v);}
    return false;
  }

  function campaignChallengeMet(encounter,heroIndex){
    return campaignChallengeRuleMet(encounter?.challenge,heroIndex);
  }

  function unlockCampaignReward(profile,encounter){
    const progress=campaignProgress(profile);
    if(!progress || !encounter?.rewardAbility) return false;
    if(progress.unlockedAbilities.includes(encounter.rewardAbility)) return false;
    progress.unlockedAbilities.push(encounter.rewardAbility);
    return true;
  }

  function unlockCampaignSecondaryReward(profile,encounter){
    const progress=campaignProgress(profile);
    if(!progress || !encounter?.rewardSecondaryAbility) return false;
    if(!Array.isArray(progress.unlockedSecondaryAbilities)) progress.unlockedSecondaryAbilities=[];
    if(progress.unlockedSecondaryAbilities.includes(encounter.rewardSecondaryAbility)) return false;
    progress.unlockedSecondaryAbilities.push(encounter.rewardSecondaryAbility);
    return true;
  }

  function unlockCampaignDiceReward(profile,encounter){
    const reward=SOLO_BOSS_DICE_REWARDS[encounter?.id];
    if(!profile || !reward?.designKey || !DICE_DESIGNS[reward.designKey]) return null;
    if(!Array.isArray(profile.unlockedDice)) profile.unlockedDice=["classic","classic_v2"];
    if(profile.unlockedDice.includes(reward.designKey)) return null;
    profile.unlockedDice.push(reward.designKey);
    return reward.designKey;
  }

  function awardCampaignTrophy(profile,encounter){
    const progress=campaignProgress(profile);
    if(!progress || !encounter) return 0;
    awardEndgameEncounterAchievements(encounter,true,true);
    // Royal Flush und Rift Sovereign sind ausdrücklich immer farmbar.
    // Nach Freischaltung aller regulären Hauptfähigkeiten wird jeder erfolgreiche Clear zu Prestige.
    if(!encounter.farmTrophy && !campaignHasAllMainAbilities(profile)) return 0;
    progress.trophies=Math.max(0,Math.floor(Number(progress.trophies)||0))+1;
    return 1;
  }

  function isDuoWorldBossEncounter(encounter){
    return !!encounter && DUO_CAMPAIGN_WORLDS.some(world=>world.finalEncounterId===encounter.id);
  }

  function awardDuoCampaignTrophies(profile1,profile2,encounter,newlyCompleted){
    if(!profile1||!profile2||!encounter) return 0;
    awardEndgameEncounterAchievements(encounter,true,true);
    if(!newlyCompleted && !isDuoWorldBossEncounter(encounter)) return 0;
    [profile1,profile2].forEach(profile=>{
      const progress=campaignProgress(profile);
      progress.trophies=Math.max(0,Math.floor(Number(progress.trophies)||0))+1;
    });
    return 1;
  }

  function awardTrioCampaignTrophies(profile1,profile2,profile3,encounter,newlyCompleted){if(!profile1||!profile2||!profile3||!encounter)return 0;awardEndgameEncounterAchievements(encounter,true,true);if(!newlyCompleted&&!encounter.farmTrophy)return 0;[profile1,profile2,profile3].forEach(profile=>{const progress=campaignProgress(profile);progress.trophies=Math.max(0,Math.floor(Number(progress.trophies)||0))+1;});return 1;}
  function startTrioCampaignEncounter(options={}){
    const bossRush=!!options?.bossRush&&!!window.WDBossRush?.isActive?.();
    const p1=getProfile(trioProfile1Select.value),p2=getProfile(trioProfile2Select.value),p3=getProfile(trioProfile3Select.value),encounter=bossRush?window.WDBossRush.currentEncounter():trioEncounterById(trioCampaignEncounterId);if(!p1||!p2||!p3||new Set([p1.id,p2.id,p3.id]).size!==3||!encounter||(!bossRush&&!trioEncounterAvailable(p1,p2,p3,encounter)))return false;
    trioCampaignEncounterId=encounter.id;
    let selected=[+trioAbility1Select.value,+trioAbility2Select.value,+trioAbility3Select.value].map(id=>CHOOSABLE_ABILITY_IDS.includes(id)?id:(CHOOSABLE_ABILITY_IDS[0]||3));const required=Array.isArray(encounter.requiredPrimaryAbilities)?encounter.requiredPrimaryAbilities.map(Number):null;const trioChallengeStandard=campaignChallengeDefaultAbility(encounter);if((!required||required.length!==3)&&trioChallengeStandard!=null)selected=selected.map(id=>id===trioChallengeStandard?(CHOOSABLE_ABILITY_IDS.find(x=>x!==trioChallengeStandard)??id):id);if(required&&required.length===3&&!required.every((id,i)=>selected[i]===id)){renderTrioCampaign();return;}
    clearBotAutomation();resetTutorialUi();tutorialMode=false;campaignMode=true;duoCampaignMode=false;trioCampaignMode=true;campaignProfileId=null;trioProfile1Id=p1.id;trioProfile2Id=p2.id;trioProfile3Id=p3.id;gameContext={mode:bossRush?"trio-boss-rush-game":"trio-campaign-game",returnScreen:"trio",profileIds:[p1.id,p2.id,p3.id],encounterId:encounter.id};campaignMetrics=freshCampaignMetrics();resetEncounterRuntime(encounter);
    const grants=Array.isArray(encounter.grantedThirdAbilities)?encounter.grantedThirdAbilities.map(Number):[];
    const pickRandomTrioStartAbility=blocked=>{
      const block=new Set((blocked||[]).map(Number).filter(id=>id>0));
      const pool=CHOOSABLE_ABILITY_IDS.filter(id=>!block.has(id));
      if(!pool.length)return null;
      return pool[Math.floor(window.WDRng.random()*pool.length)];
    };
    const makeHero=(profile,ability,pos)=>{
      let third=REAL_ABILITY_IDS.includes(grants[pos])?grants[pos]:null;
      let second=campaignChallengeGrantedAbility(encounter,[ability,third]);
      if(encounter.randomStartSecondAbility){
        const randomId=pickRandomTrioStartAbility([ability,second,third]);
        if(randomId!=null){
          if(second==null) second=randomId;
          else if(third==null) third=randomId;
        }
      }
      const heroStartHp=(bossRush?Math.max(1,Number(encounter.playerHp)||START_HP):START_HP)+(window.WDMastery?.hpBonus?.(profile,"trio",encounter)||0);
      const vitals=bossRush?window.WDBossRush.startingVitals(profile,heroStartHp):{hp:heroStartHp,maxHp:heroStartHp};
      const loadout=bossRush?window.WDBossRush.startingLoadout(profile,ability,second):{secondAbility:second,thirdAbility:third,secondAbilityUnlocked:second!=null,thirdAbilityUnlocked:third!=null,campaignBonusDraftUsed:false};
      return {name:profile.name,battleTag:`#${profile.tagNumber}`,profileId:profile.id,botLevel:"human",campaignTeam:"hero",hp:vitals.hp,maxHp:vitals.maxHp,campaignStartHp:vitals.maxHp,ability,secondAbility:loadout.secondAbility,thirdAbility:loadout.thirdAbility,fourthAbility:null,secondAbilityUnlocked:loadout.secondAbilityUnlocked,thirdAbilityUnlocked:loadout.thirdAbilityUnlocked,fourthAbilityUnlocked:false,campaignBonusDraftUsed:loadout.campaignBonusDraftUsed,rolledAbility:"TRIO",primaryWasChosen:true,secondAbilityWasChosen:false,thirdAbilityWasChosen:false,fourthAbilityWasChosen:false,seat:0,diceDesign:profile.selectedDice||"classic",...playerCosmeticsFromProfile(profile),wins:0,momentumStreak:0,lastStandUsed:false,roundLastStandTriggered:false,damageSinceLastOwnTurn:false,bloodRushPrimed:false,voluntaryHpPaidThisTurn:false,botBloodUsesThisAttack:0};
    };const heroes=[makeHero(p1,selected[0],0),makeHero(p2,selected[1],1),makeHero(p3,selected[2],2)];const enemies=encounter.enemies.map((enemy,i)=>buildCampaignEnemyPlayer(enemy,encounter,i));players=[];const max=Math.max(heroes.length,enemies.length);for(let i=0;i<max;i++){if(heroes[i])players.push(heroes[i]);if(enemies[i])players.push(enemies[i]);}initializeEncounterMechanics();
    resetRoundStats();current=bossRush?players.findIndex(player=>player.campaignTeam==="hero"&&player.hp>0):0;if(current<0)current=0;prepareBloodRushForTurn(current);applyEncounterTurnStartRule(current);dice=freshDice();phase="idle";isAnimating=false;attackFace=null;attackTarget=null;pendingCampaignAttackStart=null;attackHits=0;attackDamage=0;firstAttackRoll=true;currentAttackRollNewHits=0;baseRerollUsed=false;luckRerollIndex=null;luckRerollSecondUsed=false;luckRerollUses=0;loadedDiceUsed=false;loadedDiceUses=0;lastBaseRollIndices=[];attackPowerUsed=false;attackPowerUses=0;precisionUses=0;momentumBonus=0;bloodPriceNeighbors=[];bloodPricePaidThisRoll=0;bloodPriceWasPreActivatedThisRoll=false;bloodRushActiveThisAttack=false;doubleTapApplied=false;lastAttackRollIndices=[];attackRollCount=0;attackMasteryRollCount=0;normalAttackHitsThisAttack=0;exactFaceHitsThisAttack=0;wildcardAttackHitsThisAttack=0;wildcardTriggeredThisAttack=false;masteryL2AttackBonusesApplied=false;wildcardSecondRollArmed=false;currentAttackSource="normal";currentAttackBaseTotal=null;gamblingRetryUsed=false;gamblingRetryPending=false;pendingDamage=null;pendingHeal=null;pendingExtraDamageFx=[];pendingExtraHealFx=[];roundNumber=bossRush?window.WDBossRush.stageNumber():Math.max(1,trioEncountersForWorld(encounter.world||"trinity").findIndex(e=>e.id===encounter.id)+1);roundEliminationOrder=[];lastPlaceIndex=null;roundWinnerHandled=false;roundWinnerIndex=null;nextRoundAbilityRolls=[];eventPopupQueue=[];eventPopupBusy=false;secondAbilityDraftBusy=false;secondAbilityDraftIndex=null;deferredBaseAdvance=false;gamblingRolling=false;gamblingBaseTotal=null;gamblingRetryActions?.classList.add("hidden");gamblingModal.classList.add("hidden");highStakesRolling=false;highStakesDecisionThisAttack=false;highStakesModal.classList.add("hidden");perfect25Rolling=false;perfect25D4Rolling=false;perfect25BaseTotal=null;pendingPerfect25Total=null;perfect25Modal.classList.add("hidden");perfect25D4Modal.classList.add("hidden");insuranceRolling=false;insuranceContext=null;insuranceModal.classList.add("hidden");counterRolling=false;counterContext=null;counterDiceState=[];counterHits=0;counterFirstRoll=true;pendingCounterattack=null;deferredAttackFinish=false;counterModal.classList.add("hidden");wildcardFace=null;secondAbilityDraftQueue=[];secondAbilityModal.classList.add("hidden");
    logEl.innerHTML="";winnerBox.classList.add("hidden");nextRoundBox.classList.add("hidden");nextRoundPrepBtn.classList.add("hidden");restartBtn.textContent=bossRush?"Boss Rush beenden":"Zur Trio-Kampagne";hideFrontScreens();game.classList.remove("hidden");game.classList.add("campaign-game","trio-game");game.classList.toggle("boss-rush-game",bossRush);document.body.classList.add("playing");window.scrollTo?.(0,0);if(bossRush)addLog(`Boss Rush ${roundNumber}/${window.WDBossRush?.stageCount?.()??10}: ${encounter.title}. Verbleibende HP und gewählte Rush-Fähigkeiten werden in den nächsten Kampf übernommen.`);else addLog(`💪 Trio-Kampagne: ${encounter.title} – ${encounter.subtitle}. Challenge: ${encounter.challenge.text}`);const trioChallengeAbility=campaignChallengeGrantedAbility(encounter,[]);if(trioChallengeAbility!=null)addLog(`🎯 Challenge-Ausrüstung: ${ABILITIES[trioChallengeAbility].name} wird automatisch mitgegeben, sofern das Encounter-Loadout sie nicht bereits enthält.`);if(bossRush)addLog(`Boss-Rush-Draft: Die erste Bonuswahl füllt die 2. Fähigkeit. Nach jeder Stufe stehen drei Belohnungen bereit; Ability-Angebote können die 3. Fähigkeit für die nächsten Kämpfe neu ausrichten.`);else addLog(`✨ Bonus-Draft pro Spieler: erster eigener Gegner-Kill ODER ≤15 HP – was zuerst passiert.`);if(encounter.randomStartSecondAbility)addLog(`🎲 Zufalls-Start: Jeder startet mit einer zusätzlichen zufälligen 2. Fähigkeit. Der Trigger füllt die 3.`);encounterRuleText(encounter).forEach(r=>addLog(`⚙ Sonderregel ${r.name}: ${r.desc}`));if(bossPhaseFor(encounter))addLog(`👹 Bossphase vorbereitet: ${bossPhaseFor(encounter).title} bei ${Math.round((bossPhaseFor(encounter).threshold||.5)*100)} % Boss-HP.`);const extra=heroes.map(h=>[h.secondAbility,h.thirdAbility].filter(x=>x!=null).map(id=>ABILITIES[id].name).join(" + ")).map((txt,i)=>txt?`${heroes[i].name}: ${txt}`:null).filter(Boolean);if(extra.length)addLog(`🎁 Encounter-Fähigkeiten: ${extra.join(" · ")}.`);addLog(`💀 Verloren ist erst, wenn alle drei Helden gefallen sind.`);renderAll();return true;
  }
  function finishTrioCampaignEncounter(heroWon){if(window.WDBossRush?.isActive?.())return window.WDBossRush.finishEncounter(heroWon);if(roundWinnerHandled)return true;roundWinnerHandled=true;const encounter=trioEncounterById(trioCampaignEncounterId),p1=getProfile(trioProfile1Id),p2=getProfile(trioProfile2Id),p3=getProfile(trioProfile3Id),progress=trioCampaignProgress(p1,p2,p3),heroIndices=campaignHeroIndices(),challengeMet=heroWon&&campaignChallengeMet(encounter,heroIndices[0]??0);roundWinnerIndex=heroWon?(heroIndices.find(i=>players[i].hp>0)??heroIndices[0]):players.findIndex(p=>p.hp>0&&p.campaignTeam==="enemy");if(heroWon){progress.wins++;heroIndices.filter(i=>players[i].hp>0).forEach(i=>{players[i].wins=(players[i].wins||0)+1;checkRoundWinnerAchievements(i);});}else progress.losses++;heroIndices.forEach(i=>window.WDMastery?.noteMatchEnd?.(i,heroWon));let newlyCompleted=false,trophiesEach=0,masteryXpEach=0;if(heroWon&&challengeMet&&!progress.completedEncounters.includes(encounter.id)){progress.completedEncounters.push(encounter.id);newlyCompleted=true;}if(heroWon&&challengeMet){trophiesEach=awardTrioCampaignTrophies(p1,p2,p3,encounter,newlyCompleted);[p1,p2,p3].forEach(p=>window.WDShop?.verdiene?.(p,newlyCompleted?(TRIO_CAMPAIGN_WORLDS.some(w=>w.finalEncounterId===encounter.id)?"weltboss_erst":"encounter_erst"):"encounter_wieder"));const xs=[p1,p2,p3].map(p=>window.WDMastery?.awardXp?.(p,"trio",encounter,newlyCompleted)||0);masteryXpEach=Math.max(...xs);}progress.campaignVersion=Math.max(Number(progress.campaignVersion)||1,CAMPAIGN_VERSION);saveGameData();window.WDMastery?.refreshAll?.();if(newlyCompleted){const next=nextTrioCampaignEncounter(p1,p2,p3,encounter)||defaultTrioEncounter(p1,p2,p3,encounter.world||"trinity");if(next){trioCampaignEncounterId=next.id;trioWorldId=next.world||"trinity";}}const encounterWorld=encounter.world||"trinity";const world=trioWorldById(encounterWorld),complete=newlyCompleted&&!!world&&progress.completedEncounters.includes(world.finalEncounterId);const worldIndex=TRIO_CAMPAIGN_WORLDS.findIndex(w=>w.id===encounterWorld),nextWorld=worldIndex>=0?TRIO_CAMPAIGN_WORLDS[worldIndex+1]:null;const nextWorldUnlocked=!!(newlyCompleted&&nextWorld&&trioWorldUnlocked(p1,p2,p3,nextWorld));const nextWorldText=nextWorldUnlocked?`<br>🌐 <strong>${escapeHtml(nextWorld.name)} wurde freigeschaltet!</strong>`:"";if(heroWon&&challengeMet){const masteryText=masteryXpEach?`<br>⭐ <strong>+${masteryXpEach} Trio-Mastery XP für jedes Profil</strong>`:"";const trophyText=trophiesEach?`<br>🏆 <strong>+${trophiesEach} Trophäe für jedes Profil</strong> · ${escapeHtml(p1.name)} ${campaignProgress(p1).trophies} · ${escapeHtml(p2.name)} ${campaignProgress(p2).trophies} · ${escapeHtml(p3.name)} ${campaignProgress(p3).trophies}`:"";queueEventPopup(complete?"Trio-Welt geschafft!":"Trio-Encounter geschafft!","win");winnerText.innerHTML=complete?"🏆 TRIO-WELT GESCHAFFT!":"💪 Trio-Encounter geschafft!";roundResultText.innerHTML=`✅ Gegnerteam besiegt.<br>✅ Challenge erfüllt: <strong>${escapeHtml(encounter.challenge.text)}</strong>${trophyText}${window.WDShop?.gutschriftText?.(escapeHtml)||""}${masteryText}${newlyCompleted?"<br>Der nächste Trio-Encounter wurde freigeschaltet.":"<br>Dieser Trio-Encounter war bereits abgeschlossen."}${nextWorldText}`;}else if(heroWon){queueEventPopup("Challenge verfehlt","survive");winnerText.textContent="⚠️ Sieg – aber Challenge verfehlt";roundResultText.innerHTML=`Ihr habt das Gegnerteam besiegt, aber die Pflichtaufgabe fehlt:<br><strong>${escapeHtml(encounter.challenge.text)}</strong><br>Der nächste Trio-Encounter bleibt gesperrt.`;}else{queueEventPopup("Trio-Encounter verloren","death");winnerText.textContent="💀 Trio-Encounter verloren";roundResultText.innerHTML=`Das Gegnerteam hat alle drei Helden ausgeschaltet. Euer Trio-Fortschritt bleibt gespeichert.`;}roundStandings.innerHTML=players.map(p=>`<div class="round-score-row${p.campaignTeam==="hero"&&heroWon?" winner-row":""}"><div class="round-score-name">${escapeHtml(p.name)}</div><div class="round-score-meta">${p.campaignTeam==="hero"?"💪 Trio-Spieler":"🤖 Gegner"} · ${Math.max(0,p.hp)} HP</div></div>`).join("");renderRoundStats();clearBotAutomation();winnerBox.classList.remove("hidden");nextRoundBox.classList.add("hidden");nextRoundPrepBtn.classList.add("hidden");restartBtn.textContent="Zur Trio-Kampagne";restartBtn.disabled=false;gameContext.returnScreen="trio";gameContext.encounterId=trioCampaignEncounterId;turnLine.textContent="Trio-Encounter beendet";statusEl.textContent="";abilityState.innerHTML="";hideAllControls();renderPlayers();roundNumberEl.textContent=roundNumber;return true;}

  function startDuoCampaignEncounter(options={}){
    const bossRush=!!options?.bossRush&&!!window.WDBossRush?.isActive?.();
    const p1=getProfile(duoProfile1Select.value),p2=getProfile(duoProfile2Select.value),encounter=bossRush?window.WDBossRush.currentEncounter():duoEncounterById(duoCampaignEncounterId);
    if(!p1||!p2||p1.id===p2.id||!encounter||(!bossRush&&!duoEncounterAvailable(p1,p2,encounter))) return false;
    duoCampaignEncounterId=encounter.id;
    const sharedDuoAbilityPool=[...CHOOSABLE_ABILITY_IDS];
    let a1=+duoAbility1Select.value,a2=+duoAbility2Select.value;
    if(!sharedDuoAbilityPool.includes(a1)) a1=sharedDuoAbilityPool[0]||3;
    if(!sharedDuoAbilityPool.includes(a2)) a2=sharedDuoAbilityPool[0]||3;
    const challengeStandard=campaignChallengeDefaultAbility(encounter);
    if(challengeStandard!=null&&a1===challengeStandard)a1=sharedDuoAbilityPool.find(id=>id!==challengeStandard)??a1;
    if(challengeStandard!=null&&a2===challengeStandard)a2=sharedDuoAbilityPool.find(id=>id!==challengeStandard)??a2;
    clearBotAutomation();resetTutorialUi();tutorialMode=false;campaignMode=true;duoCampaignMode=true;trioCampaignMode=false;campaignProfileId=null;duoProfile1Id=p1.id;duoProfile2Id=p2.id;
    gameContext={mode:bossRush?"duo-boss-rush-game":"duo-campaign-game",returnScreen:"duo",profileIds:[p1.id,p2.id],encounterId:encounter.id};campaignMetrics=freshCampaignMetrics();resetEncounterRuntime(encounter);
    const sharedDuoSecondPool=[...REAL_ABILITY_IDS];
    const baseHeroStartHp=Math.max(1,Number(encounter.playerHp)||START_HP);
    const makeHero=(profile,ability)=>{
      const challengeAbility=campaignChallengeGrantedAbility(encounter,[ability]);
      const normalStartHp=baseHeroStartHp+(window.WDMastery?.hpBonus?.(profile,"duo",encounter)||0);
      const vitals=bossRush?window.WDBossRush.startingVitals(profile,normalStartHp):{hp:normalStartHp,maxHp:normalStartHp};
      const loadout=bossRush
        ? window.WDBossRush.startingLoadout(profile,ability,challengeAbility)
        : {secondAbility:challengeAbility,thirdAbility:null,secondAbilityUnlocked:challengeAbility!=null||sharedDuoSecondPool.length<2,thirdAbilityUnlocked:false,campaignBonusDraftUsed:false};
      return {name:profile.name,battleTag:`#${profile.tagNumber}`,profileId:profile.id,botLevel:"human",campaignTeam:"hero",hp:vitals.hp,maxHp:vitals.maxHp,campaignStartHp:vitals.maxHp,ability,secondAbility:loadout.secondAbility,thirdAbility:loadout.thirdAbility,fourthAbility:null,secondAbilityUnlocked:loadout.secondAbilityUnlocked,thirdAbilityUnlocked:loadout.thirdAbilityUnlocked,fourthAbilityUnlocked:false,campaignBonusDraftUsed:loadout.campaignBonusDraftUsed,rolledAbility:"DUO",primaryWasChosen:true,secondAbilityWasChosen:false,thirdAbilityWasChosen:false,fourthAbilityWasChosen:false,seat:0,diceDesign:profile.selectedDice||"classic",...playerCosmeticsFromProfile(profile),wins:0,momentumStreak:0,lastStandUsed:false,roundLastStandTriggered:false,damageSinceLastOwnTurn:false,bloodRushPrimed:false,voluntaryHpPaidThisTurn:false,botBloodUsesThisAttack:0};
    };
    const heroes=[makeHero(p1,a1),makeHero(p2,a2)];
    const enemies=encounter.enemies.map((enemy,i)=>buildCampaignEnemyPlayer(enemy,encounter,i));
    players=[];
    const max=Math.max(heroes.length,enemies.length);for(let i=0;i<max;i++){if(heroes[i])players.push(heroes[i]);if(enemies[i])players.push(enemies[i]);}initializeEncounterMechanics();
    resetRoundStats();current=bossRush?(players.findIndex(player=>player.campaignTeam==="hero"&&player.hp>0)):0;if(current<0)current=0;prepareBloodRushForTurn(current);applyEncounterTurnStartRule(current);dice=freshDice();phase="idle";isAnimating=false;attackFace=null;attackTarget=null;pendingCampaignAttackStart=null;attackHits=0;attackDamage=0;firstAttackRoll=true;currentAttackRollNewHits=0;
    baseRerollUsed=false;luckRerollIndex=null;luckRerollSecondUsed=false;luckRerollUses=0;loadedDiceUsed=false;loadedDiceUses=0;lastBaseRollIndices=[];attackPowerUsed=false;attackPowerUses=0;precisionUses=0;momentumBonus=0;bloodPriceNeighbors=[];bloodPricePaidThisRoll=0;bloodPriceWasPreActivatedThisRoll=false;bloodRushActiveThisAttack=false;doubleTapApplied=false;lastAttackRollIndices=[];attackRollCount=0;attackMasteryRollCount=0;normalAttackHitsThisAttack=0;exactFaceHitsThisAttack=0;wildcardAttackHitsThisAttack=0;wildcardTriggeredThisAttack=false;masteryL2AttackBonusesApplied=false;wildcardSecondRollArmed=false;currentAttackSource="normal";currentAttackBaseTotal=null;gamblingRetryUsed=false;gamblingRetryPending=false;pendingDamage=null;pendingHeal=null;pendingExtraDamageFx=[];pendingExtraHealFx=[];
    roundNumber=bossRush?window.WDBossRush.stageNumber():Math.max(1,duoEncountersForWorld(encounter.world||"covenant").findIndex(e=>e.id===encounter.id)+1);roundEliminationOrder=[];lastPlaceIndex=null;roundWinnerHandled=false;roundWinnerIndex=null;nextRoundAbilityRolls=[];eventPopupQueue=[];eventPopupBusy=false;secondAbilityDraftBusy=false;secondAbilityDraftIndex=null;deferredBaseAdvance=false;
    gamblingRolling=false;gamblingBaseTotal=null;gamblingRetryActions?.classList.add("hidden");gamblingModal.classList.add("hidden");highStakesRolling=false;highStakesDecisionThisAttack=false;highStakesModal.classList.add("hidden");perfect25Rolling=false;perfect25D4Rolling=false;perfect25BaseTotal=null;pendingPerfect25Total=null;perfect25Modal.classList.add("hidden");perfect25D4Modal.classList.add("hidden");insuranceRolling=false;insuranceContext=null;insuranceModal.classList.add("hidden");counterRolling=false;counterContext=null;counterDiceState=[];counterHits=0;counterFirstRoll=true;pendingCounterattack=null;deferredAttackFinish=false;counterModal.classList.add("hidden");wildcardFace=null;secondAbilityDraftQueue=[];secondAbilityModal.classList.add("hidden");
    logEl.innerHTML="";winnerBox.classList.add("hidden");nextRoundBox.classList.add("hidden");nextRoundPrepBtn.classList.add("hidden");restartBtn.textContent=bossRush?"Boss Rush beenden":"Zur Duo-Kampagne";hideFrontScreens();game.classList.remove("hidden");game.classList.add("campaign-game");game.classList.remove("trio-game");game.classList.toggle("boss-rush-game",bossRush);document.body.classList.add("playing");window.scrollTo?.(0,0);
    if(bossRush)addLog(`Boss Rush ${roundNumber}/${window.WDBossRush?.stageCount?.()??10}: ${encounter.title}. Verbleibende HP und gewählte Rush-Fähigkeiten werden in den nächsten Kampf übernommen.`);
    else addLog(`🤝 Duo-Kampagne: ${encounter.title} – ${encounter.subtitle}. Challenge: ${encounter.challenge.text}`);
    if(heroes.some(h=>h.hp!==START_HP))addLog(`Duo-Mastery/Start-HP: ${heroes.map(h=>`${h.name} ${h.hp} HP`).join(" · ")}.`);
    const duoChallengeAbility=campaignChallengeGrantedAbility(encounter,[]);
    if(duoChallengeAbility!=null)addLog(`Challenge-Ausrüstung: ${ABILITIES[duoChallengeAbility].name} ist bei beiden Spielern automatisch dabei, sofern sie nicht bereits im Loadout steckt.`);
    if(bossRush)addLog(`Boss-Rush-Draft: Die erste Bonuswahl füllt die 2. Fähigkeit. Nach jeder Stufe stehen drei Belohnungen bereit; Ability-Angebote können die 3. Fähigkeit für die nächsten Kämpfe neu ausrichten.`);
    else addLog(`Bonus-Draft pro Spieler: erster eigener Gegner-Kill ODER ≤15 HP – was zuerst passiert.`);
    encounterRuleText(encounter).forEach(r=>addLog(`Sonderregel ${r.name}: ${r.desc}`));
    if(bossPhaseFor(encounter))addLog(`Bossphase vorbereitet: ${bossPhaseFor(encounter).title} bei ${Math.round((bossPhaseFor(encounter).threshold||.5)*100)} % Boss-HP.`);
    if(bossRush)addLog(`Zufalls-Loadouts: ${enemies.map(enemy=>`${enemy.name}: ${[enemy.ability,enemy.secondAbility,enemy.thirdAbility].filter(id=>id!=null).map(id=>ABILITIES[id].name).join(" + ")}`).join(" · ")}.`);
    addLog(`Duo-Vollpool: Alle regulären Hauptfähigkeiten sind verfügbar. ${p1.name}: ${ABILITIES[a1].name} · ${p2.name}: ${ABILITIES[a2].name}.`);
    addLog(`Fällt einer von euch, läuft der Encounter weiter, solange der andere noch lebt.`);
    renderAll();return true;
  }

  function finishDuoCampaignEncounter(heroWon){
    if(window.WDBossRush?.isActive?.())return window.WDBossRush.finishEncounter(heroWon);
    if(roundWinnerHandled) return true;roundWinnerHandled=true;
    const encounter=duoEncounterById(duoCampaignEncounterId),p1=getProfile(duoProfile1Id),p2=getProfile(duoProfile2Id),progress=duoCampaignProgress(p1,p2);
    const heroIndices=players.map((p,i)=>p.campaignTeam==="hero"?i:null).filter(i=>i!=null);
    const challengeMet=heroWon&&campaignChallengeMet(encounter,heroIndices[0]??0);roundWinnerIndex=heroWon?(heroIndices.find(i=>players[i].hp>0)??heroIndices[0]):players.findIndex(p=>p.hp>0&&p.campaignTeam==="enemy");
    if(heroWon){progress.wins++;heroIndices.filter(i=>players[i].hp>0).forEach(i=>{players[i].wins=(players[i].wins||0)+1;checkRoundWinnerAchievements(i);});}else progress.losses++;
    heroIndices.forEach(i=>window.WDMastery?.noteMatchEnd?.(i,heroWon));
    let newlyCompleted=false,trophiesEach=0,masteryXpEach=0;if(heroWon&&challengeMet&&!progress.completedEncounters.includes(encounter.id)){progress.completedEncounters.push(encounter.id);newlyCompleted=true;}if(heroWon&&challengeMet){trophiesEach=awardDuoCampaignTrophies(p1,p2,encounter,newlyCompleted);[p1,p2].forEach(p=>window.WDShop?.verdiene?.(p,newlyCompleted?(isDuoWorldBossEncounter(encounter)?"weltboss_erst":"encounter_erst"):"encounter_wieder"));const x1=window.WDMastery?.awardXp?.(p1,"duo",encounter,newlyCompleted)||0;const x2=window.WDMastery?.awardXp?.(p2,"duo",encounter,newlyCompleted)||0;masteryXpEach=Math.min(x1,x2)||Math.max(x1,x2);}progress.campaignVersion=Math.max(Number(progress.campaignVersion)||1,CAMPAIGN_VERSION);saveGameData();window.WDMastery?.refreshAll?.();
    const encounterWorld=encounter.world||"covenant";duoWorldId=encounterWorld;
    if(newlyCompleted){const next=nextDuoCampaignEncounter(p1,p2,encounter)||defaultDuoEncounter(p1,p2,encounterWorld);if(next){duoCampaignEncounterId=next.id;duoWorldId=next.world||encounterWorld;}}
    const world=duoWorldById(encounterWorld),complete=newlyCompleted&&!!world&&progress.completedEncounters.includes(world.finalEncounterId);
    const worldIndex=DUO_CAMPAIGN_WORLDS.findIndex(w=>w.id===encounterWorld),nextWorld=worldIndex>=0?DUO_CAMPAIGN_WORLDS[worldIndex+1]:null;
    const nextWorldUnlocked=!!(newlyCompleted&&nextWorld&&duoWorldUnlocked(p1,p2,nextWorld));
    const nextWorldText=nextWorldUnlocked?`<br>🌐 <strong>${escapeHtml(nextWorld.name)} wurde freigeschaltet!</strong>`:"";
    if(heroWon&&challengeMet){const masteryText=masteryXpEach?`<br>⭐ <strong>+${masteryXpEach} Duo-Mastery XP für jedes Profil</strong>`:"";const trophyText=trophiesEach?`<br>🏆 <strong>+${trophiesEach} Trophäe für jedes Profil</strong> · ${escapeHtml(p1.name)}: ${campaignProgress(p1).trophies} · ${escapeHtml(p2.name)}: ${campaignProgress(p2).trophies}`:"";queueEventPopup(complete?"Duo-Welt geschafft!":"Duo-Encounter geschafft!","win");winnerText.innerHTML=complete?"🏆 DUO-WELT GESCHAFFT!":"🤝 Duo-Encounter geschafft!";roundResultText.innerHTML=`✅ Gegnerteam besiegt.<br>✅ Challenge erfüllt: <strong>${escapeHtml(encounter.challenge.text)}</strong>${trophyText}${window.WDShop?.gutschriftText?.(escapeHtml)||""}${masteryText}${newlyCompleted?"<br>Der nächste Duo-Encounter wurde freigeschaltet.":"<br>Dieser Duo-Encounter war bereits abgeschlossen."}${nextWorldText}`;}
    else if(heroWon){queueEventPopup("Challenge verfehlt","survive");winnerText.textContent="⚠️ Sieg – aber Challenge verfehlt";roundResultText.innerHTML=`Ihr habt das Gegnerteam besiegt, aber die Pflichtaufgabe fehlt:<br><strong>${escapeHtml(encounter.challenge.text)}</strong><br>Der nächste Duo-Encounter bleibt gesperrt.`;}
    else{queueEventPopup("Duo-Encounter verloren","death");winnerText.textContent="💀 Duo-Encounter verloren";roundResultText.innerHTML=`Das Gegnerteam hat beide Spieler ausgeschaltet. Euer Teamfortschritt bleibt gespeichert.`;}
    roundStandings.innerHTML=players.map((p,i)=>`<div class="round-score-row${p.campaignTeam==="hero"&&heroWon?" winner-row":""}"><div class="round-score-name">${escapeHtml(p.name)}</div><div class="round-score-meta">${p.campaignTeam==="hero"?"🤝 Duo-Spieler":"🤖 Gegner"} · ${Math.max(0,p.hp)} HP</div></div>`).join("");
    renderRoundStats();clearBotAutomation();winnerBox.classList.remove("hidden");nextRoundBox.classList.add("hidden");nextRoundPrepBtn.classList.add("hidden");restartBtn.textContent="Zur Duo-Kampagne";restartBtn.disabled=false;gameContext.returnScreen="duo";gameContext.encounterId=duoCampaignEncounterId;turnLine.textContent="Duo-Encounter beendet";statusEl.textContent="";abilityState.innerHTML="";hideAllControls();renderPlayers();roundNumberEl.textContent=roundNumber;return true;
  }

  function startCampaignEncounter(){
    const selectedProfileId=String(campaignProfileSelect.value||campaignProfileId||"");
    const selectedEncounterId=String(campaignEncounterId||"");
    const profile=getProfile(selectedProfileId);
    const encounter=campaignEncounterById(selectedEncounterId);
    if(!profile || !encounter) return;

    campaignProfileId=profile.id;
    campaignEncounterId=encounter.id;
    campaignWorldId=encounter.world||campaignWorldId;
    gameContext={
      mode:"campaign-starting",
      returnScreen:"campaign",
      profileId:profile.id,
      encounterId:encounter.id
    };
    if(!campaignEncounterAvailable(profile,encounter)) return;

    const unlocked=campaignUnlockedAbilities(profile);
    let heroAbility=+campaignAbilitySelect.value;
    if(!unlocked.includes(heroAbility)) heroAbility=unlocked[0]||3;
    const forcedHeroAbility=Number(encounter.forcedHeroAbility);
    if(REAL_ABILITY_IDS.includes(forcedHeroAbility)) heroAbility=forcedHeroAbility;
    const assistPair=campaignAssistAbilityPair(encounter);
    const challengeStandard=campaignChallengeDefaultAbility(encounter);
    if(challengeStandard!=null && heroAbility===challengeStandard && !assistPair?.includes(challengeStandard)){
      const fallback=unlocked.find(id=>id!==challengeStandard&&(!assistPair||assistPair.includes(id)));
      if(fallback!=null)heroAbility=fallback;
    }
    if(assistPair&&!assistPair.includes(heroAbility)){
      renderCampaign();
      return;
    }
    const grantedSecondAbility=campaignGrantedSecondAbility(encounter);
    if(grantedSecondAbility!=null && heroAbility===grantedSecondAbility){
      heroAbility=unlocked.find(id=>id!==grantedSecondAbility&&(!assistPair||assistPair.includes(id)))??heroAbility;
    }
    const grantedThirdAbility=campaignAssistThirdAbility(encounter,heroAbility);
    const challengeGrantedAbility=campaignChallengeGrantedAbility(encounter,[heroAbility,grantedSecondAbility,grantedThirdAbility]);
    let startSecond=grantedSecondAbility,startThird=grantedThirdAbility,startFourth=null;
    if(challengeGrantedAbility!=null){
      if(encounter.startSecondAbilityDraft){if(startThird==null)startThird=challengeGrantedAbility;else startFourth=challengeGrantedAbility;}
      else if(startSecond==null)startSecond=challengeGrantedAbility;
      else if(startThird==null)startThird=challengeGrantedAbility;
      else startFourth=challengeGrantedAbility;
    }

    clearBotAutomation();
    resetTutorialUi();
    tutorialMode=false;
    campaignMode=true;
    duoCampaignMode=false;
    trioCampaignMode=false;
    campaignProfileId=profile.id;
    gameContext={mode:"campaign-game",returnScreen:"campaign",profileId:profile.id,encounterId:encounter.id};
    campaignMetrics=freshCampaignMetrics();
    resetEncounterRuntime(encounter);

    const baseHeroStartHp=Math.max(1,Number(encounter.playerHp)||START_HP);
    const masteryHpBonus=window.WDMastery?.hpBonus?.(profile,"solo",encounter)||0;
    const heroStartHp=baseHeroStartHp+masteryHpBonus;
    const hero={
      name:profile.name,battleTag:`#${profile.tagNumber}`,profileId:profile.id,botLevel:"human",campaignTeam:"hero",hp:heroStartHp,maxHp:heroStartHp,campaignStartHp:heroStartHp,
      ability:heroAbility,secondAbility:startSecond,thirdAbility:startThird,fourthAbility:startFourth,secondAbilityUnlocked:startSecond!=null?true:(encounter.startSecondAbilityDraft?true:unlocked.length<2),thirdAbilityUnlocked:startThird!=null,fourthAbilityUnlocked:startFourth!=null,campaignBonusDraftUsed:false,rolledAbility:"CAMPAIGN",primaryWasChosen:true,secondAbilityWasChosen:false,thirdAbilityWasChosen:false,fourthAbilityWasChosen:false,
      seat:0,diceDesign:profile.selectedDice||"classic",...playerCosmeticsFromProfile(profile),wins:0,momentumStreak:0,lastStandUsed:false,roundLastStandTriggered:false,
      damageSinceLastOwnTurn:false,bloodRushPrimed:false,voluntaryHpPaidThisTurn:false,botBloodUsesThisAttack:0
    };
    const enemies=encounter.enemies.map((enemy,i)=>{const built=buildCampaignEnemyPlayer(enemy,encounter,i);if(enemy.ability==="mirror")built.ability=heroAbility;if(enemy.secondAbility==="mirror")built.secondAbility=heroAbility;return built;});
    players=[hero,...enemies];initializeEncounterMechanics();

    resetRoundStats();
    current=0;prepareBloodRushForTurn(current);applyEncounterTurnStartRule(current);dice=freshDice();phase="idle";isAnimating=false;
    attackFace=null;attackTarget=null;pendingCampaignAttackStart=null;attackHits=0;attackDamage=0;firstAttackRoll=true;currentAttackRollNewHits=0;
    baseRerollUsed=false;luckRerollIndex=null;luckRerollSecondUsed=false;luckRerollUses=0;loadedDiceUsed=false;loadedDiceUses=0;lastBaseRollIndices=[];attackPowerUsed=false;attackPowerUses=0;precisionUses=0;momentumBonus=0;bloodPriceNeighbors=[];bloodPricePaidThisRoll=0;bloodPriceWasPreActivatedThisRoll=false;bloodRushActiveThisAttack=false;doubleTapApplied=false;lastAttackRollIndices=[];attackRollCount=0;attackMasteryRollCount=0;normalAttackHitsThisAttack=0;exactFaceHitsThisAttack=0;wildcardAttackHitsThisAttack=0;wildcardTriggeredThisAttack=false;masteryL2AttackBonusesApplied=false;wildcardSecondRollArmed=false;currentAttackSource="normal";currentAttackBaseTotal=null;gamblingRetryUsed=false;gamblingRetryPending=false;pendingDamage=null;pendingHeal=null;pendingExtraDamageFx=[];pendingExtraHealFx=[];
    roundNumber=Math.max(1,campaignEncountersForWorld(encounter.world||"house").findIndex(e=>e.id===encounter.id)+1);roundEliminationOrder=[];lastPlaceIndex=null;roundWinnerHandled=false;roundWinnerIndex=null;nextRoundAbilityRolls=[];eventPopupQueue=[];eventPopupBusy=false;secondAbilityDraftBusy=false;secondAbilityDraftIndex=null;deferredBaseAdvance=false;
    gamblingRolling=false;gamblingBaseTotal=null;gamblingRetryActions?.classList.add("hidden");gamblingModal.classList.add("hidden");highStakesRolling=false;highStakesDecisionThisAttack=false;highStakesModal.classList.add("hidden");perfect25Rolling=false;perfect25D4Rolling=false;perfect25BaseTotal=null;pendingPerfect25Total=null;perfect25Modal.classList.add("hidden");perfect25D4Modal.classList.add("hidden");insuranceRolling=false;insuranceContext=null;insuranceModal.classList.add("hidden");counterRolling=false;counterContext=null;counterDiceState=[];counterHits=0;counterFirstRoll=true;pendingCounterattack=null;deferredAttackFinish=false;counterModal.classList.add("hidden");wildcardFace=null;secondAbilityDraftQueue=[];secondAbilityModal.classList.add("hidden");
    logEl.innerHTML="";winnerBox.classList.add("hidden");nextRoundBox.classList.add("hidden");nextRoundPrepBtn.classList.add("hidden");restartBtn.textContent="Zur Kampagne";
    hideFrontScreens();game.classList.remove("hidden");game.classList.add("campaign-game");game.classList.remove("trio-game");document.body.classList.add("playing");window.scrollTo?.(0,0);

    addLog(`🗺️ Kampagne: ${encounter.title} – ${encounter.subtitle}. Challenge: ${encounter.challenge.text}`);
    encounterRuleText(encounter).forEach(r=>addLog(`⚙ Sonderregel ${r.name}: ${r.desc}`));
    if(bossPhaseFor(encounter)) addLog(`👹 Bossphase vorbereitet: ${bossPhaseFor(encounter).title} bei ${Math.round((bossPhaseFor(encounter).threshold||.5)*100)} % Boss-HP.`);
    addLog(`⚡ ${profile.name} startet mit ${ABILITIES[heroAbility].name}. In der Kampagne stehen nur bereits freigeschaltete Fähigkeiten zur Verfügung.`);
    if(baseHeroStartHp!==START_HP) addLog(`❤️ Encounter-Bonus: ${profile.name} startet mit ${baseHeroStartHp} HP.`);
    if(masteryHpBonus>0) addLog(`⚔️ Mastery · Vitality: +${masteryHpBonus} HP → ${heroStartHp} Start-HP.`);
    if(grantedSecondAbility!=null) addLog(`🩸 Encounter-Fähigkeit: ${ABILITIES[grantedSecondAbility].name} ist direkt aktiv.`);
    if(grantedThirdAbility!=null) addLog(`🎁 Encounter-Fähigkeit: ${ABILITIES[grantedThirdAbility].name} wird für diesen Kampf bereitgestellt.`);
    if(challengeGrantedAbility!=null) addLog(`🎯 Challenge-Ausrüstung: ${ABILITIES[challengeGrantedAbility].name} ist für diesen Encounter automatisch dabei.`);
    if(encounter.disableBonusDraft) addLog(`🚫 Encounter-Regel: Keine zusätzlichen Fähigkeits-Drafts. ${profile.name} bleibt bei der Startfähigkeit.`);
    else {
      const masteryThreshold=window.WDMastery?.abilityThreshold?.(profile,"solo",encounter)??15;
      addLog(`✨ Bonus-Draft: Der erste eigene Gegner-Kill ODER ≤${masteryThreshold} HP löst die nächste Fähigkeitswahl aus – was zuerst passiert.`);
    }
    if(enemies.length>1) addLog(`⚠️ 2 gegen 1: ${enemies.map(e=>e.name).join(" & ")} spielen als Team und greifen nur dich an.`);
    renderAll();
    if(encounter.startSecondAbilityDraft){
      addLog(`✨ Boss-Vorteil: ${profile.name} darf direkt zu Beginn die 2. Fähigkeit wählen.`);
      if(Number(encounter.maxAbilitySlots)>=4) addLog(`🔥 Finale-Regel: Nach Gegner-Kills wächst dein Build bis maximal 4 Fähigkeiten.`);
      setTimeout(()=>openAbilityDraftForSlot(0,2,"2. Fähigkeit",`✨ Boss-Vorteil: ${profile.name} wählt direkt zu Beginn die 2. Fähigkeit.`),120);
    }
  }

  function finishCampaignEncounter(heroWon){
    if(roundWinnerHandled) return true;
    roundWinnerHandled=true;
    const encounter=campaignEncounterById(campaignEncounterId);
    const heroIndex=players.findIndex(p=>p.campaignTeam==="hero");
    const hero=players[heroIndex];
    const profile=getProfile(campaignProfileId);
    const progress=campaignProgress(profile);
    const challengeMet=heroWon && campaignChallengeMet(encounter,heroIndex);
    roundWinnerIndex=heroWon?heroIndex:players.findIndex(p=>p.hp>0 && p.campaignTeam==="enemy");
    window.WDMastery?.noteMatchEnd?.(heroIndex,heroWon);

    if(heroWon){
      hero.wins=(hero.wins||0)+1;
      if(progress) progress.wins=(progress.wins||0)+1;
      checkRoundWinnerAchievements(heroIndex);
    }else if(progress){
      progress.losses=(progress.losses||0)+1;
    }

    let newlyCompleted=false,rewardUnlocked=false,secondaryRewardUnlocked=false,diceRewardKey=null,trophiesEarned=0,masteryXpEarned=0;
    if(heroWon && challengeMet && profile && progress){
      if(!progress.completedEncounters.includes(encounter.id)){
        progress.completedEncounters.push(encounter.id);
        newlyCompleted=true;
      }
      rewardUnlocked=unlockCampaignReward(profile,encounter);
      secondaryRewardUnlocked=unlockCampaignSecondaryReward(profile,encounter);
      diceRewardKey=unlockCampaignDiceReward(profile,encounter);
      trophiesEarned=awardCampaignTrophy(profile,encounter);
      masteryXpEarned=window.WDMastery?.awardXp?.(profile,"solo",encounter,newlyCompleted)||0;
      // Duellmarken (js/46-shop-daten.js): Weltboss erstmals 250, Encounter
      // erstmals 80, Wiederholung 20.
      window.WDShop?.verdiene?.(profile,newlyCompleted?(CAMPAIGN_WORLDS.some(w=>w.finalEncounterId===encounter.id)?"weltboss_erst":"encounter_erst"):"encounter_wieder");
      progress.campaignVersion=Math.max(Number(progress.campaignVersion)||1,CAMPAIGN_VERSION);
    }
    const campaignComplete=profile?isCampaignComplete(profile):false;
    if(newlyCompleted && profile){
      const nextEncounter=nextSoloCampaignEncounter(profile,encounter)||defaultCampaignEncounter(profile,encounter.world||campaignWorldId);
      if(nextEncounter){
        campaignEncounterId=nextEncounter.id;
        campaignWorldId=nextEncounter.world||campaignWorldId;
        gameContext.encounterId=nextEncounter.id;
      }
    }
    if(profile) saveGameData();

    if(heroWon && challengeMet){
      // Nur der Sieg, der die Kampagne abschließt, feiert sie – Wiederholungen nicht.
      const campaignJustCompleted=newlyCompleted&&campaignComplete;
      queueEventPopup(campaignJustCompleted?"Kampagne geschafft!":"Encounter geschafft!","win");
      winnerText.innerHTML=campaignJustCompleted?"🏆 KAMPAGNE GESCHAFFT!":"🗺️ Encounter geschafft!";
      const rewardText=rewardUnlocked?`<br><strong>Neue Hauptfähigkeit:</strong> ${encounter.rewardAbility} · ${escapeHtml(ABILITIES[encounter.rewardAbility].name)}`:"";
      const secondaryRewardText=secondaryRewardUnlocked?`<br>🍀 <strong>${escapeHtml(ABILITIES[encounter.rewardSecondaryAbility].name)} freigeschaltet:</strong> ausschließlich als Zweitfähigkeit über den HP-Bonus (hier ≤${soloCampaignHpBonusThreshold(encounter)} HP).`:"";
      const diceRewardText=diceRewardKey?`<br>🎲 <strong>Neues Würfeldesign:</strong> ${escapeHtml(DICE_DESIGNS[diceRewardKey].name)} freigeschaltet!`:"";
      const trophyText=trophiesEarned?`<br>🏆 <strong>+${trophiesEarned} Prestige-Trophäe</strong> · Gesamt: ${progress?.trophies||0}`:"";
      const prestigeText=(rewardUnlocked && campaignHasAllMainAbilities(profile))?"<br>✨ <strong>PRESTIGE AKTIV:</strong> Ab jetzt bringt jeder erfolgreiche Encounter-Clear 1 Trophäe.":"";
      const masteryText=masteryXpEarned?`<br>⭐ <strong>+${masteryXpEarned} Mastery XP</strong> · Gesamt: ${window.WDMastery?.ensure?.(profile)?.xp||0}`:"";
      const unlockedWorlds=CAMPAIGN_WORLDS.filter(w=>w.id!==encounter.world && (w.unlockRequires||[]).includes(encounter.id) && campaignWorldUnlocked(profile,w));
      const worldUnlockText=newlyCompleted&&unlockedWorlds.length?unlockedWorlds.map(w=>`<br>🌐 <strong>${escapeHtml(w.name)} wurde freigeschaltet!</strong>`).join(""):"";
      const markenText=window.WDShop?.gutschriftText?.(escapeHtml)||"";
      roundResultText.innerHTML=`✅ Gegner besiegt.<br>✅ Challenge erfüllt: <strong>${escapeHtml(encounter.challenge.text)}</strong>${rewardText}${secondaryRewardText}${diceRewardText}${trophyText}${markenText}${prestigeText}${masteryText}${newlyCompleted?"<br>Der nächste Encounter wurde freigeschaltet.":"<br>Dieser Encounter war bereits abgeschlossen und bleibt spielbar."}${worldUnlockText}`;
    }else if(heroWon){
      queueEventPopup("Challenge verfehlt","survive");
      winnerText.textContent="⚠️ Sieg – aber Challenge verfehlt";
      roundResultText.innerHTML=`Du hast alle Gegner besiegt, aber die Pflichtaufgabe fehlt:<br><strong>${escapeHtml(encounter.challenge.text)}</strong><br>Der nächste Encounter bleibt gesperrt.`;
    }else{
      queueEventPopup("Encounter verloren","death");
      winnerText.textContent="💀 Encounter verloren";
      roundResultText.innerHTML=`${escapeHtml(encounter.subtitle)} war diesmal stärker. Der Encounter bleibt offen; dein Kampagnenfortschritt geht nicht verloren.`;
    }

    roundStandings.innerHTML=players.map((p,i)=>`<div class="round-score-row${i===heroIndex&&heroWon?" winner-row":""}"><div class="round-score-name">${escapeHtml(p.name)}</div><div class="round-score-meta">${p.campaignTeam==="hero"?"🧍 Spieler":"🤖 Gegner"} · ${Math.max(0,p.hp)} HP</div></div>`).join("");
    renderRoundStats();
    clearBotAutomation();winnerBox.classList.remove("hidden");nextRoundBox.classList.add("hidden");nextRoundPrepBtn.classList.add("hidden");restartBtn.textContent="Zur Kampagne";restartBtn.disabled=false;
    gameContext.returnScreen="campaign";
    gameContext.profileId=campaignProfileId||gameContext.profileId;
    gameContext.encounterId=gameContext.encounterId||campaignEncounterId;
    turnLine.textContent="Encounter beendet";statusEl.textContent="";abilityState.innerHTML="";hideAllControls();renderPlayers();roundNumberEl.textContent=roundNumber;
    return true;
  }

  function checkCampaignWinner(){
    if(!campaignMode) return false;
    const heroAlive=players.some(p=>p.campaignTeam==="hero" && p.hp>0);
    const enemyAlive=players.some(p=>p.campaignTeam==="enemy" && p.hp>0);
    if(!roundWinnerHandled&&(!heroAlive||!enemyAlive)){
      const winningTeam=!heroAlive?"enemy":"hero";
      window.WDOnlineStats?.game?.finish?.(players.map((p,i)=>p.campaignTeam===winningTeam?i:null).filter(i=>i!=null));
    }
    // Zweite Chance per Video (js/49-werbung.js), einmal pro Kampf.
    if(!heroAlive&&enemyAlive&&!roundWinnerHandled&&window.WDWerbung?.wiederbelebungAnbieten?.()) return true;
    if(trioCampaignMode){
      if(!heroAlive) return finishTrioCampaignEncounter(false);
      if(!enemyAlive) return finishTrioCampaignEncounter(true);
      return false;
    }
    if(duoCampaignMode){
      if(!heroAlive) return finishDuoCampaignEncounter(false);
      if(!enemyAlive) return finishDuoCampaignEncounter(true);
      return false;
    }
    if(!heroAlive) return finishCampaignEncounter(false);
    if(!enemyAlive) return finishCampaignEncounter(true);
    return false;
  }
