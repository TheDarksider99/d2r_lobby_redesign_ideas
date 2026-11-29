// Reserve right-click for the lobby UI, including its custom action menus.
document.addEventListener('contextmenu', event => {
 event.preventDefault();
}, {capture:true, passive:false});

let openTradingShop = null;
let renderCampShops;
let cancelCampItemPickup;
let configureRealmTradeListings;
let currentCampGame = null;
let pendingGameInvite=null;
let pendingBuildShare=null;
let gameChatMount=null;
let gameMessagePreviewTimer=null;
let lobbyChatChannel='All';
const gameChatSeen=new Set();
const gameSystemStates=new Map();
const chatInvites=new Map();
const blockedSocialPlayers=new Map([
 ['grimledger#2184',{character:'GrimLedger',battletag:'GrimLedger#2184'}],
 ['ashwhisper#3721',{character:'AshWhisper',battletag:'AshWhisper#3721'}]
]);
const recentlyPlayedPlayers=new Map([
 ['AshRunner',{character:'AshRunner',game:'ACT 2 WALK',online:false}],
 ['GraveBloom',{character:'GraveBloom',game:'TZ COWS-21',online:true}],
 ['SilverAegis',{character:'SilverAegis',game:'CHAOS RUN-08',online:false}],
 ['Moonweaver',{character:'Moonweaver',game:'BAAL XP-42',online:true}]
]);
let nextInviteId=0;
const lobbySettingsButtons=[
 document.getElementById('lobby-gem'),
 document.getElementById('character-settings')
];
function focusLobbySettings(){
 lobbySettingsButtons.find(button=>button.checkVisibility())?.focus({preventScroll:true});
}
const names=['BØBECOW-15','7 PC8MB 4 LØ','DEADLYBAAL-30','ALL ACTS 96TZ-5','TZ ALL ID ALL','BRG 2 JAY GLØVE','BAALOS FOR GUL','BAALZI','PØØNBAALI','DUELS','PHØENIX MØN FT','NEEDTALSET','STAT RUN Ø2','96TZ ALL-Ø1'];
const descriptions=['Cow runs, stay together','Ist for Java skiller','Baal runs, throne open','Tomb reserved for host','96 TZ rotations, all welcome','Bring 2 Jah for gloves','Baal runs for Gul','Baal runs for XP. Wait in town for the portal.','Open Baal runs','PvP duels, no potions','Looking for Phoenix Monarch','Trade Tal set for runes','Act 5 quests, help welcome','TZ farm, split MF'];
let games=names.map((name,i)=>({name,description:descriptions[i],players:i%3+1,maxPlayers:2+(i*3)%7,elapsedSeconds:[3900,45,7320,540,4500,28,8460,120,2700,10200,420,5940,360,7860][i],demoShortTime:[1,5].includes(i),tz:/TZ/i.test(name)||[2,7,11].includes(i),ping:i%5===0?'green':'gold',activity:['Farming','Trading','Farming','Quest','Farming','Trading','Farming','Quest','Farming','PvP','Trading','Trading','Quest','Farming'][i]}));
// Additional mock lobby entries for layout, scrolling, filtering, and sorting previews.
const extraGames=[
 ['CHAOS RUN-08','Farming',5,8,1920,false,'green','Chaos Sanctuary runs. Stay behind the seal opener.'],
 ['ACT 2 WALK','Quest',2,5,4380,false,'gold','Act 2 progression, all welcome'],
 ['ISO SHAKO','Trading',1,4,900,false,'green','Offering Ist and Mal for a Shako. Meet in Act I town.'],
 ['TZ COWS-21','Farming',7,8,3600,true,'gold','Terror Zone cow runs'],
 ['GM DUELS 4','PvP',6,6,4680,false,'green','Friendly duels in Blood Moor. No potions or shrines.'],
 ['FREE ITEMS 7','Trading',3,8,120,false,'green','Free items in town'],
 ['ANCIENTS HELP','Quest',4,8,2700,false,'gold','Need help with the Ancients. Meet at the summit.'],
 ['BAAL XP-42','Farming',8,8,5400,false,'green','Fast Baal experience runs'],
 ['TZ TOMB RUN','Farming',3,7,8100,true,'gold','Split tomb farming'],
 ['SELLING TORCH','Trading',2,3,660,false,'green','Paladin torch for runes'],
 ['LOW LVL DUEL','PvP',2,8,4020,false,'gold','Low level PvP'],
 ['ACT 5 QUEST','Quest',1,6,7500,false,'green','Need rescue and Anya quests'],
 ['KEY FARM 12','Farming',4,4,2160,false,'gold','Split key runs. Call your boss before leaving town.'],
 ['TZ CHAOS 9','Farming',5,8,300,true,'green','Terror Zone Chaos runs'],
 ['RUNE TRADE','Trading',1,8,9600,false,'gold','Trading runes for gear'],
 ['NORM ACT 1','Quest',3,8,210,false,'green','Fresh start, quest together'],
 ['PVP ARENA','PvP',7,8,6720,false,'gold','Friendly duels'],
 ['MF SPLIT 06','Farming',2,6,8820,false,'green','Split magic finding areas']
];
extraGames.forEach(([name,activity,players,maxPlayers,elapsedSeconds,tz,ping,description])=>games.push({name,activity,players,maxPlayers,elapsedSeconds,tz,ping,description,demoShortTime:false}));
// v1.23: The difficulty buttons control which mock games appear in the browser.
// Preserve existing Hell games; provide separate Normal and Nightmare quest/Baal samples.
const lowerDifficultyGames = [
 ['NORMAL ACT 1 WALK','Normal','Quest',3,8,185,false,'green','Fresh characters welcome. Start at the Den of Evil.'],
 ['NORM ANDARIEL','Normal','Quest',5,8,1540,false,'gold','Andariel quest run. Meet at the Catacombs waypoint.'],
 ['NORMAL TOMB RUN','Normal','Quest',6,8,3180,false,'green','Act II tomb quests and Duriel'],
 ['NORM ACT 3 HELP','Normal','Quest',2,6,4650,false,'gold','Collecting Khalim parts'],
 ['NORMAL BAAL-07','Normal','Farming',7,8,42,false,'green','Normal Baal XP runs. Wait for the Throne Room portal.'],
 ['NORM BAAL XP 8','Normal','Farming',8,8,3720,false,'gold','Fast Baal runs, game is full'],
 ['NM ACT 1 START','Nightmare','Quest',2,8,225,false,'green','Nightmare progression from Act I'],
 ['NM ACT 2 WALK','Nightmare','Quest',4,8,2700,false,'gold','Walking Act II together. Start at the desert gates.'],
 ['NM ANCIENTS','Nightmare','Quest',3,6,5610,false,'green','Help with Ancients quest'],
 ['NM ACT 5 QUEST','Nightmare','Quest',5,8,1920,false,'gold','Rescue Anya first, then clear the way to Baal together.'],
 ['NM BAAL RUN-12','Nightmare','Farming',6,8,53,false,'green','Nightmare Baal XP runs. Wait in town for the portal.'],
 ['NM BAAL XP-09','Nightmare','Farming',8,8,4200,false,'gold','Full Nightmare Baal game']
];
lowerDifficultyGames.forEach(([name,difficulty,activity,players,maxPlayers,elapsedSeconds,tz,ping,description])=>games.push({name,difficulty,activity,players,maxPlayers,elapsedSeconds,tz,ping,description,demoShortTime:elapsedSeconds<60}));
games.forEach(g=>{g.difficulty ||= 'Hell';g.players=Math.min(g.players,g.maxPlayers)});
// Show a few full games in the visual mock list.
games[2].maxPlayers=8;games[2].players=8;games[7].maxPlayers=6;games[7].players=6;games[11].maxPlayers=4;games[11].players=4;
// Sample separate mode populations from the existing demo pool, once per realm.
let activeCharacterGameMode='hc-ld';
function shuffleGames(entries){
 for(let i=entries.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));
  [entries[i],entries[j]]=[entries[j],entries[i]];
 }
}
function assignGameModes(pool){
 for(const game of pool){
  if(/kill[\s_-]+ba(?:al|ll)\b|baal[\s_-]+quest\b/i.test(game.name))game.activity='Quest';
  else if(/baal|\ubc14\uc54c/i.test(game.name))game.activity='Farming';
 }
 const modes=['hc-ld','sc-ld','hc-nl','sc-nl'];
 for(const difficulty of ['Normal','Nightmare','Hell']){
  const entries=pool.filter(game=>game.difficulty===difficulty);
  shuffleGames(entries);
  entries.forEach((game,index)=>{game.characterGameMode=modes[index%modes.length];});
  // Standard (Softcore) Ladder is the busiest demo population.
  const ladderCount=entries.filter(game=>game.characterGameMode==='sc-ld').length;
  const questAndFarming=entries.filter(game=>game.activity==='Quest'||game.activity==='Farming');
  const additionalGames=questAndFarming.length?(difficulty==='Hell'?60:20):0;
  const usedNames=new Set(pool.map(game=>game.name));
  for(let i=ladderCount;entries.length&&i<30+additionalGames;i++){
   const extra=i>=30;
   const source=extra?questAndFarming[(i-30)%questAndFarming.length]:entries[(i-ladderCount)%entries.length];
   let suffix=i+1,name=`${source.name}-${suffix}`;
   while(usedNames.has(name)){name=`${source.name}-${++suffix}`;}
   usedNames.add(name);
   const sample={...source,name,characterGameMode:'sc-ld',shopItem:undefined};
   if(extra){
    sample.players=1+(i*3)%sample.maxPlayers;
    sample.elapsedSeconds=source.elapsedSeconds+(i-29)*31;
    sample.demoShortTime=sample.elapsedSeconds<60;
   }
   pool.push(sample);
  }
  const ladderGames=pool.filter(game=>game.difficulty===difficulty&&game.characterGameMode==='sc-ld');
  shuffleGames(ladderGames);
  ladderGames.forEach((game,index)=>{game.ladderListOrder=index;});
  const tradingCounts=[1,1,2,1,1,2,1,3];
  for(const mode of modes){
   const modeGames=pool.filter(game=>game.difficulty===difficulty&&game.characterGameMode===mode);
   const smallGameCount=Math.round(modeGames.length*.1);
   modeGames.filter(game=>game.maxPlayers<8).slice(smallGameCount).forEach(game=>{game.maxPlayers=8;});
   modeGames.filter(game=>game.activity==='Trading').forEach((game,index)=>{
    game.players=Math.min(game.maxPlayers,tradingCounts[index%tradingCounts.length]);
   });
  }
 }
}
function assignMockFriendHosts(pool){
 const friendGames=[
  ['AshenBlade#1200','Hell','hc-ld'],
  ['MoonWarden#1317','Hell','sc-ld'],
  ['NightArrow#1902','Hell','sc-nl'],
  ['StormCaller#1668','Nightmare','hc-nl'],
  ['MoonWarden#1317','Hell','hc-ld'],
  ['NightArrow#1902','Hell','hc-ld'],
  ['AshenBlade#1200','Hell','sc-ld'],
  ['StormCaller#1668','Nightmare','hc-ld']
 ];
 for(const [battletag,difficulty,mode] of friendGames){
  const game=pool.find(entry=>entry.difficulty===difficulty&&entry.characterGameMode===mode&&!entry.hostBattletag);
  if(game)game.hostBattletag=battletag;
 }
}
function gamesForCharacter(){return games.filter(game=>game.characterGameMode===activeCharacterGameMode&&!game.shopListing?.sold);}
function addLegacyGames(pool){
 const samples=[
  ['lod','LOD BAAL RUN','Farming',4,210,'Baal experience runs. Portal opens after the waves.'],
  ['lod','LOD ACT 5 HELP','Quest',2,620,'Rescuing Anya and unlocking the Ancients.'],
  ['lod','LOD RUNE TRADE','Trading',1,840,'Trading runes in Act I town.'],
  ['classic','CLASSIC CHAOS','Farming',5,145,'Chaos Sanctuary runs in Classic.'],
  ['classic','CLASSIC ACT 2 WALK','Quest',3,430,'Meet in Lut Gholein for an Act II walk.'],
  ['classic','CLASSIC RARE TRADE','Trading',1,760,'Trading rare weapons and armor in town.']
 ];
 pool.push(...samples.map(([expansion,name,activity,players,elapsedSeconds,description])=>({
  name,activity,players,elapsedSeconds,description,characterGameMode:`sc-nl-${expansion}`,
  difficulty:'Hell',maxPlayers:8,tz:false,ping:'green'
 })));
}
assignGameModes(games);
assignMockFriendHosts(games);
addLegacyGames(games);
const friendsFilterToggle=document.getElementById('friends-filter-toggle');
let friendsOnly=false;
function activityLabel(activity){return activity==='Farming'?'Farm':activity==='Trading'?'Trade':activity;}
const list=document.getElementById('game-list');const search=document.getElementById('search');const tzToggle=document.getElementById('tz-toggle');const activityFilter=document.getElementById('activity-filter');let selectedActivity='all';let selectedName=null;let sortKey=null;let sortAsc=true;let playersSortMode=0;let tzMode='all';let lastRefresh=Date.now();const ageFilterToggle=document.getElementById('age-filter-toggle');const ageFilterPanel=document.getElementById('age-filter-panel');const ageFilterEnabled=document.getElementById('age-filter-enabled');
const ageFilterHours=document.getElementById('age-filter-hours');
const ageFilterMinutes=document.getElementById('age-filter-minutes');
const gameFilterBlockedHosts=document.getElementById('game-filter-blocked-hosts');
const gameFilterNamePhrases=document.getElementById('game-filter-name-phrases');
function gameFilterNameTerms(){
 return gameFilterNamePhrases.value.split(',').map(phrase=>phrase.trim().toLowerCase()).filter(Boolean);
}
function isGameListSpam(game,nameTerms){
 const host=game.hostBattletag?.toLowerCase();
 return (gameFilterBlockedHosts.checked&&blockedSocialPlayers.has(host))||
  nameTerms.some(term=>game.name.toLowerCase().includes(term));
}
function formatTime(seconds){if(seconds<60)return `${seconds}s`;const h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60);return `${h}:${String(m).padStart(2,'0')}`}
function formatDetailedTime(seconds){const h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),sec=seconds%60;return `${h}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function renderDetails(game){
 const details=document.getElementById('game-details');
 if(!game){details.textContent='Select a game';return;}
 details.innerHTML=`<div class="game-detail-summary"><p>Level <strong>Any</strong></p><p>Time <strong>${formatDetailedTime(game.elapsedSeconds)}</strong></p></div><p>Description</p><strong>${escapeHtml(game.description||'—')}</strong><p>Players (${game.players}/${game.maxPlayers})</p><ul class="game-detail-players">${Array.from({length:game.players},(_,index)=>`<li>${index===0?'Host':`Player ${index+1}`}</li>`).join('')}</ul>`;
}
document.querySelectorAll('.game-header [data-sort]').forEach(h=>h.addEventListener('click',()=>{const key=h.dataset.sort;if(key==='players'){playersSortMode=sortKey==='players'?(playersSortMode+1)%3:0;sortKey=key;sortAsc=playersSortMode!==1}else{if(sortKey===key){sortAsc=!sortAsc}else{sortKey=key;sortAsc=true}}render()}));
const visibleGameCount=document.getElementById('visible-game-count');
function render(){updateJoinGameButton();const q=search.value.toLowerCase();list.innerHTML='';if(document.body.classList.contains('offline-character')){visibleGameCount.value='0';document.getElementById('game-details').innerHTML='';return;}document.querySelectorAll('.game-header [data-sort]').forEach(h=>{h.classList.toggle('sorted',h.dataset.sort===sortKey);h.title=h.dataset.sort===sortKey?(sortKey==='players'&&playersSortMode===2?'Ascending ▲ (full games last)':sortAsc?'Ascending ▲':'Descending ▼'):'Click to sort'});
 const friendBattletags=friendsOnly?new Set(Array.from(
  document.querySelectorAll('#friends-panel .friend-name[data-battletag]'),
  friend=>friend.dataset.battletag
 )):null;
 const nameTerms=gameFilterNameTerms();
 const hours=Math.max(0, Math.trunc(ageFilterHours.valueAsNumber)||0);
 const minutes=Math.max(0, Math.trunc(ageFilterMinutes.valueAsNumber)||0);
 const ageLimitSeconds=Math.max(1, hours*60+minutes)*60;
 let visible=gamesForCharacter().filter(g=>!isGameListSpam(g,nameTerms)&&(!friendBattletags||friendBattletags.has(g.hostBattletag))&&g.difficulty===selectedDifficulty&&g.name.toLowerCase().includes(q)&&(selectedActivity==='all'||g.activity===selectedActivity)&&(tzMode==='all'||(tzMode==='tz'&&g.tz)||(tzMode==='non-tz'&&!g.tz))&&(!ageFilterEnabled.checked||g.elapsedSeconds<ageLimitSeconds));visibleGameCount.value=String(visible.length);if(!sortKey&&activeCharacterGameMode==='sc-ld')visible.sort((a,b)=>(a.ladderListOrder??-1)-(b.ladderListOrder??-1));if(sortKey){visible.sort((a,b)=>{if(sortKey==='players'&&playersSortMode===2){const af=a.players>=a.maxPlayers,bf=b.players>=b.maxPlayers;if(af!==bf)return af?1:-1;}let av=a[sortKey],bv=b[sortKey];if(typeof av==='string'){return (sortAsc?1:-1)*av.localeCompare(bv)}return (sortAsc?1:-1)*(av-bv)})}visible.forEach(g=>{const row=document.createElement('div');row.className='game'+(g.name===selectedName?' selected':'')+(g.players>=g.maxPlayers?' full-game':'');row.innerHTML=`<span class="game-name activity-${g.activity.toLowerCase()}"><span class="game-name-text">${escapeHtml(g.name)}</span></span><span class="activity-${g.activity.toLowerCase()}">${activityLabel(g.activity)}</span><span class="${g.players>=g.maxPlayers?'full-players':'gold'}">${g.players}/${g.maxPlayers}</span><span>${formatTime(g.elapsedSeconds)}</span><span title="${g.tz?'Terror Zone':'Normal game'}" class="game-tz">${g.tz?'<img src="img/tz.png" alt="Terror Zone">':''}</span><span title="Ping indicator" class="${g.ping}">●</span>`;
  const nameCell=row.querySelector('.game-name');
  const nameText=nameCell.firstElementChild;
  nameCell.addEventListener('pointerenter',()=>{
   const overflow=nameText.scrollWidth-nameCell.clientWidth;
   nameCell.classList.toggle('name-overflows',overflow>0);
   if(overflow<=0)return;
   nameCell.style.setProperty('--name-offset',-overflow+'px');
   nameCell.style.setProperty('--name-scroll-time',Math.max(1,overflow/36)+'s');
  });
  row.onclick=()=>{
   list.querySelector('.game.selected')?.classList.remove('selected');
   selectedName=g.name;
   gameNameInput.value=g.name;
   row.classList.add('selected');
   renderDetails(g);
   updateJoinGameButton();
  };
  list.appendChild(row);
 });
 if(friendsOnly&&!visible.length){
  const empty=document.createElement('p');
  empty.className='friends-filter-empty';
  empty.setAttribute('role','status');
  empty.textContent='No friends? games match your filters.';
  list.appendChild(empty);
 }
 const detailGames=friendsOnly?visible:gamesForCharacter();
 renderDetails(detailGames.find(game=>game.name===selectedName));
}
friendsFilterToggle.addEventListener('click',()=>{
 friendsOnly=!friendsOnly;
 friendsFilterToggle.setAttribute('aria-pressed',String(friendsOnly));
 render();
});
search.addEventListener('input',render);
activityFilter.addEventListener('click',event=>{
 const tab=event.target.closest('[data-activity]');if(!tab)return;
 selectedActivity=tab.dataset.activity;
 activityFilter.querySelectorAll('[data-activity]').forEach(button=>{
  const active=button===tab;button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;
 });
 render();
});
activityFilter.addEventListener('keydown',event=>{
 const tabs=Array.from(activityFilter.querySelectorAll('[data-activity]'));
 const index=tabs.indexOf(document.activeElement);if(index<0)return;
 let next;if(event.key==='ArrowRight')next=(index+1)%tabs.length;else if(event.key==='ArrowLeft')next=(index-1+tabs.length)%tabs.length;else if(event.key==='Home')next=0;else if(event.key==='End')next=tabs.length-1;else return;
 event.preventDefault();tabs[next].focus();tabs[next].click();
});
tzToggle.addEventListener('click',()=>{
 tzMode=tzMode==='all'?'tz':tzMode==='tz'?'non-tz':'all';
 tzToggle.dataset.mode=tzMode;tzToggle.setAttribute('aria-pressed',String(tzMode!=='all'));
 const labels={all:'All games (click for TZ only)',tz:'TZ only (click for no TZ)', 'non-tz':'No TZ (click for all games)'};
 tzToggle.title=labels[tzMode];tzToggle.setAttribute('aria-label','Terror Zone filter: '+labels[tzMode]);
 render();
});
function updateGameFilters(){
 const active=ageFilterEnabled.checked||gameFilterBlockedHosts.checked||gameFilterNameTerms().length>0;
 ageFilterToggle.classList.toggle('filters-active',active);
 ageFilterToggle.setAttribute('aria-pressed',String(active));
 ageFilterToggle.title=active?'Game filters active':'Game filters';
 render();
}
ageFilterToggle.addEventListener('click',()=>{ageFilterPanel.hidden=!ageFilterPanel.hidden;ageFilterToggle.setAttribute('aria-expanded',String(!ageFilterPanel.hidden));});
[ageFilterHours,ageFilterMinutes,ageFilterEnabled,gameFilterBlockedHosts,gameFilterNamePhrases].forEach(el=>el.addEventListener('input',updateGameFilters));
document.addEventListener('click',event=>{if(!event.target.closest('.age-filter-wrap')){ageFilterPanel.hidden=true;ageFilterToggle.setAttribute('aria-expanded','false');}});
ageFilterToggle.closest('.age-filter-wrap').addEventListener('keydown',event=>{
 if(event.key!=='Escape'||ageFilterPanel.hidden)return;
 event.preventDefault();
 event.stopPropagation();
 ageFilterPanel.hidden=true;
 ageFilterToggle.setAttribute('aria-expanded','false');
 ageFilterToggle.focus();
});
document.getElementById('refresh').addEventListener('click',()=>{
 games=realmDefaultGames[activeRealm].map(game=>({...game}));
 realmStates[activeRealm].games=games;
 if(!gamesForCharacter().some(game=>game.name===selectedName&&game.difficulty===selectedDifficulty))selectedName=null;
 lastRefresh=Date.now();render();updateInviteButtons();const button=document.getElementById('refresh');button.textContent='\u2713';setTimeout(()=>button.textContent='\u27f3',550);
});
document.getElementById('level-difference').addEventListener('change',e=>{document.getElementById('level-difference-value').disabled=!e.target.checked;});
let selectedDifficulty='Hell';
document.querySelectorAll('.difficulty-button').forEach(button=>button.addEventListener('click',()=>{selectedDifficulty=button.dataset.difficulty;document.querySelectorAll('.difficulty-button').forEach(b=>b.classList.toggle('active',b===button));selectedName=null;render();}));
let nextAutomaticGameNumber=1;
document.getElementById('create-game').addEventListener('click',()=>{
 let name=document.getElementById('game-name').value.trim();
 const nameExists=candidate=>gamesForCharacter().some(game=>game.name.toLowerCase()===candidate.toLowerCase());
 if(!name){
  do {
   name='Game '+nextAutomaticGameNumber++;
  } while(nameExists(name));
 }
 if(nameExists(name)){alert('That game name already exists in the mock list.');return;}
 const game={name,description:document.getElementById('game-description').value.trim(),characterGameMode:activeCharacterGameMode,realm:activeRealm,isPrivate:document.getElementById('game-password').value.length>0,levelDifference:document.getElementById('level-difference').checked?Number(document.getElementById('level-difference-value').value):null,friendsJoining:document.getElementById('friends-joining').checked,itemSpacing:document.getElementById('item-spacing').checked,players:1,maxPlayers:Math.max(2,Math.min(8,Number(document.getElementById('max-players').value)||8)),elapsedSeconds:0,demoShortTime:true,tz:document.getElementById('terrorized').checked,ping:'green',activity:document.getElementById('create-activity').value,difficulty:selectedDifficulty};
 playJoinGameLoading(()=>{
  if(characterMode==='online'&&!game.isPrivate)games.unshift(game);
  selectedName=name;render();showRegularCamp(game);
 });
});
const gameNameInput=document.getElementById('game-name');
const joinGameButton=document.getElementById('join-game');
function getJoinGameName(){return gameNameInput.value.trim()||selectedName;}
function updateJoinGameButton(){joinGameButton.disabled=!getJoinGameName();}
gameNameInput.addEventListener('input',updateJoinGameButton);
document.addEventListener('click',event=>{
 if(selectedName===null||(event.composedPath().includes(list)&&event.target.closest('.game')))return;
 selectedName=null;
 list.querySelector('.game.selected')?.classList.remove('selected');
 if(!document.body.classList.contains('offline-character'))renderDetails();
 updateJoinGameButton();
});
joinGameButton.addEventListener('click',()=>{
 const name=getJoinGameName();
 if(!name)return;
 const game=gamesForCharacter().find(entry=>entry.name.toLowerCase()===name?.toLowerCase());
 if(game){joinLobbyGame(game);return;}
 // Named/password games can still enter the shared camp scene.
 playJoinGameLoading(()=>showRegularCamp({name,realm:activeRealm,characterGameMode:activeCharacterGameMode,difficulty:selectedDifficulty,activity:'Quest',isPrivate:document.getElementById('game-password').value.length>0}));
});
render();

// Chat word filter: hide matching messages without deleting them; preserves system toggle behavior.
const chatFilterButton=document.getElementById('chat-filter-toggle');
const chatFilterPanel=document.getElementById('chat-filter-panel');
const chatFilterWords=document.getElementById('chat-filter-words');
chatFilterButton.addEventListener('click',()=>{const open=chatFilterPanel.classList.toggle('open');chatFilterPanel.hidden=!open;chatFilterButton.setAttribute('aria-expanded',String(open));chatFilterButton.setAttribute('aria-pressed',String(open));if(open)chatFilterWords.focus();});
function applyChatWordFilter(){const terms=chatFilterWords.value.split(',').map(word=>word.trim().toLocaleLowerCase()).filter(Boolean);document.querySelectorAll('#chat > p').forEach(p=>{p.classList.toggle('word-filtered',terms.some(term=>p.textContent.toLocaleLowerCase().includes(term)));});}
chatFilterWords.addEventListener('input',applyChatWordFilter);
document.getElementById('system-toggle').addEventListener('click',()=>{const chat=document.getElementById('chat');const hidden=chat.classList.toggle('hide-system');const btn=document.getElementById('system-toggle');btn.setAttribute('aria-pressed',String(hidden));btn.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'+(hidden?'<path d="M3 3l18 18"/>':'')+'</svg>';btn.title=hidden?'Show system notifications':'Hide system notifications';btn.setAttribute('aria-label',btn.title);});
const chatChannel=document.getElementById('chat-channel');
let selectedChatChannel='All';
let composerChannel='All';
let lobbyComposerChannel='All';
const chatLog=document.getElementById('chat');
const startingCommunities=['Rushing','Barbarian','Baal Runs','Sorceress','Holy Grail'];
const communityNames=[...startingCommunities,'Hardcore Sanctuary','Terror Zone Hunters','Uber Hunts'];
const communityColors={'Rushing':'#efbd68','Barbarian':'#e88777','Baal Runs':'#91c978','Sorceress':'#ab9bea','Holy Grail':'#e3ce84','Hardcore Sanctuary':'#f58b80','Terror Zone Hunters':'#8dd2ce','Uber Hunts':'#caa7e7'};
const communityMembershipKey='d2r-community-memberships';
const joinedCommunities=new Set(startingCommunities);
try{
 const saved=JSON.parse(localStorage.getItem(communityMembershipKey));
 if(Array.isArray(saved)){
  joinedCommunities.clear();
  communityNames.filter(name=>saved.includes(name)).forEach(name=>joinedCommunities.add(name));
 }
}catch{}
let selectedCommunity=communityNames.find(name=>joinedCommunities.has(name))||'';
const communityPicker=document.getElementById('chat-community');
function updateCommunityPicker(){
 communityPicker.replaceChildren();
 if(!joinedCommunities.has(selectedCommunity))selectedCommunity=communityNames.find(name=>joinedCommunities.has(name))||'';
 communityNames.filter(name=>joinedCommunities.has(name)).forEach(name=>{
  const option=new Option('['+name+']',name);
  option.style.color=communityColors[name];
  communityPicker.append(option);
 });
 if(!selectedCommunity)communityPicker.append(new Option('No joined communities',''));
 communityPicker.disabled=!selectedCommunity;
}
updateCommunityPicker();
communityPicker.addEventListener('change',()=>{selectedCommunity=communityPicker.value;updateComposerChannel();});
const channelColors={Communities:'#64d6c6',Game:'#e9d09c',All:'#e6e3de',Lobby:'#d5b968',Clan:'#70ce78',Trading:'#d4a3f5',PvP:'#ed7777',Farming:'#e6e3de',Quest:'#69b8ff',Private:'#e69ccc'};
const channelIcons={Communities:'C',Game:'G',Lobby:'\u25c6',Clan:'\u2663',Trading:'\u2696',PvP:'\u2694',Farming:'\u2660',Quest:'\u2726'};
let privateRecipient=null;
let privateRecipientName=null;
function selectPrivateRecipient(account,name){privateRecipient=account||null;privateRecipientName=privateRecipient?(name||privateRecipient.split('#')[0]):null;}
function chatChannelLabel(channel){return activityLabel(channel);}
function beginWhisper(battletag,name){
 selectPrivateRecipient(battletag,name);
 if(document.getElementById('market-shop').open){openInGameChat();}else{document.querySelector('[data-chat-view="lobby"]').click();}
 selectedChatChannel='Private';composerChannel='Private';applyChatChannel();jumpToLatestChat();document.getElementById('message').focus();
}
function decorateChatMessage(message,channel){
 if(channel.includes('#')){message.dataset.recipient=channel;channel='Private';}
 message.dataset.channel=channel;
 if(channel==='Communities'){
  if(!message.dataset.community)message.dataset.community=message.querySelector('.chat-self')?selectedCommunity:communityNames[Math.floor(Math.random()*communityNames.length)];
  const community=document.createElement('span');community.className='community-tag';community.textContent='['+message.dataset.community+'] ';
  community.style.color=communityColors[message.dataset.community]||'#64d6c6';
  const sender=message.querySelector('.player-name,.chat-self');if(sender)sender.before(community);
 }

 if(document.getElementById('market-shop').open&&currentCampGame){
  const participant=message.querySelector('.player-name')?.dataset.battletag||message.dataset.recipient;
  const relatedWhisper=channel==='Private'&&participant&&Array.from(chatLog.querySelectorAll('p[data-channel="Game"] .player-name')).some(sender=>sender.dataset.battletag===participant&&sender.closest('p').dataset.game===currentGameChatKey());
  if(channel==='Game'||relatedWhisper)message.dataset.game=currentGameChatKey();
 }
 message.style.setProperty('--channel-color',channelColors[channel]);
 const tag=document.createElement('button');tag.type='button';tag.className='channel-tag';tag.disabled=true;
 const label=channel==='Private'?'Private message':chatChannelLabel(channel);
 tag.textContent=channelIcons[channel]||'\u2709';tag.title=label;tag.setAttribute('aria-label','Open '+label+' channel');message.prepend(tag);
 const timestamp=document.createElement('time');timestamp.className='chat-timestamp';
 const sentAt=new Date();
 timestamp.dateTime=sentAt.toISOString();
 timestamp.textContent=String(sentAt.getHours()).padStart(2,'0')+':'+String(sentAt.getMinutes()).padStart(2,'0');
 message.prepend(timestamp);
}
chatLog.querySelectorAll(':scope > p').forEach(message=>decorateChatMessage(message,message.dataset.channel||'Lobby'));
function createCommunitySamples(){
 const samples=[['RushGuide','Normal through Hell rush, two spots open.'],['AxeMaster','Whirlwind or Frenzy for a fresh Barbarian?'],['BaalRunner','Next Baal run starting soon. Need a teleporter.'],['FrostNova','Sharing cold Sorceress leveling tips.'],['GrailHunter','Finally found my first Death?s Fathom!']];
 return samples.map(([name,text],index)=>{
  const message=document.createElement('p'),sender=document.createElement('span'),body=document.createElement('span');
  message.dataset.community=communityNames[index];sender.className='player-name';sender.dataset.character=name;sender.dataset.battletag=name+'#'+(3200+index);sender.textContent=name+':';
  body.className='message-body';body.textContent=' '+text;message.append(sender,body);decorateChatMessage(message,'Communities');return message;
 });
}
chatLog.append(...createCommunitySamples());
const channelSamples=[
 ['Clan','AshenBlade','AshenBlade#1200','Clan Baal runs tonight. Who is joining?'],
 ['Clan','MoonWarden','MoonWarden#1317','I can bring my sorceress. Meet in Act V.'],
 ['Trading','RuneSeeker','RuneHunter#1842','ISO Ber rune, offering 2 Sur.'],
 ['Trading','JavQueen','D2Trader#1458','FT Java skiller with life. Whisper offers.'],
 ['PvP','ShadowFang','NightOwl#1184','Friendly duels are up in Blood Moor.'],
 ['PvP','HolyHammer','HammerTime#1859','Looking for a 2v2 team. No potions.'],
 ['Farming','TravHorker','TravRunner#2470','Starting Trav runs. Split loot, all welcome.'],
 ['Farming','LightningFury','Javazon#1903','Cow level is open. Stay together for XP.'],
 ['Quest','LarzukPls','SocketQuest#1954','Need help with Ancients on Hell.'],
 ['Quest','BoneSpirit','NecroMain#1229','Act II quest walk, starting at the sewers.'],
 ['NeonRaven#119404','NeonRaven','NeonRaven#119404','Ready for another run?'],
 ['PearlImp#12912','PearlImp','PearlImp#12912','I saved that shield for you.'],
 ['Private','You','NeonRaven#119404','Yes, ready! Send me the game name.',true],
 ['Private','You','PearlImp#12912','Thanks! I will pick it up after this run.',true]
];
const lobbyMessages=Array.from(chatLog.children);
const sampleMessages=[];
channelSamples.forEach(([channel,character,battletag,text,outgoing])=>{
 const message=document.createElement('p'),sender=document.createElement('span');
 sender.className='player-name';sender.dataset.character=character;sender.dataset.battletag=battletag;sender.textContent=character+':';
 const body=document.createElement('span');body.className='message-body';body.textContent=' '+text;
 if(outgoing){sender.className='chat-self';sender.textContent='To '+battletag.split('#')[0]+':';message.classList.add('private-outgoing');message.dataset.recipient=battletag;}
 message.append(sender,body);decorateChatMessage(message,channel);sampleMessages.push(message);
});
// Interleave the mock conversation in a stable chronological sequence.
const sampleOrder=[0,4,2,8,6,10,12,1,3,7,11,13,5,9];
lobbyMessages.forEach((message,index)=>{
 if(index%2===0&&sampleOrder.length)chatLog.insertBefore(sampleMessages[sampleOrder.shift()],message);
});
sampleOrder.forEach(index=>chatLog.append(sampleMessages[index]));
const sampleTimeGaps=[2,7,4,13,3,9,6,17,5,11,1,8];
const initialMessages=Array.from(chatLog.children);
const sampleOffsets=initialMessages.map((_,index)=>index===0?0:sampleTimeGaps[(index-1)%sampleTimeGaps.length]*60000);
const initialMessageTime=Date.now()-sampleOffsets.reduce((total,gap)=>total+gap,0);
let sampleMessageTime=initialMessageTime;
initialMessages.forEach((message,index)=>{
 sampleMessageTime+=sampleOffsets[index];
 const sentAt=new Date(sampleMessageTime),timestamp=message.querySelector('.chat-timestamp');
 timestamp.dateTime=sentAt.toISOString();timestamp.textContent=String(sentAt.getHours()).padStart(2,'0')+':'+String(sentAt.getMinutes()).padStart(2,'0');
});
chatChannel.querySelectorAll('[data-channel]').forEach(tab=>tab.style.setProperty('--channel-color',channelColors[tab.dataset.channel]));
function currentGameChatKey(){
 return currentCampGame?(currentCampGame.realm||activeRealm)+'|'+currentCampGame.characterGameMode+'|'+currentCampGame.name:'';
}
function chatMessageInScope(message){
 const sender=message.querySelector('.player-name')?.dataset.battletag;
 if(sender&&blockedSocialPlayers.has(sender.toLowerCase()))return false;
 if(message.dataset.channel==='Communities')return joinedCommunities.has(message.dataset.community);
 return message.dataset.channel!=='Game'||(document.getElementById('market-shop').open&&message.dataset.game===currentGameChatKey());
}
function chatMessageVisibleInChannel(message,channel){
 if(!chatMessageInScope(message))return false;
 if(channel==='Game')return document.getElementById('market-shop').open&&message.dataset.game===currentGameChatKey();
 return channel==='All'||message.dataset.channel===channel;
}
function updateChannelBadges(){
 const counts={};
 chatLog.querySelectorAll('p[data-unread="true"]').forEach(message=>{if(!chatMessageInScope(message))return;const channel=message.dataset.channel;counts[channel]=(counts[channel]||0)+1;counts.GameView=(counts.GameView||0)+(message.dataset.game===currentGameChatKey()?1:0);});
 const chatTab=document.querySelector('[data-chat-view="lobby"]');
 let privateBadge=chatTab.querySelector('.chat-private-unread');
 if(!privateBadge){privateBadge=document.createElement('span');privateBadge.className='chat-private-unread';privateBadge.setAttribute('aria-hidden','true');chatTab.append(privateBadge);}
 const privateCount=counts.Private||0;privateBadge.textContent=privateCount>99?'99+':String(privateCount);privateBadge.hidden=privateCount===0;
 chatTab.setAttribute('aria-label','Chat'+(privateCount?', '+privateCount+' unread private messages':''));

 chatChannel.querySelectorAll('[data-channel]').forEach(tab=>{
  let badge=tab.querySelector('.channel-unread');
  if(!badge){badge=document.createElement('span');badge.className='channel-unread';badge.setAttribute('aria-hidden','true');tab.append(badge);}
  const count=tab.dataset.channel==='All'?Object.entries(counts).reduce((total,[channel,value])=>channel==='GameView'?total:total+value,0):tab.dataset.channel==='Game'?(counts.GameView||0):(counts[tab.dataset.channel]||0);badge.textContent=count>99?'99+':String(count);badge.hidden=count===0;
  tab.setAttribute('aria-label',chatChannelLabel(tab.dataset.channel)+(count?', '+count+' unread messages':''));
 });
}
function chatIsVisible(){
 const inGame=document.getElementById('market-shop').open;
 const blocked=Array.from(document.querySelectorAll('dialog[open]')).some(dialog=>!inGame||!dialog.matches('#market-shop,.docked-inspect'));
 return !chatLog.hidden&&(!inGame||!document.getElementById('in-game-chat').hidden)&&!document.body.classList.contains('intro-active')&&!document.hidden&&!blocked;
}
let chatScrollPosition=chatLog.scrollTop;
function markChatReadOnScrollUp(){
 if(!chatIsVisible())return;
 chatLog.querySelectorAll('p[data-unread="true"]').forEach(message=>{
  if(chatMessageVisibleInChannel(message,selectedChatChannel))delete message.dataset.unread;
 });
 updateChannelBadges();
}
let chatScrollDrag=false;
chatLog.addEventListener('pointerdown',()=>{chatScrollDrag=true;});
document.addEventListener('pointerup',()=>{chatScrollDrag=false;});
document.addEventListener('pointercancel',()=>{chatScrollDrag=false;});
chatLog.addEventListener('scroll',()=>{
 const movedUp=chatLog.scrollTop<chatScrollPosition;
 chatScrollPosition=chatLog.scrollTop;
 if(chatScrollDrag&&movedUp)markChatReadOnScrollUp();
});
chatLog.addEventListener('wheel',event=>{if(event.deltaY<0)markChatReadOnScrollUp();},{passive:true});
chatLog.addEventListener('keydown',event=>{
 if(['Home','PageUp','ArrowUp'].includes(event.key)||(event.key===' '&&event.shiftKey))markChatReadOnScrollUp();
});
function appendChatMessage(message){
 const position=chatLog.scrollTop;
 const followLatest=chatIsVisible()&&chatLog.scrollHeight-chatLog.clientHeight-position<=2;
 chatLog.append(message);applyChatWordFilter();applyChatChannel();
 chatLog.scrollTop=followLatest?chatLog.scrollHeight:position;
 chatScrollPosition=chatLog.scrollTop;
}
function jumpToLatestChat(){
 if(chatLog.hidden)return;
 chatLog.scrollTop=chatLog.scrollHeight;
 chatScrollPosition=chatLog.scrollTop;
}
function updateComposerChannel(){
 const input=document.getElementById('message');
 const destination=composerChannel==='Private'&&privateRecipient?privateRecipientName:chatChannelLabel(composerChannel);
 const tag=document.getElementById('chat-composer-tag');
 const shortDestination=composerChannel==='Communities'?'Comm.':destination;
 tag.textContent='['+shortDestination+']';
 tag.title=destination;
 communityPicker.hidden=composerChannel!=='Communities';communityPicker.value=selectedCommunity;
 communityPicker.title=selectedCommunity;
 communityPicker.style.color=communityColors[selectedCommunity]||'#64d6c6';
 input.placeholder='';
 input.setAttribute('aria-label','Chat message to '+destination);
 updateChatSendButton();
}
function canSendChatMessage(){
 return composerChannel!=='All'&&(composerChannel!=='Private'||!!privateRecipient)&&
  (composerChannel!=='Communities'||joinedCommunities.has(selectedCommunity));
}
const channelPlayerCount=document.getElementById('channel-player-count');
const publicChannelPlayerCounts={Lobby:1842,Communities:1268,Trading:1576,PvP:742,Farming:1154,Quest:638};
const publicChatCooldownMs=60_000;
const publicChatCooldownEndsAt=new Map();
let publicChatCooldownTimer;
function publicChatCooldownSeconds(){
 const end=publicChatCooldownEndsAt.get(composerChannel)??0;
 return Math.max(0,Math.ceil((end-Date.now())/1000));
}
function updateChatSendButton(){
 const send=document.getElementById('chat-send');
 const seconds=publicChatCooldownSeconds();
 const canSend=canSendChatMessage();
 const destination=composerChannel==='Private'&&privateRecipient?privateRecipientName:chatChannelLabel(composerChannel);
 send.disabled=!canSend||seconds>0;
 send.toggleAttribute('data-cooldown',seconds>0);
 send.textContent=seconds>0?Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):'Send';
 send.title=seconds>0?'Send to '+destination+' in '+seconds+' seconds'
  :canSend?'Send to '+destination
  :composerChannel==='Communities'?'Join a community from Social.'
  :composerChannel==='Private'?'Ctrl-click a private message or choose Whisper to select a player.'
  :'Choose a channel or Ctrl-click a message to reply.';
 send.setAttribute('aria-label',send.title);
}
function refreshPublicChatCooldown(){
 updateChatSendButton();
 const now=Date.now();
 let nextTick=Infinity;
 for(const [channel,end] of publicChatCooldownEndsAt){
  const remaining=end-now;
  if(remaining<=0)publicChatCooldownEndsAt.delete(channel);
  else nextTick=Math.min(nextTick,remaining%1000||1000);
 }
 if(Number.isFinite(nextTick))publicChatCooldownTimer=setTimeout(refreshPublicChatCooldown,nextTick);
}
function startPublicChatCooldown(channel){
 if(channel!=='Game'&&!Object.hasOwn(publicChannelPlayerCounts,channel))return;
 clearTimeout(publicChatCooldownTimer);
 publicChatCooldownEndsAt.set(channel,Date.now()+publicChatCooldownMs);
 refreshPublicChatCooldown();
}
function updateChannelPlayerCount(channel){
 channelPlayerCount.hidden=!!channelPlayerCount.closest('#in-game-chat')||channel==='All'||channel==='Private';
 if(channelPlayerCount.hidden)return;
 let count=publicChannelPlayerCounts[channel]??(channel==='Game'?currentCampGame?.players:undefined);
 if(count===undefined){
  const players=new Set();
  for(const message of chatLog.querySelectorAll(':scope > p')){
   if(message.dataset.channel!==channel||!chatMessageInScope(message))continue;
   const sender=message.querySelector('.player-name,.chat-self');
   if(sender)players.add(sender.classList.contains('chat-self')?'self':(sender.dataset.battletag||sender.textContent.trim()).toLowerCase());
  }
  count=players.size;
 }
 if(channelPlayerCount.value!==String(count))channelPlayerCount.value=String(count);
 channelPlayerCount.setAttribute('aria-label',`${chatChannelLabel(channel)} players`);
}
function applyChatChannel(){
 const channel=selectedChatChannel;
 updateChannelPlayerCount(channel);
 chatLog.classList.toggle('all-channels',channel==='All'||channel==='Game');
 chatChannel.querySelectorAll('[data-channel]').forEach(tab=>{const selected=tab.dataset.channel===channel;tab.classList.toggle('active',selected);tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;});
 updateComposerChannel();
 const availableChannels=new Set(Array.from(chatChannel.querySelectorAll('[data-channel]:not([hidden])'),tab=>tab.dataset.channel));
 chatLog.querySelectorAll(':scope > p').forEach(message=>{
  message.classList.toggle('channel-filtered',!chatMessageVisibleInChannel(message,channel));
  const tag=message.querySelector('.channel-tag');
  if(tag)tag.disabled=channel!=='All'||!availableChannels.has(message.dataset.channel);
 });
 chatScrollPosition=chatLog.scrollTop;
 updateInviteButtons();updateChannelBadges();
}
chatChannel.addEventListener('click',event=>{const tab=event.target.closest('[data-channel]');if(!tab)return;selectedChatChannel=tab.dataset.channel;composerChannel=tab.dataset.channel;if(composerChannel==='Private')selectPrivateRecipient(null);applyChatChannel();jumpToLatestChat();if(document.getElementById('market-shop').open)document.getElementById('message').focus({preventScroll:true});});
chatLog.addEventListener('click',event=>{
 if(selectedChatChannel!=='All')return;
 const tag=event.target.closest('.channel-tag:enabled');
 if(!tag)return;
 const channel=tag.closest('p').dataset.channel;
 const tab=chatChannel.querySelector(`[data-channel="${channel}"]:not([hidden])`);
 if(!tab)return;
 tab.focus({preventScroll:true});
 tab.click();
});
chatLog.addEventListener('click',event=>{
 if(!event.ctrlKey||!['All','Private'].includes(selectedChatChannel))return;
 const message=event.target.closest('p[data-channel]');if(!message||(selectedChatChannel==='Private'&&message.dataset.channel!=='Private'))return;
 event.preventDefault();event.stopImmediatePropagation();
 composerChannel=message.dataset.channel;
 if(composerChannel==='Communities'&&joinedCommunities.has(message.dataset.community))selectedCommunity=message.dataset.community;
 if(composerChannel==='Private'){const sender=message.querySelector('.player-name');selectPrivateRecipient(message.dataset.recipient||sender?.dataset.battletag,message.dataset.recipientName||sender?.dataset.character);}
 updateComposerChannel();document.getElementById('message').focus();
},true);
chatChannel.addEventListener('keydown',event=>{
 const tabs=Array.from(chatChannel.querySelectorAll('[data-channel]')).filter(tab=>!tab.hidden);const index=tabs.indexOf(document.activeElement);if(index<0)return;
 let next;if(event.key==='ArrowRight')next=(index+1)%tabs.length;else if(event.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;else if(event.key==='Home')next=0;else if(event.key==='End')next=tabs.length-1;else return;
 event.preventDefault();tabs[next].focus();tabs[next].click();
});applyChatChannel();
document.getElementById('message').addEventListener('keydown',event=>{
 if(event.key!=='Enter'||event.isComposing)return;
 event.preventDefault();
 if(!event.repeat)event.target.form.requestSubmit();
});
document.getElementById('chat-form').onsubmit=e=>{
 e.preventDefault();if(!canSendChatMessage()||publicChatCooldownSeconds()>0)return;const input=document.getElementById('message');let text=input.value.trim();if(!text&&!pendingGameInvite&&!pendingBuildShare)return;
 if(pendingBuildShare&&(!gameChatMount||!document.getElementById('market-shop').open)){clearBuildShareDraft();return;}
 let channel=composerChannel;
 if(pendingGameInvite){
  const game=currentCampGame;
  const problem=game&&currentGameChatKey()===pendingGameInvite.key?gameEntryProblem(game):'This invitation no longer matches your game.';
  if(problem){document.getElementById('in-game-chat-status').textContent=problem;return;}
  postGameInvite(game,channel,{self:true,text,recipient:channel==='Private'?privateRecipient:null});
  startPublicChatCooldown(channel);
  input.value='';clearGameInviteDraft();document.getElementById('in-game-chat-status').textContent='';return;
 }
 const message=document.createElement('p'),sender=document.createElement('span'),body=document.createElement('span');
 sender.className='chat-self';sender.textContent=channel==='Private'?'To '+privateRecipientName+':':'You:';
 body.className='message-body';body.textContent=' '+text;
 if(channel==='Private'){message.classList.add('private-outgoing');message.dataset.recipient=privateRecipient;message.dataset.recipientName=privateRecipientName;}
 message.append(sender,body);
 if(pendingBuildShare){appendBuildLink(message,pendingBuildShare);clearBuildShareDraft();}
 decorateChatMessage(message,channel);appendChatMessage(message);input.value='';
 startPublicChatCooldown(channel);
};
const sharedBuilds=new WeakMap();
const buildDraft=document.getElementById('chat-build-draft');
function clearBuildShareDraft(){
 pendingBuildShare=null;
 buildDraft.hidden=true;
}
function draftBuildShare(build){
 if(!gameChatMount||!currentCampGame||!document.getElementById('market-shop').open)return;
 const input=document.getElementById('message');
 if(!canSendChatMessage())composerChannel='Game';
 clearGameInviteDraft();
 pendingBuildShare=build;
 buildDraft.querySelector('span').textContent='Inspect';
 buildDraft.hidden=false;
 applyChatChannel();
 input.focus();
}
function appendBuildLink(message,build){
 const line=document.createElement('span');line.className='chat-invite-line';
 const button=document.createElement('button');button.type='button';button.className='mini-control chat-join-invite';
 button.dataset.viewBuild='';button.textContent='View Build';
 const [name,level,cls]=build.character;
 button.setAttribute('aria-label','View '+name+'’s build');
 const label=document.createElement('span');label.className='chat-invite-game';
 label.textContent=name+' · Level '+level+' '+cls;
 sharedBuilds.set(button,build);
 line.append(button,label);message.append(line);
}
buildDraft.querySelector('button').addEventListener('click',clearBuildShareDraft);
chatLog.addEventListener('click',event=>{
 const build=sharedBuilds.get(event.target.closest('[data-view-build]'));
 if(build)showPlayerInspection(build);
});
// Right-click a player chat message (including its text) to show account identity and actions.
const playerMenu=document.getElementById('player-context');
let contextPlayer=null;
let showPlayerInspection;
function closePlayerMenu(){playerMenu.classList.remove('open');contextPlayer=null;}
function positionPlayerMenu(player,label,x,y){
 contextPlayer=player;
 document.getElementById('context-account').textContent=label;
 for(const button of playerMenu.querySelectorAll('[data-player-action]')){
  const action=button.dataset.playerAction;
  button.hidden=player.inspection?action==='Request Join':action==='Inspect';
 }
 playerMenu.classList.add('open');
 const rect=playerMenu.getBoundingClientRect();
 playerMenu.style.left=Math.max(4,Math.min(x,innerWidth-rect.width-4))+'px';
 playerMenu.style.top=Math.max(4,Math.min(y,innerHeight-rect.height-4))+'px';
}
document.getElementById('chat').addEventListener('contextmenu',event=>{
 const message=event.target.closest('p');
 const name=message?.querySelector('.player-name');
 if(!name)return;
 event.preventDefault();
 positionPlayerMenu({character:name.dataset.character,battletag:name.dataset.battletag},name.dataset.battletag,event.clientX,event.clientY);
});
playerMenu.addEventListener('click',event=>{
 const button=event.target.closest('[data-player-action]');if(!button||!contextPlayer)return;
 const action=button.dataset.playerAction;
 if(action==='Inspect'){
  const {inspection}=contextPlayer;
  closePlayerMenu();
  showPlayerInspection(inspection);
  return;
 }else if(action==='Whisper'){
  beginWhisper(contextPlayer.battletag,contextPlayer.character);
 }else if(action==='Add Friend'&&contextPlayer.inspection){
  openAddFriendDialog(contextPlayer.battletag);
 }else if(action==='Block'){
  addFriendActivity('blocked',contextPlayer);
 }else{
  // UI mock only: no Battle.net actions are performed.
  alert(action+' — '+contextPlayer.character+' ('+contextPlayer.battletag+')\nPrototype action only.');
 }
 closePlayerMenu();
});
document.addEventListener('click',event=>{if(!playerMenu.contains(event.target))closePlayerMenu();});
document.addEventListener('keydown',event=>{if(event.key==='Escape')closePlayerMenu();});
window.addEventListener('scroll',closePlayerMenu,true);


// v1.30: Sort characters by name, level or class; drag handles allow custom order.
const characterData={online:[['Malachar','99','Warlock'],['Aldric','91','Barbarian'],['Seraphine','88','Sorceress'],['Kaelen','82','Paladin'],['Nyx','76','Assassin'],['Thorn','70','Druid'],['Elowen','65','Amazon'],['Mordren','58','Necromancer'],['Briar','42','Druid'],['Valen','29','Paladin']],offline:[['Ronan','73','Barbarian'],['Mira','61','Sorceress'],['Sylas','35','Necromancer']]};
const characterIcons={Malachar:['ld'],Aldric:['ld','hc'],Seraphine:['ld'],Kaelen:['hc'],Nyx:['ld','hc'],Elowen:['ld']};
const legacyCharacterExpansions={Briar:'lod',Valen:'classic'};
const characterBadges={
 ld:['ld128.png','Ladder'], hc:['hc128.png','Hardcore'],
 lod:['lod.png','Lord of Destruction'], classic:['classic.png','Classic']
};
const convertCharacterButton=document.getElementById('convert-character');
const recentDeleted={online:[],offline:[]};
let characterMode='online',chosenCharacter='Malachar',characterSort='custom',characterSortAscending=true,draggedCharacter=null;
function syncCharacterGames(){
 updateInviteButtons();
 if(characterMode!=='online'){render();return;}
 const icons=characterIcons[chosenCharacter]||[];
 const expansion=legacyCharacterExpansions[chosenCharacter];
 const baseMode=(icons.includes('hc')?'hc':'sc')+'-'+(icons.includes('ld')?'ld':'nl');
 const mode=expansion?`${baseMode}-${expansion}`:baseMode;
 if(mode!==activeCharacterGameMode){
  activeCharacterGameMode=mode;
  updateInviteButtons();
  selectedName=null;
  document.getElementById('game-name').value='';document.getElementById('game-password').value='';
 }
 render();
}
function characterClassWithTitle(name,level,cls){
 const value=Number(level);
 if(characterIcons[name]?.includes('hc')){
  const title=value>=70?'Guardian':value>=40?'Conqueror':value>=25?'Destroyer':'';
  return title?`${cls} ${title}`:cls;
 }
 const title=value>=70?(['Sorceress','Amazon','Assassin'].includes(cls)?'Matriarch':'Patriarch'):value>=40?'Champion':value>=25?'Slayer':'';
 return title?`${cls} ${title}`:cls;
}
// Top and bottom of each visible silhouette, followed by the PNG canvas height.
const classArtBounds={
 Amazon:[8,1643,1649], Assassin:[16,1677,1694], Barbarian:[8,1627,1630],
 Druid:[4,1497,1505], Necromancer:[10,1757,1769], Paladin:[10,1581,1591],
 Sorceress:[10,1539,1549], Warlock:[6,1365,1376]
};
function classArtSource(characterClass,variant=2){
 const imageName=characterClass==='Assassin'?'assasin':characterClass.toLowerCase();
 return `img/class/${imageName}-${variant}.png`;
}

const lobbyPlayers=document.getElementById('lobby-players');
const lobbyPlayerPreviews=new WeakMap();
const mockLobbyPlayers=[
 ['RuneSeeker','Necromancer','Patriarch',99,'RuneHunter#1842'], ['HolyHammer','Paladin','Guardian',94,'HammerTime#1859'],
 ['FrostNova','Sorceress','Matriarch',88,'SorcMain#2917'], ['ArrowQueen','Amazon','Champion',75,'D2Trader#1458'],
 ['WolfFury','Druid','Conqueror',75,'WolfFury#2005'], ['ShadowFang','Assassin','Matriarch',83,'NightOwl#1184'],
 ['ChaosLord','Barbarian','Destroyer',80,'ChaosRunner#2754'], ['LootFind','Warlock','Slayer',85,'LootFind#2008']
];
lobbyPlayers.replaceChildren(...Array.from({length:100},(_,index)=>{
 const [name,characterClass,characterTitle,level,account]=mockLobbyPlayers[index%mockLobbyPlayers.length];
 const playerName=index<mockLobbyPlayers.length?name:`${name}${Math.floor(index/mockLobbyPlayers.length)+1}`;
 const player=document.createElement('li');
 const hardcore=['Destroyer','Conqueror','Guardian'].includes(characterTitle);
 const battletag=index<mockLobbyPlayers.length?account:playerName+'#'+(3000+index);
 lobbyPlayerPreviews.set(player,{character:[playerName,level,characterClass],hardcore,battletag});
 player.classList.toggle('level-99-art',level===99);
 const image=document.createElement('img');
 image.src=classArtSource(characterClass);
 image.alt='';
 image.draggable=false;
 image.classList.toggle('hardcore-art',hardcore);
 const levelLabel=document.createElement('span');
 levelLabel.className='lobby-player-level';
 levelLabel.textContent=`Level ${level}`;
 const caption=document.createElement('div');
 caption.className='lobby-player-caption';
 const label=document.createElement('span');
 label.textContent=playerName;
 const title=document.createElement('small');
 title.textContent=characterTitle;
 caption.append(label,title);
 player.append(image,caption,levelLabel);
 return player;
}));
lobbyPlayers.addEventListener('contextmenu',event=>{
 const player=event.target.closest('li');
 const inspection=lobbyPlayerPreviews.get(player);
 if(!inspection)return;
 event.preventDefault();
 positionPlayerMenu({inspection,character:inspection.character[0],battletag:inspection.battletag},inspection.battletag,event.clientX,event.clientY);
});
let lobbyDrag=null;
let lobbyDragged=false;
let previewedLobbyPlayer=null;
lobbyPlayers.addEventListener('wheel',event=>{
 if(event.ctrlKey||!event.deltaY||Math.abs(event.deltaX)>Math.abs(event.deltaY))return;
 const previous=lobbyPlayers.scrollLeft;
 const unit=event.deltaMode===1?16:event.deltaMode===2?lobbyPlayers.clientWidth:1;
 lobbyPlayers.scrollLeft+=event.deltaY*unit;
 if(lobbyPlayers.scrollLeft!==previous)event.preventDefault();
},{passive:false});
document.addEventListener('pointerdown',event=>{
 if(event.button!==0)return;
 lobbyDragged=false;
 if(event.pointerType==='mouse'&&lobbyPlayers.contains(event.target)){
  lobbyDrag={id:event.pointerId,x:event.clientX,scroll:lobbyPlayers.scrollLeft};
 }
});
document.addEventListener('pointermove',event=>{
 if(lobbyDrag?.id!==event.pointerId)return;
 const distance=lobbyDrag.x-event.clientX;
 if(!lobbyDragged){
  if(Math.abs(distance)<5)return;
  lobbyDragged=true;
  lobbyPlayers.setPointerCapture(event.pointerId);
 }
 lobbyPlayers.scrollLeft=lobbyDrag.scroll+distance;
});
function finishLobbyDrag(event){
 if(lobbyDrag?.id===event.pointerId)lobbyDrag=null;
}
document.addEventListener('pointerup',finishLobbyDrag);
document.addEventListener('pointercancel',finishLobbyDrag);
document.addEventListener('click',event=>{
 if(lobbyDragged&&lobbyPlayers.contains(event.target))return;
 if(event.target.closest('#player-inspect'))return;
 if(event.target.id==='center-character-art')return;
 const player=event.target.closest('#lobby-players > li');
 const preview=lobbyPlayerPreviews.get(player);
 if(preview){
  const from=previewedLobbyPlayer?null:document.getElementById('center-character-art').getBoundingClientRect();
  previewedLobbyPlayer=player;
  renderCenterCharacter(preview.character,preview.hardcore);
  if(from)animateSelectedThumbnail(from);
 }else if(previewedLobbyPlayer){
  previewedLobbyPlayer=null;
  renderCenterCharacter();
 }
});
function animateSelectedThumbnail(from){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const thumbnail=document.getElementById('center-selected-thumbnail');
 if(!from.width||!from.height)return;
 thumbnail.getAnimations().forEach(animation=>animation.cancel());
 thumbnail.style.aspectRatio=`auto ${from.width} / ${from.height}`;
 const to=thumbnail.getBoundingClientRect();
 if(!to.width||!to.height)return;
 const transform=getComputedStyle(thumbnail).transform;
 thumbnail.animate([
  {transform:`translate(${from.left-to.left}px, ${from.top-to.top}px) ${transform} scale(${from.width/to.width}, ${from.height/to.height})`},
  {transform}
 ],{duration:300,easing:'cubic-bezier(.2,.75,.3,1)'});
}
document.getElementById('center-character-art').addEventListener('dblclick',()=>{
 const character=lobbyPlayerPreviews.get(previewedLobbyPlayer)?.character
  ??characterData[characterMode].find(c=>c[0]===chosenCharacter);
 if(character)showPlayerInspection({character});
});
function updateCenterCharacter(){
 syncCharacterGames();
 const character=characterData[characterMode].find(c=>c[0]===chosenCharacter);
 previewedLobbyPlayer=null;
 lobbyPlayers.hidden=characterMode!=='online'||!character;
 renderCenterCharacter(character);
}
function renderCenterCharacter(character=characterData[characterMode].find(c=>c[0]===chosenCharacter),hardcore=characterIcons[character?.[0]]?.includes('hc')??false){
 const display=document.querySelector('.middle .char-name');
 const artwork=document.getElementById('center-character-art');
 const thumbnail=document.getElementById('center-selected-thumbnail');
 const selection=previewedLobbyPlayer&&characterData[characterMode].find(c=>c[0]===chosenCharacter);
 thumbnail.hidden=!selection;
 if(selection){
  const [selectedName,,selectedClass]=selection;
  const [top,bottom,height]=classArtBounds[selectedClass];
  const normalHeight=selectedClass==='Warlock'?95:90;
  thumbnail.style.height=normalHeight*.3*height/(bottom-top)+'cqh';
  thumbnail.style.setProperty('--art-bottom-padding',`${100*(height-bottom)/height}%`);
  thumbnail.src=classArtSource(selectedClass);
  thumbnail.alt='Selected character: '+selectedName;
 }
 artwork.parentElement.classList.toggle('level-99-art',Number(character?.[1])===99);
 artwork.hidden=!character;
 artwork.classList.toggle('inspectable',Boolean(character));
 if(!character){display.textContent='No Character';return;}
 const [name,level,cls]=character;
 artwork.dataset.characterClass=cls;
 artwork.classList.toggle('hardcore-art',hardcore);
 const [top,bottom,height]=classArtBounds[cls];
 artwork.style.setProperty('--art-height-scale',height/(bottom-top));
 artwork.style.setProperty('--art-bottom-padding',`${100*(height-bottom)/height}%`);
 artwork.src=classArtSource(cls);
 display.replaceChildren(document.createTextNode(name));
 const subtitle=document.createElement('small');subtitle.textContent=`Level ${level} ${cls}`;display.appendChild(subtitle);
}
const characterSortSelect=document.getElementById('character-sort'),characterSortDirection=document.getElementById('character-sort-direction');
const characterViewToggle=document.getElementById('character-view-toggle');
characterViewToggle.addEventListener('click',()=>{
 const roster=document.getElementById('character-roster');
 const grid=roster.dataset.view!=='grid';
 roster.dataset.view=grid?'grid':'list';
 characterViewToggle.firstElementChild.textContent=grid?'☰':'▦';
 characterViewToggle.title=grid?'Switch to list view':'Switch to grid view';
 characterViewToggle.setAttribute('aria-label',characterViewToggle.title);
});
function getSortedCharacters(){const entries=[...characterData[characterMode]];if(characterSort!=='custom'){const index={name:0,level:1,class:2}[characterSort];entries.sort((a,b)=>{const result=characterSort==='level'?Number(a[index])-Number(b[index]):a[index].localeCompare(b[index]);return (characterSortAscending?1:-1)*result});}return entries;}
function renderRecentDeleted(){
 const section=document.getElementById('recent-deleted');
 const list=document.getElementById('recent-deleted-list');
 const entries=recentDeleted[characterMode];
 section.hidden=entries.length===0;
 document.getElementById('recent-deleted-count').textContent=`(${entries.length})`;
 list.replaceChildren();
 for(const [name,level,cls] of entries){
  const row=document.createElement('div');row.className='deleted-character-entry';
  const nameEl=document.createElement('span');nameEl.textContent=name;
  const detail=document.createElement('small');detail.textContent=`Level ${level} ${characterClassWithTitle(name,level,cls)}`;
  const info=document.createElement('div');info.className='deleted-info';info.append(nameEl,detail);
  const restore=document.createElement('button');restore.type='button';restore.className='restore-character';restore.textContent='Restore';restore.title=`Restore ${name}`;
  restore.addEventListener('click',()=>{
   const index=recentDeleted[characterMode].findIndex(c=>c[0]===name);
   if(index<0)return;
   const [restored]=recentDeleted[characterMode].splice(index,1);
   characterData[characterMode].push(restored);
   chosenCharacter=name;
   renderCharacters();updateCenterCharacter();
  });
  row.append(info,restore);list.append(row);
 }
}
function renderCharacters(){const root=document.getElementById('character-roster');root.replaceChildren();for(const [index,[name,level,cls]] of getSortedCharacters().entries()){
 const button=document.createElement('button');button.type='button';button.className='character-entry'+(chosenCharacter===name?' selected':'');button.dataset.character=name;if(Number(level)===99)button.classList.add('level-99');
 button.draggable=true;
 const label=document.createElement('span');if(characterMode==='online'&&characterIcons[name]?.includes('hc'))label.className='hardcore-character-name';const number=document.createElement('span');number.className='character-index';number.textContent=`${index+1}. `;label.append(number,document.createTextNode(name));const sub=document.createElement('small');sub.textContent=`Level ${level} ${cls}`;const portrait=document.createElement('img');portrait.className='character-portrait';portrait.src='img/class/'+cls.toLowerCase()+'.png';portrait.alt='';portrait.width=44;portrait.height=44;const info=document.createElement('span');info.className='character-info';info.append(label,sub);
 const gridArtwork=document.createElement('img');
 gridArtwork.className='character-grid-art';
 gridArtwork.dataset.characterClass=cls;
 gridArtwork.src=classArtSource(cls);
 gridArtwork.alt='';
 gridArtwork.loading='lazy';
 gridArtwork.draggable=false;
 portrait.draggable=false;
 if(Number(level)===99){
  label.classList.add('level-99-name');
  sub.className='level-99-honors';sub.replaceChildren();
  for(const [text,kind] of [[`Level ${level}`,'level'],[cls,'class']]){
   const badge=document.createElement('span');badge.className='level-99-honor level-99-honor-'+kind;badge.textContent=text;
   sub.append(badge);
  }
  const portraitFrame=document.createElement('span');portraitFrame.className='level-99-portrait';portraitFrame.append(portrait);button.append(portraitFrame,info);
 }else{button.append(portrait,info);}
 info.before(gridArtwork);
 const titleText=characterClassWithTitle(name,level,cls).slice(cls.length).trim();
 if(titleText){const title=document.createElement('small');title.className='character-title';title.textContent=titleText;button.append(title);}
 const badgeKinds=characterMode==='online'?[...(characterIcons[name]||[])]:[];
 const expansion=legacyCharacterExpansions[name];
 if(expansion){
  button.dataset.expansion=expansion;
  badgeKinds.push(expansion);
 }
 if(badgeKinds.length){
  const icons=document.createElement('span');icons.className='character-icons';
  for(const kind of badgeKinds){
   const [file,label]=characterBadges[kind];
   const icon=document.createElement('img');icon.src=`img/${file}`;icon.alt=label;icon.title=label;icon.width=24;icon.height=24;icons.append(icon);
  }
  button.classList.add('has-character-icons');button.append(icons);
 }
 button.addEventListener('click',()=>{chosenCharacter=name;renderCharacters();updateCenterCharacter()});
 button.addEventListener('dragstart',e=>{draggedCharacter=name;button.classList.add('dragging');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',name);});
 button.addEventListener('dragend',()=>{draggedCharacter=null;root.querySelectorAll('.character-entry').forEach(el=>el.classList.remove('dragging','drag-over'));});
 button.addEventListener('dragover',e=>{if(draggedCharacter&&draggedCharacter!==name){e.preventDefault();e.dataTransfer.dropEffect='move';button.classList.add('drag-over');}});
 button.addEventListener('dragleave',()=>button.classList.remove('drag-over'));
 button.addEventListener('drop',e=>{e.preventDefault();button.classList.remove('drag-over');if(!draggedCharacter||draggedCharacter===name)return;
 const order=getSortedCharacters();const from=order.findIndex(c=>c[0]===draggedCharacter),to=order.findIndex(c=>c[0]===name);const [moved]=order.splice(from,1);order.splice(to,0,moved);characterData[characterMode]=order;characterSort='custom';characterSortSelect.value='custom';renderCharacters();});
 root.append(button);
}
 convertCharacterButton.disabled=!legacyCharacterExpansions[chosenCharacter];
 renderRecentDeleted();
}
characterSortSelect.addEventListener('change',()=>{characterSort=characterSortSelect.value;renderCharacters()});
characterSortDirection.addEventListener('click',()=>{characterSortAscending=!characterSortAscending;characterSortDirection.textContent=characterSortAscending?'↑':'↓';if(characterSort==='custom'){characterData[characterMode].reverse()}renderCharacters()});
document.querySelectorAll('[data-char-mode]').forEach(button=>button.addEventListener('click',()=>{characterMode=button.dataset.charMode;document.body.classList.toggle('offline-character',characterMode==='offline');render();chosenCharacter=characterData[characterMode][0]?.[0]||null;document.querySelectorAll('[data-char-mode]').forEach(b=>b.classList.toggle('active',b===button));renderCharacters();updateCenterCharacter()}));
document.getElementById('new-character').addEventListener('click',()=>alert('Create New Character — visual prototype'));
// v1.36: In-game-style confirmation first; browser notice only after typing DELETE. No deletion.
const deleteDialog=document.getElementById('delete-confirm-dialog');
const deleteInput=document.getElementById('delete-confirm-input');
const deleteSubmit=document.getElementById('delete-confirm-submit');
document.getElementById('delete-character').addEventListener('click',()=>{
 const selected=characterData[characterMode].find(c=>c[0]===chosenCharacter);
 if(!selected)return;
 document.getElementById('delete-confirm-name').textContent=selected[0];
 deleteInput.value='';deleteSubmit.disabled=true;
 deleteDialog.showModal();deleteInput.focus();
});
deleteInput.addEventListener('input',()=>{deleteSubmit.disabled=deleteInput.value.trim().toUpperCase()!=='DELETE'});
document.getElementById('delete-confirm-cancel').addEventListener('click',()=>deleteDialog.close());
deleteSubmit.addEventListener('click',()=>{
 if(deleteInput.value.trim().toUpperCase()!=='DELETE')return;
 deleteDialog.close();
 const index=characterData[characterMode].findIndex(c=>c[0]===chosenCharacter);
 if(index<0)return;
 const [removed]=characterData[characterMode].splice(index,1);
 recentDeleted[characterMode].unshift(removed);
 chosenCharacter=characterData[characterMode][0]?.[0]||null;
 renderCharacters();updateCenterCharacter();
 window.alert('UI/UX prototype: Character moved to Recent Delete. Reopen or refresh this page to reset the demo.');
});
convertCharacterButton.addEventListener('click',()=>{
 if(convertCharacterButton.disabled)return;
 alert(`Convert Character — ${chosenCharacter}\nExpansion conversion — visual prototype only.`);
});
renderCharacters();
updateCenterCharacter();

// Chat section switching: preserves existing lobby messages and chat filters.
document.querySelectorAll('[data-chat-view]').forEach(button=>button.addEventListener('click',()=>{
 const view=button.dataset.chatView;const social=view==='social';const lobby=view==='lobby';
 document.getElementById('characters-panel').hidden=view!=='characters';
 document.querySelectorAll('[data-chat-view]').forEach(tab=>tab.classList.toggle('active',tab===button));
 document.getElementById('social-panel').hidden=!social;
 document.getElementById('chat').hidden=!lobby;
 document.querySelector('.chat-actions').hidden=!lobby;
 document.getElementById('lobby-chat-tools').hidden=!lobby;
 document.getElementById('chat-filter-panel').hidden=!lobby || document.getElementById('chat-filter-toggle').getAttribute('aria-expanded')!=='true';
 document.getElementById('chat-form').hidden=!lobby;
 if(lobby){selectedChatChannel='All';composerChannel='All';applyChatChannel();jumpToLatestChat();}
}));
// Social sections retain their contents when switching tabs.
function bindTabs(tabs){
 function select(button){
  tabs.forEach(tab=>{
   const selected=tab===button;
   tab.classList.toggle('active',selected);
   tab.setAttribute('aria-selected',String(selected));
   tab.tabIndex=selected?0:-1;
   document.getElementById(tab.getAttribute('aria-controls')).hidden=!selected;
  });
 }
 tabs.forEach((button,index)=>{
  button.addEventListener('click',()=>select(button));
  button.addEventListener('keydown',event=>{
   let next;
   if(event.key==='ArrowRight')next=(index+1)%tabs.length;
   else if(event.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;
   else if(event.key==='Home')next=0;
   else if(event.key==='End')next=tabs.length-1;
   else return;
   event.preventDefault();select(tabs[next]);tabs[next].focus();
  });
 });
}
bindTabs([...document.querySelectorAll('[data-social-view]')]);
bindTabs([...document.querySelectorAll('[data-friend-view]')]);
const communityOwners=['RushGuide','AxeMaster','BaalRunner','FrostNova','GrailHunter','IronOath','ZoneWatcher','TorchKeeper'];
const communityDescriptions=[
 'Find a group for quest rushes, waypoint unlocks, and difficulty clears.',
 'Compare Barbarian builds, share gear tips, and group up for Travincal runs.',
 'Find or host Baal runs for leveling and loot across all difficulties.',
 'Discuss Sorceress builds, leveling routes, and gear for elemental setups.',
 'Track rare finds, share progress, and hunt for the last items on your grail list.',
 'Find Hardcore groups for safe leveling, quest help, and endgame runs.',
 'Team up for Terror Zones, experience runs, and sunder charm hunts.',
 'Organize key farming, Uber Tristram runs, and Hellfire Torch hunts.'
];
const communityAnnouncements=[
 'Hell rush runs start in Act I. Post your difficulty in community chat to reserve a spot.',
 'Share your Barbarian build and gear questions in community chat.',
 'Baal run hosts should post the difficulty and game name in community chat.',
 'Bring a build or leveling question to the next Sorceress discussion.',
 'Share your latest grail find and which item you are hunting next.',
 'Post your difficulty and level before joining a Hardcore run.',
 'Post the active Terror Zone and difficulty when hosting a run.',
 'Check who is bringing keys and who will handle the bosses before opening portals.'
];
const communityPlayers=[
 'RuneSeeker','JavQueen','ShadowFang','GoldFind','HolyHammer','TravHorker','LightningFury','IronWolf','LuckyCharm','UberKiller',
 'KeyRunner','WindArrow','BoneSpirit','NightRaven','MoonWarden','EmberGuard','OakShield','SilverArrow','DawnWalker','StormKeeper',
 'FrostVeil','GrimAnchor','CinderWolf','RuneKeeper','ThornVale','IvoryBlade','DustWarden','CopperFang','MistWalker','DuskSentinel'
];
const communityModeratorLimit=5;
const extraOnlinePlayers=['AshenPike','FlintRaven','BriarSpear','HollowOak','CrimsonWard','StoneFalcon','PaleEmber','WinterBough','IronVale','Starbreaker'];
const communityMemberTotals=[3248,2816,3872,3154,2643,3416,4230,2985];
const rosterClasses=['Amazon','Assassin','Barbarian','Druid','Necromancer','Paladin','Sorceress','Warlock'];
const rosterModeKeys=['sc-ld','hc-ld','sc-nl','hc-nl'];
const rosterMaps=['Lobby','Rogue Encampment','Chaos Sanctuary','Worldstone Keep','Travincal','The Pit','Uber Tristram','Cow Level','Arcane Sanctuary'];
const rosterEyeIcon='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/><path class="community-eye-slash" d="M3 3l18 18"/></svg>';
function createRosterLocation({mode,map}){
 const modes=document.createElement('span');
 modes.className='community-player-mode';
 for(const flag of mode.split('-')){
  if(flag!=='hc'&&flag!=='ld')continue;
  const icon=document.createElement('img');
  icon.className='community-mode-icon';
  icon.src='img/'+flag+'128.png';
  icon.alt=flag==='hc'?'Hardcore':'Ladder';
  icon.title=icon.alt;
  modes.append(icon);
 }
 const location=document.createElement('span');
 location.className='community-player-map';
 location.textContent=map;
 return [modes,location];
}
function createRosterPortrait({online,characterClass}){
 const status=document.createElement('span');
 status.className='clan-member-status clan-member-portrait'+(online?' is-online':'');
 status.setAttribute('role','img');
 const label=online?(characterClass?'Online — '+characterClass:'Online'):'Offline';
 status.setAttribute('aria-label',label);
 status.title=label;
 if(online&&characterClass){
  const portrait=document.createElement('img');
  portrait.src='img/class/'+characterClass.toLowerCase()+'.png';portrait.alt='';portrait.loading='lazy';
  status.append(portrait);
 }else{
  status.innerHTML='<svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><circle cx="16" cy="11" r="6"/><path d="M5 29v-4a11 11 0 0 1 22 0v4z"/></svg>';
 }
 return status;
}
const communityList=document.getElementById('social-community-list');
const communitiesPanel=document.getElementById('communities-panel');
const communityDirectory=document.getElementById('community-directory');
const communitySearch=document.getElementById('community-search');
const communityNoResults=document.getElementById('community-no-results');
communitySearch.addEventListener('input',()=>{
 const query=communitySearch.value.trim().toLowerCase().split(/\s+/);
 let matches=0;
 for(const card of communityList.children){
  card.hidden=!query.every(word=>card.dataset.search.includes(word));
  if(!card.hidden)matches++;
 }
 communityNoResults.hidden=matches>0;
});
communityNames.forEach((name,index)=>{
 const players=communityPlayers.slice(index*3).concat(communityPlayers.slice(0,index*3));
 const groups=[
  {label:'Owner',rank:'Owner',players:[communityOwners[index]]},
  {label:'Moderators',rank:'Moderator',players:players.slice(0,communityModeratorLimit)},
  {label:'Members',rank:'Member',players:players.slice(communityModeratorLimit,communityModeratorLimit+15+index)}
 ];
 groups[2].players.push(...extraOnlinePlayers);
 const rosterPlayers=new Map(groups.flatMap(group=>group.players).map((player,playerIndex)=>{
  const sampleIndex=playerIndex+index;
  const online=extraOnlinePlayers.includes(player)||sampleIndex%3===0;
  return [player,{online,level:75+(sampleIndex*7%25),characterClass:rosterClasses[sampleIndex%rosterClasses.length],
   mode:rosterModeKeys[sampleIndex%rosterModeKeys.length],
   map:online?rosterMaps[sampleIndex%rosterMaps.length]:'—'}];
 }));
 const onlineCount=[...rosterPlayers.values()].filter(player=>player.online).length;
 const entry=document.createElement('button');
 entry.type='button';
 entry.className='social-community';
 entry.dataset.search=(name+' '+communityDescriptions[index]+' '+communityOwners[index]).toLowerCase();
 entry.style.setProperty('--community-color',communityColors[name]);
 entry.innerHTML=`
  <span class="community-card-heading"><span class="community-name"></span><span class="community-membership"></span></span>
  <span class="community-card-description"></span>
  <span class="community-card-details"><span class="community-card-owner"></span><span class="community-card-population"></span></span>`;
 entry.querySelector('.community-name').textContent=name;
 entry.querySelector('.community-card-description').textContent=communityDescriptions[index];
 entry.querySelector('.community-card-owner').textContent='Owner · '+communityOwners[index];
 const membership=entry.querySelector('.community-membership');
 const population=entry.querySelector('.community-card-population');
 communityList.append(entry);

 const roster=document.createElement('section');
 roster.className='community-roster';
 roster.hidden=true;
 roster.style.setProperty('--community-color',communityColors[name]);
 const pageId='community-'+index;
 roster.innerHTML=`
  <header class="community-page-heading">
   <h3 id="${pageId}-title" tabindex="-1"></h3>
  </header>
  <div class="community-tabs" role="tablist" aria-label="Community sections">
   <button type="button" class="btn active" id="${pageId}-roster-tab" role="tab" aria-selected="true" aria-controls="${pageId}-roster">Roster</button>
   <button type="button" class="btn" id="${pageId}-news-tab" role="tab" aria-selected="false" aria-controls="${pageId}-news" tabindex="-1">News</button>
   <button type="button" class="btn" id="${pageId}-settings-tab" role="tab" aria-selected="false" aria-controls="${pageId}-settings" tabindex="-1">Settings</button>
  </div>
  <div class="community-roster-view" id="${pageId}-roster" role="tabpanel" aria-labelledby="${pageId}-roster-tab" tabindex="0">
   <div class="community-ranks">
    <div class="community-roster-columns">
     <label class="community-member-search">Member<input type="search" aria-label="Search members" placeholder="Search"></label>
     <img class="community-mode-icon" src="img/ld128.png" alt="Game mode" title="Game mode"><span>Map</span>
    </div>
    <div class="community-rank-groups"></div>
    <p class="community-member-empty social-empty" role="status" hidden>No members match your search.</p>
   </div>
  </div>
  <div class="community-news" id="${pageId}-news" role="tabpanel" aria-labelledby="${pageId}-news-tab" tabindex="0" hidden>
   <section><h4>News</h4><ul class="community-activity"></ul></section>
   <section><h4>Announcements</h4><p class="community-announcement"></p><p class="community-announcement-author"></p></section>
  </div>
  <div class="community-settings" id="${pageId}-settings" role="tabpanel" aria-labelledby="${pageId}-settings-tab" hidden>
   <button type="button" class="community-membership-button"></button>
  </div>
  <footer class="community-roster-footer">
   <div class="community-roster-summary">
    <button type="button" class="mini-control community-visibility" aria-label="Show offline members" aria-pressed="false" title="Show all members">
     ${rosterEyeIcon}
    </button>
    <p class="community-counts" role="status"></p>
   </div>
   <button type="button" class="btn community-back">Back</button>
  </footer>`;
 const title=roster.querySelector('h3');
 title.textContent=name;
 roster.setAttribute('aria-labelledby',title.id);
 const button=roster.querySelector('.community-membership-button');
 const counts=roster.querySelector('.community-counts');
 const ranks=roster.querySelector('.community-ranks');
 const rankGroups=roster.querySelector('.community-rank-groups');
 const memberSearch=roster.querySelector('.community-member-search input');
 const memberEmpty=roster.querySelector('.community-member-empty');
 memberSearch.addEventListener('input',()=>{
  ranks.scrollTop=0;
  updateRoster();
 });
 const visibility=roster.querySelector('.community-visibility');
 let showOffline=false;
 visibility.addEventListener('click',()=>{
  showOffline=!showOffline;
  visibility.setAttribute('aria-pressed',String(showOffline));
  visibility.title=showOffline?'Hide offline members':'Show all members';
  updateRoster();
 });
 const activity=roster.querySelector('.community-activity');
 const activityKey='d2r-community-activity-'+name;
 const activityHistory=[];
 try{
  const saved=JSON.parse(localStorage.getItem(activityKey));
  if(Array.isArray(saved))activityHistory.push(...saved.filter(message=>typeof message==='string').slice(0,20));
 }catch{}
 const sampleActivity=[
  groups[2].players[0]+' joined the community.',
  groups[1].players[0]+' was promoted to Moderator by '+communityOwners[index]+'.',
  players.at(-1)+' left the community.',
  groups[2].players[1]+' joined the community.'
 ];
 function updateActivity(){
  activity.replaceChildren(...activityHistory.concat(sampleActivity).map(message=>{
   const item=document.createElement('li');
   item.textContent=message;
   return item;
  }));
 }
 roster.querySelector('.community-announcement').textContent=communityAnnouncements[index];
 roster.querySelector('.community-announcement-author').textContent=communityOwners[index]+' · Owner';
 let directoryScroll=0;
 entry.addEventListener('click',()=>{
  updateRoster();
  directoryScroll=communitiesPanel.scrollTop;
  communityDirectory.hidden=true;
  roster.hidden=false;
  communitiesPanel.scrollTop=0;
  ranks.scrollTop=0;
  title.focus({preventScroll:true});
 });
 roster.querySelector('.community-back').addEventListener('click',()=>{
  roster.hidden=true;
  communityDirectory.hidden=false;
  communitiesPanel.scrollTop=directoryScroll;
  entry.focus({preventScroll:true});
 });
 function updateRoster(){
  const joined=joinedCommunities.has(name);
  const selfCount=Number(joined);
  const total=(communityMemberTotals[index]+selfCount).toLocaleString('en-US');
  const online=onlineCount+selfCount;
  membership.textContent=joined?'Joined':'Available';
  population.textContent=total+' members · '+online+' online';
  counts.textContent=online+' of '+total+' members currently online';
  button.textContent=joined?'Leave community':'Join community';
  button.setAttribute('aria-label',button.textContent+' '+name);
  const selectedCharacter=characterData[characterMode].find(character=>character[0]===chosenCharacter);
  const query=memberSearch.value.trim().toLowerCase();
  let matches=0;
  rankGroups.replaceChildren(...groups.map(({label,rank,players},depth)=>{
   const section=document.createElement('section');
   section.dataset.rank=rank;
   section.style.setProperty('--roster-rank-depth',depth);
   const heading=document.createElement('h4');
   heading.textContent=label;
   const list=document.createElement('ul');
   const members=rank==='Member'&&joined?[...players,'You']:players;
   const visiblePlayers=members.filter(player=>player.toLowerCase().includes(query)&&
    (showOffline||player==='You'||rosterPlayers.get(player).online));
   matches+=visiblePlayers.length;
   section.hidden=visiblePlayers.length===0;
   list.append(...visiblePlayers.map(player=>{
    const member=document.createElement('li');
    member.className='clan-member';
    member.dataset.rank=rank;
    if(player!=='You')member.tabIndex=0;
    const name=document.createElement('span');
    name.className='clan-member-name';
    name.textContent=player;
    const rankLabel=document.createElement('span');
    rankLabel.className='clan-member-rank';
    rankLabel.textContent=rank;
    const profile=player==='You'?{online:true,level:selectedCharacter?.[1],characterClass:selectedCharacter?.[2],
     mode:characterMode==='online'&&selectedCharacter?activeCharacterGameMode:'',map:'Lobby'}:rosterPlayers.get(player);
    if(profile.online&&profile.characterClass){
     const character=document.createElement('span');
     character.className='clan-member-character';
     character.textContent=' / Lv. '+profile.level+' '+profile.characterClass;
     name.append(character);
    }
    member.append(name,...createRosterLocation(profile),createRosterPortrait(profile),rankLabel);
    return member;
   }));
   section.append(heading,list);
   return section;
  }));
  memberEmpty.hidden=matches>0||!query;
 }
 button.addEventListener('click',()=>{
  const left=joinedCommunities.delete(name);
  if(!left)joinedCommunities.add(name);
  activityHistory.unshift(left?'You left the community.':'You joined the community.');
  activityHistory.splice(20);
  try{
   localStorage.setItem(communityMembershipKey,JSON.stringify([...joinedCommunities]));
   localStorage.setItem(activityKey,JSON.stringify(activityHistory));
  }catch{}
  updateActivity();
  updateRoster();
  updateCommunityPicker();
  applyChatChannel();
 });
 updateRoster();
 updateActivity();
 communitiesPanel.append(roster);
 bindTabs([...roster.querySelectorAll('[role="tab"]')]);
});
// Clan roster: five senior leaders and five divisions of twenty-three.
const clanRanks=[
 {rank:'Clan Leader',count:1,reportsTo:'None'},
 {rank:'Deputy Leader',count:1,reportsTo:'Clan Leader'},
 {rank:'Elder',count:3,reportsTo:'Clan Leader'},
 {rank:'Division Leader',count:5,reportsTo:'Senior Leadership'},
 {rank:'Squad Leader',count:10,reportsTo:'Division Leader'},
 {rank:'Clan Member',count:100,reportsTo:'Squad Leader'}
];
const clanRoster=(()=>{
 const prefixes=['Ash','Frost','Rune','Storm','Iron','Moon','Shadow','Dawn','Ember','Oak','Silver','Night'];
 const suffixes=['Warden','Wolf','Seeker','Raven','Sentinel','Knight','Hunter','Keeper','Walker','Blade'];
 const roster=[];
 function add(rank,reportsTo,division=null,squad=null){
  const index=roster.length;
  const member={id:index+1,name:prefixes[Math.floor(index/10)]+suffixes[index%10],battleTag:prefixes[Math.floor(index/10)]+suffixes[index%10]+'#'+(1842+index*17),rank,reportsTo,division,squad,
   characterClass:rosterClasses[index%rosterClasses.length],level:75+(index*7%25),online:index%3!==0,
   mode:rosterModeKeys[index%rosterModeKeys.length],map:index%3!==0?rosterMaps[index%rosterMaps.length]:'—',
   clanPoints:Math.max(0,2450-index*17+(index%7)*11)};
  roster.push(member);return member;
 }
 const leader=add('Clan Leader',null);
 add('Deputy Leader',leader.id);
 for(let i=0;i<3;i++)add('Elder',leader.id);
 for(let division=1;division<=5;division++){
  const divisionLeader=add('Division Leader','Senior Leadership',division);
  for(let squad=1;squad<=2;squad++){
   const squadLeader=add('Squad Leader',divisionLeader.id,division,squad);
   for(let i=0;i<10;i++)add('Clan Member',squadLeader.id,division,squad);
  }
 }
 return roster;
})();
function filterClanMembers({group='all',query='',online=false}){
 const needle=query.trim().toLowerCase();
 return clanRoster.filter(member=>
  (group==='all'||(group==='leadership'?member.division===null:member.division===Number(group)))&&
  (!online||member.online)&&
  (!needle||(member.battleTag+' '+member.rank+(member.online?' '+member.characterClass:'')).toLowerCase().includes(needle))
 );
}
function renderClanBossQuest(panel){
 const resources=[
  {name:'Perfect gems',amount:970,target:3000,batch:100},
  {name:'Tokens of Absolution',amount:180,target:500,batch:20},
  {name:'High runes',amount:320,target:500,batch:20},
  {name:'Standard of Heroes',amount:0,target:100,batch:10}
 ];
 const list=panel.querySelector('.clan-quest-materials');
 const status=panel.querySelector('.clan-quest-status');
 const spawn=panel.querySelector('.clan-quest-spawn');
 let spawned=false;
 const rows=resources.map(resource=>{
  const row=document.createElement('li');
  row.innerHTML='<div><strong></strong><span></span><progress></progress></div><button type="button" class="btn"></button>';
  row.querySelector('strong').textContent=resource.name;
  const amount=row.querySelector('span');
  const progress=row.querySelector('progress');
  progress.max=resource.target;
  progress.setAttribute('aria-label',resource.name+' contributed');
  const contribute=row.querySelector('button');
  contribute.addEventListener('click',()=>{
   resource.amount=Math.min(resource.target,resource.amount+resource.batch);
   update();
  });
  list.append(row);
  return {resource,amount,progress,contribute};
 });
 function update(){
  const ready=resources.every(resource=>resource.amount>=resource.target);
  rows.forEach(({resource,amount,progress,contribute})=>{
   const batch=Math.min(resource.batch,resource.target-resource.amount);
   amount.textContent=resource.amount.toLocaleString('en-US')+' / '+resource.target.toLocaleString('en-US');
   progress.value=resource.amount;
   contribute.disabled=batch===0;
   contribute.textContent=batch?'Contribute '+batch:'Complete';
   contribute.setAttribute('aria-label',batch?'Contribute '+batch+' '+resource.name.toLowerCase():resource.name+' contribution complete');
  });
  spawn.disabled=!ready||spawned;
  status.textContent=spawned?'The Cinder Warden has spawned.':ready?'The ritual is ready.':'Fill all contribution pools to unlock the ritual.';
 }
 spawn.addEventListener('click',()=>{
  if(spawn.disabled)return;
  spawned=true;
  update();
 });
 update();
}
function renderClanRoster(){
 const panel=document.getElementById('clan-panel');
 panel.classList.add('clan-browser');
 panel.innerHTML=`
  <header class="community-page-heading"><h3>Ashen Vanguard</h3></header>
  <div class="community-tabs clan-tabs" role="tablist" aria-label="Clan sections">
   <button type="button" class="btn active" id="clan-roster-tab" role="tab" aria-selected="true" aria-controls="clan-roster-view">Roster</button>
   <button type="button" class="btn" id="clan-news-tab" role="tab" aria-selected="false" aria-controls="clan-news-view" tabindex="-1">News</button>
   <button type="button" class="btn" id="clan-quests-tab" role="tab" aria-selected="false" aria-controls="clan-quests-view" tabindex="-1">Quests</button>
   <button type="button" class="btn" id="clan-settings-tab" role="tab" aria-selected="false" aria-controls="clan-settings-view" tabindex="-1">Settings<span class="request-count-badges" aria-hidden="true"><span class="request-count-badge" data-request-kind="clan" hidden></span></span></button>
  </div>
  <div id="clan-roster-view" class="community-roster-view clan-roster-view" role="tabpanel" aria-labelledby="clan-roster-tab">
   <nav class="clan-navigation" aria-label="Clan groups"></nav>
  </div>
  <div id="clan-news-view" class="community-news" role="tabpanel" aria-labelledby="clan-news-tab" tabindex="0" hidden>
   <section><h4>News</h4><ul class="community-activity"><li>${clanRoster.at(-1).battleTag} joined the clan.</li><li>${clanRoster.find(member=>member.rank==='Squad Leader').battleTag} was promoted to Squad Leader.</li></ul></section>
   <section><h4>Announcements</h4><p class="community-announcement">Check with your division leader before signing up for a clan run.</p></section>
  </div>
  <div id="clan-quests-view" class="community-news" role="tabpanel" aria-labelledby="clan-quests-tab" tabindex="0" hidden>
   <section class="clan-boss-quest">
    <h4>Summon the Cinder Warden</h4>
    <p class="community-announcement">Pool runes and materials with your clan to summon the Cinder Warden in Hell difficulty.</p>
    <ul class="clan-quest-materials"></ul>
    <p class="clan-quest-status" role="status"></p>
    <button type="button" class="btn clan-quest-spawn" disabled>Spawn clan boss</button>
   </section>
  </div>
  <div id="clan-settings-view" class="community-settings" role="tabpanel" aria-labelledby="clan-settings-tab" tabindex="0" hidden>
   <section id="clan-requests-section" aria-labelledby="clan-requests-heading" hidden><h4 id="clan-requests-heading">Join Requests</h4><ul id="clan-requests" class="friend-activity-list"></ul></section>
  </div>
  <footer class="community-roster-footer">
   <div class="community-roster-summary">
    <button type="button" class="mini-control community-visibility" aria-label="Show offline members" aria-pressed="false" title="Show all members">${rosterEyeIcon}</button>
    <p class="community-counts" role="status">${clanRoster.filter(member=>member.online).length} of ${clanRoster.length} members currently online</p>
   </div>
   <button type="button" class="btn community-back">Back</button>
  </footer>`;
 const controls=panel.querySelector('#clan-roster-view');
 renderClanBossQuest(panel.querySelector('#clan-quests-view'));
 const footer=panel.querySelector('.community-roster-footer');
 const visibility=footer.querySelector('.community-visibility');
 footer.querySelector('.community-back').addEventListener('click',()=>{
  const friends=document.getElementById('social-friends-tab');
  friends.click();
  friends.focus({preventScroll:true});
 });
 bindTabs([...panel.querySelectorAll('[role="tab"]')]);
 const listHeader=document.createElement('div');listHeader.className='clan-list-heading';
 const title=document.createElement('h4'),count=document.createElement('span');count.setAttribute('role','status');
 listHeader.append(title,count);controls.append(listHeader);
 const columns=document.createElement('div');columns.className='community-roster-columns';
 columns.innerHTML='<label class="community-member-search">Member<input type="search" id="clan-member-search" aria-label="Search clan members" placeholder="Search"></label><img class="community-mode-icon" src="img/ld128.png" alt="Game mode" title="Game mode"><span>Map</span><span class="clan-point-heading">Clan Point</span>';
 controls.append(columns);
 const list=document.createElement('ul');list.className='clan-members';list.setAttribute('aria-label','Clan members');controls.append(list);
 const empty=document.createElement('p');empty.className='clan-empty';empty.textContent='No members match your filters.';controls.append(empty);
 const structure=document.createElement('details');structure.className='clan-structure';
 structure.innerHTML='<summary>Ranks and reporting structure</summary><table><thead><tr><th scope="col">Tier</th><th scope="col">Rank</th><th scope="col">Number</th><th scope="col">Reports to</th></tr></thead><tbody>'+clanRanks.map((rank,index)=>'<tr><td>'+(index+1)+'</td><th scope="row">'+rank.rank+'</th><td>'+rank.count+'</td><td>'+rank.reportsTo+'</td></tr>').join('')+'</tbody><tfoot><tr><th colspan="2" scope="row">Total</th><td>120</td><td></td></tr></tfoot></table>';panel.querySelector('#clan-settings-view').append(structure);
 structure.querySelectorAll('tbody tr').forEach((row,index)=>{row.dataset.rank=clanRanks[index].rank;});
 const state={group:'all',query:'',online:true};
 const collapsed=new Set(clanRoster.filter(member=>member.rank==='Squad Leader').map(member=>member.id));
 const parentId=member=>member.reportsTo==='Senior Leadership'?clanRoster[0].id:member.reportsTo;
 function hiddenByParent(member){
  let parent=parentId(member);
  while(parent){
   if(collapsed.has(parent))return true;
   const manager=clanRoster.find(person=>person.id===parent);
   parent=manager?parentId(manager):null;
  }
  return false;
 }
 const groups=[{id:'leadership',name:'Leadership'},{id:'all',name:'All'},...Array.from({length:5},(_,i)=>({id:String(i+1),name:'Division '+(i+1)}))];
 const nav=controls.querySelector('.clan-navigation');
 const search=controls.querySelector('#clan-member-search');
 function update(){
  nav.querySelectorAll('button').forEach(button=>{const active=button.dataset.group===state.group;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
  const filtered=filterClanMembers(state);
  const matches=state.group!=='all'||state.query.trim()?filtered:filtered.filter(member=>!hiddenByParent(member));list.replaceChildren();
  title.textContent=groups.find(group=>group.id===state.group).name;
  count.textContent=matches.length+' shown';empty.hidden=matches.length!==0;
  matches.forEach(member=>{
   const row=document.createElement('li');row.className='clan-member';
   row.style.setProperty('--roster-rank-depth',clanRanks.findIndex(rank=>rank.rank===member.rank));
   row.dataset.rank=member.rank;
   const name=document.createElement('span');name.className='clan-member-name';name.textContent=member.battleTag;
   if(state.group==='all'&&clanRoster.some(person=>parentId(person)===member.id)){
    row.classList.add('clan-collapsible');row.tabIndex=0;row.setAttribute('role','button');
    row.setAttribute('aria-expanded',String(!collapsed.has(member.id)));
    function toggleBranch(){
     if(collapsed.has(member.id))collapsed.delete(member.id);else collapsed.add(member.id);
     const scroll=list.scrollTop;update();list.scrollTop=scroll;
     list.querySelector('[data-member-id="'+member.id+'"]').focus({preventScroll:true});
    }
    row.addEventListener('click',toggleBranch);
    row.addEventListener('keydown',event=>{
     if(event.target!==row)return;
     if(event.key==='Enter'||event.key===' '){event.preventDefault();toggleBranch();}
    });
   }
   row.dataset.memberId=member.id;
   if(member.online){
    const character=document.createElement('span');character.className='clan-member-character';character.textContent=' / Lv. '+member.level+' '+member.characterClass;name.append(character);
   }
   const status=createRosterPortrait(member);
   const rank=document.createElement('span');rank.className='clan-member-rank';rank.textContent=member.rank+(member.division?' - Division '+member.division+(member.squad?' / Squad '+member.squad:''):'');
   const points=document.createElement('span');
   points.className='clan-point-value';
   points.textContent=member.clanPoints.toLocaleString('en-US');
   row.append(name,...createRosterLocation(member),points,status,rank);list.append(row);
  });
 }
 groups.forEach(group=>{
  const button=document.createElement('button');button.type='button';button.dataset.group=group.id;
  button.innerHTML=group.name+' <span>'+filterClanMembers({group:group.id}).length+'</span>';
  button.addEventListener('click',()=>{state.group=group.id;update();list.scrollTop=0;});nav.append(button);
 });
 search.addEventListener('input',()=>{state.query=search.value;update();list.scrollTop=0;});
 visibility.addEventListener('click',()=>{
  state.online=!state.online;
  visibility.setAttribute('aria-pressed',String(!state.online));
  visibility.title=state.online?'Show all members':'Hide offline members';
  update();list.scrollTop=0;
 });
 panel.addEventListener('clan-roster-updated',()=>{
  nav.querySelectorAll('button').forEach(button=>{
   button.querySelector('span').textContent=String(filterClanMembers({group:button.dataset.group}).length);
  });
  structure.querySelectorAll('tbody tr').forEach(row=>{
   row.cells[2].textContent=String(clanRoster.filter(member=>member.rank===row.dataset.rank).length);
  });
  structure.querySelector('tfoot td').textContent=String(clanRoster.length);
  footer.querySelector('.community-counts').textContent=`${clanRoster.filter(member=>member.online).length} of ${clanRoster.length} members currently online`;
  update();
 });
 update();
}
renderClanRoster();

document.querySelectorAll('.friend-group-title').forEach(button=>button.addEventListener('click',()=>{
 const open=button.getAttribute('aria-expanded')!=='true';button.setAttribute('aria-expanded',String(open));
 button.nextElementSibling.hidden=!open;button.querySelector('.triangle').textContent=open?'▾':'▸';
}));

// Friend actions are local UI prototype behaviors; no Battle.net requests are sent.
const friendActivityLists={
 'recent':{entries:recentlyPlayedPlayers,empty:'No recently played players.'},
 'blocked':{entries:blockedSocialPlayers,empty:'No blocked players.',action:'Unblock'}
};
function renderFriendActivity(kind){
 const panel=document.getElementById(`friend-${kind}`);
 const {entries,empty,action}=friendActivityLists[kind];
 if(!entries.size){
  const message=document.createElement('p');message.className='social-empty';message.textContent=empty;
  panel.replaceChildren(message);
  return;
 }
 const list=document.createElement('ul');list.className='friend-activity-list';
 for(const [key,player] of kind==='recent'?[...entries].reverse():entries){
  const row=document.createElement('li');
  const identity=document.createElement('div');
  const name=document.createElement('strong');name.textContent=player.character;
  const detail=document.createElement('small');detail.textContent=player.game||player.battletag;
  identity.append(name,detail);row.append(identity);
  if(kind==='recent'){
   const presence=document.createElement('span');presence.className='online recent-player-presence';
   presence.dataset.online=String(player.online);
   presence.setAttribute('role','img');
   presence.setAttribute('aria-label',player.online?'Online':'Offline');
   row.append(presence);
  }
  if(action){
   const button=document.createElement('button');button.type='button';button.className='btn';button.textContent=action;
   button.setAttribute('aria-label',`${action} ${player.character}`);
   button.addEventListener('click',()=>{
    entries.delete(key);renderFriendActivity(kind);
    panel.querySelector('button')?.focus();
    if(!entries.size)document.getElementById(panel.getAttribute('aria-labelledby')).focus();
    if(kind==='blocked'){
     applyChatChannel();
     if(gameFilterBlockedHosts.checked)render();
    }
   });
   row.append(button);
  }
  list.append(row);
 }
 panel.replaceChildren(list);
}
function addFriendActivity(kind,player){
 const key=player.battletag.toLowerCase();
 friendActivityLists[kind].entries.set(key,player);
 renderFriendActivity(kind);
 if(kind==='blocked'){
  applyChatChannel();
  if(gameFilterBlockedHosts.checked)render();
 }
}
function recordRecentlyPlayed(game){
 if(characterMode!=='online')return;
 for(const [character] of mockLobbyPlayers.slice(0,Math.max(0,(game.players??1)-1))){
  recentlyPlayedPlayers.delete(character);
  recentlyPlayedPlayers.set(character,{character,game:game.name,online:true});
 }
 renderFriendActivity('recent');
}
const friendRequestsSection=document.querySelector('.friend-requests');
const friendRequestsList=document.getElementById('friend-requests');
const sampleFriendRequestSenders=[
 {character:'EmberWatch',battletag:'EmberWatch#1946'},
 {character:'RuneKeeper',battletag:'RuneKeeper#2840'},
 {character:'DuskWarden',battletag:'DuskWarden#1365'}
];
const incomingFriendRequests=[];
const sampleClanApplicants=['Ashforge#3182','SilverPike#2716'];
const incomingClanRequests=[];
let socialRequestSimulationStarted=false;
function scheduleSocialRequestSimulation(){
 if(socialRequestSimulationStarted)return;
 socialRequestSimulationStarted=true;
 sampleFriendRequestSenders.forEach((player,index)=>setTimeout(()=>{
  incomingFriendRequests.push({...player});
  renderFriendRequests();
 },10000*(2*index+1)));
 sampleClanApplicants.forEach((battleTag,index)=>setTimeout(()=>{
  incomingClanRequests.push({battleTag});
  renderClanRequests();
 },10000*(2*index+2)));
}
function updateRequestBadges(kind,count){
 for(const badge of document.querySelectorAll(`[data-request-kind="${kind}"]`)){
  badge.hidden=!count;
  badge.textContent=String(count);
  const tab=badge.closest('button');
  const counts=[...tab.querySelectorAll('[data-request-kind]:not([hidden])')].map(item=>{
   const number=Number(item.textContent);
   return `${number} pending ${item.dataset.requestKind} ${number===1?'request':'requests'}`;
  });
  if(counts.length)tab.setAttribute('aria-label',[tab.firstChild.textContent.trim(),...counts].join(', '));
  else tab.removeAttribute('aria-label');
 }
}
function acceptClanRequest(request){
 if(clanRoster.some(member=>member.battleTag.toLowerCase()===request.battleTag.toLowerCase()))return;
 const squadLeader=clanRoster.find(member=>member.rank==='Squad Leader');
 clanRoster.push({
  id:Math.max(...clanRoster.map(member=>member.id))+1,
  name:request.battleTag.split('#')[0],battleTag:request.battleTag,rank:'Clan Member',
  reportsTo:squadLeader.id,division:squadLeader.division,squad:squadLeader.squad,
  online:false,map:'—',clanPoints:0
 });
 document.getElementById('clan-panel').dispatchEvent(new Event('clan-roster-updated'));
}
function renderClanRequests(){
 const pending=incomingClanRequests.filter(request=>!request.resolved);
 const section=document.getElementById('clan-requests-section');
 section.hidden=!pending.length;
 updateRequestBadges('clan',pending.length);
 const list=document.getElementById('clan-requests');
 list.replaceChildren(...pending.map(request=>{
  const row=document.createElement('li');
  const name=document.createElement('span');name.textContent=request.battleTag;
  const actions=document.createElement('div');actions.className='clan-request-actions';
  for(const action of ['Accept','Deny']){
   const button=document.createElement('button');button.type='button';button.className='btn';button.textContent=action;
   button.setAttribute('aria-label',`${action} clan request from ${request.battleTag}`);
   button.addEventListener('click',()=>{
    if(!request.resolved){
     request.resolved=true;
     if(action==='Accept')acceptClanRequest(request);
    }
    renderClanRequests();
    (list.querySelector('button')||document.getElementById('clan-settings-tab')).focus();
   });
   actions.append(button);
  }
  row.append(name,actions);
  return row;
 }));
}
function acceptFriendRequest(player){
 const existing=[...document.querySelectorAll('#friend-list .friend-name[data-battletag]')];
 if(existing.some(friend=>friend.dataset.battletag.toLowerCase()===player.battletag.toLowerCase()))return;
 const row=document.createElement('div');row.className='friend';
 const avatar=document.createElement('span');avatar.className='avatar';avatar.textContent='♟';avatar.setAttribute('aria-hidden','true');
 const info=document.createElement('div');
 const name=document.createElement('div');name.className='friend-name';name.dataset.battletag=player.battletag;name.textContent=player.character;
 const detail=document.createElement('small');detail.textContent=player.battletag;
 info.append(name,detail);row.append(avatar,info);
 document.querySelector('#friend-list .friend-group:last-child .friend-items').append(row);
 updateFriendGroups();
 if(friendsOnly)render();
}
function renderFriendRequests(){
 const pending=incomingFriendRequests.filter(player=>!player.accepted);
 document.getElementById('friend-requests-count').textContent=String(pending.length);
 updateRequestBadges('friend',pending.length);
 friendRequestsSection.hidden=!pending.length;
 if(!pending.length){friendRequestsList.replaceChildren();return;}
 const list=document.createElement('ul');list.className='friend-activity-list';
 for(const player of pending){
  const row=document.createElement('li');
  const identity=document.createElement('div');
  const name=document.createElement('strong');name.textContent=player.character;
  const detail=document.createElement('small');detail.textContent=player.battletag;
  const button=document.createElement('button');button.type='button';button.className='btn';button.textContent='Accept';
  button.setAttribute('aria-label',`Accept friend request from ${player.character}`);
  button.addEventListener('click',()=>{
   if(!player.accepted){
    player.accepted=true;
    acceptFriendRequest(player);
   }
   renderFriendRequests();
   (friendRequestsList.querySelector('button')||document.getElementById('friend-view-list')).focus();
  });
  identity.append(name,detail);row.append(identity,button);list.append(row);
 }
 friendRequestsList.replaceChildren(list);
}
renderFriendActivity('recent');
renderFriendActivity('blocked');
const addFriendDialog=document.getElementById('add-friend-dialog');
const addFriendRecipient=document.getElementById('add-friend-recipient');
function openAddFriendDialog(recipient=''){
 addFriendRecipient.value=recipient;
 addFriendRecipient.setCustomValidity('');
 addFriendDialog.showModal();
 addFriendRecipient.focus();
}
document.getElementById('add-friend-open').addEventListener('click',()=>openAddFriendDialog());
document.getElementById('add-friend-cancel').addEventListener('click',()=>addFriendDialog.close());
addFriendRecipient.addEventListener('input',()=>addFriendRecipient.setCustomValidity(''));
document.getElementById('add-friend-form').addEventListener('submit',event=>{
 event.preventDefault();
 const recipient=addFriendRecipient.value.trim();
 if(!/^[^\s#@]+#\d+$|^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)){
  addFriendRecipient.setCustomValidity('Enter a BattleTag or email address.');
  addFriendRecipient.reportValidity();
  return;
 }
 addFriendDialog.close();
 alert(`Add Friend — ${recipient}\nPrototype action only.`);
});
const friendMenu=document.getElementById('friend-context');let activeFriend=null;
function closeFriendMenu(){friendMenu.classList.remove('open');activeFriend=null;}
function friendName(el){return el.querySelector('.friend-name')?.childNodes[0]?.textContent.trim()||'Friend';}
function updateFriendGroups(){document.querySelectorAll('.friend-group').forEach(group=>{const title=group.querySelector('.friend-group-title');const count=group.querySelectorAll('.friend').length;title.innerHTML=title.innerHTML.replace(/- \d+\/\d+/, '- '+count+'/15');});}
document.getElementById('friends-panel').addEventListener('contextmenu',e=>{
 const row=e.target.closest('.friend');if(!row)return;e.preventDefault();closePlayerMenu();activeFriend=row;
 const name=friendName(row);document.getElementById('friend-context-name').textContent=row.querySelector('.friend-name')?.dataset.battletag||name;
 const favorite=row.closest('.friend-group')===document.querySelector('.friend-group');
 const favButton=friendMenu.querySelector('[data-friend-action="Add to Favorites"]');favButton.textContent=favorite?'Remove from Favorites':'Add to Favorites';
 friendMenu.classList.add('open');const r=friendMenu.getBoundingClientRect();friendMenu.style.left=Math.max(4,Math.min(e.clientX,innerWidth-r.width-4))+'px';friendMenu.style.top=Math.max(4,Math.min(e.clientY,innerHeight-r.height-4))+'px';
});
friendMenu.addEventListener('click',e=>{
 const btn=e.target.closest('[data-friend-action]');if(!btn||!activeFriend)return;
 const action=btn.dataset.friendAction;const name=friendName(activeFriend);const row=activeFriend;
 if(action==='Whisper'){beginWhisper(row.querySelector('.friend-name')?.dataset.battletag||name,name);}
 else if(action==='Block Player'){
  addFriendActivity('blocked',{character:name,battletag:row.querySelector('.friend-name')?.dataset.battletag||name});
 }
 else if(action==='Add to Favorites'){
  const groups=document.querySelectorAll('.friend-group');const isFav=row.closest('.friend-group')===groups[0];const target=groups[isFav?1:0].querySelector('.friend-items');target.appendChild(row);
  const star=row.querySelector('.favorite-star');if(isFav){star?.remove();}else if(!star){const span=document.createElement('span');span.className='favorite-star';span.textContent=' ★';row.querySelector('.friend-name').appendChild(span);}
  updateFriendGroups();
 }else if(action==='Set Note'){
  const existing=row.querySelector('.friend-note');const note=prompt('Note for '+name+':',existing?.textContent||'');if(note!==null){if(note.trim()){const el=existing||document.createElement('small');el.className='friend-note';el.textContent=note.trim();if(!existing)row.querySelector('div:not(.friend-name)').appendChild(el);}else existing?.remove();}
 }else if(action==='Remove Friend'){
  if(confirm('Remove '+name+' from friends?')){row.remove();updateFriendGroups();if(friendsOnly)render();}
 }else{alert(action+' — '+name+'\nPrototype action only.');}
 closeFriendMenu();
});
document.addEventListener('click',e=>{if(!friendMenu.contains(e.target))closeFriendMenu();});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeFriendMenu();});
window.addEventListener('scroll',closeFriendMenu,true);

// Restore the game-name focus whenever this lobby page is opened.
window.addEventListener('load', () => { const field = document.getElementById('game-name'); if (field) field.focus({preventScroll:true}); });

const lobbyCredits=document.getElementById('lobby-credits');
function renderReadmeCredits(readme){
 const section=readme.split(/^#{1,2}\s+/m).find(part=>part.split(/\r?\n/,1)[0].trim()==='Put this in Credit button');
 const bullets=section?.match(/^-[ \t]*(?![- \t])\S.*$/gm);
 if(!bullets?.length)return;
 const items=bullets.map(line=>{
  const item=document.createElement('li');
  line.replace(/^-[ \t]*/,'').split(/\*\*([^*]+)\*\*/).forEach((part,index)=>{
   if(index%2===0){item.append(part);return;}
   const bold=document.createElement('strong');
   bold.textContent=part;
   item.append(bold);
  });
  return item;
 });
 document.getElementById('lobby-credits-list').replaceChildren(...items);
}
lobbyCredits.addEventListener('close',focusLobbySettings);
document.querySelectorAll('[data-main-menu]').forEach(button => {
 button.addEventListener('click',()=>{
  if(button.dataset.mainMenu!=='Credits'){
   alert(button.dataset.mainMenu+' — This is a UI/UX prototype.');
   return;
  }
  document.getElementById('main-menu-panel').hidePopover();
  lobbyCredits.showModal();
  // File previews use the embedded copy because browsers restrict local fetches.
  if(location.protocol==='file:')return;
  fetch('README.md').then(response=>response.ok?response.text():'').then(renderReadmeCredits).catch(()=>{});
 });
});

// v1.44: In-memory item market concept; purchases happen at the seller's stash.
(() => {
 const wallet = {Ist:6, Mal:4, Vex:2, Ohm:2, Sur:1, Ber:2, Jah:4};
 const shopArtwork = {width:1101, height:1435, x:79, y:211, cell:93.5, rows:10};
 const inventoryArtwork = {width:1106, height:1435, x:85, y:858, cell:93.5, rows:4};
 const catalog = {};
 // Item IDs match the feature used in Trade rooms and the seller's stock.
 const itemData = [
  ['shako','Harlequin Crest','Harlequin Crest Shako','Harlequin Crest Shako',2,2,'SHAKO','141 Defense ? +2 All Skills ? 50% MF','Ist',2],
  ['tal','Tal Rasha?s Guardianship',"Tal Rasha's Guardianship Lacquered Plate","Tal Rasha's Guardianship Lacquered Plate",2,3,'TAL ARMOR','941 Defense ? 88% MF','Vex',1,'set'],
  ['trang','Trang-Oul?s Claws',"Trang-Oul's Claws Heavy Bracers",'base-gloves-1',2,2,'TRANG GLOVES','20% FCR ? 30% Cold Resist','Mal',1,'set'],
  ['magefist','Magefist','Magefist Light Gauntlets','base-gloves-2',2,2,'MAGEFIST','+1 Fire Skills ? 20% FCR','Mal',1],
  ['chance','Chance Guards','Chance Guards Chain Gloves','Chance Guards Chain Gloves',2,2,'40MF CHANCES','40% MF ? 200% Extra Gold','Ist',1],
  ['skullder','Skullder?s Ire',"Skullder's Ire Russet Armor",'base-armor-2',2,3,'SKULLDERS','732 Defense ? +1 All Skills','Ist',1],
  ['gface','Guillaume?s Face',"Guillaume's Face Winged Helm",'base-helm-2',2,2,'GFACE','35% Crushing Blow ? 15% Deadly Strike','Mal',1,'set'],
  ['frostburn','Frostburn','Frostburn Gauntlets','Frostburn Gauntlets',2,2,'FROSTBURN','49 Defense ? +40% Maximum Mana','Mal',1],
  ['diadem','Shadow Brow','2-20warlock','base-helm',2,2,'2/20 LOCK DIADEM','+2 Warlock Skills ? 20% FCR ? 2 Sockets','Jah',3,'rare'],
  ['arach','Arachnid Mesh','Arachnid Mesh Spiderweb Sash','Arachnid Mesh Spiderweb Sash',2,1,'120ED ARACH','120% ED ? +1 All Skills ? 20% FCR','Ohm',1],
  ['fathom','Death?s Fathom',"Death's Fathom Dimensional Shard",'base-orb',1,3,'30 COLD FATHOM','Ethereal ? +30% Cold Skill Damage ? 1 Socket','Jah',2],
  ['enigma','Enigma','enigma','base-armor',2,3,'MP ENIGMA','Mage Plate ? 1,036 Defense ? +1 Teleport','Jah',2,'runeword'],
  ['maras','Mara?s Kaleidoscope',"Mara's Kaleidoscope Amulet",'amulet',1,1,'30 RES MARAS','+2 All Skills ? +30 All Resistances','Ohm',1],
  ['opal','Opalvein','Opalvein Ring','base-ring',1,1,'OPALVEIN','10% FCR · +5% Magic Skill Damage · +8 All Resistances','Jah',18],
  ['crafted','Crafted Bramble Mitts','res-mf-gloves','base-gloves-1',2,2,'RES MF GLOVES','30% Lightning and Fire Resist ? 25% MF','Ist',2,'crafted'],
  ['spirit','Spirit','spirit','base-shield',2,3,'35FCR SPIRIT','Monarch ? 35% FCR ? +2 All Skills','Ist',1,'runeword'],
  ['void','Void','Void','base-kris',1,3,'VOID KRIS','Kris · 40% FCR · +3 Bind Demon','Jah',15,'runeword'],
  ['trav','War Traveler','War Traveler Battle Boots','base-boot',2,2,'50MF WAR TRAV','50% MF ? 139 Defense','Jah',1],
  ['wraith','Wraithstep','Wraithstep Mirrored Boots','base-boot',2,2,'DEMON WRAITHSTEP','+1 Demon Skills ? 30% Faster Run/Walk','Ist',1],
  ['viper','Skin of the Vipermagi','Skin of the Vipermagi Serpentskin Armor','Skin of the Vipermagi Serpentskin Armor',2,3,'35 RES VIPER','30% FCR ? +35 All Resistances','Ist',2],
  ['talons','Cunning Greater Talons of Quickness','Cunning Greater Talons of Quickness','base-claws',1,3,'3LS 40IAS TALONS','+3 Traps · +3 Lightning Sentry · 40% IAS','Jah',15,'magic'],
  ['dweb','Death’s Web',"Death's Web Unearthed Wand",'base-wand',1,2,'2/50 DWEB','+2 Poison and Bone Skills · −50% Enemy Poison Resistance','Jah',10],
  ['eternity','Eternity','eternity','base-maul',2,3,'ETH ETERNITY','Ethereal Thunder Maul · 390% ED · 30% IAS','Jah',5,'runeword'],
  ['grief','Grief','grief','base-sword',2,3,'40/400 GRIEF','Phase Blade · +400 Damage · 40% IAS','Jah',8,'runeword'],
  ['hoto','Heart of the Oak','Heart of the Oak','base-flail',2,3,'40 RES HOTO','Flail · +40 All Resistances · 40% FCR','Jah',2,'runeword'],
  ['windforce','Windforce','Windforce Hydra Bow','base-bow',2,4,'8ML WINDFORCE','Hydra Bow · 8% Mana Stolen per Hit','Ohm',1],
  ['veil','Veil of Steel','Veil of Steel Spired Helm','base-helm-2',2,2,'VEIL OF STEEL','+2 All Skills · +50 All Resistances · 25% Physical Damage Reduction','Jah',6],
  ['soj','The Stone of Jordan','The Stone of Jordan Ring','base-ring',1,1,'SOJ','+1 All Skills · +20 Mana · +25% Maximum Mana','Jah',1],
  ['fortitude','Fortitude','fortitude','base-armor',2,3,'30 RES FORT','Archon Plate · 1,587 Defense · +300% Enhanced Damage · +30 All Resistances','Jah',1,'runeword'],
  ['loh','Laying of Hands','Laying of Hands Bramble Mitts','loh',2,2,'LOH','20% IAS · +350% Damage to Demons · +50% Fire Resist','Mal',1,'set']
 ];
 for(const [id,name,tooltip,icon,w,h,roomLabel,stats,rune,price,itemType='unique'] of itemData){
  catalog[id]={id,name,tooltip:'items/'+tooltip+'.png',icon:'items/base/'+icon+'.png',w,h,roomLabel,stats,rune,price,itemType};
 }
 catalog.arrows={name:'Arrows',icon:'items/base/arrows.png',w:1,h:3};
 // Each value is [text rows, source width, source height].
 const tooltipSizes={
  shako:[12,703,433],tal:[13,697,477],trang:[11,543,401],magefist:[12,396,432],chance:[12,690,419],skullder:[11,693,398],gface:[11,511,399],frostburn:[11,486,396],
  diadem:[19,871,690],arach:[13,483,462],fathom:[16,856,566],enigma:[17,719,652],maras:[6,348,226],opal:[9,447,327],crafted:[13,690,456],spirit:[19,485,736],
  void:[19,703,729],trav:[14,705,501],wraith:[12,583,425],viper:[11,460,390],talons:[11,621,387],dweb:[13,569,455],eternity:[22,726,827],grief:[19,757,718],
  hoto:[22,637,817],windforce:[15,704,533],veil:[15,673,528],soj:[7,469,258],fortitude:[20,709,703],loh:[11,598,386],
  oculus:[16,809,649]
 };
 const baselineTooltipRows=tooltipSizes.maras[0];
 const tooltipScalePerExtraLine=0;
 function setItemTooltip(image,item){
  const [rows,width,height]=tooltipSizes[item.id]??tooltipSizes.maras;
  const panel=image.closest('.shop-inspection,#inspect-tooltip,#camp-inventory-tooltip,#market-item-preview');
  const scale=1+(rows-baselineTooltipRows)*tooltipScalePerExtraLine;
  panel.style.setProperty('--tooltip-width',width*scale+'px');
  panel.style.setProperty('--tooltip-aspect',width/height);
  image.src='img/'+item.tooltip;
  image.alt=item.name+' statistics';
 }
 const inspectBuilds = {
  Necromancer:{weapon:'dweb',offhand:'spirit',helm:'shako',armor:'enigma',gloves:'trang',belt:'arach',amulet:'maras',boots:'trav'},
  Paladin:{weapon:'hoto',offhand:'spirit',helm:'shako',armor:'enigma',gloves:'magefist',belt:'arach',amulet:'maras',ring:'opal',secondRing:'opal',boots:'trav'},
  Sorceress:{weapon:'fathom',offhand:'spirit',helm:'shako',armor:'tal',gloves:'magefist',belt:'arach',amulet:'maras',boots:'trav'},
  Amazon:{weapon:'windforce',offhand:'arrows',helm:'veil',armor:'fortitude',gloves:'loh',belt:'arach',amulet:'maras',boots:'trav'},
  Druid:{weapon:'eternity',helm:'veil',armor:'enigma',gloves:'crafted',belt:'arach',amulet:'maras',boots:'trav'},
  Assassin:{weapon:'talons',offhand:'spirit',helm:'shako',armor:'enigma',gloves:'crafted',belt:'arach',amulet:'maras',boots:'trav'},
  Barbarian:{weapon:'grief',offhand:'grief',helm:'veil',armor:'skullder',gloves:'chance',belt:'arach',amulet:'maras',ring:'opal',secondRing:'opal',boots:'trav'},
  Warlock:{weapon:'void',offhand:'spirit',helm:'diadem',armor:'enigma',gloves:'frostburn',belt:'arach',amulet:'maras',ring:'opal',secondRing:'opal',boots:'wraith'}
 };
 // Equipment wells in the 1106 × 850 visible portion of the inventory image.
 const inspectSlots = {
  weapon:[101,226,187,370],offhand:[819,226,187,370],helm:[459,179,185,182],
  armor:[459,410,185,278],amulet:[685,338,92,92],gloves:[101,640,187,184],
  belt:[459,734,185,92],ring:[328,734,91,92],secondRing:[685,734,92,92],boots:[819,640,187,184]
 };
 const inspectDialog=document.getElementById('player-inspect');
 const inspectHome=inspectDialog.parentElement;
 inspectDialog.addEventListener('click',event=>{
  if(event.target===inspectDialog)inspectDialog.close();
 });
 inspectDialog.addEventListener('close',()=>{
  if(!inspectDialog.open&&inspectDialog.classList.contains('docked-inspect')){
   inspectHome.append(inspectDialog);
   inspectDialog.classList.remove('docked-inspect');
  }
 });
 const inspectTooltip=document.getElementById('inspect-tooltip');
 function bindEquipmentTooltip(button,item,tooltip,canPreview=()=>true){
  const preview=()=>{
   if(!canPreview())return;
   tooltip.hidden=!item.tooltip;
   if(!tooltip.hidden)setItemTooltip(tooltip.querySelector('img'),item);
  };
  button.addEventListener('pointerenter',preview);
  button.addEventListener('pointerleave',()=>{tooltip.hidden=true;});
  button.addEventListener('focus',preview);
  button.addEventListener('blur',()=>{tooltip.hidden=true;});
  button.addEventListener('click',preview);
 }
 function gearForClass(cls){return {ring:'soj',secondRing:'soj',...inspectBuilds[cls]};}

 function renderCharacterEquipment(equipment,gear,panelHeight,bindItem){
  equipment.replaceChildren();
  for(const [slot,id] of Object.entries(gear)){
   const item=catalog[id];
   const [x,y,w,h]=inspectSlots[slot];
   const button=document.createElement('button');
   button.type='button';
   button.className='inspect-item';
   button.setAttribute('aria-label',(slot==='secondRing'?'Second ring':slot)+': '+item.name);
   if(!item.tooltip)button.title=item.name;
   button.style.cssText=`left:${x/1106*100}%;top:${y/panelHeight*100}%;width:${w/1106*100}%;height:${h/panelHeight*100}%`;
   const icon=document.createElement('img');
   icon.src='img/'+item.icon;
   icon.alt='';
   icon.style.width=w>=185&&item.w===1?'50%':'100%';
   button.append(icon);
   bindItem(button,item);
   equipment.append(button);
  }
 }
 showPlayerInspection=({character:[name,level,cls],gear=gearForClass(cls)})=>{
  document.getElementById('inspect-title').textContent=name;
  document.getElementById('inspect-build').textContent='Level '+level+' '+cls;
  inspectTooltip.hidden=true;
  renderCharacterEquipment(document.getElementById('inspect-equipment'),gear,850,(button,item)=>bindEquipmentTooltip(button,item,inspectTooltip));
  const inGame=document.getElementById('market-shop').open;
  const host=inGame?document.querySelector('.shop-game-stage'):inspectHome;
  if(inspectDialog.parentElement!==host){
   if(inspectDialog.open)inspectDialog.close();
   host.append(inspectDialog);
  }
  inspectDialog.classList.toggle('docked-inspect',inGame);
  if(!inspectDialog.open){if(inGame)inspectDialog.show();else inspectDialog.showModal();}
 };
 const sellerData = [
  ['AshenWolf','Druid',[['enigma','arach','hoto'],['gface']]],
  ['FrostVale','Sorceress',[['fathom','tal','soj'],['viper']]],
  ['BoneMancer','Necromancer',[['trang','dweb'],['maras']]],
  ['EmberFox','Assassin',[['magefist','talons'],['spirit']]],
  ['LuckyHork','Barbarian',[['trav','chance','shako','eternity'],['skullder','veil']]],
  ['DuskRaven','Amazon',[['crafted','windforce','fortitude','loh']]],
  ['IronThorn','Paladin',[['frostburn','grief']]],
  ['ColdSnap','Warlock',[['diadem','void','opal'],['wraith']]]
 ];
 const shopCount = 5;
 const shopDefinitions = sellerData.map(([seller,sellerClass,shops],index)=>({
  seller,proceeds:Array.from({length:shopCount},()=>({gold:0,runes:{}})),
  shops:Array.from({length:shopCount},(_,slot)=>(shops[slot]||[]).map(id=>({
   ...catalog[id],seller,sellerClass,server:['America','Europe','Asia'][index%3]
  })))
 }));
 const offers = shopDefinitions.flatMap(seller=>seller.shops.flat());
 function assignTradeListings(entries){
  const ladderTrades=entries.filter(game=>game.characterGameMode==='sc-ld'&&game.difficulty==='Hell'&&game.activity==='Trading');
  const template=ladderTrades[0];
  if(template){
   for(let index=ladderTrades.length;index<offers.length;index++){
    const elapsedSeconds=25+(index*173)%2400;
    const game={...template,players:1,hostBattletag:undefined,elapsedSeconds,demoShortTime:elapsedSeconds<60};
    entries.push(game);
    ladderTrades.push(game);
   }
   const otherGames=entries.filter(game=>game.characterGameMode==='sc-ld'&&game.difficulty==='Hell'&&game.activity!=='Trading');
   otherGames.sort((a,b)=>a.ladderListOrder-b.ladderListOrder);
   otherGames.forEach((game,index)=>{game.ladderListOrder=index+1;});
   ladderTrades.forEach((game,index)=>{game.ladderListOrder=(index+1)*(otherGames.length+1)/(ladderTrades.length+1);});
  }
  const tradeGroups=new Map();
  for(const game of entries){
   if(game.activity!=='Trading'||/-(lod|classic)$/.test(game.characterGameMode))continue;
   const key=game.characterGameMode+'|'+game.difficulty;
   const index=tradeGroups.get(key)||0;
   tradeGroups.set(key,index+1);
   const item=offers[index%offers.length];
   const round=Math.floor(index/offers.length);
   game.name=tradeRoomName(item)+(game.difficulty==='Hell'?'':game.difficulty==='Normal'?' N':' NM')+(round?' #'+(round+1):'');
   game.description=item.name+' · '+item.stats;
   game.shopItem=item.id;
   game.shopListing=item;
  }
 }
 function tradeRoomName(item){return item.roomLabel+' 4 '+item.price+' '+item.rune.toUpperCase();}
 assignTradeListings(games);
 configureRealmTradeListings=assignTradeListings;
 function personalStorage(seller){
  return {
   seller,
   shops:Array.from({length:shopCount},()=>[]),
   proceeds:Array.from({length:shopCount},()=>({gold:0,runes:{}}))
  };
 }
 const personalStash=personalStorage('Stash');
 const stashTabNames=['Personal','Shared','Gems','Materials','Runes'];
 const sharedStashTabIndex=stashTabNames.indexOf('Shared');
 const sharedStashPages=Array.from({length:5},()=>[]);
 const personalShop=personalStorage('My Shop');
 const personalPrices=new WeakMap();
 const personalListings=new Map();
 const listingDuration=24*60*60*1000;
 const simulatedPurchaseDelay=10*1000;
 let listingTimer;
 let simulatedPurchaseTimer;
 const panel = document.getElementById('market-panel');
 const search = document.getElementById('market-search');
 const marketSort = document.getElementById('market-sort');
 const demoRuneValues = {
  El:.001,Eld:.002,Tir:.003,Nef:.004,Eth:.005,Ith:.006,Tal:.008,Ral:.01,Ort:.012,Thul:.015,Amn:.025,
  Sol:.04,Shael:.06,Dol:.08,Hel:.1,Io:.14,Lum:.2,Ko:.25,Fal:.33,Lem:.45,Pul:.6,Um:.8,
  Mal:1,Ist:2,Gul:3,Vex:6,Ohm:12,Lo:18,Sur:24,Ber:48,Jah:54,Cham:60,Zod:72
 };
 const gemCurrencies=['Amethyst','Diamond','Emerald','Ruby','Sapphire','Topaz','Skull']
  .flatMap(gem=>['Chipped','Flawed','','Flawless','Perfect'].map(grade=>grade?grade+' '+gem:gem));
 const materialCurrencies=[
  'Key','Key of Terror','Key of Hate','Key of Destruction',
  "Diablo's Horn","Baal's Eye","Mephisto's Brain",'Standard of Heroes',
  'Twisted Essence of Suffering','Charged Essence of Hatred','Burning Essence of Terror','Festering Essence of Destruction',
  'Token of Absolution','Scroll of Identify','Scroll of Town Portal',
  ...['Western','Eastern','Southern','Deep','Northern'].map(region=>region+' Worldstone Shard'),
  "Talic's Anguish","Korlic's Pain","Madawc's Ire","Bul-Kathos' Nightmare","Worusk's End"
 ];
 const shopPaymentRunes=['Mal','Ist','Vex','Ohm','Sur','Ber','Jah'];
 const goldPerMal=30_000_000;
 let goldBalance=90_000_000;
 const budgetItemsWithFivePrices=new Set(['magefist','frostburn','loh']);
 function paymentValue({rune,price}){
  if(rune==='Gold')return price/goldPerMal;
  return Object.hasOwn(demoRuneValues,rune)?price*demoRuneValues[rune]:null;
 }
 function compareListingPrices(a,b){
  const aValue=paymentValue(a),bValue=paymentValue(b);
  if(aValue===null&&bValue===null)return a.rune.localeCompare(b.rune)||a.price-b.price;
  if(aValue===null)return 1;
  if(bValue===null)return -1;
  return aValue-bValue;
 }
 function paymentOptions(item){
  const primary={rune:item.rune,price:item.price};
  if(item.mine)return [primary];
  const value=paymentValue(item);
  if(value===null||value>demoRuneValues.Ohm)return [primary];
  const acceptsGold=budgetItemsWithFivePrices.has(item.id);
  const alternatives=shopPaymentRunes
   .filter(rune=>rune!==item.rune)
   .map(rune=>({rune,price:Math.ceil(value/demoRuneValues[rune]),rate:demoRuneValues[rune]}))
   .sort((a,b)=>a.price*a.rate-b.price*b.rate||a.price-b.price);
  const options=[primary,...alternatives.slice(0,acceptsGold?3:1)];
  if(acceptsGold)options.push({rune:'Gold',price:value*goldPerMal});
  return options;
 }
 const paymentQuantity=({rune,price})=>{
  if(rune!=='Gold')return String(price);
  return price%1_000_000===0?price/1_000_000+'M':price.toLocaleString();
 };
 const currencyDisplayName=currency=>Object.hasOwn(demoRuneValues,currency)?currency.toUpperCase():currency;
 const runeIconPath=rune=>'img/items/runes/'+rune.toLowerCase()+'_rune.png';
 const paymentLabel=payment=>paymentQuantity(payment)+' '+currencyDisplayName(payment.rune);
 const paymentBalance=({rune})=>rune==='Gold'?goldBalance:wallet[rune];
 let marketSortKey = '';
 const dialog = document.getElementById('market-shop');
 const buy = document.getElementById('market-buy');
 const shopPayments = document.getElementById('market-offer');
 let selectedPayment=null;
 const status = document.getElementById('market-status');
 const owned = [
  {...catalog.trav},
  {id:'oculus',name:'The Oculus',stats:'+3 Sorceress Skills · 30% Faster Cast Rate · 50% Magic Find',
   icon:'items/base/base-orb.png',w:1,h:3,tooltip:'items/The Oculus.png'}
 ];
 const campChests = document.getElementById('camp-shop-chests');
 const inGameShareBuild = document.getElementById('in-game-share-build');
 let campBuild=null;
 inGameShareBuild.addEventListener('click',()=>{if(campBuild)draftBuildShare(campBuild);});
 const tradeView = document.getElementById('shop-trade-view');
 const campInventory=document.getElementById('camp-inventory');
 const inventoryPanel=tradeView.querySelector('.shop-inventory-panel');
 const campInventoryTooltip=document.getElementById('camp-inventory-tooltip');
 const shopImage = document.getElementById('shop-stock-image');
 const personalShopToggle=document.getElementById('personal-shop-toggle');
 const shopOwnerLabel=document.getElementById('shop-owner-label');
 const listingForm=document.getElementById('personal-shop-list-form');
 const setPriceButton=document.getElementById('personal-shop-list');
 const activateShopButton=document.getElementById('personal-shop-activate');
 const shopExpiry=document.getElementById('personal-shop-expiry');
 const listingPrice=document.getElementById('market-price');
 const listingCurrency=document.getElementById('market-currency');
 const listingCurrencies=['Gold',...Object.keys(demoRuneValues),...gemCurrencies,...materialCurrencies];
 const currencyResults=document.getElementById('market-currency-results');
 const normalizeCurrency=name=>name.trim().toLowerCase().replaceAll('’',"'").replace(/\s+/g,' ');
 function getListingCurrency(){
  const query=normalizeCurrency(listingCurrency.value);
  return listingCurrencies.find(currency=>normalizeCurrency(currency)===query);
 }
 function updateListingCurrency(){
  setPriceButton.disabled=!getListingCurrency()||!isValidListingPrice(listingPrice.valueAsNumber);
 }
 function isValidListingPrice(price){return Number.isSafeInteger(price)&&price>0;}
 function positionCurrencyResults(){
  if(currencyResults.hidden)return;
  const field=listingCurrency.getBoundingClientRect();
  const width=Math.min(Math.max(field.width,104),window.innerWidth-16);
  currencyResults.style.width=width+'px';
  currencyResults.style.left=Math.max(8,Math.min(field.left,window.innerWidth-width-8))+'px';
  const height=currencyResults.offsetHeight;
  const top=field.bottom+height+12<=window.innerHeight?field.bottom+4:field.top-height-4;
  currencyResults.style.top=Math.max(8,Math.min(top,window.innerHeight-height-8))+'px';
 }
 listingPrice.addEventListener('input',updateListingCurrency);
 listingCurrency.addEventListener('focus',()=>listingCurrency.select());
 listingCurrency.addEventListener('keydown',event=>{
  if(event.key!=='ArrowDown'||currencyResults.hidden)return;
  event.preventDefault();
  currencyResults.querySelector('button')?.focus();
 });
 listingCurrency.addEventListener('input',()=>{
  updateListingCurrency();
  const query=normalizeCurrency(listingCurrency.value);
  const matches=query&&!getListingCurrency()
   ?listingCurrencies.filter(currency=>normalizeCurrency(currency).includes(query))
   :[];
  currencyResults.replaceChildren(...matches.map(currency=>{
   const row=document.createElement('li');
   const button=document.createElement('button');
   button.type='button';
   button.textContent=currencyDisplayName(currency);
   button.addEventListener('click',()=>{
    listingCurrency.value=currencyDisplayName(currency);
    updateListingCurrency();
    currencyResults.hidden=true;
    listingPrice.focus();
   });
   row.append(button);
   return row;
  }));
  currencyResults.hidden=!matches.length;
  positionCurrencyResults();
 });
 updateListingCurrency();
 const unlistItem=document.getElementById('personal-shop-unlist');
 const shopInspection=document.querySelector('.shop-inspection');
 shopInspection.addEventListener('scroll',positionCurrencyResults);
 window.addEventListener('resize',positionCurrencyResults);
 const shopItemTooltip=document.getElementById('shop-item-tooltip');
 const shopTooltipCaption=document.getElementById('shop-tooltip-price');
 const shopItemStatus=document.getElementById('market-purchase-status');
 const tabs = document.getElementById('shop-stock-tabs');
 const pageLabel = document.getElementById('shop-stock-page');
 const shopPager=document.getElementById('shop-pager');
 const pageNumberText=document.getElementById('shop-page-number');
 const pageTotalText=document.getElementById('shop-page-total');
 const previousPage = document.getElementById('shop-page-prev');
 const nextPage = document.getElementById('shop-page-next');
 let activeShopIndex = 0;
 let activePage = 0;
 const shopItemButtons = new WeakMap();
 const chestPositions = [
  [32.755,61.628], [28.741,66.309], [23.475,72.014], [17.349,81.18],
  [14.012,71.624], [9.294,67.479], [4.627,62.604], [2,70.5]
 ];
 let visiting = null;
 let lockedShopItem = null;
 let activeShop = null;
 let heldItem=null;
 const heldIcon=document.createElement('img');
 heldIcon.id='camp-held-item';
 heldIcon.alt='';
 heldIcon.hidden=true;
 heldIcon.draggable=false;
 dialog.append(heldIcon);
 const pickupStatus=document.createElement('output');
 pickupStatus.id='camp-pickup-status';
 pickupStatus.hidden=true;
 dialog.append(pickupStatus);

 function shopForItem(id){
  return shopDefinitions.find(seller=>seller.shops.some(stock=>stock.some(item=>item.id===id)));
 }

 function openCampChest(shop){
  const personal=shop===personalStash||shop===personalShop;
  if(!personal)cancelCampItemPickup();
  closeCampInventory(personal);
  activeShop=shop;
  activeShopIndex=0;
  tradeView.hidden=false;
  closeInGameChat();
  selectShopPage(0);
  const focusTarget=personalShopToggle.hidden?tradeView.querySelector('[data-close-trade]'):personalShopToggle;
  focusTarget.focus();
 }
 personalShopToggle.addEventListener('click',()=>{
  openCampChest(activeShop===personalShop?personalStash:personalShop);
 });

 renderCampShops = game => {
  cancelCampItemPickup();
  closeCampInventory();
  const character=characterData[characterMode].find(c=>c[0]===chosenCharacter);
  campBuild=character?{character:[...character],gear:gearForClass(character[2])}:null;
  inGameShareBuild.disabled=!campBuild;
  const featured = shopForItem(game.shopItem);
  const shops = featured ? [featured,...shopDefinitions.filter(shop=>shop!==featured)] : shopDefinitions;
  activeShop = null;
  tradeView.hidden = true;
  const campShops=[personalStash,...shops.slice(0,Math.min(game.players,chestPositions.length))];
  const positions=[[71,6.5],...chestPositions];
  campChests.replaceChildren(...campShops.map((shop,index) => {
   const [left,top]=positions[index];
   const chest = document.createElement('button');
   chest.type = 'button';
   chest.className = 'shop-stash-hotspot';
   if(shop===personalStash)chest.classList.add('personal-stash-hotspot');
   else{
    const artwork = document.createElement('span');
    artwork.className = 'shop-chest-art';
    artwork.setAttribute('aria-hidden', 'true');
    chest.append(artwork);
   }
   chest.style.left = `${left}%`;
   chest.style.top = `${top}%`;
   chest.dataset.shopName = shop===personalStash?shop.seller:`${shop.seller}’s Shop`;
   chest.setAttribute('aria-label', `Open ${chest.dataset.shopName}`);
   chest.addEventListener('click',()=>openCampChest(shop));
   return chest;
  }));
 };

 function enterShop(item,game){
  if(!item.sold)playJoinGameLoading(()=>showShop(item,game));
 }
 const visitShopDialog=document.getElementById('visit-shop-dialog');
 const visitShopTitle=document.getElementById('visit-shop-title');
 let selectedSellerOffer=null;
 function confirmShopVisit(item){
  if(item.sold)return;
  closeMarketPreview();
  selectedSellerOffer=item;
  visitShopTitle.textContent=`Visit ${item.seller}’s shop?`;
  visitShopDialog.showModal();
 }
 visitShopDialog.querySelector('form').addEventListener('submit',event=>{
  event.preventDefault();
  const item=selectedSellerOffer;
  selectedSellerOffer=null;
  visitShopDialog.close();
  if(event.submitter?.value==='visit'&&item)enterShop(item);
 });
 function showShop(item,game){
  if(item.sold)return;
  dialog.classList.remove('regular-game');
  currentCampGame=null;
  if(!dialog.open)dialog.showModal();
  const existing=game||gamesForCharacter().find(entry=>entry.shopItem===item.id&&entry.difficulty===selectedDifficulty&&!gameEntryProblem(entry));
  const shopGame=existing||{name:tradeRoomName(item)+' SHOP',characterGameMode:activeCharacterGameMode,realm:activeRealm,players:1,maxPlayers:8,difficulty:selectedDifficulty,activity:'Trading',shopItem:item.id,shopListing:item,elapsedSeconds:0};
  mountInGameChat(shopGame,Boolean(existing));
  campChests.querySelector('button')?.focus();
 }
 openTradingShop = game => {
  if(game.shopListing)enterShop(game.shopListing,game);
 };

 function bindShopItem(button,item,equipped=false) {
  shopItemButtons.set(button,item);
  const preview = () => {if (!heldItem&&!lockedShopItem) selectShopItem(item,equipped);};
  button.addEventListener('pointerenter', preview);
  const dismissPreview = () => {
   if (!lockedShopItem) document.querySelector('.shop-inspection').hidden = true;
  };
  button.addEventListener('pointerleave', dismissPreview);
  button.addEventListener('blur', dismissPreview);
  button.addEventListener('focus', preview);
  if(equipped)return;
  const stock=currentShopStock();
  if(activeShop===personalShop||activeShop===personalStash){
   bindItemPickup(button,item,stock);
   if(activeShop===personalShop)button.addEventListener('contextmenu',()=>{
    if(heldItem)return;
    lockedShopItem=item;
    selectShopItem(item);
    if(!listingForm.hidden)listingCurrency.focus({preventScroll:true});
   });
  }else button.addEventListener('click',()=>{
   if(heldItem)return;
   lockedShopItem=item;
   selectShopItem(item);
  });
 }
 dialog.addEventListener('click', event => {
  if(event.target.closest('.shop-stash-hotspot,.shop-item-hotspot,.shop-owned-item,.shop-inspection,#market-currency-results,#personal-shop-activate'))return;
  clearShopSelection();
 });
 dialog.addEventListener('close',()=>{clearShopSelection();cancelCampItemPickup();});

 function makeGrid(rows){
  return Array.from({length:rows},()=>Array(10).fill(false));
 }

 function reserveSlot(grid,w,h,fromRight=false){
  for(let index=0;index<grid.length*10;index++){
   const x=fromRight?9-Math.floor(index/grid.length):index%10;
   const y=fromRight?grid.length-1-index%grid.length:Math.floor(index/10);
   if(x+w>10||y+h>grid.length)continue;
   if(grid.slice(y,y+h).some(row=>row.slice(x,x+w).some(Boolean)))continue;
   grid.slice(y,y+h).forEach(row=>row.fill(true,x,x+w));
   return {x,y};
  }
  return null;
 }

 function placeGridIcon(el,layout,slot,w,h){
  const {width,height,x,y,cell}=layout;
  el.style.left=(x+slot.x*cell)/width*100+'%';
  el.style.top=(y+slot.y*cell)/height*100+'%';
  el.style.width=w*cell/width*100+'%';
  el.style.height=h*cell/height*100+'%';
 }

 function itemButton(item,className,bindItem=bindShopItem){
  const button=document.createElement('button');
  button.type='button';
  button.className=className;
  button.title=item.name;
  button.setAttribute('aria-label',item.name);
  button.setAttribute('aria-pressed',String(item===lockedShopItem));
  button.classList.toggle('selected',item===lockedShopItem);
  button.classList.toggle('item-in-hand',heldItem?.item===item);
  const icon=document.createElement('img');
  icon.src='img/'+item.icon;
  icon.alt='';
  button.append(icon);
  bindItem(button,item);
  return button;
 }

 function packShop(items){
  const pages=[[]];
  let grid=makeGrid(shopArtwork.rows);
  for(const item of items){
   let slot=reserveSlot(grid,item.w,item.h);
   if(!slot){
    pages.push([]);
    grid=makeGrid(shopArtwork.rows);
    slot=reserveSlot(grid,item.w,item.h);
   }
   pages.at(-1).push({item,slot});
  }
  return pages;
 }

 function pagesForShop(seller,index){
  if(seller===personalStash&&index===sharedStashTabIndex){
   return sharedStashPages.map(stock=>packShop(stock)[0]);
  }
  const receipts=Object.entries(seller.proceeds[index].runes).map(([rune,count])=>({rune,count,w:1,h:1}));
  return packShop([...seller.shops[index],...receipts]);
 }

 function currentShopStock(){
  if(activeShop===personalStash&&activeShopIndex===sharedStashTabIndex)return sharedStashPages[activePage];
  return activeShop.shops[activeShopIndex];
 }

 function clearShopSelection(){
  visiting=null;
  selectedPayment=null;
  lockedShopItem=null;
  currencyResults.hidden=true;
  document.querySelector('.shop-inspection').hidden=true;
  tradeView.querySelectorAll('.selected[aria-pressed]').forEach(button=>{
   button.classList.remove('selected');
   button.setAttribute('aria-pressed','false');
  });
 }

 function selectShopPage(page){
  activePage=page;
  clearShopSelection();
  renderGameShop();
  updateDropTargets();
 }

 function moveShopPage(direction){
  if(shopPager.hidden)return;
  const pageCounts=activeShop.shops.map((_,index)=>pagesForShop(activeShop,index).length);
  const page=activePage+direction;
  if(page>=0&&page<pageCounts[activeShopIndex]){
   selectShopPage(page);
   return;
  }
  if(activeShop===personalStash)return;
  const nextShop=activeShopIndex+direction;
  if(nextShop<0||nextShop>=pageCounts.length)return;
  activeShopIndex=nextShop;
  selectShopPage(direction>0?0:pageCounts[nextShop]-1);
 }

 for(let index=0;index<shopCount;index++){
  const tab=document.createElement('button');
  tab.type='button';
  tab.addEventListener('click',()=>{
   activeShopIndex=index;
   selectShopPage(0);
  });
  tabs.append(tab);
 }
 previousPage.addEventListener('click',()=>moveShopPage(-1));
 nextPage.addEventListener('click',()=>moveShopPage(1));

 function updateBuyButton(){
  buy.disabled=!selectedPayment||paymentBalance(selectedPayment)<selectedPayment.price;
  buy.textContent=selectedPayment&&buy.disabled?'Not enough '+currencyDisplayName(selectedPayment.rune):'Buy Item';
 }

 function renderShopPayments(item,selectable=false){
  shopPayments.replaceChildren();
  shopPayments.hidden=item.sold;
  selectedPayment=null;
  if(item.sold)return;
  const options=paymentOptions(item);
  if(selectable)selectedPayment=options[0];
  options.forEach((option,index)=>{
   const row=document.createElement(selectable?'label':'span');
   row.className='shop-payment-row';
   if(selectable){
    const input=document.createElement('input');
    input.type='radio';input.name='shop-payment';input.checked=index===0;
    input.setAttribute('aria-label',paymentLabel(option));
    input.addEventListener('change',()=>{selectedPayment=option;updateBuyButton();});
    row.append(input);
   }
   for(const text of [paymentQuantity(option),'×',currencyDisplayName(option.rune)]){
    const part=document.createElement('span');
    part.textContent=text;
    row.append(part);
   }
   if(index<options.length-1){
    const separator=document.createElement('span');
    separator.className='shop-payment-or';
    separator.textContent='OR';
    separator.setAttribute('aria-hidden','true');
    row.append(separator);
   }
   shopPayments.append(row);
  });
 }

 function selectShopItem(item,equipped=false) {
  const inspection=shopInspection;
  const personal=activeShop===personalStash||activeShop===personalShop;
  const inInventory=owned.includes(item);
  const inMyShop=activeShop===personalShop&&activeShop.shops[activeShopIndex].includes(item);
  const listing=personalListings.get(item);
  const savedPrice=personalPrices.get(item);
  inspection.classList.toggle('owned-item-inspection', equipped||inInventory);
  inspection.hidden = false;
  visiting = item;
  const isActive = lockedShopItem === item;
  const showSelection=isActive&&(!personal||inMyShop);
  document.getElementById('shop-selected-label').hidden=!showSelection;
  shopItemStatus.hidden = !isActive;
  if(personal||equipped||inInventory){shopPayments.hidden=true;selectedPayment=null;}
  else renderShopPayments(item,isActive);
  shopItemTooltip.hidden=!item.tooltip;
  if(item.tooltip)setItemTooltip(shopItemTooltip,item);
  else{
   inspection.style.setProperty('--tooltip-width','275px');
   inspection.style.setProperty('--tooltip-aspect','2');
  }
  const itemDetails=item.tooltip?'':item.name+' · '+item.stats;
  const priceLabel=inMyShop&&savedPrice?paymentLabel(savedPrice)+(listing?' · Listed':''):'';
  shopTooltipCaption.textContent=[itemDetails,priceLabel].filter(Boolean).join(' · ');
  shopItemStatus.textContent='';
  buy.hidden=personal||equipped||inInventory||!isActive||!!item.sold;
  listingForm.hidden=!isActive||!inMyShop||Boolean(listing);
  if(!listingForm.hidden){
   listingPrice.value=savedPrice?.price??1;
   listingCurrency.value=savedPrice?currencyDisplayName(savedPrice.rune):'';
   updateListingCurrency();
  }
  currencyResults.hidden=true;
  unlistItem.hidden=!isActive||!inMyShop||!listing;
  updateBuyButton();
  document.querySelectorAll('.shop-item-hotspot, .shop-owned-item').forEach(button => {
   const active = showSelection&&shopItemButtons.get(button)===lockedShopItem;
   button.classList.toggle('selected', active);
   if(active&&inMyShop)button.classList.toggle('needs-price',!savedPrice);
   button.setAttribute('aria-pressed', String(active));
  });
 }
 function renderGameShop(){
  const isMyShop=activeShop===personalShop;
  const isStash=activeShop===personalStash;
  const isPersonal=isMyShop||isStash;
  const title=isPersonal?activeShop.seller:activeShop.seller+'’s Shop';
  shopImage.alt=title;
  shopOwnerLabel.textContent=title;
  tradeView.classList.toggle('my-shop',isMyShop);
  updateActivateShopButton();
  personalShopToggle.hidden=!(isMyShop||(isStash&&activeShopIndex===0));
  shopOwnerLabel.hidden=!personalShopToggle.hidden;
  personalShopToggle.textContent=title;
  personalShopToggle.setAttribute('aria-label',title+(isMyShop?', return to Stash':', open My Shop'));
  personalShopToggle.title=isMyShop?'Return to Stash':'Open My Shop';
  const shopPages=activeShop.shops.map((_,index)=>pagesForShop(activeShop,index));
  const pages=shopPages[activeShopIndex];
  activePage=Math.max(0,Math.min(activePage,pages.length-1));
  Array.from(tabs.children).forEach((tab,index)=>{
   const label=isStash?stashTabNames[index]:'Shop '+(index+1);
   tab.textContent=label;
   tab.title=label;
   tab.setAttribute('aria-label',label);
   tab.setAttribute('aria-pressed',String(index===activeShopIndex));
  });
  shopPager.hidden=!hasShopPager();
  const pageNumber=isStash?activePage+1:shopPages.slice(0,activeShopIndex).reduce((sum,stock)=>sum+stock.length,activePage+1);
  const totalPages=isStash?pages.length:shopPages.reduce((sum,stock)=>sum+stock.length,0);
  pageLabel.setAttribute('aria-label','Page '+pageNumber+' of '+totalPages);
  pageNumberText.textContent=pageNumber;
  pageTotalText.textContent=totalPages;
  pageTotalText.hidden=totalPages===5;
  previousPage.disabled=pageNumber===1;
  nextPage.disabled=pageNumber===totalPages;
  const hotspots=document.getElementById('shop-item-hotspots');
  document.getElementById('shop-stock-gold').value=activeShop.proceeds[activeShopIndex].gold.toLocaleString();
  hotspots.replaceChildren();
  for(const {item,slot} of pages[activePage]){
   if(item.sold&&!isPersonal)continue;
   const icon=item.count?runeStack(item.rune,item.count):itemButton(item,'shop-item-hotspot');
   if(isMyShop&&!personalPrices.has(item))icon.classList.add('needs-price');
   placeGridIcon(icon,shopArtwork,slot,item.w,item.h);
   hotspots.append(icon);
  }
  renderInventory();
 }

 function renderInventory(standalone=false){
  const bindInventoryTooltip=(button,item)=>bindEquipmentTooltip(button,item,campInventoryTooltip,()=>!heldItem);
  const inventory=document.getElementById('shop-inventory-items');
  renderCharacterEquipment(document.getElementById('shop-equipped-items'),campBuild?.gear??{},inventoryArtwork.height,(button,item)=>{
   button.classList.add('shop-owned-item');
   if(standalone)bindInventoryTooltip(button,item);
   else if(item.tooltip)bindShopItem(button,{...item},true);
  });
  document.getElementById('shop-inventory-gold').value=goldBalance.toLocaleString();
  inventory.replaceChildren();
  const grid=makeGrid(inventoryArtwork.rows);
  for(const item of owned){
   const slot=reserveSlot(grid,item.w,item.h);
   const button=itemButton(item,'shop-owned-item',(button,item)=>{
    if(standalone)bindInventoryTooltip(button,item);
    else bindShopItem(button,item,true);
    bindItemPickup(button,item,owned);
   });
   placeGridIcon(button,inventoryArtwork,slot,item.w,item.h);
   inventory.append(button);
  }
  for(const [rune,count] of Object.entries(wallet)){
   if(count===0)continue;
   const stack=runeStack(rune,count);
   placeGridIcon(stack,inventoryArtwork,reserveSlot(grid,1,1,true),1,1);
   inventory.append(stack);
  }
 }

 function hasShopPager(){
  return activeShop!==personalStash||activeShopIndex===sharedStashTabIndex;
 }

 function runeStack(rune,count){
  const stack=document.createElement('div');
  stack.className='shop-inventory-rune';
  stack.title=count+' × '+currencyDisplayName(rune)+' Rune';
  const icon=document.createElement('img');
  icon.src=runeIconPath(rune);
  icon.alt=stack.title;
  const badge=document.createElement('span');
  badge.className='shop-rune-quantity';
  badge.textContent=count;
  badge.setAttribute('aria-hidden','true');
  stack.append(icon,badge);
  return stack;
 }

 function itemFitsInventory(item,payment={}){
  const grid=makeGrid(inventoryArtwork.rows);
  const remainingStacks=Object.entries(wallet).filter(([rune,count])=>count>(rune===payment.rune?payment.price:0)).length;
  for(const held of owned)if(!reserveSlot(grid,held.w,held.h))return false;
  if(!reserveSlot(grid,item.w,item.h))return false;
  return grid.flat().filter(cell=>!cell).length>=remainingStacks;
 }
 function closeTradeView(){
  cancelCampItemPickup();
  clearShopSelection();
  tradeView.hidden = true;
  dialog.focus({preventScroll:true});
 }
 function closeCampInventory(keepHeldItem=false){
  if(campInventory.hidden)return;
  if(!keepHeldItem)cancelCampItemPickup();
  campInventoryTooltip.hidden=true;
  campInventory.hidden=true;
  tradeView.append(inventoryPanel);
 }
 function toggleCampInventory(){
  if(!campInventory.hidden){closeCampInventory();dialog.focus({preventScroll:true});return;}
  if(!tradeView.hidden)closeTradeView();
  campInventory.prepend(inventoryPanel);
  renderInventory(true);
  campInventory.hidden=false;
  updateDropTargets();
 }
 document.querySelectorAll('[data-close-trade]').forEach(button=>button.addEventListener('click',()=>{
  if(!campInventory.hidden){closeCampInventory();dialog.focus({preventScroll:true});}
  else closeTradeView();
 }));
 dialog.addEventListener('close',()=>{
  closeCampInventory();
  if(inspectDialog.open&&inspectDialog.classList.contains('docked-inspect'))inspectDialog.close();
 });
 dialog.addEventListener('keydown',event=>{
  if(event.key.toLowerCase()!=='i'||event.repeat||event.isComposing||event.ctrlKey||event.altKey||event.metaKey)return;
  if(event.target.closest('input,textarea,select,[contenteditable]')||document.querySelector('dialog[open]:not(#market-shop,.docked-inspect)'))return;
  event.preventDefault();
  toggleCampInventory();
 });
 const shopInteractionPanels='#shop-trade-view :is(.shop-image-panel,.shop-inspection),#player-inspect.docked-inspect,#market-currency-results';
 let pointerStartedInsideShop=false;
 dialog.addEventListener('pointerdown',event=>{
  pointerStartedInsideShop=Boolean(event.target.closest(shopInteractionPanels));
 },{capture:true});
 dialog.addEventListener('click',event=>{
  const startedInside=event.detail>0&&pointerStartedInsideShop;
  pointerStartedInsideShop=false;
  if(tradeView.hidden||event.target.closest(shopInteractionPanels))return;
  event.stopPropagation();
  if(startedInside)return;
  event.preventDefault();
  if(activeShop===personalShop&&lockedShopItem){
   clearShopSelection();
   return;
  }
  closeTradeView();
 },{capture:true});
 dialog.addEventListener('cancel', event => {
  event.preventDefault();
  if (!tradeView.hidden) {
   closeTradeView();
  }else{openGameMenu();}
 });

 let previewAnchor=null;
 function closeMarketPreview(){
  const preview=document.getElementById('market-item-preview');
  if(preview?.open)preview.close();
  if(previewAnchor)previewAnchor.setAttribute('aria-expanded','false');
  previewAnchor=null;
 }
 function positionMarketPreview(){
  const preview=document.getElementById('market-item-preview');
  if(!preview?.open||!previewAnchor)return;
  const anchor=previewAnchor.getBoundingClientRect(),box=preview.getBoundingClientRect();
  let left=anchor.right+10;
  if(left+box.width>window.innerWidth-8)left=anchor.left-box.width-10;
  preview.style.left=Math.max(8,Math.min(left,window.innerWidth-box.width-8))+'px';
  preview.style.top=Math.max(8,Math.min(anchor.top,window.innerHeight-box.height-8))+'px';
 }
 function previewMarketItem(item,anchor) {
  if(previewAnchor===anchor){closeMarketPreview();return;}
  closeMarketPreview();
  let preview=document.getElementById('market-item-preview');
  if(!preview){
   preview=document.createElement('dialog');preview.id='market-item-preview';
   preview.innerHTML='<img alt="">';
   document.addEventListener('click',event=>{
    if(preview.open&&!preview.contains(event.target)&&!event.target.closest('.market-name-button'))closeMarketPreview();
   });
   document.addEventListener('keydown',event=>{if(event.key==='Escape'&&preview.open){event.preventDefault();closeMarketPreview();}});
   window.addEventListener('resize',closeMarketPreview);
   document.addEventListener('scroll',event=>{if(!preview.contains(event.target))closeMarketPreview();},true);
   document.body.append(preview);
  }
  previewAnchor=anchor;anchor.setAttribute('aria-expanded','true');
  const picture=preview.querySelector('img');picture.onload=positionMarketPreview;
  setItemTooltip(picture,item);
  preview.setAttribute('aria-label',item.name+' tooltip');preview.show();positionMarketPreview();
 }
 function renderMarket() {
  closeMarketPreview();
  const list = document.getElementById('market-list');
  list.replaceChildren();
  const query = search.value.trim().toLowerCase();
  const results = offers.filter(item => !item.sold && `${item.name} ${item.seller} ${item.server}`.toLowerCase().includes(query));
  if(marketSortKey==='price')results.sort(compareListingPrices);
  else if(marketSortKey)results.sort((a,b)=>a[marketSortKey].localeCompare(b[marketSortKey]));
  results.forEach(item => {
   const row = document.createElement('article');
   row.className = 'market-item';
   row.dataset.itemType=item.itemType||'unique';
   row.innerHTML = `<div class="market-item-icon" aria-hidden="true">${item.icon ? `<img src="img/${escapeHtml(item.icon)}" alt="" loading="lazy">` : item.symbol}</div><div class="market-item-copy"><h3>${escapeHtml(item.name)}</h3><small>${escapeHtml(item.stats)}</small></div>`;
   if(item.tooltip){
    const heading=row.querySelector('h3'),nameButton=document.createElement('button');
    nameButton.type='button';nameButton.className='market-name-button';nameButton.textContent=item.name;
    nameButton.setAttribute('aria-label','View '+item.name+' tooltip');
    nameButton.setAttribute('aria-haspopup','dialog');nameButton.setAttribute('aria-expanded','false');
    nameButton.addEventListener('click',()=>previewMarketItem(item,nameButton));heading.replaceChildren(nameButton);
   }
   const seller=document.createElement('div');seller.className='market-seller';
   seller.dataset.server=item.server;
   const portrait=document.createElement('img');
   const sellerClass=item.sellerClass||'Barbarian';
   portrait.src='img/class/'+sellerClass.toLowerCase()+'.png';portrait.alt=sellerClass;portrait.title=sellerClass;portrait.loading='lazy';
   const sellerName=document.createElement('span');sellerName.className='market-seller-name';sellerName.textContent=item.mine?'You':item.seller;
   if(item.mine)seller.append(portrait);
   else{
    const action=document.createElement('button');
    action.type='button';
    action.className='market-seller-portrait';
    action.setAttribute('aria-label',`Visit ${item.seller}’s shop on ${item.server}`);
    action.setAttribute('aria-haspopup','dialog');
    action.title=`Visit ${item.seller}’s shop`;
    portrait.alt='';
    portrait.removeAttribute('title');
    action.append(portrait);
    action.addEventListener('click',()=>confirmShopVisit(item));
    seller.append(action);
   }
   sellerName.title=sellerName.textContent;
   seller.append(sellerName);
   const prices=document.createElement('strong');prices.className='market-item-prices';
   paymentOptions(item).forEach((option,index)=>{
    if(index){
     const separator=document.createElement('span');
     separator.className='market-price-or';
     separator.textContent=' OR ';
     prices.append(separator);
    }
    prices.append(paymentLabel(option));
   });
   row.querySelector('.market-item-copy').append(prices);
   row.append(seller); list.append(row);
  });
  if (!list.children.length) list.textContent = 'No items found.';
 }
 document.querySelectorAll('[data-chat-view]').forEach(tab => tab.addEventListener('click', () => {panel.hidden = tab.dataset.chatView !== 'market';if(panel.hidden)closeMarketPreview();}));
 search.addEventListener('input', renderMarket);
 marketSort.addEventListener('click', event=>{
  const option=event.target.closest('[data-market-sort]');
  if(!option)return;
  marketSortKey=option.dataset.marketSort;
  marketSort.querySelectorAll('[data-market-sort]').forEach(button=>button.setAttribute('aria-pressed',String(button===option)));
  marketSort.open=false;
  marketSort.querySelector('summary').focus();
  renderMarket();
 });

 buy.addEventListener('click', () => {
  if (!visiting || lockedShopItem !== visiting || !activeShop?.shops[activeShopIndex].includes(visiting) || visiting.sold || !selectedPayment) return;
  const {rune,price}=selectedPayment;
  if(paymentBalance(selectedPayment)<price)return;
  if(!itemFitsInventory(visiting,selectedPayment)){
   document.getElementById('market-purchase-status').textContent='There is no room in your inventory for this item.';
   return;
  }
  const proceeds=activeShop.proceeds[activeShopIndex];
  if(rune==='Gold'){
   goldBalance-=price;
   proceeds.gold+=price;
  }else{
   wallet[rune]-=price;
   proceeds.runes[rune]=(proceeds.runes[rune]||0)+price;
  }
  const paid=paymentLabel(selectedPayment);
  visiting.sold = true; owned.push(visiting);

  document.getElementById('market-purchase-status').textContent = `${visiting.name} added to your inventory. ${paid} transferred to ${visiting.seller}.`;
  renderShopPayments(visiting,false);
  status.textContent = `Purchased ${visiting.name}. It’s in your in-game inventory.`;
  postTradeSystemNotice(`You bought ${visiting.name} from ${visiting.seller} for ${paid}.`);
  lockedShopItem=null; buy.hidden = true; renderMarket(); renderGameShop(); render();
 });
 function positionHeldIcon(x,y){
  heldIcon.style.left=x+'px';
  heldIcon.style.top=y+'px';
 }
 function showPickupStatus(message){
  pickupStatus.textContent=message;
  pickupStatus.hidden=false;
 }
 function bindItemPickup(button,item,source){
  button.draggable=false;
  button.querySelector('img').draggable=false;
  button.addEventListener('click',event=>{
   if(heldItem)return;
   if(personalListings.has(item))refreshListingExpiry();
   if(personalListings.has(item)){
    showPickupStatus('Right-click this item to unlist it before moving it.');
    return;
   }
   const bounds=button.getBoundingClientRect();
   heldItem={item,source};
   pickupStatus.hidden=true;
   clearShopSelection();
   campInventoryTooltip.hidden=true;
   heldIcon.src='img/'+item.icon;
   heldIcon.style.width=bounds.width+'px';
   heldIcon.style.height=bounds.height+'px';
   positionHeldIcon(event.detail?event.clientX:bounds.left+bounds.width/2,event.detail?event.clientY:bounds.top+bounds.height/2);
   heldIcon.hidden=false;
   button.classList.add('item-in-hand');
   updateDropTargets();
   if(!event.detail)(source===owned&&!shopDropTarget.hidden?shopDropTarget:inventoryDropTarget).focus();
  });
 }
 dialog.addEventListener('pointermove',event=>{
  if(heldItem)positionHeldIcon(event.clientX,event.clientY);
 });
 cancelCampItemPickup=()=>{
  pickupStatus.hidden=true;
  if(!heldItem)return false;
  heldItem=null;
  heldIcon.hidden=true;
  dialog.querySelectorAll('.item-in-hand').forEach(button=>button.classList.remove('item-in-hand'));
  updateDropTargets();
  return true;
 };
 function dropHeldItem(destination){
  if(!heldItem)return;
  const {item,source}=heldItem;
  const index=source.indexOf(item);
  if(index===-1||destination===source){
   cancelCampItemPickup();
   return;
  }
  if(destination===owned&&!itemFitsInventory(item)){
   showPickupStatus('There is no room in your inventory for this item.');
   return;
  }
  if(destination!==owned&&activeShop===personalStash&&packShop([...destination,item]).length>1){
   showPickupStatus('There is no room on this stash page.');
   return;
  }
  destination.push(...source.splice(index,1));
  cancelCampItemPickup();
  if(tradeView.hidden)renderInventory(true);
  else{
   if(destination!==owned)activePage=pagesForShop(activeShop,activeShopIndex)
    .findIndex(page=>page.some(entry=>entry.item===item));
   renderGameShop();
  }
 }
 function createDropTarget(panel,artwork,label,destination){
  const target=document.createElement('button');
  target.type='button';
  target.className='camp-item-drop-target';
  target.hidden=true;
  target.setAttribute('aria-label',label);
  placeGridIcon(target,artwork,{x:0,y:0},10,artwork.rows);
  target.addEventListener('click',()=>dropHeldItem(destination()));
  panel.prepend(target);
  return target;
 }
 const inventoryDropTarget=createDropTarget(inventoryPanel,inventoryArtwork,'Place item in inventory',()=>owned);
 const shopDropTarget=createDropTarget(shopImage.parentElement,shopArtwork,'Place item on this page',currentShopStock);
 function updateDropTargets(){
  inventoryDropTarget.hidden=!heldItem||(tradeView.hidden&&campInventory.hidden);
  shopDropTarget.hidden=!heldItem||tradeView.hidden||(activeShop!==personalStash&&activeShop!==personalShop);
  updateActivateShopButton();
 }
 function selectedMyShopItem(){
  if(dialog.open&&!tradeView.hidden&&activeShop===personalShop&&activeShop.shops[activeShopIndex].includes(lockedShopItem))return lockedShopItem;
  return null;
 }
 listingForm.addEventListener('submit', event => {
  event.preventDefault();
  const item=selectedMyShopItem();
  const price=listingPrice.valueAsNumber;
  const rune=getListingCurrency();
  if(!item||personalListings.has(item)||!rune||!isValidListingPrice(price))return;
  personalPrices.set(item,{price,rune});
  selectShopItem(item);
  updateActivateShopButton();
 });
 function canActivateShop(items){
  return items.length>0&&items.every(item=>item!==heldItem?.item&&personalPrices.has(item));
 }
 function updateActivateShopButton(){
  const active=personalListings.size>0;
  const label=active?'Deactivate My Shop':'Activate My Shop';
  activateShopButton.hidden=activeShop!==personalShop;
  activateShopButton.disabled=activateShopButton.hidden||(!active&&!canActivateShop(personalShop.shops.flat()));
  activateShopButton.title=label;
  activateShopButton.setAttribute('aria-label',label);
 }
 function removePersonalListing(item){
  const listing=personalListings.get(item);
  if(!listing)return;
  offers.splice(offers.indexOf(listing),1);
  personalListings.delete(item);
 }
 function refreshListingExpiry(){
  clearTimeout(listingTimer);
  const now=Date.now();
  let nextExpiry=Infinity;
  let expired=false;
  let selectedExpired=false;
  for(const [item,listing] of personalListings){
   if(listing.expiresAt<=now){
    removePersonalListing(item);
    expired=true;
    selectedExpired ||= item===lockedShopItem;
   }else nextExpiry=Math.min(nextExpiry,listing.expiresAt);
  }
  shopExpiry.hidden=!Number.isFinite(nextExpiry);
  tradeView.classList.toggle('has-active-listings',!shopExpiry.hidden);
  if(!shopExpiry.hidden){
   const remaining=nextExpiry-now;
   const seconds=Math.ceil(remaining/1000);
   shopExpiry.textContent=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
    .map(value=>String(value).padStart(2,'0')).join(':');
   listingTimer=setTimeout(refreshListingExpiry,remaining%1000||1000);
  }else clearTimeout(simulatedPurchaseTimer);
  if(selectedExpired&&selectedMyShopItem())selectShopItem(lockedShopItem);
  if(expired){
   updateActivateShopButton();
   renderMarket();
  }
 }
 function simulateShopPurchase(){
  refreshListingExpiry();
  const sale=personalListings.entries().next().value;
  if(!sale)return;
  const [item,listing]=sale;
  const shopIndex=personalShop.shops.findIndex(stock=>stock.includes(item));
  if(shopIndex===-1)return;
  const stock=personalShop.shops[shopIndex];
  const proceeds=personalShop.proceeds[shopIndex];
  const {price,rune}=listing;
  if(rune==='Gold')proceeds.gold+=price;
  else proceeds.runes[rune]=(proceeds.runes[rune]||0)+price;
  stock.splice(stock.indexOf(item),1);
  removePersonalListing(item);
  if(lockedShopItem===item||visiting===item)clearShopSelection();
  const paid=paymentLabel(listing);
  const message=`Sold ${item.name} for ${paid}.`;
  status.textContent=message;
  postTradeSystemNotice(`A buyer purchased your ${item.name} for ${paid}.`);
  if(dialog.open&&!tradeView.hidden&&activeShop===personalShop){
   renderGameShop();
   showPickupStatus(message);
  }
  refreshListingExpiry();
  renderMarket();
 }
 activateShopButton.addEventListener('click',()=>{
  if(!dialog.open||tradeView.hidden||activeShop!==personalShop)return;
  const wasActive=personalListings.size>0;
  refreshListingExpiry();
  const selected=selectedMyShopItem();
  const selectedWasListed=personalListings.has(selected);
  if(wasActive){
   for(const item of personalListings.keys())removePersonalListing(item);
   showPickupStatus('My Shop deactivated.');
  }else{
   const items=personalShop.shops.flat();
   if(!canActivateShop(items))return;
   const expiresAt=Date.now()+listingDuration;
   for(const item of items){
    const listing={...item,...personalPrices.get(item),seller:'You',sellerClass:campBuild?.character[2],server:activeRealm,mine:true,sold:false,expiresAt};
    personalListings.set(item,listing);
    offers.unshift(listing);
   }
   simulatedPurchaseTimer=setTimeout(simulateShopPurchase,simulatedPurchaseDelay);
   showPickupStatus(items.length===1?'Listed 1 item for 24 hours.':`Listed ${items.length} items for 24 hours.`);
  }
  if(selected&&selectedWasListed!==personalListings.has(selected))selectShopItem(selected);
  updateActivateShopButton();
  refreshListingExpiry();
  renderMarket();
 });
 unlistItem.addEventListener('click',()=>{
  const item=selectedMyShopItem();
  if(!personalListings.has(item))return;
  removePersonalListing(item);
  selectShopItem(item);
  listingCurrency.focus({preventScroll:true});
  updateActivateShopButton();
  refreshListingExpiry();
  renderMarket();
 });
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden)refreshListingExpiry();
 });
 renderMarket();
 render();
})();

// Each demo realm retains its own games and conversation, including local additions.
const realmGameNames={
 Europe:['EU BAAL EXPRESS','LONDON COWS','BER FOR TRADE','ACT 3 WALK EU','EU TZ CHAOS','FRIENDLY DUELS EU','NEED PAL TORCH','ANCIENTS HELP EU','EU KEY RUNS','RUNE EXCHANGE','EU UBER TEAM','EVENING MF'],
 Asia:['\u5730\u72f1\u5df4\u5c14-08','\ubc14\uc54c\ub7f0-12','Hoi Bo Viet','Asia Rune Trade','\u6df7\u6c8c\u907f\u96be\u6240','\uacb0\ud22c\uc7a5','Doi Ber lay Jah','\u4efb\u52a1\u4e92\u52a9','Seoul Key Runs','\u706b\u70ac\u4ea4\u6613','Di nhiem vu A5','Asia Split MF']
};
const realmChatSamples={
 Europe:[
 ['Lobby','OakKnight','Anyone up for an evening Baal run?'],['Clan','SilverOak','Our clan group starts in ten minutes.'],
 ['Trading','RuneBroker','Offering Jah for a good sorceress torch.'],['PvP','DuelWarden','Friendly duels in EU arena, all welcome.'],
 ['Farming','ChaosPilot','Chaos runs are open. Please stay behind the seals.'],['Quest','ActWalker','Could someone help with the Hell Ancients?'],
 ['Lobby','FrostWarden','Just found my first Shako this season!'],['Trading','AmberMage','ISO cold skiller, paying Ist.'],
 ['Clan','IronSentinel','I will bring my paladin for the clan runs.'],['Farming','CowShepherd','Cow portal is up, come join us.'],
 ['PvP','BladeDancer','Looking for a 2v2 partner.'],['Quest','DawnSeeker','Act III walk, starting at the docks.'],
 ['Lobby','RiverSorc','Good evening everyone!'],['Farming','KeyKeeper','Splitting keys, need someone for Summoner.'],
 ['Trading','TorchSmith','Unidentified torch for keys, whisper me.'],['Clan','WinterWolf','Saved some gear for our new members.']
 ],
 Asia:[
 ['Lobby','\u661f\u6cb3\u6cd5\u5e08','\u5927\u5bb6\u597d\uff01\u6709\u4eba\u4e00\u8d77\u6253\u5df4\u5c14\u5417\uff1f'],
 ['Clan','\ub2ec\ube5b\uae30\uc0ac','\ud074\ub79c \uc0ac\ub0e5 10\ubd84 \ub4a4\uc5d0 \uc2dc\uc791\ud574\uc694.'],
 ['Trading','Th\u1ee3S\u0103nRune','C\u1ea7n mua Ber, ai b\u00e1n th\u00ec nh\u1eafn m\u00ecnh nh\u00e9!'],
 ['PvP','SeoulBlade','Friendly duels up now. Looking for 2v2.'],
 ['Farming','\u6253\u5b9d\u5c0f\u968a','\u725b\u5173\u5df2\u5f00\uff0c\u6b22\u8fce\u4e00\u8d77\u5237\u5b9d\uff01'],
 ['Quest','\ud478\ub978\ubcc4','\uc9c0\uc625 \ubc14\ubc14\uc0bc\ud615\uc81c \ub3c4\uc640\uc8fc\uc2e4 \ubd84?'],
 ['Lobby','Ng\u01b0\u1eddiCh\u01a1iVi\u1ec7t','Ch\u00e0o m\u1ecdi ng\u01b0\u1eddi! C\u00f3 ai \u0111i Baal kh\u00f4ng?'],
 ['Trading','JadeTrader','Trading a sorceress torch for runes. PM offers.'],
 ['Clan','\u9f99\u9a91\u58eb','\u516c\u4f1a\u4eca\u665a\u4e00\u8d77\u6311\u6218\u8d85\u7ea7\u5730\u72f1\uff01'],
 ['Farming','\uc11c\ub9ac\ubc95\uc0ac','\uce74\uc6b0\ubc29 \uc5f4\uc5c8\uc5b4\uc694. \uac19\uc774 \ub3cc\uc544\uc694!'],
 ['PvP','Ki\u1ebfmS\u0129','T\u00ecm b\u1ea1n \u0111\u1ea5u PvP vui v\u1ebb, kh\u00f4ng d\u00f9ng b\u00ecnh m\u00e1u.'],
 ['Quest','LotusMage','Act V quest walk, everyone welcome.'],
 ['Lobby','\u5bfb\u5b9d\u4eba','\u521a\u51fa\u4e86\u4e00\u4e2a\u519b\u5e3d\uff0c\u8fd0\u6c14\u4e0d\u9519\uff01'],
 ['Trading','\ub8ec\uc0c1\uc778','\ubca0\ub974 \ub8ec \uad6c\ud569\ub2c8\ub2e4. \uade4\uc18d\ub9d0 \uc8fc\uc138\uc694.'],
 ['Clan','AnhH\u00f9ng','T\u1ed1i nay clan m\u00ecnh \u0111i farm chung nh\u00e9.'],
 ['Farming','PacificRunner','Split MF spots open: pits and tunnels available.']
 ]
};
const realmDefaultGames={America:games.map(game=>({...game}))};
const demoBuildSamples={
 Lobby:[['Paladin','I’m running hammers in Hell. What would you upgrade first?'],['Amazon','Finally got Windforce on my bowazon. How does the rest of my gear look?']],
 Farming:[['Sorceress','Trying to balance clear speed and magic find on my Blizzard sorc. What would you swap?'],['Necromancer','I just switched to Death’s Web for Poison Nova. Any gear changes for faster Chaos clears?']],
 PvP:[['Assassin','How does this Lightning Sentry setup look for duels?']],
 Game:[['Warlock','I’m testing this Bind Demon setup on our next run. What would you change?'],['Barbarian','Here’s my Find Item setup. Let me know if you’d swap anything before we start.']]
};
function getDemoBuildSamples(channel){
 return (demoBuildSamples[channel]||[]).map(([cls,text])=>{
  const [character,, ,level,battletag]=mockLobbyPlayers.find(([,playerClass])=>playerClass===cls);
  return {character,battletag,text,build:{character:[character,level,cls]}};
 });
}
function createDemoChatPost({character,battletag,text,build},channel){
 const message=document.createElement('p'),sender=document.createElement('span'),body=document.createElement('span');
 sender.className='player-name';sender.dataset.character=character;sender.dataset.battletag=battletag;sender.textContent=character+':';
 body.className='message-body';body.textContent=' '+text;
 message.append(sender,body);
 if(build){message.classList.add('chat-build-share');appendBuildLink(message,build);}
 decorateChatMessage(message,channel);
 return message;
}
function demoBuildHistory(){
 return ['Lobby','Farming'].flatMap(channel=>getDemoBuildSamples(channel).slice(0,1).map(sample=>createDemoChatPost(sample,channel)));
}
chatLog.append(...demoBuildHistory());
const realmStates={America:{games, messages:Array.from(chatLog.children)}};
function buildRealm(server){
 const realmNames=realmGameNames[server];
 const realmGames=realmDefaultGames.America.slice(0,32).map((game,index)=>({...game,name:realmNames[index%realmNames.length]+(index>=realmNames.length?' '+(Math.floor(index/realmNames.length)+1):''),description:server==='Europe'?'Europe community runs, all welcome':'Asia community runs, all welcome',shopItem:undefined,hostBattletag:undefined}));
 ['Normal','Nightmare'].forEach(difficulty=>realmGames.push(...realmGames.slice(0,6).map(game=>({...game,name:difficulty+' '+game.name,difficulty}))));
 const samples=realmChatSamples[server];
 const messages=samples.map(([channel,character,text],index)=>{
  const message=document.createElement('p'),sender=document.createElement('span');
  sender.className='player-name';sender.dataset.character=character;sender.dataset.battletag=character+'#'+(2100+index);sender.textContent=character+':';
  message.append(sender,document.createTextNode(' '+text));decorateChatMessage(message,channel);
  const sentAt=new Date(Date.now()-(samples.length-1-index)*11*60000-(index%3)*60000),timestamp=message.querySelector('time');
  timestamp.dateTime=sentAt.toISOString();timestamp.textContent=String(sentAt.getHours()).padStart(2,'0')+':'+String(sentAt.getMinutes()).padStart(2,'0');
  return message;
 });
 assignGameModes(realmGames);
 assignMockFriendHosts(realmGames);
 addLegacyGames(realmGames);
 configureRealmTradeListings(realmGames);
 realmDefaultGames[server]=realmGames.map(game=>({...game}));
 return {games:realmGames,messages:[...messages,...createCommunitySamples(),...demoBuildHistory()]};
}
let activeRealm='America';
let playServerConnection=null;
function switchRealm(server){
 realmStates[activeRealm]={games,messages:Array.from(chatLog.children)};
 activeRealm=server;
 for(const button of lobbySettingsButtons){
  button.dataset.server=server;
  button.title=`Settings (${server} server)`;
  button.setAttribute('aria-label',button.title);
 }
 const state=realmStates[activeRealm]||(realmStates[activeRealm]=buildRealm(activeRealm));
 games=state.games;chatLog.replaceChildren(...state.messages);
 selectedName=null;
 document.getElementById('game-name').value='';document.getElementById('game-password').value='';
 lastRefresh=Date.now();closePlayerMenu();applyChatChannel();applyChatWordFilter();render();chatLog.scrollTop=0;
}
document.getElementById('chat-server').addEventListener('change',event=>{
 const requestedRealm=event.target.value;
 event.target.value=activeRealm;
 if(requestedRealm===activeRealm)return;
 event.target.closest('[popover]').hidePopover();
 playServerConnection(()=>{switchRealm(requestedRealm);event.target.value=requestedRealm;});
});

// Welcome plays twenty times; a deliberate hold starts the connection cinematic.
(()=>{
 const screen=document.getElementById('intro-screen'),welcome=document.getElementById('intro-welcome'),connecting=document.getElementById('intro-connecting'),enter=document.getElementById('intro-enter'),status=document.getElementById('intro-status');
 const lobby=document.querySelector('main.screen');
 const pointerHold=Symbol('pointer hold');
 let completedPlays=0,connectingStarted=false,holdInput=null,holdStart=null,holdFrame=null,onConnected=null;
 function cancelHold(){holdInput=null;holdStart=null;cancelAnimationFrame(holdFrame);enter.style.setProperty('--hold-progress','0%');}
 function showLobby(){cancelHold();welcome.pause();connecting.pause();const complete=onConnected;onConnected=null;if(complete)complete();connectingStarted=false;screen.hidden=true;lobby.inert=false;document.body.classList.remove('intro-active');scheduleSocialRequestSimulation();document.getElementById('game-name').focus();}
 function startConnection(){
  if(connectingStarted)return;connectingStarted=true;cancelHold();screen.hidden=false;lobby.inert=true;document.body.classList.add('intro-active');welcome.pause();welcome.hidden=true;connecting.hidden=false;connecting.currentTime=0;enter.hidden=true;status.textContent='';
  connecting.play().catch(()=>{enter.hidden=false;enter.textContent='Play connecting video';});
 }
 function updateHold(now){if(holdStart===null)return;const progress=Math.min(1,(now-holdStart)/600);enter.style.setProperty('--hold-progress',progress*100+'%');if(progress===1){startConnection();return;}holdFrame=requestAnimationFrame(updateHold);}
 function beginHold(input){if(connectingStarted||holdInput!==null)return;holdInput=input;holdStart=performance.now();holdFrame=requestAnimationFrame(updateHold);}
 function releasePointer(){if(holdInput===pointerHold)cancelHold();}
 screen.addEventListener('pointerdown',event=>{if(event.button!==0)return;event.preventDefault();beginHold(pointerHold);});
 window.addEventListener('pointerup',releasePointer);
 window.addEventListener('pointercancel',releasePointer);
 window.addEventListener('blur',cancelHold);
 window.addEventListener('keydown',event=>{
  if(screen.hidden||connectingStarted)return;
  event.preventDefault();
  if(!event.repeat)beginHold(event.code||event.key);
 });
 window.addEventListener('keyup',event=>{
  if(holdInput===(event.code||event.key))cancelHold();
 });
 enter.addEventListener('click',()=>{if(connectingStarted)connecting.play().then(()=>{enter.hidden=true;}).catch(()=>{});});
 welcome.addEventListener('ended',()=>{completedPlays++;if(completedPlays<20&&!connectingStarted){welcome.currentTime=0;welcome.play().catch(()=>{});}});
 connecting.addEventListener('ended',showLobby);
 playServerConnection=callback=>{onConnected=callback;startConnection();};
 const exitDialog=document.getElementById('exit-confirm-dialog');
 document.querySelector('.btn.exit').addEventListener('click',()=>exitDialog.showModal());
 document.getElementById('exit-confirm-no').addEventListener('click',()=>exitDialog.close());
 document.getElementById('exit-confirm-yes').addEventListener('click',()=>{
  exitDialog.close();
  cancelHold();connecting.pause();connecting.currentTime=0;connecting.hidden=true;connectingStarted=false;onConnected=null;
  completedPlays=0;welcome.currentTime=0;welcome.hidden=false;screen.hidden=false;enter.hidden=false;enter.textContent='';status.textContent='';
  lobby.inert=true;document.body.classList.add('intro-active');closePlayerMenu();
  welcome.play().catch(()=>{});enter.focus();
 });
 connecting.addEventListener('error',()=>{if(connectingStarted){status.textContent='Connection video unavailable. Opening lobby.';showLobby();}});
 welcome.addEventListener('error',()=>{status.textContent='';});
 welcome.play().catch(()=>{status.textContent='';});
})();

// Global theme playlist survives welcome, connection, lobby and server changes.
(()=>{
 const tracks=['sound/theme1.mp3','sound/theme2.mp3'];
 const playlist=[];
 for(let pass=0;pass<5;pass++){
  const pair=Math.random()<0.5?[...tracks]:[...tracks].reverse();
  playlist.push(...pair);
 }
 const music=new Audio();music.preload='auto';music.autoplay=true;music.volume=1;
 let trackIndex=0,finished=false,starting=false;
 music.src=playlist[trackIndex];
 function clearUnlockListeners(){
  document.removeEventListener('pointerdown',tryPlay,true);
  document.removeEventListener('keydown',tryPlay,true);
 }
 function tryPlay(){
  if(finished||starting||!music.paused)return;
  starting=true;
  music.play().then(clearUnlockListeners).catch(()=>{}).finally(()=>{starting=false;});
 }
 music.addEventListener('ended',()=>{
  trackIndex++;
  if(trackIndex>=playlist.length){finished=true;clearUnlockListeners();return;}
  music.src=playlist[trackIndex];tryPlay();
 });
 // A blocked autoplay attempt resumes on the first mouse, touch or keyboard input.
 document.addEventListener('pointerdown',tryPlay,true);
 document.addEventListener('keydown',tryPlay,true);
 tryPlay();
})();

// Shared UI sounds also cover controls created after page load.
(()=>{
 const sounds=[null,...[1,2,3].map(index=>{const audio=new Audio('sound/button'+index+'.mp3');audio.preload='auto';audio.volume=1;return audio;})];
 function playButtonSound(index){const audio=sounds[index];audio.currentTime=0;audio.play().catch(()=>{});}
 const tabSelector='.tab,.chat-section-tab,.character-mode,.detail-tab,[role="tab"]';
 document.addEventListener('click',event=>{
  const control=event.target.closest('button,[role="button"],summary,.game,.game-header [data-sort],input[type="checkbox"]');
  if(!control||control.disabled||control.closest('[inert]')||control.id==='intro-enter')return;
  const sound=control.matches('#create-game,#market-buy,#join-game,.escape-menu-hotspot')?1:control.matches(tabSelector)?3:2;
  playButtonSound(sound);
 },true);
 document.addEventListener('change',event=>{if(event.target.matches('select'))playButtonSound(2);},true);
})();

const campTerrorZoneName='Tal Rasha’s Tombs';
function postTradeSystemNotice(text){
 const inGame=currentCampGame&&document.getElementById('market-shop').open;
 const message=document.createElement('p');
 message.className='system-notice trade-notice';
 message.dataset.unread='true';
 message.textContent=text;
 decorateChatMessage(message,inGame?'Game':'Lobby');
 appendChatMessage(message);
}
function postGameSystemNotice(kind,{character='',zone=campTerrorZoneName,unread=true}={}){
 if(!currentCampGame||!document.getElementById('market-shop').open)return;
 const message=document.createElement('p');message.className='system-notice';message.dataset.notice=kind;
 if(kind==='joined'||kind==='left'){
  message.classList.add('player-connection-notice');
  message.textContent=character+(kind==='joined'?" joined our world. Diablo's minions grow stronger.":" left our world. Diablo's minions weaken.");
 }else if(kind==='tz-start'||kind==='tz-end'){
  const location=document.createElement('span');location.className='purple';location.textContent=zone;
  message.append(document.createTextNode(kind==='tz-start'?'Corrupted tremors strike ':'The corrupted tremors fade from '),location,document.createTextNode(kind==='tz-start'?'!':'.'));
 }else{message.textContent='The tremors show signs of slowing.';}
 decorateChatMessage(message,'Game');if(unread)message.dataset.unread='true';
 appendChatMessage(message);
 return message;
}
function nextGameTerrorZoneNotice(){
 const key=currentGameChatKey();if(!key||!currentCampGame.tz)return false;
 let state=gameSystemStates.get(key);
 if(!state){state={step:0,tzPhase:1};gameSystemStates.set(key,state);}
 if(++state.step%3!==0)return false;
 const kinds=['tz-start','tz-fading','tz-end'];
 postGameSystemNotice(kinds[state.tzPhase]);
 state.tzPhase=(state.tzPhase+1)%kinds.length;
 return true;
}

const campVisitors=document.getElementById('camp-visitors');
const campVisitorTimers=[];
const campVisitorSpawns=[[40,53],[68,61],[86,50],[55,38]];
const campVisitorSprites=[
 ['Assassin',200,458],['Paladin',200,387],['Amazon',200,485],['Druid',200,387],
 ['Sorceress',200,349],['Necromancer',276,528],['Barbarian',200,461],['Warlock',300,492]
];
function stopCampVisitors(){
 campVisitorTimers.splice(0).forEach(clearTimeout);
 campVisitors.replaceChildren();
 closePlayerMenu();
}
function scheduleCampVisitors(){
 stopCampVisitors();
 const game=currentCampGame;
 const openSlots=game.maxPlayers-game.players;
 if(openSlots<=0)return;
 campVisitorSprites.forEach(([cls,width,height],index)=>{
  const [name,,,level,battletag]=mockLobbyPlayers.find(([,playerClass])=>playerClass===cls);
  const [x,y]=campVisitorSpawns[index%campVisitorSpawns.length];
  campVisitorTimers.push(setTimeout(()=>{
   if(currentCampGame!==game||!document.getElementById('market-shop').open)return;
   if(campVisitors.childElementCount>=openSlots)return;
   const inspection={character:[name,level,cls]};
   const avatar=document.createElement('button');
   avatar.type='button';avatar.className='camp-visitor';avatar.dataset.visitorName=name;
   avatar.style.left=x+'%';avatar.style.top=y+'%';
   avatar.style.aspectRatio=width+' / '+height;
   avatar.setAttribute('aria-label',name+', level '+level+' '+cls);
   const image=document.createElement('img');
   const sprite=classArtSource(cls,3);
   image.src=sprite;image.alt='';image.draggable=false;
   const shadow=image.cloneNode();
   shadow.className='camp-visitor-shadow';
   shadow.setAttribute('aria-hidden','true');
   avatar.append(shadow,image);
   avatar.addEventListener('contextmenu',event=>{
    event.preventDefault();
    const rect=avatar.getBoundingClientRect();
    positionPlayerMenu({inspection,character:name,battletag},battletag,event.clientX||rect.right,event.clientY||rect.top);
   });
   campVisitors.append(avatar);
   postGameSystemNotice('joined',{character:name});
   campVisitorTimers.push(setTimeout(()=>{
    avatar.remove();
    if(contextPlayer?.inspection===inspection)closePlayerMenu();
    if(currentCampGame===game)postGameSystemNotice('left',{character:name});
   },60_000));
  },15_000+index*15_000));
 });
}

// Reparent the same chat controls so both surfaces use one message history and unread state.
const campClock=document.getElementById('camp-clock');
const campClockFormat=new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit',hour12:true});
const campTerrorZone=document.getElementById('camp-terror-zone');
let campClockTimer;
function updateCampClock(){
 const now=new Date();
 campClock.dateTime=now.toISOString();
 campClock.textContent=campClockFormat.format(now);
}
const inGameActions=document.getElementById('in-game-actions');
inGameActions.addEventListener('click',event=>{
 if(event.target.closest('.in-game-action-options button'))inGameActions.open=false;
});
document.addEventListener('click',event=>{
 if(inGameActions.open&&!inGameActions.contains(event.target))inGameActions.open=false;
});

function mountInGameChat(game,joiningExistingGame=false){
 document.getElementById('market-shop-title').textContent=`Game: ${game.name}`;
 campTerrorZone.hidden=!game.tz;
 campTerrorZone.textContent=game.tz?campTerrorZoneName:'';
 updateCampClock();
 clearInterval(campClockTimer);
 campClockTimer=setInterval(updateCampClock,1000);
 clearGameInviteDraft();clearBuildShareDraft();hideInGameMessagePreview();
 const nodes=[document.querySelector('.chat-actions'),document.getElementById('chat-filter-panel'),chatLog,document.getElementById('chat-form'),playerMenu,document.getElementById('system-toggle'),document.getElementById('chat-filter-toggle')];
 if(!gameChatMount){
  lobbyChatChannel=selectedChatChannel;lobbyComposerChannel=composerChannel;
  gameChatMount=nodes.map(node=>{const anchor=document.createComment('lobby-chat-position');node.before(anchor);return {node,anchor,hidden:node.hidden};});
 }
 const listedPlayers=game.players??1;
 currentCampGame={maxPlayers:8,...game,players:listedPlayers+Number(joiningExistingGame),realm:game.realm||activeRealm};
 renderCampShops({...currentCampGame,players:listedPlayers});
 if(characterMode==='online'&&!currentCampGame.isPrivate&&!games.some(entry=>entry.name===game.name&&entry.characterGameMode===game.characterGameMode))games.push(currentCampGame);
 const host=document.getElementById('in-game-chat-content');nodes.forEach(node=>{host.append(node);node.hidden=false;});
 document.getElementById('market-shop').append(playerMenu);
 const settingsButton=document.getElementById('in-game-chat-settings');
 settingsButton.before(document.getElementById('system-toggle'));
 chatFilterButton.hidden=true;
 settingsButton.setAttribute('aria-expanded',String(chatFilterPanel.classList.contains('open')));
 chatFilterPanel.hidden=!chatFilterPanel.classList.contains('open');
 document.getElementById('game-chat-channel').hidden=false;
 chatChannel.querySelector('[data-channel="Lobby"]').hidden=true;
 inGameActions.hidden=false;
 document.getElementById('in-game-invite').disabled=!!gameEntryProblem(currentCampGame);
 document.getElementById('in-game-invite').title=gameEntryProblem(currentCampGame)||'Post this game to a chat channel';
 document.getElementById('in-game-chat-status').textContent='';
 const preview=document.getElementById('in-game-chat-preview');preview.replaceChildren();preview.dataset.game=currentGameChatKey();preview.dataset.channel='Game';preview.hidden=true;
 document.getElementById('in-game-chat').hidden=true;
 selectedChatChannel='Game';composerChannel='Game';
 const key=currentGameChatKey();
 if(!gameChatSeen.has(key)){
  gameChatSeen.add(key);
  postGameSystemNotice('joined',{character:chosenCharacter,unread:false});
  if(game.tz)postGameSystemNotice('tz-start',{unread:false});
  chatLog.append(createDemoChatPost(getDemoBuildSamples('Game')[0],'Game'));
 }
 applyChatChannel();
 scheduleCampVisitors();
}
function unmountInGameChat(){
 clearInterval(campClockTimer);
 stopCampVisitors();
 if(!gameChatMount)return;
 clearGameInviteDraft();
 clearBuildShareDraft();
 closeInGameChat(false);
 gameChatMount.forEach(({node,anchor,hidden})=>{anchor.replaceWith(node);node.hidden=hidden;});
 gameChatMount=null;
 document.getElementById('game-chat-channel').hidden=true;
 chatChannel.querySelector('[data-channel="Lobby"]').hidden=false;
 inGameActions.open=false;
 inGameActions.hidden=true;
 if(selectedChatChannel==='Game')selectedChatChannel=lobbyChatChannel;
 if(composerChannel==='Game')composerChannel=lobbyComposerChannel;
 applyChatChannel();
 if(!chatLog.hidden)jumpToLatestChat();
}
function hideInGameMessagePreview(){
 clearTimeout(gameMessagePreviewTimer);gameMessagePreviewTimer=null;
 document.getElementById('in-game-chat-preview').hidden=true;
}
function showInGameMessagePreview(message){
 if(!document.getElementById('market-shop').open||!document.getElementById('in-game-chat').hidden)return;
 if(document.querySelector('#shop-trade-view:not([hidden]),#camp-inventory:not([hidden]),dialog[open]:not(#market-shop)'))return;
 const previewChannel=document.getElementById('in-game-chat-preview').dataset.channel||'Game';
 if(!chatMessageVisibleInChannel(message,previewChannel))return;
 if(message.classList.contains('word-filtered')||(message.classList.contains('system-notice')&&chatLog.classList.contains('hide-system')))return;
 const preview=document.getElementById('in-game-chat-preview');
 const key=currentGameChatKey();if(preview.dataset.game!==key){preview.replaceChildren();preview.dataset.game=key;}
 const copy=message.cloneNode(true);copy.classList.remove('channel-filtered');copy.removeAttribute('data-unread');
 copy.querySelectorAll('[tabindex]').forEach(node=>node.removeAttribute('tabindex'));
 const tag=copy.querySelector('.channel-tag');if(tag)tag.disabled=true;
 preview.append(copy);while(preview.children.length>6)preview.firstElementChild.remove();
 preview.hidden=false;preview.scrollTop=preview.scrollHeight;
 clearTimeout(gameMessagePreviewTimer);
 gameMessagePreviewTimer=setTimeout(hideInGameMessagePreview,10000);
}
// Watch the shared history so every incoming message path uses the same compact view.
new MutationObserver(records=>{
 for(const record of records)for(const node of record.addedNodes){
  if(node.nodeType===1&&node.matches('p[data-unread="true"]'))showInGameMessagePreview(node);
 }
}).observe(chatLog,{childList:true});
function openInGameChat(){
 if(!document.getElementById('market-shop').open||!gameChatMount)return;
 hideInGameMessagePreview();
 document.getElementById('in-game-chat').hidden=false;
 selectedChatChannel='All';composerChannel='All';
 applyChatChannel();jumpToLatestChat();document.getElementById('message').focus();
}
function closeInGameChat(focusGame=true){
 const panel=document.getElementById('in-game-chat');
 const wasOpen=!panel.hidden;
 hideInGameMessagePreview();
 panel.hidden=true;
 if(wasOpen&&document.getElementById('market-shop').open){
  const preview=document.getElementById('in-game-chat-preview');
  preview.replaceChildren();preview.dataset.game=currentGameChatKey();preview.dataset.channel=selectedChatChannel;
  const messages=Array.from(chatLog.querySelectorAll(':scope > p')).filter(message=>chatMessageVisibleInChannel(message,selectedChatChannel)&&!message.classList.contains('word-filtered')&&!(message.classList.contains('system-notice')&&chatLog.classList.contains('hide-system'))).slice(-6);
  messages.forEach(showInGameMessagePreview);
 }

 if(focusGame&&document.getElementById('market-shop').open)document.getElementById('market-shop').focus();
}
const inGameChatSettings=document.getElementById('in-game-chat-settings');
inGameChatSettings.addEventListener('click',()=>{
 chatFilterButton.click();
 inGameChatSettings.setAttribute('aria-expanded',String(!chatFilterPanel.hidden));
 if(!chatFilterPanel.hidden)document.getElementById('in-game-chat-text-size').focus();
});
const inGameChatTextSize=document.getElementById('in-game-chat-text-size');
inGameChatTextSize.addEventListener('input',()=>{
 const size=Math.max(10,Math.min(26,Number(inGameChatTextSize.value)||17));
 document.documentElement.style.setProperty('--game-chat-size',size+'px');
 document.getElementById('in-game-chat-text-size-value').textContent=size+'px';
});
document.getElementById('market-shop').addEventListener('click',event=>{
 const panel=document.getElementById('in-game-chat');
 const insideChat=event.composedPath().some(node=>node===panel||node===playerMenu);
 if(insideChat||panel.hidden)return;
 closeInGameChat(false);
});
function handleInGameChatEnter(event){
 if(event.key!=='Enter'||event.repeat||event.isComposing||!document.getElementById('market-shop').open)return;
 if(document.querySelector('dialog[open]:not(#market-shop,.docked-inspect)'))return;
 const panel=document.getElementById('in-game-chat'),input=document.getElementById('message');
 const control=event.target.closest?.('button,summary,input,textarea,select,[contenteditable="true"]');
 if(!panel.hidden&&(!control||control===input)&&!input.value.trim()&&!pendingGameInvite&&!pendingBuildShare){
  event.preventDefault();event.stopPropagation();closeInGameChat();return;
 }
 if(control)return;
 event.preventDefault();openInGameChat();
}
document.addEventListener('keydown',handleInGameChatEnter,true);

// Escape opens the same in-game menu in regular and trading games.
let gameMenuReturnFocus=null;
function openGameMenu(){
 const game=document.getElementById('market-shop'),menu=document.getElementById('game-escape-menu');
 if(!game.open||menu.open)return;
 gameMenuReturnFocus=document.activeElement;
 menu.showModal();menu.focus();
}
function closeGameMenu(){
 document.getElementById('game-escape-menu').close();
 const game=document.getElementById('market-shop');
 if(gameMenuReturnFocus&&game.contains(gameMenuReturnFocus)&&!gameMenuReturnFocus.hidden)gameMenuReturnFocus.focus();else if(game.open)game.focus();
 gameMenuReturnFocus=null;
}
// Handle Escape directly so it never closes the camp dialog itself.
function handleGameEscape(event){
 if(event.key!=='Escape'||!document.getElementById('market-shop').open||document.getElementById('join-loading')?.open)return;
 if(joinInviteConfirmDialog.open||gameFullDialog.open)return;
 const inspect=document.getElementById('player-inspect');
 if(inspect.open){
  if(inspect.classList.contains('docked-inspect')&&!document.getElementById('game-escape-menu').open){
   event.preventDefault();event.stopPropagation();if(!event.repeat)inspect.close();
  }
  if(!document.getElementById('game-escape-menu').open)return;
 }
 event.preventDefault();event.stopPropagation();if(event.repeat)return;
 const currencyResults=document.getElementById('market-currency-results');
 if(!currencyResults.hidden){
  currencyResults.hidden=true;
  document.getElementById('market-currency').focus();
  return;
 }
 if(cancelCampItemPickup())return;
 if(inGameActions.open){inGameActions.open=false;inGameActions.querySelector('summary').focus();return;}
 if(document.getElementById('game-escape-menu').open){closeGameMenu();return;}
 if(!document.getElementById('in-game-chat').hidden||document.getElementById('in-game-chat-preview').checkVisibility()){closeInGameChat();return;}
 if(!document.getElementById('shop-trade-view').hidden){document.querySelector('[data-close-trade]').click();return;}
 if(!document.getElementById('camp-inventory').hidden){document.querySelector('#camp-inventory [data-close-trade]').click();return;}
 openGameMenu();
}
document.addEventListener('keydown',handleGameEscape,true);
document.getElementById('game-resume').addEventListener('click',closeGameMenu);
document.getElementById('game-escape-menu').addEventListener('cancel',event=>{event.preventDefault();event.stopPropagation();closeGameMenu();});
document.getElementById('game-save-exit').addEventListener('click',()=>{
 closeGameMenu();document.getElementById('market-shop').close();currentCampGame=null;
});
document.getElementById('market-shop').addEventListener('close',()=>{
 const menu=document.getElementById('game-escape-menu');if(menu.open)menu.close();gameMenuReturnFocus=null;
 unmountInGameChat();currentCampGame=null;
 if(document.getElementById('market-shop').classList.contains('regular-game')){selectedName=null;render();}
 document.getElementById('game-name').focus({preventScroll:true});
});

// Regular games and chat invitations share the existing camp scene.
function showRegularCamp(game,joiningExistingGame=false){
 recordRecentlyPlayed(game);
 currentCampGame={...game,realm:game.realm||activeRealm};
 const dialog=document.getElementById('market-shop');
 dialog.classList.add('regular-game');
 if(!dialog.open)dialog.showModal();
 mountInGameChat(game,joiningExistingGame);
 dialog.focus();
}
const gameFullDialog=document.getElementById('game-full-dialog');
const gameFullProblem='This game is full.';
function gameEntryProblem(game,realm=activeRealm){
 if(realm!==activeRealm)return 'This invitation is for a different server.';
 if(characterMode!=='online')return 'Select an Online character to join.';
 if(game.characterGameMode!==activeCharacterGameMode)return 'Select a character with matching expansion, Hardcore, and Ladder settings.';
 if(game.shopListing?.sold)return 'This listing has sold.';
 if(game.isPrivate)return 'Open invitations are available for public games only.';
 if(game.players>=game.maxPlayers)return gameFullProblem;
 return '';
}
function joinLobbyGame(game){
 const problem=gameEntryProblem(game);
 if(problem===gameFullProblem){gameFullDialog.showModal();return;}
 if(problem){alert(problem);return;}
 if(game.shopItem&&openTradingShop){openTradingShop(game);return;}
 playJoinGameLoading(()=>showRegularCamp(game,true));
}
function resolveChatInvite(invite){
 if(invite.realm!==activeRealm)return null;
 return games.find(game=>game.name===invite.name&&game.characterGameMode===invite.characterGameMode);
}
function updateInviteButtons(){
 chatLog.querySelectorAll('[data-join-invite]').forEach(button=>{
  const invite=chatInvites.get(button.dataset.joinInvite);
  const game=invite&&resolveChatInvite(invite);
  const problem=game?gameEntryProblem(game,invite.realm):'This game is no longer available.';
  button.disabled=!!problem;button.title=problem||'Join '+game.name;
 });
}
function postGameInvite(game,channel,{self=false,character='PartyLeader',battletag='PartyLeader#2400',text='Come join us!',recipient=null}={}){
 const id=String(++nextInviteId);
 chatInvites.set(id,{name:game.name,realm:activeRealm,characterGameMode:game.characterGameMode});
 const message=document.createElement('p');message.className='chat-game-invite';
 const sender=document.createElement('span');sender.textContent=(self?chosenCharacter:character)+':';
 sender.className=self?'chat-self':'yellow player-name';
 if(self&&channel==='Private'&&recipient){message.classList.add('private-outgoing');message.dataset.recipient=recipient;message.dataset.recipientName=privateRecipientName;sender.textContent='To '+(privateRecipientName||recipient.split('#')[0])+':';}
 if(!self){sender.dataset.character=character;sender.dataset.battletag=battletag;}
 const body=document.createElement('span');body.className='message-body';body.textContent=' '+text+' ';
 const details=document.createElement('span');details.className='chat-invite-game';details.textContent=game.name;
 const join=document.createElement('button');join.type='button';join.className='mini-control chat-join-invite';join.dataset.joinInvite=id;join.textContent='Join Me';join.setAttribute('aria-label','Join '+game.name);
 const gameLine=document.createElement('span');gameLine.className='chat-invite-line';gameLine.append(join,details);
 message.append(sender,body,gameLine);decorateChatMessage(message,channel);
 if(!self)message.dataset.unread='true';
 appendChatMessage(message);
 return message;
}
const joinInviteConfirmDialog=document.getElementById('join-invite-confirm-dialog');
document.getElementById('join-invite-confirm-cancel').addEventListener('click',()=>joinInviteConfirmDialog.close());
document.getElementById('join-invite-confirm-join').addEventListener('click',()=>{
 const invite=chatInvites.get(joinInviteConfirmDialog.dataset.inviteId);
 const game=invite&&resolveChatInvite(invite);
 joinInviteConfirmDialog.close();
 if(!game){updateInviteButtons();return;}
 joinLobbyGame(game);
});
chatLog.addEventListener('click',event=>{
 const button=event.target.closest('[data-join-invite]');if(!button||button.disabled)return;
 const invite=chatInvites.get(button.dataset.joinInvite);const game=invite&&resolveChatInvite(invite);
 if(!game){updateInviteButtons();return;}
 joinInviteConfirmDialog.dataset.inviteId=button.dataset.joinInvite;
 document.getElementById('join-invite-confirm-title').textContent='Join "'+game.name+'"?';
 joinInviteConfirmDialog.showModal();
});
function clearGameInviteDraft(){
 pendingGameInvite=null;document.getElementById('chat-invite-draft').hidden=true;
 document.getElementById('in-game-invite').setAttribute('aria-pressed','false');
}
function attachCurrentGameInvite(){
 const game=currentCampGame,status=document.getElementById('in-game-chat-status');
 const problem=game?gameEntryProblem(game):'Join a game first.';
 if(problem){status.textContent=problem;return;}
 clearBuildShareDraft();
 pendingGameInvite={key:currentGameChatKey()};
 document.getElementById('chat-invite-draft').hidden=false;
 document.getElementById('in-game-invite').setAttribute('aria-pressed','true');
 status.textContent='';document.getElementById('message').focus();
}
document.getElementById('in-game-invite').addEventListener('click',attachCurrentGameInvite);
document.getElementById('chat-invite-draft-remove').addEventListener('click',clearGameInviteDraft);

// One loading cinematic is shared by Join Game and Visit Shop.
let joinLoadingActive=false;
function playJoinGameLoading(onReady){
 if(joinLoadingActive)return;
 joinLoadingActive=true;
 let overlay=document.getElementById('join-loading');
 if(!overlay){
  overlay=document.createElement('dialog');overlay.id='join-loading';overlay.setAttribute('aria-label','Loading game');
  const video=document.createElement('video');video.src='sound/join_game.mp4';video.muted=true;video.playsInline=true;video.preload='auto';
  overlay.append(video);document.body.append(overlay);
  overlay.addEventListener('cancel',event=>event.preventDefault());
 }
 const video=overlay.querySelector('video');let completed=false;
 function finish(){
  if(completed)return;completed=true;video.pause();video.removeEventListener('ended',finish);video.removeEventListener('error',finish);
  overlay.close();joinLoadingActive=false;onReady();
 }
 video.currentTime=0;video.addEventListener('ended',finish);video.addEventListener('error',finish);overlay.showModal();
 video.play().catch(finish);
}

// Every ten seconds, deliver one realm-appropriate demo message.
(()=>{
 const privateMessageSound=new Audio('sound/message.mp3');privateMessageSound.preload='auto';privateMessageSound.volume=1;
 const channels=['Communities','Lobby','Clan','Trading','PvP','Farming','Quest','Private'];
 const extraMessages={
  Game:['Anyone need a waypoint before we head out?','Ready when you are.','I will open a portal when I get there.'],
  Communities:['Anyone joining our community runs tonight?','Happy to help with builds and quests.','Room for one more in our next run.'],
  Lobby:['Anyone starting a fresh character today?','Nice runs everyone, thanks for the party!','What is the current Terror Zone?','Back after a break. Good to see the lobby busy.','Looking for a relaxed group for a few runs.'],
  Clan:['Clan stash has spare leveling gear.','We still have two spots for tonight.','Meet in Act V when you are ready.','Great teamwork on that last run!','Who needs help gearing an alternate character?'],
  Trading:['FT 4os Monarch, looking for runes.','ISO lightning skiller, whisper your price.','Selling a keyset, open to offers.','Looking for a Raven Frost with good dexterity.','FT spare Spirit sword for a new player.'],
  PvP:['Duel arena is open, come warm up.','Anyone interested in low-level duels?','Looking for another team for 2v2.','Good duel! Want a rematch?','Meet outside town when both players are ready.'],
  Farming:['Next Chaos run starts in a minute.','Pits are taken, Ancient Tunnels still open.','Need a teleporter for Baal runs.','Found a rune! Staying for five more runs.','Cow portal is open. Please wait for the party.'],
  Quest:['Need help rescuing Anya on Hell.','Act II staff assembled. Ready for Duriel.','Anyone need the Diablo quest?','Starting a fresh Act I walk, all welcome.','Thanks for the waypoint! Moving to Act IV.'],
  Private:['Are you still looking for that item?','I have a spot open if you want to join.','Thanks for the trade!','Give me a minute, finishing this run.','Send me the game name when you are ready.','Found something that might help your build.']
 };
 const messagePools={},messageQueues={},lastMessages={};
 function nextDemoMessage(channel){
  const key=activeRealm+':'+channel+(channel==='Game'?':'+currentGameChatKey():'');
  if(!messagePools[key]){
   const existing=Array.from(chatLog.querySelectorAll('p')).filter(message=>message.dataset.channel===channel&&!message.matches('.private-outgoing,.chat-game-invite,.chat-build-share'));
   const pool=existing.map(message=>{
    const sender=message.querySelector('.player-name');if(!sender)return null;
    const copy=message.cloneNode(true);copy.querySelectorAll('.player-name,.channel-tag,.community-tag,time').forEach(node=>node.remove());
    return {character:sender.dataset.character,battletag:sender.dataset.battletag,text:copy.textContent.trim()};
   }).filter(Boolean);
   const people=pool.length?[...pool]:[{character:activeRealm==='Europe'?'OakKnight':activeRealm==='Asia'?'PacificRunner':'NeonRaven',battletag:'DemoPlayer#2400'}];
   extraMessages[channel].forEach((text,index)=>pool.push({...people[index%people.length],text}));
   pool.push(...getDemoBuildSamples(channel));
   messagePools[key]=pool;
  }
  if(!messageQueues[key]?.length){
   const queue=[...messagePools[key]];
   for(let index=queue.length-1;index>0;index--){const other=Math.floor(Math.random()*(index+1));[queue[index],queue[other]]=[queue[other],queue[index]];}
   if(queue.length>1&&queue[queue.length-1].text===lastMessages[key]){[queue[0],queue[queue.length-1]]=[queue[queue.length-1],queue[0]];}
   messageQueues[key]=queue;
  }
  const sample=messageQueues[key].pop();lastMessages[key]=sample.text;return sample;
 }

 function markVisibleRead(){if(chatIsVisible())applyChatChannel();}
 document.querySelector('[data-chat-view="lobby"]').addEventListener('click',markVisibleRead);
 document.addEventListener('visibilitychange',markVisibleRead);
 let demoMessageCount=0;
 let gameNoticeTicks=0;
 setInterval(()=>{
  if(document.hidden||document.body.classList.contains('intro-active')||document.body.classList.contains('offline-character')||joinLoadingActive||document.querySelector('dialog[open]:not(#market-shop,.docked-inspect)'))return;
  if(document.getElementById('market-shop').open&&++gameNoticeTicks%3===0&&nextGameTerrorZoneNotice())return;
  if(++demoMessageCount%4===0){
   const openGames=gamesForCharacter().filter(game=>!game.shopItem&&!gameEntryProblem(game));
   if(openGames.length){
    const game=openGames[Math.floor(Math.random()*openGames.length)];
    const inviteTexts={Farming:'Running a few more, got room if anyone wants in.',Quest:'Could use a hand with quests. Anyone up for it?',PvP:'Anyone up for some friendly duels?',Trading:'Trading in town if anyone wants to stop by.'};
    postGameInvite(game,game.activity,{character:'PartyLeader',text:inviteTexts[game.activity]});return;
   }
  }
  const availableChannels=document.getElementById('market-shop').open?[...channels,'Game']:channels;
  const channel=availableChannels[Math.floor(Math.random()*availableChannels.length)];
  const sample=nextDemoMessage(channel);
  const message=createDemoChatPost(sample,channel);
  if(channel==='Private'){message.dataset.recipient=sample.battletag;privateMessageSound.currentTime=0;privateMessageSound.play().catch(()=>{});}
  message.dataset.unread='true';
  appendChatMessage(message);
 },10000);
})();

// Open invitations from other players appear in the activity channels and All.
for(const activity of ['Farming','Quest','PvP']){
 const game=gamesForCharacter().find(entry=>entry.activity===activity&&!entry.shopItem&&!gameEntryProblem(entry));
 if(game)postGameInvite(game,activity,{character:activity==='Quest'?'ActWalker':activity==='PvP'?'DuelWarden':'ChaosRunner',text:activity==='Quest'?'Working through the acts. Anyone need the quests?':activity==='PvP'?'Got room for a few friendly duels.':'Doing a few runs, still got room.'});
}

// Show the existing chat filter panel after leaving the main menu.
document.getElementById('chat-filter-toggle').addEventListener('click',()=>{
 const menu=document.getElementById('main-menu-panel');
 if(menu.matches(':popover-open'))menu.hidePopover();
});

function closeChatFilters(){
 chatFilterPanel.classList.remove('open');
 chatFilterPanel.hidden=true;
 chatFilterButton.setAttribute('aria-expanded','false');
 chatFilterButton.setAttribute('aria-pressed','false');
 focusLobbySettings();
}
document.getElementById('chat-filter-close').addEventListener('click',closeChatFilters);
chatFilterPanel.addEventListener('keydown',event=>{
 if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeChatFilters();}
});

// Clan moderation entries are presentation-only placeholders.
(()=>{
 const menu=document.createElement('div');
 menu.id='clan-member-context';menu.hidden=true;menu.setAttribute('role','menu');menu.setAttribute('aria-label','Clan member actions');
 const heading=document.createElement('div');heading.className='clan-context-name';menu.append(heading);
 const whisper=document.createElement('button');whisper.type='button';whisper.textContent='Whisper';
 whisper.setAttribute('role','menuitem');menu.append(whisper);
 whisper.addEventListener('click',()=>{
  const name=heading.textContent;
  const sender=[...chatLog.querySelectorAll('.player-name[data-battletag]')].find(player=>player.dataset.character===name);
  close();
  beginWhisper(sender?.dataset.battletag||name,name);
 });
 for(const action of ['Promote','Demote','Kick']){
  const button=document.createElement('button');button.type='button';button.textContent=action;button.setAttribute('role','menuitem');
  button.dataset.clanAction=action;button.addEventListener('click',close);menu.append(button);
 }
 document.body.append(menu);
 let source=null;
 function close(){menu.hidden=true;}
 const rosterSelector='#clan-panel .clan-member, #communities-panel .clan-member';
 function openRosterMenu(event){
  const row=event.target.closest('.clan-member');if(!row)return;
  const community=event.currentTarget===communitiesPanel;
  const name=row.querySelector('.clan-member-name').firstChild.textContent;
  if(community&&name==='You'){close();return;}
  event.preventDefault();closePlayerMenu();closeFriendMenu();source=row;
  heading.textContent=name;
  menu.setAttribute('aria-label',community?'Community member actions':'Clan member actions');
  whisper.hidden=!community;
  const protectedRank=community?'Owner':'Clan Leader';
  const protectedMember=row.dataset.rank===protectedRank;
  menu.querySelectorAll('[data-clan-action]').forEach(button=>{
   button.disabled=protectedMember||community;
   button.title=protectedMember?protectedRank+' cannot be promoted, demoted, or kicked.':
    community?'Your community role does not allow moderation.':'';
  });
  menu.hidden=false;
  const bounds=menu.getBoundingClientRect();
  const anchor=event.clientX||event.clientY?{left:event.clientX,top:event.clientY}:row.getBoundingClientRect();
  menu.style.left=Math.max(4,Math.min(anchor.left,innerWidth-bounds.width-4))+'px';
  menu.style.top=Math.max(4,Math.min(anchor.top,innerHeight-bounds.height-4))+'px';
  const firstAction=menu.querySelector('button:not(:disabled):not([hidden])');
  if(firstAction)firstAction.focus({preventScroll:true});
 }
 document.getElementById('clan-panel').addEventListener('contextmenu',openRosterMenu);
 communitiesPanel.addEventListener('contextmenu',openRosterMenu);
 document.addEventListener('pointerdown',event=>{if(!menu.contains(event.target))close();});
 document.addEventListener('contextmenu',event=>{if(!event.target.closest(rosterSelector))close();});
 document.addEventListener('keydown',event=>{
  if(menu.hidden)return;
  if(event.key==='Escape'){event.preventDefault();close();if(source?.tabIndex>=0)source.focus({preventScroll:true});}
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){
   event.preventDefault();const buttons=[...menu.querySelectorAll('button:not(:disabled):not([hidden])')];if(!buttons.length)return;const i=buttons.indexOf(document.activeElement);
   buttons[(i+(event.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length].focus();
  }
 });
 window.addEventListener('scroll',close,true);window.addEventListener('resize',close);
})();

document.addEventListener('keydown',event=>{
 if(event.key!=='Escape'||event.defaultPrevented||communitiesPanel.closest('[hidden]')||
  document.querySelector('dialog[open], :popover-open'))return;
 const back=communitiesPanel.querySelector('.community-roster:not([hidden]) .community-back');
 if(!back)return;
 event.preventDefault();
 back.click();
});
