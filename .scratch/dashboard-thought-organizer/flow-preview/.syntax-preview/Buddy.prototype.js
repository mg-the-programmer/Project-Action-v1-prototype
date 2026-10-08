// .scratch/dashboard-thought-organizer/flow-preview/Buddy.prototype.js
(() => {
  const d = window.thoughtFlowData;
  const e = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const demoQuote = "I finally finished my first creative draft. Afterwards I sat with a friend over tea, and we laughed about how nervous I had been. I felt relieved and happy to have made something.";
  const s = {
    demo: false,
    mode: "connection",
    reminder: "sharing",
    history: {},
    achievements: [],
    morningKept: false,
    morningVisited: false,
    showImage: false,
    reflection: "",
    followups: [],
    message: "",
    dismissTarget: null,
    addOpen: false
  };
  let refresh = () => {};
  const btn = (text, action, id = "", primary = false) => '<button type="button" data-buddy-action="' + action + '"' + (id ? ' data-id="' + e(id) + '"' : "") + (primary ? ' class="primary"' : "") + ">" + e(text) + "</button>";
  const source = (id, label = "Read the original passage") => '<button type="button" class="source-link" data-buddy-action="source" data-id="' + e(id) + '">' + e(label) + "</button>";
  const isHidden = (id) => !!s.history[id]?.hidden;
  const keptAchievements = () => s.achievements.filter((a) => a.confirmed && !isHidden(a.id));
  const titleFor = (id) => id === "sharing" ? "Sharing your thoughts with a wider audience" : id === "art-origin" ? "Your earlier question about art" : id === "morning-demo" ? "Tea after finishing a creative draft" : s.achievements.find((a) => a.id === id)?.title || "Earlier reminder";
  const eligible = () => s.mode === "negative" ? keptAchievements().filter((a) => a.id === "achievement-demo") : d.connections.filter((c) => !isHidden(c.id));
  function evidence(item) {
    if (!item)
      return "";
    if (item.sourceId)
      return '<div class="buddy-evidence"><span class="eyebrow">' + e(item.title) + "</span><blockquote>" + e(item.oldQuote) + "</blockquote>" + source(item.sourceId) + '<p class="caption">Your original Tamil + English is retained.</p></div>';
    return '<div class="buddy-evidence"><span class="eyebrow">' + (item.demo ? "Fictional demo journal" : e(item.journal)) + "</span><blockquote>" + e(item.quote) + "</blockquote>" + source(item.id) + '<p class="caption">' + (item.demo ? "An invented example to try this flow." : "Recorded by you in this preview.") + "</p></div>";
  }
  function reminderItem() {
    const items = eligible();
    return items.find((i) => i.id === s.reminder) || items[0];
  }
  function reminderText(item) {
    if (s.mode === "negative")
      return '<p>I hear that finishing feels hard right now. Can I remind you of one moment?</p><p>You wrote that you <strong>finished your first creative draft</strong>, even though you had been nervous. That doesn’t make today easy, but “I never finish anything” leaves out something you already did.</p><p class="buddy-question">Does that moment still feel relevant to you today?</p>';
    if (item.id === "sharing")
      return '<p>Hey, remember when you wanted to share your thoughts with a wider audience?</p><p>That came up in your earlier journal. Now you’re exploring how a story could help someone understand another person’s pain. I wonder if these are connected: <strong>you want your ideas to reach someone and make sense to them.</strong></p><p class="buddy-question">Does that still feel like what you’re trying to do?</p>';
    if (item.id === "art-origin")
      return '<p>Hey, this reminded me of your earlier question about distraction and making art.</p><p>Today you’re asking how a story can express pain. It might be a new angle on that old question. <strong>We can keep both thoughts beside each other</strong> without deciding that either is your final view.</p><p class="buddy-question">Has your thinking about art changed since then?</p>';
    return '<p>Hey, your follow-up already gave this thought a clearer direction.</p><p>You said the theme was <strong>seeing other people’s point of view.</strong> That may help you return to this story idea when the larger reflection feels tangled.</p><p class="buddy-question">Would you keep that direction, or has it changed?</p>';
  }
  function history() {
    const rows = Object.entries(s.history);
    return '<details class="buddy-history"><summary>Changed or irrelevant reminders <span class="caption">' + rows.filter(([, r]) => r.hidden).length + "</span></summary>" + (rows.length ? rows.map(([id, r]) => '<div class="history-row"><span class="tag">' + (r.hidden ? "No longer resurfaced" : "Restored") + "</span><h3>" + e(titleFor(id)) + "</h3><p>" + e(r.reason) + "</p><blockquote>" + e(r.comment) + '</blockquote><p class="caption">This session · original source retained</p>' + (r.hidden ? btn("Make relevant again", "restore", id) : "") + "</div>").join("") : '<p class="caption">Your comments will stay here. The old journal is kept even when the reminder no longer fits.</p>') + "</details>";
  }
  function demoControl() {
    return '<div class="demo-control"><span class="caption">' + (s.demo ? "Demo journal enabled · invented, not your history" : "Use a fictional journal to try the achievement and morning flows") + "</span>" + btn(s.demo ? "Turn demo off" : "Try demo journal", "demo") + "</div>";
  }
  function BuddyVariantA(item) {
    return '<div class="buddy-focused"><div class="buddy-current"><span class="eyebrow">' + (s.mode === "negative" ? "Demo reflection today" : "Your current journal") + "</span><p>" + e(s.mode === "negative" ? "“I never finish anything. Maybe I’m just not capable.”" : d.journal.summary) + '</p></div><article class="buddy-reminder"><div class="buddy-avatar" aria-hidden="true">✦</div><div><span class="eyebrow">A moment to remember</span><div class="buddy-voice">' + (item ? reminderText(item) : emptyReminder()) + "</div>" + (item ? evidence(item) + reminderActions(item) : "") + "</div></article>" + followup() + history() + "</div>";
  }
  function BuddyVariantB(item) {
    return '<div class="buddy-workspace"><aside class="buddy-today"><span class="eyebrow">Today</span><h2>' + (s.mode === "negative" ? "Having a hard moment" : "After watching Kadhal Konden") + "</h2><p>" + e(s.mode === "negative" ? "Demo: “I never finish anything. Maybe I’m just not capable.”" : d.journal.summary) + '</p><span class="tag">' + (s.mode === "negative" ? "Fictional demo" : "Your actual journal") + "</span>" + followup() + '</aside><article class="buddy-conversation"><span class="eyebrow">Your buddy</span><div class="buddy-voice">' + (item ? reminderText(item) : emptyReminder()) + "</div>" + (item ? reminderActions(item) : "") + history() + '</article><aside class="buddy-source-column"><h3>The moment behind this</h3>' + (item ? evidence(item) : '<p class="caption">A confirmed, relevant source will appear here.</p>') + "</aside></div>";
  }
  function emptyReminder() {
    return s.mode === "negative" ? "<p>I hear that this feels difficult. I don’t have a confirmed achievement in this demo that supports a useful reminder yet.</p><p>We can leave room for how you feel and review the earlier journal when you’re ready.</p>" + btn("Review achievements", "page", "Achievements") : "<p>The earlier reminders have been marked irrelevant. Your comments and original journals are still available below.</p>";
  }
  function reminderActions(item) {
    return '<div class="buddy-actions">' + btn("That helps", "helpful", item.id) + btn("Mark irrelevant", "dismiss", item.id) + (eligible().length > 1 ? btn("Another moment", "another") : "") + "</div>";
  }
  function followup() {
    return '<details class="buddy-followup"><summary>Add how you see it now</summary><form data-buddy-form="reflection"><label for="buddy-reflection">Your follow-up reflection</label><textarea id="buddy-reflection" name="reflection" required rows="3" placeholder="What changed? What do you want to remember now?">' + e(s.reflection) + '</textarea><button class="primary" type="submit">Keep this follow-up</button></form>' + s.followups.map((t) => '<div class="followup-entry"><span class="caption">Your words · this session</span><p>' + e(t) + "</p></div>").join("") + "</details>";
  }
  function buddy(variant) {
    const item = reminderItem();
    return '<div class="buddy-page-heading"><div><div class="eyebrow">Journal Reflection Review</div><h1>A buddy who remembers.</h1><p>Old moments, in your own words. You decide what still fits.</p></div><div class="buddy-mode" role="group" aria-label="Reflection scenario">' + btn("Connect my journal", "connect") + btn("Try a hard-day reflection", "negative") + "</div></div>" + (s.mode === "negative" ? '<div class="buddy-demo-note">Fictional demo reflection · reminders use only the demo milestone after you confirm it.</div>' : "") + (variant === "workspace" ? BuddyVariantB(item) : BuddyVariantA(item)) + demoControl();
  }
  function achievementRow(a) {
    return '<article class="achievement-row"><div class="milestone-icon" aria-hidden="true">✓</div><div><span class="tag ' + (a.confirmed ? "confirmed" : "suggested") + '">' + (a.demo ? "Demo · " : "") + (a.confirmed ? "Confirmed achievement" : "Suggestion to review") + "</span><h2>" + e(a.title) + "</h2><p>" + e(a.detail) + "</p>" + source(a.id, "Read the journal behind this") + '</div><div class="milestone-actions">' + (a.confirmed ? '<label><input type="checkbox" data-buddy-boost="' + e(a.id) + '"' + (!isHidden(a.id) ? " checked" : "") + "> Can remind me</label>" : btn("Confirm achievement", "confirm-achievement", a.id, true)) + "</div></article>";
  }
  function achievementForm() {
    return '<form class="achievement-form" data-buddy-form="achievement"><h2>An achievement worth remembering</h2><label for="achievement-title">What did you accomplish?</label><input id="achievement-title" name="title" maxlength="160" required placeholder="A concrete moment, big or small"><label for="achievement-journal">Journal title</label><input id="achievement-journal" name="journal" required placeholder="Which journal is this from?"><label for="achievement-quote">The original journal passage</label><textarea id="achievement-quote" name="quote" required rows="3" placeholder="Keep the words you used at the time"></textarea><p class="caption">Adding it confirms this as your achievement. It stays only in this preview.</p><div class="buddy-actions"><button type="submit" class="primary">Keep this achievement</button>' + btn("Cancel", "cancel-add") + "</div></form>";
  }
  function achievements(variant) {
    return '<div class="buddy-page-heading"><div><div class="eyebrow">Your evidence of progress</div><h1>Achievements</h1><p>Small steps count. Each one stays connected to the moment it happened.</p></div>' + btn("Add an achievement", "add-achievement", "", true) + "</div>" + (s.addOpen ? achievementForm() : "") + '<div class="achievements-layout ' + (variant === "workspace" ? "with-guide" : "") + '"><section>' + (s.achievements.length ? s.achievements.map(achievementRow).join("") : '<div class="buddy-empty"><span class="milestone-icon" aria-hidden="true">✓</span><h2>What have you done that you forget to give yourself credit for?</h2><p>No completed achievement was established in the journal passages used in this preview. Add one from your own journal, or try the demo.</p>' + btn("Try demo journal", "demo", "", true) + "</div>") + "</section>" + (variant === "workspace" ? '<aside class="achievement-guide"><div class="eyebrow">How it helps</div><h2>A concrete reminder on a hard day.</h2><p>Confirm a completed step. Your buddy can bring back its original passage when it fits what you are reflecting on.</p><p>A wish or future plan stays with Ideas and Projects.</p></aside>' : "") + '</div><p class="caption milestone-summary">' + keptAchievements().length + " confirmed and eligible for reminders · " + s.achievements.filter((a) => !a.confirmed).length + " awaiting your review</p>" + history() + demoControl();
  }
  function morning(variant) {
    const hidden = isHidden("morning-demo");
    const active = s.demo && !hidden;
    const scene = active ? '<figure class="morning-scene">' + (s.showImage ? '<img src="./morning-demo.generated.png" alt="AI watercolor interpretation of two friends sharing tea beside a notebook after finishing a creative draft">' : '<div class="scene-before"><span aria-hidden="true">☀</span><h2>Bring the feeling back.</h2><p>A gentle illustration of this journal’s scene.</p>' + btn("Imagine this moment", "imagine", "", true) + "</div>") + "<figcaption>" + (s.showImage ? "AI-generated illustration · fictional demo journal · scene details imagined" : "Preview a scene from the fictional demo journal") + "</figcaption></figure>" : '<div class="morning-scene morning-empty"><span aria-hidden="true">☀</span><h2>' + (hidden ? "This moment is no longer in your mornings." : "Choose a happy moment to return to.") + "</h2><p>Your current movie reflection has not been labeled happy. You decide which moments belong here.</p>" + (!s.demo ? btn("Try demo journal", "demo", "", true) : "") + "</div>";
    const text = active ? '<article class="morning-story"><span class="tag ' + (s.morningKept ? "confirmed" : "suggested") + '">Fictional demo · ' + (s.morningKept ? "Chosen for mornings" : "Preview, awaiting your choice") + "</span><h2>You made something. Then you shared a little joy.</h2><blockquote>“" + e(demoQuote) + '”</blockquote><p class="morning-whisper">A small moment you can spend a little time with before the day starts.</p>' + source("morning-demo", "Read the journal") + '<div class="buddy-actions">' + (s.morningKept ? btn(s.morningVisited ? "Revisited today ✓" : "I spent a moment here", "visited", "", true) : btn("Keep for my mornings", "keep-morning", "", true)) + btn("Mark irrelevant", "dismiss", "morning-demo") + '</div><label class="morning-toggle"><input type="checkbox" data-buddy-image' + (s.showImage ? " checked" : "") + '> Show the illustration</label><p class="caption">Original audio wasn’t supplied for this demo.</p></article>' : "";
    return '<div class="buddy-page-heading"><div><div class="eyebrow">Morning happy moments</div><h1>A gentle place to start.</h1><p>One happy memory. A little space to relive it.</p></div><span class="tag">' + (s.morningKept && !hidden && s.demo ? "1 chosen moment" : "No chosen moments yet") + '</span></div><div class="morning-layout ' + (variant === "workspace" ? "morning-side-by-side" : "") + '">' + scene + text + "</div>" + history() + demoControl();
  }
  function feedbackDialog(id) {
    s.dismissTarget = id;
    const dialog = document.getElementById("buddy-dialog");
    dialog.innerHTML = '<form data-buddy-form="dismiss"><div class="eyebrow">You can change your mind</div><h2>This reminder doesn’t fit anymore.</h2><p>' + e(titleFor(id)) + '</p><label for="irrelevant-reason">Why is it irrelevant?</label><select id="irrelevant-reason" name="reason"><option>My thinking has changed</option><option>This connection doesn’t fit</option><option>I don’t want this resurfaced</option></select><label for="irrelevant-comment">What should your buddy understand?</label><textarea id="irrelevant-comment" name="comment" rows="4" required placeholder="Explain what has changed or what the reminder missed"></textarea><p class="caption">This stops the reminder from resurfacing. The original journal and your comment are kept. You can restore it later.</p><div class="buddy-actions"><button class="primary" type="submit">Mark irrelevant & keep comment</button>' + btn("Cancel", "close-dialog") + "</div></form>";
    dialog.showModal();
  }
  function openSource(id) {
    const dialog = document.getElementById("source-dialog");
    const target = document.getElementById("source-content");
    const actual = d.inspectedConversations.find((c) => c.id === id);
    const a = s.achievements.find((x) => x.id === id);
    target.innerHTML = actual ? "<h2>" + e(actual.title) + '</h2><p class="caption">Conversation ID: ' + e(actual.id) + '</p><div class="source-body">' + e(actual.passage) + '</div><a href="https://chatgpt.com/c/' + actual.id + '" target="_blank" rel="noopener noreferrer">Open the original conversation</a>' : "<h2>" + e(a?.journal || "Tea after finishing a creative draft") + '</h2><span class="tag">' + (a && !a.demo ? "Your entry in this preview" : "Fictional demo journal · not your personal history") + '</span><div class="source-body">' + e(a?.quote || demoQuote) + '</div><p class="caption">' + (a && !a.demo ? "You provided this quote and confirmed the milestone." : "Invented fixture. No real conversation ID, audio or date is claimed.") + "</p>";
    dialog.showModal();
  }
  function enableDemo() {
    s.demo = true;
    if (!s.achievements.some((a) => a.id === "achievement-demo"))
      s.achievements.push({ id: "achievement-demo", demo: true, confirmed: false, journal: "Tea after finishing a creative draft", title: "Finished my first creative draft", detail: "A finished step, despite feeling nervous. From the fictional demo journal.", quote: demoQuote });
  }
  function commit(message = "") {
    s.message = message;
    refresh();
    document.getElementById("thought-flow-announcement").textContent = message;
  }
  document.addEventListener("click", (event) => {
    const t = event.target.closest("[data-buddy-action]");
    if (!t)
      return;
    const action = t.dataset.buddyAction, id = t.dataset.id;
    if (action === "page") {
      window.thoughtFlowNavigate(id);
      return;
    }
    if (action === "source") {
      openSource(id);
      return;
    }
    if (action === "dismiss") {
      feedbackDialog(id);
      return;
    }
    if (action === "close-dialog") {
      document.getElementById("buddy-dialog").close();
      return;
    }
    if (action === "demo") {
      if (s.demo) {
        s.demo = false;
        s.mode = "connection";
        s.achievements = s.achievements.filter((a) => !a.demo);
      } else
        enableDemo();
    }
    if (action === "negative") {
      enableDemo();
      s.mode = "negative";
      s.reminder = "achievement-demo";
    }
    if (action === "connect") {
      s.mode = "connection";
      s.reminder = "sharing";
    }
    if (action === "another") {
      const items = eligible();
      const i = items.findIndex((c) => c.id === s.reminder);
      s.reminder = items[(i + 1) % items.length]?.id;
    }
    if (action === "helpful") {
      commit("Glad that moment helped. You can return to its original passage whenever you need it.");
      return;
    }
    if (action === "restore") {
      s.history[id].hidden = false;
      commit("Reminder restored. Your earlier comment is kept in history.");
      return;
    }
    if (action === "confirm-achievement") {
      s.achievements.find((a) => a.id === id).confirmed = true;
      commit("Achievement confirmed. This moment is now eligible for a reminder.");
      return;
    }
    if (action === "add-achievement")
      s.addOpen = true;
    if (action === "cancel-add")
      s.addOpen = false;
    if (action === "imagine")
      s.showImage = true;
    if (action === "keep-morning") {
      s.morningKept = true;
      commit("You chose this moment for mornings.");
      return;
    }
    if (action === "visited") {
      s.morningVisited = true;
      commit("A moment revisited. Start the day at your own pace.");
      return;
    }
    commit();
  });
  document.addEventListener("change", (event) => {
    const t = event.target;
    if (t.hasAttribute("data-buddy-image")) {
      s.showImage = t.checked;
      commit();
    }
    if (t.dataset.buddyBoost) {
      if (t.checked) {
        if (s.history[t.dataset.buddyBoost])
          s.history[t.dataset.buddyBoost].hidden = false;
        commit();
      } else {
        t.checked = true;
        feedbackDialog(t.dataset.buddyBoost);
      }
    }
  });
  document.addEventListener("input", (event) => {
    if (event.target.id === "buddy-reflection")
      s.reflection = event.target.value;
  });
  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!form.dataset.buddyForm)
      return;
    event.preventDefault();
    const f = new FormData(form);
    if (form.dataset.buddyForm === "dismiss") {
      const comment = String(f.get("comment")).trim();
      if (!comment) {
        form.querySelector("textarea").value = "";
        form.reportValidity();
        return;
      }
      s.history[s.dismissTarget] = { hidden: true, reason: String(f.get("reason")), comment };
      document.getElementById("buddy-dialog").close();
      commit("Marked irrelevant. It will stop resurfacing in this preview; your comment and the old source remain.");
    }
    if (form.dataset.buddyForm === "reflection") {
      const text = String(f.get("reflection")).trim();
      if (!text)
        return;
      s.followups.push(text);
      s.reflection = "";
      commit("Your follow-up was kept beside this reflection.");
    }
    if (form.dataset.buddyForm === "achievement") {
      const title = String(f.get("title")).trim(), quote = String(f.get("quote")).trim(), journal = String(f.get("journal")).trim();
      if (!title || !quote || !journal)
        return;
      s.achievements.push({ id: "manual-" + (s.achievements.length + 1), confirmed: true, demo: false, title, quote, journal, detail: "Confirmed by you from the journal passage you provided." });
      s.addOpen = false;
      commit("Your achievement and its original passage were kept in this preview.");
    }
  });
  window.buddyPrototype = { bind(fn) {
    refresh = fn;
  }, render(page, variant) {
    return '<section class="buddy-surface">' + (page === "Achievements" ? achievements(variant) : page === "Morning" ? morning(variant) : buddy(variant)) + (s.message ? '<div class="buddy-feedback" role="status">' + e(s.message) + "</div>" : "") + '<footer class="buddy-state">Preview state · ' + keptAchievements().length + " confirmed achievements · " + Object.values(s.history).filter((r) => r.hidden).length + " reminders excluded · " + (s.demo && s.morningKept && !isHidden("morning-demo") ? "1" : "0") + " morning memories · reload resets choices</footer></section>";
  } };
})();
