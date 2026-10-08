// PROTOTYPE: Guided walkthrough and one-screen workspace on the current preview route.
// Real source evidence, reviewable interpretations. Temporary state; no production APIs or persistence.
(() => {
  const data=window.thoughtFlowData;
  const app=document.getElementById('thought-flow-app');
  const announceEl=document.getElementById('thought-flow-announcement');
  const dialog=document.getElementById('source-dialog');
  const sourceContent=document.getElementById('source-content');
  const variants=['guided','workspace'];
  const names={guided:'Guided walkthrough',workspace:'One-screen workspace'};
  const initialVariant=new URL(location.href).searchParams.get('variant');
  const pages=['NewJournal','Batch','Flow','Buddy','Journals','Achievements','Morning'];
  const initialPage=new URL(location.href).searchParams.get('view');
  const state={page:pages.includes(initialPage)?initialPage:'Buddy',variant:variants.includes(initialVariant)?initialVariant:'guided',phase:0,selected:'overview',connectionIndex:0,
    checked:Object.fromEntries(data.proposals.map(p=>[p.id,p.checked])),links:Object.fromEntries(data.connections.map(c=>[c.id,true])),
    saved:[],savedLinks:[],project:false,taskDone:false,lane:'Later',show:{origin:true,examples:true,learnings:true,graph:false}};
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const button=(label,action,primary=false,disabled=false)=>'<button type="button" data-action="'+action+'"'+(primary?' class="primary"':'')+(disabled?' disabled':'')+'>'+esc(label)+'</button>';
  const sourceLink=(id='current-journal',label='Read original journal',quote='')=>'<button type="button" class="source-link" data-source="'+esc(id)+'"'+(quote?' data-quote="'+esc(quote)+'"':'')+'>'+esc(label)+'</button>';
  const availableConnections=()=>data.connections.filter(c=>window.buddyPrototype.isConnectionRelevant(c.id));
  const visibleLinks=()=>state.savedLinks.filter(c=>window.buddyPrototype.isConnectionRelevant(c.id));
  function sourcePanel() {
    return '<div class="sheet-head"><div><div class="eyebrow">Actual journal · '+data.journal.language+'</div><h2>'+esc(data.journal.title)+'</h2></div><span class="tag">Your words</span></div><p class="quote" lang="ta">“'+esc(data.journal.excerpt)+'”</p><p class="english">'+esc(data.journal.summary)+'</p><div class="evidence">'+sourceLink()+'<p class="caption">Original text retained · audio was not supplied.</p></div>'+(state.phase===0?'<div class="callout">Finish the reflection when you are ready to organize it.</div>':'');
  }
  function extractedParts() {
    return '<div class="sheet-head"><div><div class="eyebrow">Suggested structure</div><h2>One journal, three threads.</h2></div></div>'+data.journal.parts.map(part=>'<div class="thread-row"><span class="tag">'+part.kind+'</span><h3>'+esc(part.title)+'</h3><p>'+esc(part.meaning)+'</p></div>').join('')+'<div class="callout"><strong>No automatic task.</strong> A question stays a question. A possible story stays an idea until you choose to pursue it.</div>';
  }
  function connectionsPanel() {
    const connections=availableConnections();
    const c=connections.find(item=>item===data.connections[state.connectionIndex])||connections[0];
    return '<div class="sheet-head"><div><div class="eyebrow">Earlier conversations · '+connections.length+' connections</div><h2>Hey, this brought something back.</h2></div></div>'+(c?'<div class="connection-tabs" aria-label="Inspect a connection">'+connections.map(item=>'<button class="tiny '+(c.id===item.id?'selected':'')+'" type="button" data-connection="'+data.connections.indexOf(item)+'" aria-pressed="'+(c.id===item.id)+'">'+esc(item.shortLabel)+'</button>').join('')+'</div>'+window.buddyPrototype.connectionCard(c):'<div class="callout">No relevant reminders right now. Your earlier journals and comments are kept below.</div>')+window.buddyPrototype.connectionHistory()+'<div class="evidence"><div class="eyebrow">Project match</div><p class="caption">No existing story project established. Related thoughts can support a new idea without becoming the same project.</p></div>';
  }
  const selectedCount=()=>data.proposals.filter(p=>state.checked[p.id]).length+availableConnections().filter(c=>state.links[c.id]).length;
  function reviewPanel() {
    return '<div class="sheet-head"><div><div class="eyebrow">Review</div><h2>Choose what to keep.</h2></div><span class="tag suggested">Not saved</span></div>'+data.proposals.map(p=>'<div class="proposal"><input type="checkbox" id="keep-'+p.id+'" data-keep="'+p.id+'"'+(state.checked[p.id]?' checked':'')+'><label for="keep-'+p.id+'"><span class="tag">'+p.kind+'</span><h3>'+esc(p.title)+'</h3><details class="proposal-detail"><summary>Source & placement</summary><p>'+esc(p.detail)+'</p><blockquote class="passage">“'+esc(p.quote)+'”</blockquote></details></label></div>').join('')+(availableConnections().length?'<div class="evidence"><div class="eyebrow">Connections to keep</div>'+availableConnections().map(c=>'<div class="proposal"><input type="checkbox" id="link-'+c.id+'" data-link="'+c.id+'"'+(state.links[c.id]?' checked':'')+'><label for="link-'+c.id+'"><h3>'+esc(c.shortLabel)+'</h3><p>'+esc(c.title)+'</p></label></div>').join('')+'</div>':'')+'<p class="review-count">'+selectedCount()+' selected · nothing saved until you confirm</p>';
  }
  function collectionList() {
    const collections=[['overview','Overview','Your thought in context'],['ideas','Ideas',state.saved.filter(p=>p.collection==='ideas').length+' saved'],['knowledge','Learnings',state.saved.filter(p=>p.collection==='knowledge').length+' saved'],['questions','Open questions',state.saved.filter(p=>p.collection==='questions').length+' saved'],['examples','My examples',state.saved.filter(p=>p.collection==='examples').length+' saved'],['connections','Connections',visibleLinks().length+' confirmed']];
    return '<aside class="collections" aria-label="Thought collections"><div class="eyebrow">Organized thoughts</div>'+collections.map(([key,label,detail])=>'<button type="button" class="collection-link '+(state.selected===key?'selected':'')+'" data-collection="'+key+'" aria-pressed="'+(state.selected===key)+'">'+label+'<span class="caption">'+esc(detail)+'</span></button>').join('')+(state.project?'<div class="eyebrow">Projects</div><button type="button" class="collection-link '+(state.selected==='project'?'selected':'')+'" data-collection="project">Develop the bystander story<span class="caption">'+state.lane+'</span></button>':'')+'</aside>';
  }
  function record(p,compact=false) { return '<div class="record-row"><span class="tag">'+p.kind+' · '+esc(p.topic)+'</span><p class="record-title">'+esc(p.title)+'</p>'+(compact!==true?'<p class="caption">'+esc(p.detail)+'</p>':'')+sourceLink('current-journal','Original Tamil + English passage',p.quote)+'</div>'; }
  function customize() {
    return '<details class="customize"><summary>Customize</summary><div class="customize-options"><p class="eyebrow">Show in overview</p>'+Object.entries({origin:'Original journal',examples:'My examples',learnings:'Related learnings',graph:'Connections graph'}).map(([key,label])=>'<label><input type="checkbox" data-show="'+key+'"'+(state.show[key]?' checked':'')+'>'+label+'</label>').join('')+'</div></details>';
  }
  function graph() {
    const nodes=visibleLinks().map((c,i)=>({...c,...[{x:90,y:45,tx:15,ty:25},{x:450,y:50,tx:355,ty:30},{x:270,y:200,tx:210,ty:225}][i]}));
    const topics=[...(state.saved.some(p=>p.collection==='questions')?[{x:90,y:160,tx:15,ty:183,label:'Ethics questions'}]:[]),...(state.saved.some(p=>p.collection==='knowledge'||p.collection==='ideas')?[{x:440,y:160,tx:355,ty:183,label:'Art & storytelling'}]:[])];
    return '<svg class="graph" viewBox="0 0 540 240" role="img" aria-label="Confirmed connections between this journal and the selected records">'+[...nodes,...topics].map(n=>'<line x1="270" y1="105" x2="'+n.x+'" y2="'+n.y+'"/>').join('')+'<circle class="hub" cx="270" cy="105" r="8"/><text x="215" y="88">Current journal</text>'+nodes.map(n=>'<circle cx="'+n.x+'" cy="'+n.y+'" r="6"/><text x="'+n.tx+'" y="'+n.ty+'">'+esc(n.shortLabel)+'</text>').join('')+topics.map(n=>'<circle cx="'+n.x+'" cy="'+n.y+'" r="5"/><text x="'+n.tx+'" y="'+n.ty+'">'+n.label+'</text>').join('')+'</svg>';
  }
  function overview() {
    const idea=state.saved.find(p=>p.id==='story');
    return '<article class="context"><h2>After watching Kadhal Konden</h2><p>One reflection, with a clear place for each thought.</p>'+(state.phase!==3?'<div class="callout">Awaiting review. Nothing has joined your organized collections yet.</div>':'')+'<div class="home-grid"><section class="context-section"><h3>What needs your attention?</h3>'+(idea?'<div class="record-row"><span class="tag">Idea · '+state.lane+'</span><p>'+esc(idea.title)+'</p><div class="actions">'+(state.project?button('Open the project','open-project'):button('Choose to pursue this idea','make-project'))+'</div></div>':'<p class="caption">Review the story idea before choosing to pursue it.</p>')+(state.saved.some(p=>p.collection==='questions')?'<div class="record-row"><p>Explore fairness and accountability</p><p class="caption">'+state.saved.filter(p=>p.collection==='questions').length+' open question'+(state.saved.filter(p=>p.collection==='questions').length===1?'':'s')+' · no settled belief inferred</p></div>':'')+'</section><section class="context-section">'+(state.show.origin?'<h3>Where this began</h3>'+sourceLink():'')+(visibleLinks().length?'<h3 class="connections-heading">Earlier thoughts it connects to</h3>'+visibleLinks().map(c=>'<div class="mini-link">'+sourceLink(c.sourceId,c.title+' ↗')+'<p class="caption">'+esc(c.shortLabel)+'</p></div>').join(''):'')+'</section>'+(state.show.learnings?'<section class="context-section"><h3>Related learnings</h3>'+state.saved.filter(p=>p.collection==='knowledge').map(p=>record(p,true)).join('')+(state.saved.some(p=>p.collection==='knowledge')?'':'<p class="caption">Confirm a learning to see it here.</p>')+'</section>':'')+(state.show.examples?'<section class="context-section"><h3>My life example</h3>'+state.saved.filter(p=>p.collection==='examples').map(p=>record(p,true)).join('')+(state.saved.some(p=>p.collection==='examples')?'':'<p class="caption">Your experience stays distinct from the film characters.</p>')+'</section>':'')+'</div>'+(state.show.graph?'<div class="context-section"><h3>Connections</h3>'+graph()+'</div>':'')+'</article>';
  }
  function project() {
    return '<article class="context"><div class="workspace-title"><h2>Develop the bystander story</h2><label for="focus-lane" class="sr-only">Focus lane</label><select id="focus-lane" data-change="lane">'+['Now','Next','Later'].map(lane=>'<option'+(state.lane===lane?' selected':'')+'>'+lane+'</option>').join('')+'</select></div><p>Chosen outcome: develop a short fictional premise exploring suffering, responsibility and the people affected.</p><div class="context-section"><h3>Next action</h3><div class="task-line"><input type="checkbox" id="premise-task" data-complete="premise"'+(state.taskDone?' checked':'')+'><label for="premise-task">Write a three-sentence premise from the bystander’s perspective<p class="caption">Suggested starting step · created when you chose to pursue the idea</p></label></div></div><div class="context-section"><h3>Why I started</h3><p>Your question: “இதை வச்சு ஒரு கதை எடுக்கலாமா?”</p>'+sourceLink()+'</div><div class="context-section"><h3>Supporting learning</h3>'+state.saved.filter(p=>p.collection==='knowledge').map(record).join('')+'</div><div class="context-section"><h3>My examples</h3>'+state.saved.filter(p=>p.collection==='examples').map(record).join('')+'</div></article>';
  }
  function context() {
    if(state.selected==='overview') return overview();
    if(state.selected==='project') return project();
    if(state.selected==='connections') return '<article class="context"><h2>A few moments to come back to.</h2><p>These older thoughts reminded me of what you’re exploring now.</p>'+visibleLinks().map(c=>window.buddyPrototype.connectionCard(c,true)).join('')+(!visibleLinks().length?'<div class="callout">No relevant, confirmed reminders here yet.</div>':'')+window.buddyPrototype.connectionHistory()+'</article>';
    const heading={ideas:'Ideas to explore',knowledge:'Learnings by topic',questions:'Questions I am still exploring',examples:'Examples from my life'}[state.selected];
    const records=state.saved.filter(p=>p.collection===state.selected);
    return '<article class="context"><h2>'+heading+'</h2><p>Only the records you confirmed appear here.</p><div class="context-section">'+(records.length?records.map(record).join(''):'<p class="caption">No confirmed items in this preview yet.</p>')+'</div></article>';
  }
  const nextLabel=()=>['Finish reflection & find connections','Review the suggested structure','Confirm '+selectedCount()+' selected items','Organized'][state.phase];
  const header=()=>'<div class="workspace-header"><div class="workspace-title"><h2>Home</h2><label for="context-select" class="sr-only">Select collection or project</label><select id="context-select" data-change="collection">'+Object.entries({overview:'All organized thoughts',ideas:'Ideas',knowledge:'Learnings',questions:'Open questions',examples:'My examples',connections:'Connections',...(state.project?{project:'Develop the bystander story'}:{})}).map(([key,label])=>'<option value="'+key+'"'+(state.selected===key?' selected':'')+'>'+label+'</option>').join('')+'</select></div>'+customize()+'</div>';
  function GuidedVariant() {
    if(state.phase===3) return '<div class="overview-heading"><h1>Your journal now has a structure.</h1><p>You kept '+state.saved.length+' records and '+visibleLinks().length+' connections. Creating a project is a separate choice.</p></div>'+header()+'<div class="workspace-grid overview">'+collectionList()+context()+'</div><div class="nav-actions">'+button('← Back to review','back')+button('Start the walkthrough again','restart')+'</div>';
    const titles=['Start with your actual thought.','Find the earlier thoughts it connects to.','Choose what the journal becomes.'];
    const subtitles=['Keep the original words. Separate questions, learnings and creative ideas.','Compare passages, then decide whether the connection is useful.','English titles help you organize. Original Tamil + English evidence stays attached.'];
    return '<div class="intro"><div><h1>'+titles[state.phase]+'</h1><p>'+subtitles[state.phase]+'</p></div></div><ol class="steps" aria-label="Thought organization flow">'+['Journal','Connections','Review','Home'].map((label,index)=>'<li'+(index===state.phase?' aria-current="step"':'')+(index<state.phase?' class="complete"':'')+'><span class="number">'+(index<state.phase?'✓':index+1)+'</span>'+label+'</li>').join('')+'</ol><div class="guided-grid"><section class="sheet">'+(state.phase===2?extractedParts():sourcePanel())+'</section><div class="bridge" aria-hidden="true">→</div><section class="sheet">'+(state.phase===0?extractedParts():state.phase===1?connectionsPanel():reviewPanel())+'</section></div><div class="nav-actions">'+button('← Back','back',false,!state.phase)+button(nextLabel(),'next',true,state.phase===2&&!selectedCount())+'</div>';
  }
  function WorkspaceVariant() {
    return '<div class="intro"><div><h1>Your thoughts, in context.</h1><p>The organized work stays visible while you place a new journal on the right.</p></div></div>'+header()+'<div class="workspace-grid">'+collectionList()+context()+'<aside class="review-panel" aria-label="Journal review">'+(state.phase===0?sourcePanel():state.phase===1?connectionsPanel():state.phase===2?reviewPanel():'<div class="sheet-head"><div><div class="eyebrow">Reviewed by you</div><h2>Journal organized</h2></div><span class="tag confirmed">Confirmed</span></div><p>'+state.saved.length+' records · '+visibleLinks().length+' links</p><div class="evidence">'+sourceLink()+'</div>')+'<div class="actions">'+(state.phase<3?button(nextLabel(),'next',true,state.phase===2&&!selectedCount()):button('Restart this example','restart'))+(state.phase>0&&state.phase<3?button('← Back','back'): '')+'</div></aside></div>';
  }
  function render() {
    const focusId=document.activeElement?.id;
    const customizeOpen=!!app.querySelector('.customize[open]');
    const labels={NewJournal:'New journal',Batch:'Import old journals & notes',Flow:'Home',Buddy:'Your buddy',Journals:'Journals & notes',Achievements:'Achievements',Morning:'Happy mornings'};
    const icons={NewJournal:'＋',Batch:'↑',Flow:'⌂',Buddy:'✦',Journals:'▤',Achievements:'☆',Morning:'☀'};
    const sidebar='<nav class="app-sidebar" aria-label="Pages"><div class="eyebrow">Capture</div>'+pages.map((page,index)=>(index===2?'<div class="sidebar-divider"></div><div class="eyebrow">Your space</div>':'')+'<a href="?variant='+state.variant+'&view='+page+'" data-page="'+page+'" class="'+(state.page===page?'selected':'')+'"'+(state.page===page?' aria-current="page"':'')+'><span aria-hidden="true">'+icons[page]+'</span>'+labels[page]+'</a>').join('')+'<p class="sidebar-caption">Private local prototype<br>Choices stay in this session.</p></nav>';
    const body=['Batch','NewJournal'].includes(state.page)?window.intakePrototype.render(state.page,state.variant):state.page==='Journals'?window.journalsPrototype.render(state.variant):state.page==='Flow'?(state.variant==='guided'?GuidedVariant():WorkspaceVariant()):window.buddyPrototype.render(state.page,state.variant);
    app.innerHTML='<header class="topbar"><div class="brand"><span class="brand-mark" aria-hidden="true">P</span>Project Action</div><span class="caption">Private local prototype</span></header><div class="app-frame">'+sidebar+'<main class="page">'+body+'</main>'+(document.documentElement.dataset.prototype==='true'?'<nav class="switcher" aria-label="Prototype design variants"><button type="button" data-action="previous-design" aria-label="Previous design">←</button><div class="switcher-label">'+designLabel()+'<small>Design '+(variants.indexOf(state.variant)+1)+' of 2 · temporary state</small></div><button type="button" data-action="next-design" aria-label="Next design">→</button></nav>':'')+'</div>';
    if(customizeOpen&&app.querySelector('.customize')) app.querySelector('.customize').open=true;
    if(focusId&&document.getElementById(focusId)) document.getElementById(focusId).focus({preventScroll:true});
  }
  const announce=message=>{announceEl.textContent=message;};
  const designLabel=()=>['Batch','NewJournal'].includes(state.page)?{guided:'Focused intake',workspace:'Intake + context'}[state.variant]:state.page==='Journals'?{guided:'Reading page + references',workspace:'Library + linked journals'}[state.variant]:state.page==='Flow'?names[state.variant]:state.page==='Achievements'?{guided:'Gallery wall',workspace:'Featured moment'}[state.variant]:{guided:'Focused companion',workspace:'Companion + evidence'}[state.variant];
  window.thoughtFlowNavigate=page=>{
    if(!pages.includes(page))return;
    state.page=page;const url=new URL(location.href);url.searchParams.set('view',page);history.replaceState(null,'',url);render();window.scrollTo({top:0});announce('Opened '+page+'.');
  };
  window.intakePrototype.bind(render); window.buddyPrototype.bind(render); window.journalsPrototype.bind(render,()=>visibleLinks().map(c=>c.id));
  function switchVariant(direction) {
    state.variant=variants[(variants.indexOf(state.variant)+direction+variants.length)%variants.length];
    const url=new URL(location.href);url.searchParams.set('variant',state.variant);history.replaceState(null,'',url);
    render();announce(state.page==='Flow'?names[state.variant]+'. '+state.saved.length+' records saved. '+visibleLinks().length+' links confirmed.':designLabel()+'. Your preview choices are preserved.');
  }
  async function openSource(id,quote='') {
    if(id==='current-journal') {
      sourceContent.innerHTML='<h2>'+esc(data.journal.title)+'</h2><p class="caption">Original supplied text · no audio or timestamps supplied</p><div class="source-body">Loading original journal…</div>';
      dialog.showModal();
      const text=await fetch('./journal-source.txt').then(response=>response.text());
      sourceContent.querySelector('.source-body').innerHTML=quote?esc(text).replace(esc(quote),'<mark>'+esc(quote)+'</mark>'):esc(text);
      sourceContent.insertAdjacentHTML('beforeend','<div class="evidence"><button type="button" data-journal-open="current-journal">Open journal page →</button></div>');
      sourceContent.querySelector('mark')?.scrollIntoView({block:'center'});
    } else {
      const source=data.inspectedConversations.find(s=>s.id===id);
      if(!source)return;
      sourceContent.innerHTML='<h2>'+esc(source.title)+'</h2><p class="caption">Conversation ID: '+esc(source.id)+'</p><div class="source-body">'+esc(source.passage)+'</div><div class="evidence"><a href="https://chatgpt.com/c/'+encodeURIComponent(source.id)+'" target="_blank" rel="noopener noreferrer">Open the conversation</a></div>';
      sourceContent.insertAdjacentHTML('beforeend','<div class="evidence"><button type="button" data-journal-open="'+esc(source.id)+'">Open journal page →</button></div>');
      dialog.showModal();
    }
  }
  app.addEventListener('click',event=>{
    const page=event.target.closest('[data-page]');if(page){event.preventDefault();window.thoughtFlowNavigate(page.dataset.page);return;}
    const source=event.target.closest('[data-source]');if(source){openSource(source.dataset.source,source.dataset.quote);return;}
    const connection=event.target.closest('[data-connection]');if(connection){state.connectionIndex=Number(connection.dataset.connection);render();announce(data.connections[state.connectionIndex].relation);return;}
    const collection=event.target.closest('[data-collection]');if(collection){state.selected=collection.dataset.collection;render();return;}
    const target=event.target.closest('[data-action]');if(!target||target.disabled)return;
    const action=target.dataset.action;
    if(action==='next-design'||action==='previous-design'){switchVariant(action==='next-design'?1:-1);return;}
    if(action==='restart'){state.phase=0;state.saved=[];state.savedLinks=[];state.project=false;state.selected='overview';state.taskDone=false;}
    if(action==='back'){state.phase=Math.max(0,state.phase-1);if(state.phase===2){state.saved=[];state.savedLinks=[];state.project=false;state.selected='overview';}}
    if(action==='next'){
      if(state.phase===2){if(!selectedCount())return;state.saved=data.proposals.filter(p=>state.checked[p.id]);state.savedLinks=availableConnections().filter(c=>state.links[c.id]);}
      state.phase=Math.min(3,state.phase+1);
    }
    if(action==='make-project'){state.project=true;state.selected='project';}
    if(action==='open-project')state.selected='project';
    render();announce(state.phase===3?state.saved.length+' records saved and '+visibleLinks().length+' links confirmed.':['Journal awaiting your decision.','Connections are proposed, not confirmed.','Review each suggestion before keeping it.'][state.phase]);
  });
  app.addEventListener('change',event=>{
    const target=event.target;
    if(!['keep','link','show','change','complete'].some(key=>key in target.dataset))return;
    if(target.dataset.keep)state.checked[target.dataset.keep]=target.checked;
    if(target.dataset.link)state.links[target.dataset.link]=target.checked;
    if(target.dataset.show)state.show[target.dataset.show]=target.checked;
    if(target.dataset.change==='collection')state.selected=target.value;
    if(target.dataset.change==='lane')state.lane=target.value;
    if(target.dataset.complete)state.taskDone=target.checked;
    render();announce(state.phase===2?selectedCount()+' items selected. Nothing saved yet.':'View updated.');
  });
  document.addEventListener('keydown',event=>{
    if(dialog.open||document.getElementById('buddy-dialog').open||event.target.closest('input,textarea,select,[contenteditable]'))return;
    if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();switchVariant(event.key==='ArrowRight'?1:-1);}
  });
  window.addEventListener('popstate',()=>{const params=new URL(location.href).searchParams;const key=params.get('variant');state.variant=variants.includes(key)?key:'guided';state.page=pages.includes(params.get('view'))?params.get('view'):'Buddy';render();});
  render();
})();
