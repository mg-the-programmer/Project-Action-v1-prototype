// THROWAWAY UI. Two layouts inside the existing preview; scripted suggestions and memory-only decisions.
// Real inspected passages and fictional demo fixtures are kept separate.
(() => {
  const d=window.thoughtFlowData;
  const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const demoQuote='I finally finished my first creative draft. Afterwards I sat with a friend over tea, and we laughed about how nervous I had been. I felt relieved and happy to have made something.';
  const sampleAchievements=[
    {id:'achievement-demo',journal:'Tea after finishing a creative draft',title:'Finished my first creative draft',detail:'Finished a draft despite feeling nervous about starting.',quote:demoQuote},
    {id:'achievement-explain-demo',journal:'An idea finally clicked',title:'Helped someone understand a complicated idea',detail:'Used a simple example until the idea made sense to someone else.',quote:'I tried explaining the idea with an everyday example instead of more jargon. My friend said, “Now I get what you mean.” I felt proud that I could make it clear.'},
    {id:'achievement-build-demo',journal:'A small thing that works',title:'Completed a small working prototype',detail:'Turned a scattered idea into something that could be tried and reviewed.',quote:'Today I finished the small prototype I kept thinking about. It is rough, but I can finally try the whole flow instead of only talking about it. That feels like progress.'},
    {id:'achievement-journal-demo',journal:'One week of showing up',title:'Kept a journal for seven days',detail:'Made space for reflection even on a busy day.',quote:'I recorded a journal every day this week. Yesterday I was tired and only spoke for two minutes, but I still showed up. I am glad I kept this small promise to myself.'},
  ];
  const sampleReminders=[
    {id:'buddy-sample-achievement',title:'A hard day · something you finished',journal:'A small thing that works',current:'I keep starting things and leaving them unfinished. Maybe I never make anything real.',quote:sampleAchievements[2].quote,reply:['That sounds discouraging. Can I bring back one small moment?','In this sample journal, you finished a working prototype. It was rough, but you could try the whole flow. Today may still feel difficult; that moment is one piece of evidence that “never” does not tell the whole story.'],question:'Would revisiting that small finished step help today?'},
    {id:'buddy-sample-belief',title:'A belief that has changed',journal:'A smaller circle, a better conversation',current:'I used to want a big audience. Now I care more about a few people really understanding what I mean.',quote:'I want to share these ideas with as many people as possible. Having a wider audience feels like the way to know whether my thoughts connect.',reply:['Hey, this sounds like your thinking has shifted.','Your earlier sample journal wanted a wider audience. Now you are describing a smaller circle and a deeper conversation. We can remember where you started without making that old wish your current goal.'],question:'Would you keep the old thought as part of your history, rather than a direction to follow now?'},
    {id:'buddy-sample-recurring',title:'An idea with an existing home',journal:'Is this a new idea, or part of onboarding?',linkedPage:'sample-project-note',current:'Another thought: should we create a new project for Tamil onboarding? I am losing track of who is already working on what.',quote:'In this example, a teammate is already improving the first-run experience. Maybe language support is an extension of that work, rather than a separate project.',reply:['Hey, remember the onboarding work you mentioned before?','In that sample journal, a teammate was already improving the first-run experience. This new thought might belong with that project. The scope note gives you a place to compare it before creating another commitment.'],question:'Would you check the existing project and its owner first?'},
    {id:'buddy-sample-example',title:'A personal example behind a learning',journal:'A conversation that changed the onboarding idea',linkedPage:'sample-learning-note',current:'I am trying to explain the next step, but I keep adding more instructions. How could I make it easier to understand?',quote:'In this sample conversation, someone understood the labels but still did not know what to do first. It made me reconsider the onboarding idea.',reply:['This brings back that conversation about the first step.','The person in your sample journal understood the labels, but still needed a practical example. Your learning note keeps that moment alongside the story example. Maybe one small walkthrough would help here too.'],question:'Which everyday example would make this particular step clear?'},
    {id:'buddy-sample-consistency',title:'Remembering a small promise kept',journal:'One week of showing up',current:'I missed a day of journaling. It feels like I cannot stay consistent with anything.',quote:sampleAchievements[3].quote,reply:['Missing a day can feel disappointing. Want to remember a gentler example?','In this sample journal, you kept going for a week, including a tired day when you recorded only two minutes. One missed day does not erase that week. A smaller version of the habit might be something to return to.'],question:'Would a two-minute reflection feel manageable today, or do you need a break?'},
  ].map(item=>({...item,demo:true}));
  const s={demo:false,mode:'connection',reminder:'sharing',history:{},helpful:{},achievements:sampleAchievements.map(a=>({...a,demo:true,confirmed:false})),morningKept:false,morningVisited:false,
    showImage:false,reflection:'',drafts:{},followups:[],message:'',dismissTarget:null,addOpen:false};
  const initialExample=new URL(location.href).searchParams.get('example');
  if(sampleReminders.some(r=>r.id===initialExample)){s.mode='sample';s.reminder=initialExample;}
  else if(d.connections.some(c=>c.id===initialExample))s.reminder=initialExample;
  else if(initialExample==='confirmed-hard-day')s.mode='negative';
  let refresh=()=>{};
  const btn=(text,action,id='',primary=false)=>'<button type="button" data-buddy-action="'+action+'"'+(id?' data-id="'+e(id)+'"':'')+(primary?' class="primary"':'')+'>'+e(text)+'</button>';
  const source=(id,label='Read the original passage')=>'<button type="button" class="source-link" data-buddy-action="source" data-id="'+e(id)+'">'+e(label)+'</button>';
  const isHidden=id=>!!s.history[id]?.hidden;
  const keptAchievements=()=>s.achievements.filter(a=>a.confirmed&&!isHidden(a.id));
  const titleFor=id=>id==='sharing'?'Sharing your thoughts with a wider audience':id==='art-origin'?'Your earlier question about art':id==='morning-demo'?'Tea after finishing a creative draft':d.connections.find(c=>c.id===id)?.title||sampleReminders.find(item=>item.id===id)?.title||s.achievements.find(a=>a.id===id)?.title||'Earlier reminder';
  const eligible=()=>s.mode==='sample'?sampleReminders.filter(item=>!isHidden(item.id)):s.mode==='negative'?keptAchievements():d.connections.filter(c=>!isHidden(c.id));
  function evidence(item) {
    if(!item) return '';
    if(item.sourceId) return '<div class="buddy-evidence"><span class="eyebrow">'+e(item.title)+'</span><blockquote>'+e(item.oldQuote)+'</blockquote>'+source(item.sourceId)+'<p class="caption">Your original Tamil + English is retained.</p></div>';
    return '<div class="buddy-evidence"><span class="eyebrow">'+(item.demo?'Fictional demo journal':e(item.journal))+'</span><blockquote>'+e(item.quote)+'</blockquote>'+source(item.id)+'<p class="caption">'+(item.demo?'An invented example to try this flow.':'Recorded by you in this preview.')+'</p></div>';
  }
  function reminderItem() { const items=eligible();return items.find(i=>i.id===s.reminder)||items[0]; }
  const reflectionContext=()=>s.mode+':'+(reminderItem()?.id||'empty');
  function reminderText(item) {
    if(item.reply)return item.reply.map(p=>'<p>'+e(p)+'</p>').join('')+'<p class="buddy-question">'+e(item.question)+'</p>';
    if(s.mode==='negative'&&item.id!=='achievement-demo') return '<p>I hear how hard this feels. Would it help to revisit one achievement you chose to keep?</p><p>You recorded <strong>'+e(item.title)+'</strong>. Your original words are below. This moment doesn’t erase how you feel today; you can decide whether it offers a useful perspective.</p><p class="buddy-question">Does this feel relevant to what you’re going through?</p>';
    if(s.mode==='negative') return '<p>I hear that finishing feels hard right now. Can I remind you of one moment?</p><p>You wrote that you <strong>finished your first creative draft</strong>, even though you had been nervous. That doesn’t make today easy, but “I never finish anything” leaves out something you already did.</p><p class="buddy-question">Does that moment still feel relevant to you today?</p>';
    if(item.id==='sharing') return '<p>Hey, remember when you wanted to share your thoughts with a wider audience?</p><p>That came up in your earlier journal. Now you’re exploring how a story could help someone understand another person’s pain. I wonder if these are connected: <strong>you want your ideas to reach someone and make sense to them.</strong></p><p class="buddy-question">Does that still feel like what you’re trying to do?</p>';
    if(item.id==='art-origin') return '<p>Hey, this reminded me of your earlier question about distraction and making art.</p><p>Today you’re asking how a story can express pain. It might be a new angle on that old question. <strong>We can keep both thoughts beside each other</strong> without deciding that either is your final view.</p><p class="buddy-question">Has your thinking about art changed since then?</p>';
    return '<p>Hey, your follow-up already gave this thought a clearer direction.</p><p>You said the theme was <strong>seeing other people’s point of view.</strong> That may help you return to this story idea when the larger reflection feels tangled.</p><p class="buddy-question">Would you keep that direction, or has it changed?</p>';
  }
  function connectionMessage(item) {
    if(item.id==='sharing')return '<p>Hey, remember when you wanted to share your thoughts with a wider audience?</p><p>This journal brought that back to me. You’re wondering how a story could help someone understand another person’s pain. Maybe the thread is <strong>wanting your thoughts to really reach someone.</strong></p><p class="buddy-question">Does that still feel like what you’re trying to do?</p>';
    if(item.id==='art-origin')return '<p>This takes me back to your earlier question about distraction and making art.</p><p>Now you’re exploring how art can express pain. It feels like <strong>another angle on the same question you were sitting with.</strong> We can keep both thoughts together as your thinking evolves.</p><p class="buddy-question">Has your view of art changed since then?</p>';
    return '<p>Hey, you already gave this reflection a direction in your follow-up.</p><p>You said you wanted to show <strong>other people’s point of view.</strong> That could help you find your way back to the story idea when the larger reflection feels tangled.</p><p class="buddy-question">Would you still follow that direction, or has it changed?</p>';
  }
  function connectionCard(c,confirmed=false) {
    return '<article class="connection-buddy" aria-label="'+e(c.title)+'" data-reminder="'+e(c.id)+'"><div class="buddy-avatar" aria-hidden="true">✦</div><div class="connection-buddy-body"><div class="connection-buddy-heading"><span class="eyebrow">A moment to remember</span><span class="tag '+(confirmed?'confirmed':'suggested')+'">'+(confirmed?'Confirmed connection':'Possible connection')+'</span></div><div class="connection-buddy-voice">'+connectionMessage(c)+'</div><details class="connection-buddy-evidence"><summary>What reminded me of this?</summary><p class="caption">'+e(c.title)+'</p><blockquote class="passage">Earlier: “'+e(c.oldQuote)+'”</blockquote><blockquote class="passage">Here: “'+e(c.currentQuote)+'”</blockquote><div class="connection-buddy-sources">'+source(c.sourceId,'Read the earlier journal')+'<button type="button" class="source-link" data-source="current-journal" data-quote="'+e(c.currentQuote)+'">Read this journal moment</button></div><p class="caption">'+e(c.relation)+(c.id==='perspectives'?' · Same original journal; this link uses your later clarification.':'')+'</p></details><div class="buddy-actions">'+btn(s.helpful[c.id]?'Glad that helped ✓':'That helps','helpful',c.id)+btn('Mark irrelevant','dismiss',c.id)+'</div></div></article>';
  }
  function history(ids=null) {
    const rows=Object.entries(s.history).filter(([id])=>!ids||ids.includes(id));
    return '<details class="buddy-history"><summary>Changed or irrelevant reminders <span class="caption">'+rows.filter(([,r])=>r.hidden).length+'</span></summary>'+(rows.length?rows.map(([id,r])=>'<div class="history-row"><span class="tag">'+(r.hidden?'No longer resurfaced':'Restored')+'</span><h3>'+e(titleFor(id))+'</h3>'+r.comments.map(c=>'<p>'+e(c.reason)+'</p><blockquote>'+e(c.comment)+'</blockquote>').join('')+'<p class="caption">This session · original source and earlier comments retained</p>'+source(d.connections.find(c=>c.id===id)?.sourceId||id,'Read the preserved source')+(r.hidden?'<div>'+btn('Make relevant again','restore',id)+'</div>':'')+'</div>').join(''):'<p class="caption">Your comments will stay here. The old journal is kept even when the reminder no longer fits.</p>')+'</details>';
  }
  function demoControl() {
    if(new URL(location.href).searchParams.get('view')==='Achievements')return '<p class="demo-control caption">Sample achievements are fictional. Confirm one to try it as a buddy reminder.</p>';
    return '<div class="demo-control"><span class="caption">'+(s.demo?'Demo journal enabled · invented, not your history':'Use a fictional journal to try the achievement and morning flows')+'</span>'+btn(s.demo?'Turn demo off':'Try demo journal','demo')+'</div>';
  }
  function BuddyVariantA(item) {
    return '<div class="buddy-focused"><div class="buddy-current"><span class="eyebrow">'+(s.mode==='sample'?'Fictional sample · current reflection':s.mode==='negative'?'Demo reflection today':'Your current journal')+'</span><p>'+e(currentReflection(item))+'</p></div><article class="buddy-reminder"><div class="buddy-avatar" aria-hidden="true">✦</div><div><span class="eyebrow">A moment to remember</span><div class="buddy-voice">'+(item?reminderText(item):emptyReminder())+'</div>'+(item?evidence(item)+reminderActions(item):'')+'</div></article>'+followup()+history()+'</div>';
  }
  function BuddyVariantB(item) {
    return '<div class="buddy-workspace"><aside class="buddy-today"><span class="eyebrow">Current reflection</span><h2>'+(s.mode==='sample'?e(item?.title||'Sample reminders'):s.mode==='negative'?'Having a hard moment':'After watching Kadhal Konden')+'</h2><p>'+e(currentReflection(item))+'</p><span class="tag">'+(s.mode==='connection'?'Your actual journal':'Fictional sample')+'</span>'+followup()+'</aside><article class="buddy-conversation"><span class="eyebrow">Your buddy</span><div class="buddy-voice">'+(item?reminderText(item):emptyReminder())+'</div>'+(item?reminderActions(item):'')+history()+'</article><aside class="buddy-source-column"><h3>The moment behind this</h3>'+(item?evidence(item):'<p class="caption">A confirmed, relevant source will appear here.</p>')+'</aside></div>';
  }
  const currentReflection=item=>s.mode==='sample'?item?.current||'All sample reminders have been marked irrelevant.':s.mode==='negative'?'“I never finish anything. Maybe I’m just not capable.”':d.journal.summary;
  function emptyReminder() {return s.mode==='negative'?'<p>I hear that this feels difficult. I don’t have an achievement available for a relevant reminder here yet.</p><p>We can leave room for how you feel and review the earlier journal when you’re ready.</p>'+btn('Review achievements','page','Achievements'): '<p>The earlier reminders have been marked irrelevant. Your comments and original journals are still available below.</p>';}
  function reminderActions(item) {return '<div class="buddy-actions">'+btn(s.helpful[item.id]?'Glad that helped ✓':'That helps','helpful',item.id)+btn('Mark irrelevant','dismiss',item.id)+(eligible().length>1?btn('Another moment','another'):'')+(item.linkedPage?'<button type="button" class="source-link" data-journal-open="'+e(item.linkedPage)+'">Open the related note →</button>':'')+'</div>';}
  function followup() {return '<details class="buddy-followup"><summary>Add how you see it now</summary><form data-buddy-form="reflection"><label for="buddy-reflection">Your follow-up reflection</label><textarea id="buddy-reflection" name="reflection" required rows="3" placeholder="What changed? What do you want to remember now?">'+e(s.drafts[reflectionContext()]||'')+'</textarea><button class="primary" type="submit">Keep this follow-up</button></form>'+s.followups.filter(t=>t.context===reflectionContext()).map(t=>'<div class="followup-entry"><span class="caption">Your words · this session</span><p>'+e(t.text)+'</p></div>').join('')+'</details>';}
  function buddy(variant) {
    const item=reminderItem();
    const picker='<div class="buddy-example-picker"><label for="buddy-example">Choose a buddy example</label><select id="buddy-example"><optgroup label="Your inspected journal connections">'+d.connections.map(c=>'<option value="'+e(c.id)+'"'+(s.mode==='connection'&&item?.id===c.id?' selected':'')+'>'+e(c.shortLabel)+'</option>').join('')+'</optgroup><optgroup label="Fictional sample reflections">'+sampleReminders.map(r=>'<option value="'+r.id+'"'+(isHidden(r.id)?' disabled':'')+(s.mode==='sample'&&item?.id===r.id?' selected':'')+'>'+e(r.title)+(isHidden(r.id)?' · irrelevant':'')+'</option>').join('')+'</optgroup>'+(s.mode==='negative'?'<option value="confirmed-hard-day" selected>Hard day · confirmed achievements</option>':'')+'</select><p class="caption">3 existing connections · 5 fictional conversations</p></div>';
    return '<div class="buddy-page-heading"><div><div class="eyebrow">Journal Reflection Review</div><h1>A buddy who remembers.</h1><p>Old moments, in your own words. You decide what still fits.</p></div><div class="buddy-mode" role="group" aria-label="Reflection scenario">'+btn('Connect my journal','connect')+btn('Try a hard-day reflection','negative')+'</div></div>'+picker+(s.mode==='sample'?'<div class="buddy-demo-note">Fictional conversation · scripted response and illustrative journal. It does not confirm an achievement or describe your personal history.</div>':s.mode==='negative'?'<div class="buddy-demo-note">Fictional hard-day reflection · scripted preview using achievements you confirmed. You decide whether the reminder fits.</div>':'')+(variant==='workspace'?BuddyVariantB(item):BuddyVariantA(item))+(s.mode==='sample'?'':demoControl());
  }
  function achievementSeal(a) {
    const symbols={
      'achievement-demo':'<path d="m18 8 6 6-11 11-7 1 1-7Z"/><path d="m16 10 6 6"/>',
      'achievement-explain-demo':'<path d="M6 8h20v14H15l-6 5v-5H6Z"/><path d="M11 13h10M11 17h7"/>',
      'achievement-build-demo':'<rect x="5" y="7" width="22" height="19" rx="2"/><path d="M5 13h22m-15 5-3 3 3 3m8-6 3 3-3 3"/>',
      'achievement-journal-demo':'<path d="M8 5h16v23l-8-5-8 5Z"/><path d="m12 13 3 3 6-6"/>',
    };
    return '<span class="fame-seal" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'+(symbols[a.id]||'<path d="m16 5 3.4 7 7.6 1-5.5 5.4 1.3 7.6-6.8-3.6-6.8 3.6 1.3-7.6L5 13l7.6-1Z"/>')+'</svg></span>';
  }
  function achievementRow(a,spotlight=false) {
    const theme={'achievement-demo':'created','achievement-explain-demo':'connected','achievement-build-demo':'built','achievement-journal-demo':'showed-up'}[a.id]||'personal';
    const category={created:'A creative first',connected:'A moment of connection',built:'An idea made real','showed-up':'A promise kept',personal:'A personal milestone'}[theme];
    return '<article class="fame-card fame-'+theme+(a.confirmed?' on-wall':'')+(spotlight?' fame-spotlight':'')+'"><div class="fame-frame"><div class="fame-plaque"><span class="fame-category">'+category+'</span>'+achievementSeal(a)+'<h2>'+e(a.title)+'</h2>'+(spotlight?'<blockquote>“'+e(a.quote)+'”</blockquote>':'<p>'+e(a.detail)+'</p>')+'<div class="fame-rule" aria-hidden="true"></div>'+source(a.id,'Revisit this moment')+'<span class="fame-status">'+(a.demo?'Sample · ':'')+(a.confirmed?'On your wall ✓':'Awaiting your review')+'</span></div></div><div class="fame-card-actions">'+(a.confirmed?'<label><input type="checkbox" data-buddy-boost="'+e(a.id)+'"'+(!isHidden(a.id)?' checked':'')+'> Can remind me</label>':btn('Add to my wall','confirm-achievement',a.id))+'</div></article>';
  }
  function achievementForm() {return '<form class="achievement-form" data-buddy-form="achievement"><h2>An achievement worth remembering</h2><label for="achievement-title">What did you accomplish?</label><input id="achievement-title" name="title" maxlength="160" required placeholder="A concrete moment, big or small"><label for="achievement-journal">Journal title</label><input id="achievement-journal" name="journal" required placeholder="Which journal is this from?"><label for="achievement-quote">The original journal passage</label><textarea id="achievement-quote" name="quote" required rows="3" placeholder="Keep the words you used at the time"></textarea><p class="caption">Adding it confirms this as your achievement. It stays only in this preview.</p><div class="buddy-actions"><button type="submit" class="primary">Keep this achievement</button>'+btn('Cancel','cancel-add')+'</div></form>';}
  function achievements(variant) {
    const wall=variant==='workspace'&&s.achievements.length?'<div class="fame-featured-wall">'+achievementRow(s.achievements[0],true)+'<section class="fame-side-gallery" aria-label="More achievements">'+s.achievements.slice(1).map(a=>achievementRow(a)).join('')+'</section></div>':'<section class="fame-gallery" aria-label="Achievement wall">'+s.achievements.map(a=>achievementRow(a)).join('')+'</section>';
    return '<div class="buddy-page-heading fame-heading"><div><div class="eyebrow">Achievements · big and small</div><h1>Your wall of fame.</h1><p>A place for the moments you deserve to remember.</p></div>'+btn('Add an achievement','add-achievement','',true)+'</div>'+(s.addOpen?achievementForm():'')+'<div class="fame-wall">'+wall+'</div><p class="caption milestone-summary">'+s.achievements.filter(a=>a.confirmed).length+' on your wall · '+s.achievements.filter(a=>!a.confirmed).length+' awaiting your review · '+keptAchievements().length+' available for buddy reminders</p>'+history()+demoControl();
  }
  function morning(variant) {
    const hidden=isHidden('morning-demo');
    const active=s.demo&&!hidden;
    const scene=active?'<figure class="morning-scene">'+(s.showImage?'<img src="./morning-demo.generated.png" alt="AI watercolor interpretation of two friends sharing tea beside a notebook after finishing a creative draft">':'<div class="scene-before"><span aria-hidden="true">☀</span><h2>Bring the feeling back.</h2><p>A gentle illustration of this journal’s scene.</p>'+btn('Imagine this moment','imagine','',true)+'</div>')+'<figcaption>'+(s.showImage?'AI-generated illustration · fictional demo journal · scene details imagined':'Preview a scene from the fictional demo journal')+'</figcaption></figure>':'<div class="morning-scene morning-empty"><span aria-hidden="true">☀</span><h2>'+(hidden?'This moment is no longer in your mornings.':'Choose a happy moment to return to.')+'</h2><p>Your current movie reflection has not been labeled happy. You decide which moments belong here.</p>'+(!s.demo?btn('Try demo journal','demo','',true):'')+'</div>';
    const text=active?'<article class="morning-story"><span class="tag '+(s.morningKept?'confirmed':'suggested')+'">Fictional demo · '+(s.morningKept?'Chosen for mornings':'Preview, awaiting your choice')+'</span><h2>You made something. Then you shared a little joy.</h2><blockquote>“'+e(demoQuote)+'”</blockquote><p class="morning-whisper">A small moment you can spend a little time with before the day starts.</p>'+source('morning-demo','Read the journal')+'<div class="buddy-actions">'+(s.morningKept?btn(s.morningVisited?'Revisited today ✓':'I spent a moment here','visited','',true):btn('Keep for my mornings','keep-morning','',true))+btn('Mark irrelevant','dismiss','morning-demo')+'</div><label class="morning-toggle"><input type="checkbox" data-buddy-image'+(s.showImage?' checked':'')+'> Show the illustration</label><p class="caption">Original audio wasn’t supplied for this demo.</p></article>':'';
    return '<div class="buddy-page-heading"><div><div class="eyebrow">Morning happy moments</div><h1>A gentle place to start.</h1><p>One happy memory. A little space to relive it.</p></div><span class="tag">'+(s.morningKept&&!hidden&&s.demo?'1 chosen moment':'No chosen moments yet')+'</span></div><div class="morning-layout '+(variant==='workspace'?'morning-side-by-side':'')+'">'+scene+text+'</div>'+history()+demoControl();
  }
  function feedbackDialog(id) {
    s.dismissTarget=id;
    const dialog=document.getElementById('buddy-dialog');
    dialog.innerHTML='<form data-buddy-form="dismiss"><div class="eyebrow">You can change your mind</div><h2>This reminder doesn’t fit anymore.</h2><p>'+e(titleFor(id))+'</p><label for="irrelevant-reason">Why is it irrelevant?</label><select id="irrelevant-reason" name="reason"><option>My thinking has changed</option><option>This connection doesn’t fit</option><option>I don’t want this resurfaced</option></select><label for="irrelevant-comment">What should your buddy understand?</label><textarea id="irrelevant-comment" name="comment" rows="4" required placeholder="Explain what has changed or what the reminder missed"></textarea><p class="caption">This stops the reminder from resurfacing. The original journal and your comment are kept. You can restore it later.</p><div class="buddy-actions"><button class="primary" type="submit">Mark irrelevant & keep comment</button>'+btn('Cancel','close-dialog')+'</div></form>';
    dialog.showModal();
  }
  function openSource(id) {
    const dialog=document.getElementById('source-dialog');
    const target=document.getElementById('source-content');
    const actual=d.inspectedConversations.find(c=>c.id===id);
    const a=s.achievements.find(x=>x.id===id)||sampleReminders.find(x=>x.id===id);
    target.innerHTML=actual?'<h2>'+e(actual.title)+'</h2><p class="caption">Conversation ID: '+e(actual.id)+'</p><div class="source-body">'+e(actual.passage)+'</div><a href="https://chatgpt.com/c/'+actual.id+'" target="_blank" rel="noopener noreferrer">Open the original conversation</a>':'<h2>'+e(a?.journal||'Tea after finishing a creative draft')+'</h2><span class="tag">'+(a&&!a.demo?'Your entry in this preview':'Fictional demo journal · not your personal history')+'</span><div class="source-body">'+e(a?.quote||demoQuote)+'</div><p class="caption">'+(a&&!a.demo?'You provided this quote and confirmed the milestone.':'Invented fixture. No real conversation ID, audio or date is claimed.')+'</p>';
    dialog.showModal();
  }
  function enableDemo() {
    s.demo=true;
    if(!s.achievements.some(a=>a.id==='achievement-demo'))s.achievements.push({id:'achievement-demo',demo:true,confirmed:false,journal:'Tea after finishing a creative draft',title:'Finished my first creative draft',detail:'A finished step, despite feeling nervous. From the fictional demo journal.',quote:demoQuote});
  }
  function commit(message='') {s.message=message;const url=new URL(location.href);if(url.searchParams.get('view')==='Buddy'){url.searchParams.set('example',s.mode==='negative'?'confirmed-hard-day':reminderItem()?.id||s.reminder);window.history.replaceState(null,'',url);}refresh();document.getElementById('thought-flow-announcement').textContent=message;}
  document.addEventListener('click',event=>{
    const t=event.target.closest('[data-buddy-action]');if(!t)return;
    const action=t.dataset.buddyAction,id=t.dataset.id;
    if(action==='open-memory'){s.mode='connection';s.reminder=id;window.thoughtFlowNavigate('Buddy');return;}
    if(action==='page'){window.thoughtFlowNavigate(id);return;}
    if(action==='source'){openSource(id);return;}
    if(action==='dismiss'){feedbackDialog(id);return;}
    if(action==='close-dialog'){document.getElementById('buddy-dialog').close();return;}
    if(action==='demo'){if(s.demo){s.demo=false;s.mode='connection';}else enableDemo();}
    if(action==='negative'){enableDemo();s.mode='negative';s.reminder='achievement-demo';}
    if(action==='connect'){s.mode='connection';s.reminder='sharing';}
    if(action==='another'){const items=eligible();const i=items.findIndex(c=>c.id===s.reminder);s.reminder=items[(i+1)%items.length]?.id;}
    if(action==='helpful'){s.helpful[id]=true;commit('Glad that moment helped. You can return to its original passage whenever you need it.');return;}
    if(action==='restore'){s.history[id].hidden=false;commit('Reminder restored. Your earlier comment is kept in history.');return;}
    if(action==='confirm-achievement'){s.achievements.find(a=>a.id===id).confirmed=true;commit('Added to your wall of fame. Your buddy can bring this moment back when it helps.');return;}
    if(action==='add-achievement')s.addOpen=true;
    if(action==='cancel-add')s.addOpen=false;
    if(action==='imagine')s.showImage=true;
    if(action==='keep-morning'){s.morningKept=true;commit('You chose this moment for mornings.');return;}
    if(action==='visited'){s.morningVisited=true;commit('A moment revisited. Start the day at your own pace.');return;}
    commit();
  });
  document.addEventListener('change',event=>{
    const t=event.target;
    if(t.id==='buddy-example'){if(t.value==='confirmed-hard-day'){s.mode='negative';}else{s.mode=sampleReminders.some(r=>r.id===t.value)?'sample':'connection';s.reminder=t.value;}commit('Example changed. Your relevance choices are preserved.');}
    if(t.hasAttribute('data-buddy-image')){s.showImage=t.checked;commit();}
    if(t.dataset.buddyBoost){if(t.checked){if(s.history[t.dataset.buddyBoost])s.history[t.dataset.buddyBoost].hidden=false;commit();}else{t.checked=true;feedbackDialog(t.dataset.buddyBoost);}}
  });
  document.addEventListener('input',event=>{if(event.target.id==='buddy-reflection')s.drafts[reflectionContext()]=event.target.value;});
  document.addEventListener('submit',event=>{
    const form=event.target;if(!form.dataset.buddyForm)return;event.preventDefault();const f=new FormData(form);
    if(form.dataset.buddyForm==='dismiss'){
      const comment=String(f.get('comment')).trim();if(!comment){form.querySelector('textarea').value='';form.reportValidity();return;}
      s.history[s.dismissTarget]={hidden:true,comments:[...(s.history[s.dismissTarget]?.comments||[]),{reason:String(f.get('reason')),comment}]};document.getElementById('buddy-dialog').close();
      commit('Marked irrelevant. It will stop resurfacing in this preview; your comment and the old source remain.');
    }
    if(form.dataset.buddyForm==='reflection'){const text=String(f.get('reflection')).trim();if(!text)return;s.followups.push({context:reflectionContext(),text});delete s.drafts[reflectionContext()];commit('Your follow-up was kept beside this reflection.');}
    if(form.dataset.buddyForm==='achievement'){
      const title=String(f.get('title')).trim(),quote=String(f.get('quote')).trim(),journal=String(f.get('journal')).trim();if(!title||!quote||!journal)return;
      s.achievements.push({id:'manual-'+(s.achievements.length+1),confirmed:true,demo:false,title,quote,journal,detail:'Confirmed by you from the journal passage you provided.'});s.addOpen=false;commit('Your achievement and its original passage were kept in this preview.');
    }
  });
  window.buddyPrototype={connectionCard,isConnectionRelevant:id=>!isHidden(id),connectionHistory:()=>history(d.connections.map(c=>c.id)),bind(fn){refresh=fn;},render(page,variant){return '<section class="buddy-surface">'+(page==='Achievements'?achievements(variant):page==='Morning'?morning(variant):buddy(variant))+(s.message?'<div class="buddy-feedback" role="status">'+e(s.message)+'</div>':'')+'<footer class="buddy-state">Preview state · '+keptAchievements().length+' achievements eligible for reminders · '+Object.values(s.history).filter(r=>r.hidden).length+' reminders excluded · '+(s.demo&&s.morningKept&&!isHidden('morning-demo')?'1':'0')+' morning memories · reload resets choices</footer></section>';}};
})();
