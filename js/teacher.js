/* Muna prototype · teacher screens
   Dashboard, classes, grading system, assignment setup (AI rules), submissions,
   Process View + Understanding Check review, gradebook, and Evidence Game hosting. */
'use strict';

const tCrumb = (...parts) => [`<a href="#/teacher">Classes</a>`, ...parts].join(' › ');
const classCrumb = c => c ? `<a href="#/teacher/class/${c.id}">${esc(c.name)}</a>` : '';
const notFound = what => `<div class="empty"><p><b>${esc(what)} not found.</b></p><p class="small">It may have been deleted, or it is saved on another device.</p><a class="btn" href="#/teacher">Back to classes</a></div>`;

/* ================================================================ first-time setup */
addRoute('teacher/setup', {
  role: null,
  render: () => `
    <div style="max-width:480px;margin:0 auto">
    ${muni('Hi! I’m Muni. Let’s get you set up.')}
    <h1>Your teacher space</h1>
    <form class="card" data-form="teacherSetup" novalidate>
      <label class="field">Your name<input type="text" name="name" required maxlength="60" autocomplete="name" value="${esc(DB.teacher?.name || '')}" placeholder="e.g. Ms. Reyes"></label>
      <label class="field">School <span class="hint">Optional</span><input type="text" name="school" maxlength="80" value="${esc(DB.teacher?.school || '')}"></label>
      <p class="err" id="setupErr" role="alert"></p>
      <button class="btn coral block">Continue</button>
    </form></div>`
});
FORM.teacherSetup = fd => {
  const name = String(fd.get('name') || '').trim();
  if (!name) { $('#setupErr').textContent = 'Please enter your name.'; $('input[name=name]').focus(); return; }
  DB.teacher = { name, school: String(fd.get('school') || '').trim(), tourDone: false };
  DB.session = { role: 'teacher', studentId: null }; saveDB(); go('teacher');
};

/* ================================================================ first-time spotlight tour
   New teachers land on their real dashboard; a short tour points at the few things that matter.
   It runs once (skip or finish both count) and can be replayed from the profile menu. */
let TOUR_REQUEST = null; // 'teacher' | 'student': replay the tour when that home screen mounts
const teacherTourDue = () => DB.teacher && !DB.teacher.tourDone && !DB.teacher.onboardingCompleted && !DB.teacher.onboardingDismissed;
function startTeacherTour() {
  const name = esc(String(DB.teacher?.name || '').trim());
  startTour([
    { title: `Welcome${name ? `, ${name}` : ''}!`, body: 'A 30-second look around.', nextLabel: 'Show me' },
    { target: '[data-tour="new-class"]', title: '1 · Make a class', body: 'Students join it with a code.' },
    { target: '[data-tour="classes"]', title: '2 · Post assignments', body: 'Open a class to add work and set AI rules.' },
    { target: '#navlinks a[href="#/teacher/inbox"], #tabbar a[href="#/teacher/inbox"]', title: '3 · Review work', body: 'See how it was made, then decide.' },
    { target: '#meBtn', title: 'Stuck?', body: 'The full tutorial is in this menu.', doneLabel: 'Done' }
  ], () => { if (DB.teacher) { DB.teacher.tourDone = true; saveDB(); } });
}

/* The full tutorial visits each real screen. It uses the teacher's own class when there is one,
   otherwise the sample class, so every screen has something to show. */
function startFullTutorial() {
  let usedSample = false;
  if (!actualTeacherClasses().length && !DB.classes.some(c => c.sample)) { loadSampleData(); saveDB(); usedSample = true; if (currentPath() === 'teacher') refresh(); }
  const c = actualTeacherClasses()[0] || DB.classes.find(x => x.sample) || DB.classes[0];
  const subs = DB.submissions.filter(x => x.status !== 'draft' && assignmentById(x.assignmentId));
  const sub = subs.find(x => assignmentById(x.assignmentId).classId === c.id && NEEDS_TEACHER.includes(x.status))
    || subs.find(x => assignmentById(x.assignmentId).classId === c.id) || subs[0];
  const cls = `teacher/class/${c.id}`, card = id => `.card:has(#${id})`;
  startTour([
    { path: 'teacher', title: 'Full tutorial', body: `We’ll go through each screen, one step at a time. About 2 minutes.${usedSample ? ' We added the sample class so there is real work to look at.' : ''}`, nextLabel: 'Start' },
    { path: 'teacher', target: '[data-tour="new-class"]', title: 'Create a class', body: 'Tap + New class. Add a name, a subject, and your grading system.' },
    { path: 'teacher', target: '[data-tour="classes"] .tile:not(.add)', title: 'Open a class', body: 'Each class keeps its students, assignments, and grades together.' },
    { path: cls, target: '[data-tour="class-code"]', title: 'Your class code', body: 'Students type this code to join your class.' },
    { path: cls, target: '[data-tour="share"]', title: 'Share with students', body: 'Download the class file and send it to students. Their finished work comes back as a file you import here.' },
    { path: cls, target: '.tabs', title: 'Class sections', body: 'Switch between assignments, students, grades, games, and grading.' },
    { path: cls, target: '[data-tour="new-assignment"]', title: 'Post an assignment', body: 'Let’s open the assignment form.' },
    { path: `teacher/assign/new/${c.id}`, target: card('h-a1'), title: 'The task', body: 'Give it a title, a due date, and points.' },
    { path: `teacher/assign/new/${c.id}`, target: card('h-a2'), title: 'The AI rule', body: 'Choose if AI is not allowed, allowed for certain uses, or required.' },
    { path: `teacher/assign/new/${c.id}`, target: card('h-a4'), title: 'Checks', body: 'Think First and the Understanding Check help students show their own thinking.' },
    { path: `teacher/assign/new/${c.id}`, target: card('h-prev'), title: 'Student preview', body: 'This is what students will see. Post it when it looks right.' },
    { path: 'teacher/inbox', target: '#main .list, #main .empty', title: 'To review', body: 'Work that needs you waits here, oldest first.' },
    ...(sub ? [
      { path: `teacher/review/${sub.id}`, target: '.sumcard', title: 'Quick summary', body: 'Facts about how the work was made. Never an AI score.' },
      { path: `teacher/review/${sub.id}`, target: card('h-gr'), title: 'See how it was made', body: 'Tap a bar to read each saved version. Pasted text is highlighted.' },
      { path: `teacher/review/${sub.id}`, target: card('h-uc'), title: 'Check understanding', body: 'Rate the student’s answers to questions about their own work.' },
      { path: `teacher/review/${sub.id}`, target: card('h-dc'), title: 'Decide', body: 'Accept with a score, ask a follow-up, or raise a concern the student can answer.' }
    ] : []),
    { path: `${cls}/grades`, target: '.tablewrap, .tabs', title: 'Grades', body: 'Accepted scores fill the gradebook. Download it as CSV or print it.' },
    { path: 'settings', target: '#navlinks a[href="#/settings"], #tabbar a[href="#/settings"]', title: 'Your data', body: 'Everything is saved in this browser. Export a file to move it to another device.' },
    { path: 'teacher', target: '#meBtn', title: 'You’re ready!', body: 'Replay the tutorial anytime from this menu.', doneLabel: 'Finish' }
  ], () => { if (DB.teacher) { DB.teacher.tourDone = true; saveDB(); } });
}
ACT.fullTutorial = () => { closeMenu(); startFullTutorial(); };

// Old walkthrough links now open the dashboard with the tour.
addRoute('teacher/onboarding/:step?', { role: 'teacher', render() { TOUR_REQUEST = 'teacher'; go('teacher'); return null; } });


/* ================================================================ dashboard */
const pendingReviews = () => DB.submissions.filter(s => NEEDS_TEACHER.includes(s.status) && assignmentById(s.assignmentId)).sort((a, b) => (a.submittedAt || 0) - (b.submittedAt || 0));
const actualTeacherClasses = () => DB.classes.filter(c => !c.sample);
const reviewItem = s => {
  const a = assignmentById(s.assignmentId), st = studentById(s.studentId);
  return `<li><a class="item" href="#/teacher/review/${s.id}"><span class="avatar" aria-hidden="true">${esc(initials(st?.name))}</span>
    <span class="grow"><b>${esc(st?.name || 'Student')}</b><span class="meta">${esc(a.title)}</span></span>${statusChip(s)}<span class="go" aria-hidden="true">›</span></a></li>`;
};
addRoute('teacher', {
  role: 'teacher', wide: true,
  render() {
    const pending = pendingReviews();
    const reviewedSubmissions = DB.submissions.filter(s => s.review.firstDecisionMs);
    const avg = reviewedSubmissions.length ? reviewedSubmissions.reduce((t, s) => t + s.review.firstDecisionMs, 0) / reviewedSubmissions.length : 0;
    const students = new Set(DB.classes.flatMap(c => studentsInClass(c.id).map(s => s.id))).size;
    return `
    <div class="pagehead"><div><p class="eyebrow">${esc(DB.teacher.school || 'Teacher')}</p><h1>Magandang araw, ${esc(DB.teacher.name)}</h1></div>
      <button class="btn coral" data-act="newClassDlg" data-tour="new-class">+ New class</button></div>
    ${DB.classes.length ? `<div class="bigstats">
      ${bigStat(pending.length, 'to review', 'clipboard-check', 'coral', { hot: pending.length > 0, href: '#/teacher/inbox' })}
      ${bigStat(students, 'students', 'users', 'blue')}
      ${bigStat(avg ? fmtDur(avg) : '–', 'average review time', 'timer', 'yellow')}
    </div>` : ''}
    ${pending.length ? `<section aria-labelledby="h-rev" style="margin-bottom:28px"><div class="row between"><h2 id="h-rev">Up next</h2>${pending.length > 3 ? '<a class="linkbtn" href="#/teacher/inbox">See all</a>' : ''}</div>
      <ul class="list">${pending.slice(0, 3).map(reviewItem).join('')}</ul></section>` : ''}
    <section aria-labelledby="h-cls" data-tour="classes">
      <h2 id="h-cls">Classes</h2>
      <div class="tiles">
        ${DB.classes.map((c, i) => {
          const n = studentsInClass(c.id).length, asg = assignmentsInClass(c.id);
          const todo = DB.submissions.filter(s => NEEDS_TEACHER.includes(s.status) && asg.some(a => a.id === s.assignmentId)).length;
          return `<a class="tile t${i % 4}" href="#/teacher/class/${c.id}"><span class="tile-sub">${esc(c.subject)}</span><h3>${esc(c.name)}</h3>
            <span class="tile-foot"><span class="chip n">${plural(n, 'student')}</span>${todo ? `<span class="chip y">${todo} to review</span>` : ''}<span class="codechip">${esc(c.code)}</span></span></a>`;
        }).join('')}
        <button class="tile add" data-act="newClassDlg"><span class="plus" aria-hidden="true">+</span>New class</button>
      </div>
    </section>
    <p class="helpline">${ic('circle-help')} Having a hard time using Muna? <button class="linkbtn" data-act="fullTutorial">Take the full tutorial</button></p>`;
  },
  mount() {
    if (TOUR || !(TOUR_REQUEST === 'teacher' || teacherTourDue())) return;
    TOUR_REQUEST = null;
    setTimeout(() => { if (currentPath() === 'teacher' && !TOUR) startTeacherTour(); }, 250);
  }
});

ACT.newClassDlg = () => openDialog(`
  <button class="iconbtn x" data-act="closeDlg" aria-label="Close">${ic('x')}</button>
  <h2>New class</h2>
  <form data-form="newClass" novalidate>
    <label class="field">Class name<input type="text" name="name" required maxlength="60" placeholder="e.g. Grade 9 · Sampaguita"></label>
    <label class="field">Subject<input type="text" name="subject" required maxlength="60" placeholder="e.g. Science 9" list="subjects"></label>
    <datalist id="subjects">${['Science 9', 'English 10', 'Mathematics 8', 'Araling Panlipunan 8', 'Oral Communication', 'Media and Information Literacy', 'Purposive Communication'].map(s => `<option value="${s}">`).join('')}</datalist>
    <label class="field">Grading system<select name="preset">${Object.entries(GRADING_PRESETS).map(([k, p]) => `<option value="${k}" ${k === 'deped-scimath' ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}</select></label>
    <p class="err" id="classErr" role="alert"></p>
    <button class="btn coral block">Create class</button>
  </form>`);

addRoute('teacher/inbox', {
  role: 'teacher',
  render() {
    const pending = pendingReviews();
    const waiting = DB.submissions.filter(s => ['followup', 'concern'].includes(s.status) && assignmentById(s.assignmentId));
    return `<div class="pagehead"><div><h1>To review</h1><p class="sub">${pending.length ? `${plural(pending.length, 'submission')} waiting` : 'All caught up'}</p></div></div>
      ${pending.length ? `<ul class="list">${pending.map(reviewItem).join('')}</ul>` : `<div class="empty">${badge('party-popper', 'green', 'big')}Nothing to review right now.</div>`}
      ${waiting.length ? `<h2 style="margin-top:28px">Waiting on students</h2><ul class="list">${waiting.map(reviewItem).join('')}</ul>` : ''}`;
  }
});
FORM.newClass = (fd, form) => {
  const name = String(fd.get('name') || '').trim(), subject = String(fd.get('subject') || '').trim();
  if (!name || !subject) { $('#classErr').textContent = 'Add a class name and a subject.'; form.querySelector(name ? '[name=subject]' : '[name=name]').focus(); return; }
  const c = createClass({ name, subject, preset: String(fd.get('preset')) });
  closeDialog(); toast(`Class created · code ${c.code}`); go(`teacher/class/${c.id}`);
};

/* ================================================================ class (tabs) */
const CLASS_TABS = [['', 'Assignments'], ['students', 'Students'], ['grades', 'Grades'], ['games', 'Games'], ['grading', 'Grading']];
addRoute('teacher/class/:id/:tab?', {
  role: 'teacher', wide: true,
  crumbs: p => tCrumb(classCrumb(classById(p.id))),
  render(p) {
    const c = classById(p.id); if (!c) return notFound('Class');
    const tab = p.tab || '';
    const body = { '': classAssignments, students: classStudents, grades: classGrades, games: classGames, grading: classGrading }[tab] || classAssignments;
    return `
    <div class="pagehead">
      <div><p class="eyebrow">${esc(c.subject)}</p><h1>${esc(c.name)}</h1></div>
      <div class="row wrap"><span class="codechip" style="font-size:16px;padding:8px 14px" title="Class code" data-tour="class-code">${esc(c.code)}</span>
        <button class="btn ghost sm" data-act="shareDlg" data-v="${c.id}" data-tour="share">Share</button>
        <a class="btn coral" href="#/teacher/assign/new/${c.id}" data-tour="new-assignment">+ Assignment</a></div>
    </div>
    <nav class="tabs" aria-label="Class sections">${CLASS_TABS.map(([k, l]) => `<a href="#/teacher/class/${c.id}${k ? '/' + k : ''}" ${k === tab ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</nav>
    ${body(c)}`;
  },
  mount(p) { if (p.tab === 'grading') mountGrading(p.id); }
});

function classAssignments(c) {
  const asg = assignmentsInClass(c.id), n = studentsInClass(c.id).length;
  return asg.length ? `<ul class="list">${asg.map(a => {
      const subs = subsForAssignment(a.id), done = subs.filter(s => s.status !== 'draft').length, todo = subs.filter(s => NEEDS_TEACHER.includes(s.status)).length;
      return `<li><a class="item" href="#/teacher/assign/${a.id}">${badge(RULES[a.rule].icon, RULES[a.rule].tone, 'num')}
        <span class="grow"><b>${esc(a.title)}</b><span class="meta">Due ${esc(fmtDue(a.due))} · ${esc(a.points)} points</span></span>
        ${todo ? `<span class="chip y">${todo} to review</span>` : ''}<span class="chip n">${done} of ${n} turned in</span><span class="go" aria-hidden="true">›</span></a></li>`;
    }).join('')}</ul>`
    : `<div class="empty">${badge('file-text', 'coral', 'big')}No assignments yet.<br><a class="btn coral sm" style="margin-top:12px" href="#/teacher/assign/new/${c.id}">Create one</a></div>`;
}
ACT.shareDlg = cid => {
  const c = classById(cid);
  openDialog(`<button class="iconbtn x" data-act="closeDlg" aria-label="Close">${ic('x')}</button><h2>Share with students</h2>
    <div class="center" style="margin:8px 0 18px"><span class="bigcode">${esc(c.code)}</span><p class="small muted" style="margin:8px 0 0">Class code</p></div>
    <ol class="small" style="padding-left:20px;margin:0 0 16px"><li>Send the class file to students.</li><li>They import it and join with the code.</li><li>They send their work file back.</li></ol>
    <div class="btnrow"><button class="btn coral" data-act="exportClass" data-v="${c.id}">Download class file</button><button class="btn ghost" data-act="importFile">Import work</button></div>`);
};

function classStudents(c) {
  const stus = studentsInClass(c.id);
  return `
    <div class="grid2">
      <section class="card" aria-labelledby="h-roster">
        <h2 id="h-roster">Roster (${stus.length})</h2>
        ${stus.length ? `<ul class="list">${stus.map(s => {
          const subs = DB.submissions.filter(x => x.studentId === s.id && assignmentById(x.assignmentId)?.classId === c.id);
          return `<li class="item"><span class="avatar" aria-hidden="true">${esc(initials(s.name))}</span><span class="grow"><b>${esc(s.name)}</b><span class="meta">${plural(subs.filter(x => x.status !== 'draft').length, 'submission')}</span></span>
            <button class="btn danger sm" data-act="removeStudent" data-v="${c.id}:${s.id}" aria-label="Remove ${esc(s.name)} from class">Remove</button></li>`;
        }).join('')}</ul>` : '<div class="empty small">No students yet.</div>'}
      </section>
      <section>
        <div class="card cream center"><p class="small" style="margin-bottom:8px">Join code</p><span class="bigcode">${esc(c.code)}</span></div>
        <form class="card" data-form="addStudents" data-cid="${c.id}" novalidate>
          <h2>Add students</h2>
          <label class="field">One name per line<textarea name="names" rows="5" placeholder="Bea Dela Cruz&#10;Carlo Mendoza"></textarea></label>
          <button class="btn ghost">Add to roster</button>
        </form>
      </section>
    </div>`;
}
FORM.addStudents = (fd, form) => {
  const names = String(fd.get('names') || '').split('\n').map(s => s.trim()).filter(Boolean).slice(0, 80);
  if (!names.length) return toast('Type at least one name.');
  names.forEach(n => addStudentToClass(n.slice(0, 60), form.dataset.cid));
  toast(`Added ${plural(names.length, 'student')}.`); refresh();
};
ACT.removeStudent = async v => {
  const [cid, sid] = v.split(':'); const s = studentById(sid);
  if (!await confirmDialog(`Remove ${s.name}?`, 'They leave this class roster. Their saved submissions stay on this device.', 'Remove', true)) return;
  s.classIds = s.classIds.filter(x => x !== cid); touch(s); saveDB(); refresh();
};
ACT.exportClass = cid => { exportClass(cid); toast('Class file downloaded. Share it with your students.'); };

function classGrades(c) {
  const rows = computeGrades(c.id), comps = c.grading.components;
  const fmt = n => n == null ? '<span class="muted">–</span>' : (Math.round(n * 10) / 10).toFixed(1);
  return `
    <div class="chips">${comps.map(x => `<span class="chip n">${esc(x.name)} ${x.weight}%</span>`).join('')}${c.grading.transmute ? '<span class="chip s">DepEd transmuted</span>' : ''}</div>
    ${rows.length ? `<div class="tablewrap"><table>
      <caption class="sr-only">Gradebook for ${esc(c.name)}</caption>
      <thead><tr><th scope="col">Student</th>${comps.map(x => `<th scope="col" class="num">${esc(x.name)}<br><span class="muted">${x.weight}%</span></th>`).join('')}<th scope="col" class="num">Initial</th><th scope="col" class="num">${c.grading.transmute ? 'Grade' : 'Final'}</th></tr></thead>
      <tbody>${rows.map(r => `<tr><th scope="row">${esc(r.student.name)}</th>${r.perComp.map(p => `<td class="num">${p.max ? `${fmt(p.pct)}<br><span class="tiny muted">${p.earned}/${p.max}</span>` : fmt(null)}</td>`).join('')}
        <td class="num">${fmt(r.initial)}</td><td class="num"><b>${r.final == null ? '–' : Math.round(r.final)}</b>${r.partial ? '<br><span class="tiny muted">so far</span>' : ''}</td></tr>`).join('')}</tbody>
    </table></div>
    <div class="btnrow" style="margin-top:12px"><button class="btn ghost sm" data-act="gradesCSV" data-v="${c.id}">Download CSV</button><button class="btn ghost sm" data-act="print">Print</button></div>`
    : '<div class="empty">No students yet.</div>'}
    <p class="tiny muted" style="margin-top:10px">Only accepted scores count. “So far” = some components have no scores yet.</p>`;
}
ACT.gradesCSV = cid => {
  const c = classById(cid), rows = computeGrades(cid);
  const head = ['Student', ...c.grading.components.map(x => `${x.name} (${x.weight}%)`), 'Initial grade', 'Final grade'];
  const lines = [head, ...rows.map(r => [r.student.name, ...r.perComp.map(p => p.pct == null ? '' : p.pct.toFixed(2)), r.initial == null ? '' : r.initial.toFixed(2), r.final == null ? '' : Math.round(r.final)])];
  download(`muna-grades-${c.code}.csv`, lines.map(l => l.map(csvCell).join(',')).join('\n'), 'text/csv');
};

function classGrading(c) {
  const g = c.grading;
  return `
    <form class="card" data-form="saveGrading" data-cid="${c.id}" novalidate>
      <h2>Grading system</h2>
      <div class="field">Your grading file <span class="hint">Kept for reference. Match the components below.</span>
        <div class="row wrap" style="margin-top:8px"><label class="btn ghost sm">${ic('upload')} Upload<input type="file" id="gradeFile" class="sr-only" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"></label>
        <span class="small" id="gradeFileName">${g.fileName ? `${ic('check')} ${esc(g.fileName)}` : 'No file yet'}</span></div></div>
      <label class="field">Preset<select id="presetPick"><option value="">Pick a preset…</option>${Object.entries(GRADING_PRESETS).map(([k, p]) => `<option value="${k}">${esc(p.label)}</option>`).join('')}</select></label>
      <fieldset><legend>Components</legend>
        <div id="compRows">${g.components.map(compRow).join('')}</div>
        <button type="button" class="btn ghost sm" id="addComp">+ Add component</button>
      </fieldset>
      <p class="small" aria-live="polite">Total: <b id="wTotal"></b></p>
      <label class="check"><input type="checkbox" name="transmute" ${g.transmute ? 'checked' : ''}> DepEd transmutation</label>
      <p class="err" id="gradeErr" role="alert"></p>
      <button class="btn coral" style="margin-top:8px">Save</button>
    </form>`;
}
const compRow = p => `<div class="row" data-comp="${esc(p.id)}" style="margin-bottom:8px">
  <label class="grow"><span class="sr-only">Component name</span><input type="text" name="cname" value="${esc(p.name)}" maxlength="40" required></label>
  <label style="width:96px"><span class="sr-only">Weight percent</span><input type="number" name="cweight" value="${esc(p.weight)}" min="0" max="100" inputmode="numeric"></label>
  <span aria-hidden="true">%</span><button type="button" class="btn danger sm" data-del-comp aria-label="Remove component">${ic('x')}</button></div>`;
function mountGrading(cid) {
  const form = $('form[data-form=saveGrading]'); if (!form) return;
  const total = () => { const t = $$('[name=cweight]', form).reduce((s, el) => s + (Number(el.value) || 0), 0); $('#wTotal').textContent = t + '%'; $('#wTotal').style.color = t === 100 ? 'var(--ok)' : 'var(--bad)'; };
  form.addEventListener('input', total); total();
  $('#addComp').addEventListener('click', () => { $('#compRows').insertAdjacentHTML('beforeend', compRow({ id: uid('c_'), name: '', weight: 0 })); total(); $('#compRows .row:last-child input').focus(); });
  form.addEventListener('click', e => { const b = e.target.closest('[data-del-comp]'); if (b && $$('[data-comp]', form).length > 1) { b.closest('[data-comp]').remove(); total(); } });
  $('#presetPick').addEventListener('change', e => { const k = e.target.value; if (!k) return; $('#compRows').innerHTML = presetParts(k).map(compRow).join(''); form.transmute.checked = GRADING_PRESETS[k].transmute; total(); });
  $('#gradeFile').addEventListener('change', e => { const f = e.target.files[0]; if (f) { $('#gradeFileName').innerHTML = ic('check') + ' ' + esc(f.name); form.dataset.file = f.name; } });
}
FORM.saveGrading = (fd, form) => {
  const c = classById(form.dataset.cid);
  const comps = $$('[data-comp]', form).map(r => ({ id: r.dataset.comp, name: r.querySelector('[name=cname]').value.trim(), weight: Number(r.querySelector('[name=cweight]').value) || 0 }));
  const err = $('#gradeErr');
  if (comps.some(x => !x.name)) { err.textContent = 'Every component needs a name.'; return; }
  const t = comps.reduce((s, x) => s + x.weight, 0);
  if (t !== 100) { err.textContent = `Weights must add up to 100%. They add up to ${t}%.`; return; }
  const removed = c.grading.components.filter(x => !comps.some(y => y.id === x.id));
  DB.assignments.filter(a => a.classId === c.id && removed.some(r => r.id === a.componentId)).forEach(a => { a.componentId = comps[0].id; touch(a); });
  c.grading = { ...c.grading, components: comps, transmute: !!fd.get('transmute'), fileName: form.dataset.file || c.grading.fileName };
  touch(c); saveDB(); toast('Grading system saved.'); refresh();
};

function classGames(c) {
  const games = DB.games.filter(g => g.classId === c.id).sort((a, b) => b.createdAt - a.createdAt);
  const live = games.filter(g => g.open);
  const round = g => { const s = scenarioById(g.scenarioId), n = g.plays.filter(p => p.verdict).length; return `<li><a class="item" href="#/teacher/game/${g.id}">${kindIcon(s?.icon)}
    <span class="grow"><b>${esc(s ? s.title : 'Scenario')}</b><span class="meta">${plural(n, 'answer')} · ${esc(fmtWhen(g.createdAt))}</span></span>
    ${g.open ? `<span class="chip g"><i class="pulse" aria-hidden="true"></i>Live · ${esc(g.code)}</span>` : '<span class="chip n">Closed</span>'}<span class="go" aria-hidden="true">›</span></a></li>`; };
  return `
    ${live.length ? `<section aria-labelledby="h-live" class="gm-sec"><h2 id="h-live">Running now</h2><ul class="list">${live.map(round).join('')}</ul></section>` : ''}
    <section aria-labelledby="h-lib" class="gm-sec">
      <div class="sec-head"><h2 id="h-lib">Start a round</h2><p class="muted small">Students check a real-looking claim, card by card, then give a verdict. About 10 minutes.</p></div>
      <div class="scgrid">${SCENARIOS.map(s => `<article class="sccard">
        <div class="sc-top">${kindIcon(s.icon)}<div class="grow"><h3>${esc(s.title)}</h3><p class="sc-meta">${ic('layers')} ${plural(s.cards.length, 'card')} <span aria-hidden="true">·</span> ${ic('clock')} ${s.minutes} min</p></div></div>
        <p class="sc-claim" lang="${esc(s.claimLang)}">${esc(s.claim)}</p>
        <div class="sc-tags">${s.practice ? '<span class="chip y">Practice</span>' : '<span class="chip s">Real facts</span>'}${s.tags.slice(0, 2).map(t => `<span class="chip n">${esc(t)}</span>`).join('')}</div>
        <button class="btn coral block" data-act="startGame" data-v="${c.id}:${s.id}">${ic('play')} Start round</button>
      </article>`).join('')}</div>
    </section>
    <section aria-labelledby="h-rounds" class="gm-sec">
      <h2 id="h-rounds">Past rounds</h2>
      ${games.some(g => !g.open) ? `<ul class="list">${games.filter(g => !g.open).map(round).join('')}</ul>` : `<div class="empty small">${badge('gamepad-2', 'gray', 'big')}Closed rounds will show up here.</div>`}
    </section>`;
}
ACT.startGame = v => {
  const [cid, sid] = v.split(':');
  const g = touch({ id: uid('game_'), classId: cid, scenarioId: sid, code: makeGameCode(), open: true, createdAt: Date.now(), plays: [] });
  DB.games.push(g); saveDB(); go(`teacher/game/${g.id}`);
};

/* ================================================================ assignment setup */
let SETUP_TIMER = null;
function assignmentForm(c, a) {
  const comps = c.grading.components;
  a = a || { title: '', instructions: '', due: todayISO(7), componentId: (comps.find(x => /perf/i.test(x.name)) || comps[0]).id, points: 50, rule: 'allowed',
    roles: ['brainstorm', 'feedback'], disclose: ['tool', 'purpose', 'changes', 'pasted', 'sources'], thinkFirst: true, ucCount: 3, customQs: [] };
  const used = a.id && subsForAssignment(a.id).some(s => s.status !== 'draft');
  return `
  <form data-form="saveAssignment" data-cid="${c.id}" data-aid="${a.id || ''}" novalidate>
  <div class="cols">
    <div>
      ${used ? `<div class="banner required" style="margin-bottom:12px">${ic('triangle-alert')}<span>Students already submitted. Tell the class if you change the rule.</span></div>` : ''}
      <section class="card" aria-labelledby="h-a1">
        <h2 id="h-a1">Task</h2>
        <label class="field">Title<input type="text" name="title" required maxlength="100" value="${esc(a.title)}" placeholder="e.g. How Climate Change Affects Cebu's Coasts"></label>
        <label class="field">Instructions <span class="hint">Optional</span><textarea name="instructions" rows="3" maxlength="2000">${esc(a.instructions)}</textarea></label>
        <div class="grid3">
          <label class="field">Due<input type="date" name="due" value="${esc(a.due)}"></label>
          <label class="field">Counts toward<select name="componentId">${comps.map(x => `<option value="${x.id}" ${x.id === a.componentId ? 'selected' : ''}>${esc(x.name)} (${x.weight}%)</option>`).join('')}</select></label>
          <label class="field">Points<input type="number" name="points" min="1" max="500" value="${esc(a.points)}" inputmode="numeric"></label>
        </div>
      </section>
      <section class="card" aria-labelledby="h-a2">
        <h2 id="h-a2">AI rule</h2>
        <div class="optgrid" role="radiogroup" aria-labelledby="h-a2">${Object.entries(RULES).map(([k, r]) => `
          <label class="opt"><input type="radio" name="rule" value="${k}" ${a.rule === k ? 'checked' : ''} class="sr-only">${badge(r.icon, r.tone, 'ico')}<span><b>${r.label.replace(' for specific roles', '')}</b></span></label>`).join('')}</div>
        <fieldset id="rolesBox" style="margin:16px 0 0"><legend id="rolesLegend">AI may help to</legend>
          <div class="pills">${AI_ROLES.map(([k, l]) => `<label><input type="checkbox" name="roles" value="${k}" ${a.roles.includes(k) ? 'checked' : ''}>${esc(l)}</label>`).join('')}</div>
          <p class="tiny muted" style="margin:8px 0 0">AI never writes the final answer.</p>
        </fieldset>
      </section>
      <section class="card" aria-labelledby="h-a3">
        <h2 id="h-a3">Students share</h2>
        <div class="pills">${DISCLOSE.map(([k, l]) => `<label data-disc="${k}"><input type="checkbox" name="disclose" value="${k}" ${a.disclose.includes(k) ? 'checked' : ''}>${esc(l.replace('Which AI tool they used', 'AI tool').replace('What they used it for', 'Purpose').replace('The prompts they typed', 'Prompts').replace('What they kept, changed, or rejected', 'What they changed').replace('A label on any pasted text', 'Paste labels').replace('A list of their sources', 'Sources'))}</label>`).join('')}</div>
      </section>
      <section class="card" aria-labelledby="h-a4">
        <h2 id="h-a4">Checks</h2>
        <label class="check"><input type="checkbox" name="thinkFirst" ${a.thinkFirst ? 'checked' : ''}> Think First before writing</label>
        <label class="field" style="margin-top:12px">Understanding Check questions
          <select name="ucCount">${[0, 1, 2, 3].map(n => `<option value="${n}" ${Number(a.ucCount) === n ? 'selected' : ''}>${n === 0 ? 'None' : n}</option>`).join('')}</select></label>
        <details><summary class="small">Add your own question</summary><label class="field" style="margin-top:8px"><span class="sr-only">Your own questions, one per line</span><textarea name="customQs" rows="2" maxlength="600" placeholder="One per line">${esc((a.customQs || []).join('\n'))}</textarea></label></details>
      </section>
    </div>
    <div class="sticky">
      <section class="card blush" aria-labelledby="h-prev"><h2 id="h-prev">Student preview</h2><div id="rulePreview" aria-live="polite"></div></section>
      <p class="err" id="asgErr" role="alert"></p>
      <button class="btn coral lg block">${a.id ? 'Save changes' : 'Post assignment'}</button>
      ${a.id ? `<button type="button" class="btn danger block" style="margin-top:10px" data-act="deleteAssignment" data-v="${a.id}">Delete assignment</button>` : ''}
    </div>
  </div>
  </form>`;
}
function readAssignmentForm(form) {
  const fd = new FormData(form);
  return { title: String(fd.get('title') || '').trim(), instructions: String(fd.get('instructions') || '').trim(), due: String(fd.get('due') || ''),
    componentId: String(fd.get('componentId')), points: Number(fd.get('points')), rule: String(fd.get('rule') || 'allowed'),
    roles: fd.getAll('roles').map(String), disclose: fd.getAll('disclose').map(String), thinkFirst: !!fd.get('thinkFirst'),
    ucCount: Number(fd.get('ucCount')) || 0, customQs: String(fd.get('customQs') || '').split('\n').map(s => s.trim()).filter(Boolean).slice(0, 5) };
}
function mountAssignmentForm() {
  const form = $('form[data-form=saveAssignment]'); if (!form) return;
  const sync = () => {
    const a = readAssignmentForm(form);
    $('#rolesBox').hidden = a.rule === 'prohibited';
    $('#rolesLegend').textContent = a.rule === 'required' ? 'AI must be used to' : 'AI may help to';
    ['tool', 'purpose', 'prompts', 'changes'].forEach(k => { $(`[data-disc=${k}]`, form).hidden = a.rule === 'prohibited'; });
    $('#rulePreview').innerHTML = `<p class="eyebrow">${esc(a.title || 'Untitled assignment')}</p>${ruleBanner({ ...a, disclose: a.rule === 'prohibited' ? a.disclose.filter(d => ['pasted', 'sources'].includes(d)) : a.disclose })}`;
  };
  form.addEventListener('input', sync); form.addEventListener('change', sync); sync();
}
addRoute('teacher/assign/new/:cid', {
  role: 'teacher', wide: true,
  crumbs: p => tCrumb(classCrumb(classById(p.cid)), 'New assignment'),
  render(p) {
    const c = classById(p.cid); if (!c) return notFound('Class');
    return `<div class="pagehead"><div><p class="eyebrow">${esc(c.name)}</p><h1>New assignment</h1></div></div>${assignmentForm(c)}`;
  },
  mount() { SETUP_TIMER = SETUP_TIMER || Date.now(); TIMER = { label: 'Setup time', start: SETUP_TIMER }; mountAssignmentForm(); },
  leave(p, next) { TIMER = null; if (!String(next).startsWith('teacher/assign/new')) SETUP_TIMER = null; }
});
addRoute('teacher/assign/:aid/edit', {
  role: 'teacher', wide: true,
  crumbs: p => { const a = assignmentById(p.aid); return tCrumb(classCrumb(a && classById(a.classId)), 'Edit assignment'); },
  render(p) {
    const a = assignmentById(p.aid); if (!a) return notFound('Assignment');
    return `<p class="eyebrow">Edit assignment</p><h1>${esc(a.title)}</h1>${assignmentForm(classById(a.classId), a)}`;
  },
  mount: mountAssignmentForm
});
FORM.saveAssignment = (fd, form) => {
  const v = readAssignmentForm(form), err = $('#asgErr');
  if (!v.title) { err.textContent = 'Add a title so students know what this is.'; form.title.focus(); return; }
  if (!(v.points >= 1)) { err.textContent = 'Points must be at least 1.'; form.points.focus(); return; }
  if (v.rule !== 'prohibited' && !v.roles.length) { err.textContent = 'Pick at least one AI role, or choose “AI prohibited.”'; return; }
  if (v.rule === 'prohibited') { v.roles = []; v.disclose = v.disclose.filter(d => ['pasted', 'sources'].includes(d)); }
  if (!v.ucCount && !v.customQs.length) v.ucCount = 0;
  const aid = form.dataset.aid;
  if (aid) { Object.assign(assignmentById(aid), v); touch(assignmentById(aid)); saveDB(); toast('Changes saved.'); go(`teacher/assign/${aid}`); return; }
  const a = touch({ id: uid('asg_'), classId: form.dataset.cid, ...v, createdAt: Date.now(), setupMs: SETUP_TIMER ? Date.now() - SETUP_TIMER : 0 });
  DB.assignments.push(a); saveDB(); SETUP_TIMER = null;
  toast(`Posted in ${fmtDur(a.setupMs)}.`); go(`teacher/assign/${a.id}`);
};
ACT.deleteAssignment = async aid => {
  const a = assignmentById(aid), n = subsForAssignment(aid).length;
  if (!await confirmDialog('Delete this assignment?', `“${a.title}” and ${plural(n, 'saved submission')} will be deleted from this device. This cannot be undone.`, 'Delete', true)) return;
  DB.submissions = DB.submissions.filter(s => s.assignmentId !== aid);
  DB.assignments = DB.assignments.filter(x => x.id !== aid); saveDB(); toast('Assignment deleted.'); go(`teacher/class/${a.classId}`);
};

/* ================================================================ assignment detail: submissions */
addRoute('teacher/assign/:aid', {
  role: 'teacher',
  crumbs: p => { const a = assignmentById(p.aid); return tCrumb(classCrumb(a && classById(a.classId)), a ? esc(a.title) : ''); },
  render(p) {
    const a = assignmentById(p.aid); if (!a) return notFound('Assignment');
    const c = classById(a.classId), comp = componentOf(a), stus = studentsInClass(c.id);
    const rows = stus.map(s => ({ s, sub: subFor(a.id, s.id) }));
    DB.submissions.filter(x => x.assignmentId === a.id && !stus.some(s => s.id === x.studentId)).forEach(sub => rows.push({ s: studentById(sub.studentId) || { name: 'Former student' }, sub }));
    const order = { submitted: 0, answered: 0, replied: 0, followup: 1, concern: 2, draft: 3, accepted: 4 };
    rows.sort((x, y) => (order[x.sub?.status] ?? 3.5) - (order[y.sub?.status] ?? 3.5) || x.s.name.localeCompare(y.s.name));
    const counts = Object.fromEntries(Object.keys(STATUS).map(k => [k, rows.filter(r => r.sub?.status === k).length]));
    return `
    <div class="pagehead"><div><p class="eyebrow">${esc(c.name)}</p><h1>${esc(a.title)}</h1></div>
      <a class="btn ghost sm" href="#/teacher/assign/${a.id}/edit">Edit</a></div>
    <div class="chips"><span class="chip">${ic(RULES[a.rule].icon)} ${RULES[a.rule].label}</span><span class="chip y">Due ${esc(fmtDue(a.due))}</span>
      <span class="chip s">${esc(a.points)} points · ${esc(comp ? comp.name : '–')}</span>${a.setupMs ? `<span class="chip n">${ic('timer')} set up in ${fmtDur(a.setupMs)}</span>` : ''}</div>
    <div class="bigstats">
      ${bigStat(counts.submitted + counts.answered + counts.replied, 'to review', 'clipboard-check', 'coral', { hot: counts.submitted + counts.answered + counts.replied > 0 })}
      ${bigStat(counts.accepted, 'accepted', 'circle-check', 'green')}
      ${bigStat(rows.filter(r => !r.sub || r.sub.status === 'draft').length, 'not in yet', 'clock', 'gray')}
    </div>
    <h2>Students</h2>
    ${rows.length ? `<ul class="list">${rows.map(({ s, sub }) => {
      const open = sub && sub.status !== 'draft';
      const meta = !sub ? '' : sub.status === 'draft' ? `${words(sub.text)} words so far` : sub.status === 'accepted' && sub.review.score !== '' ? `${sub.review.score}/${a.points}` : fmtWhen(sub.submittedAt);
      const inner = `<span class="avatar" aria-hidden="true">${esc(initials(s.name))}</span><span class="grow"><b>${esc(s.name)}</b><span class="meta">${esc(meta)}</span></span>${statusChip(sub)}${sub ? '<span class="go" aria-hidden="true">›</span>' : ''}`;
      return `<li>${open || sub ? `<a class="item" href="#/teacher/review/${sub.id}">${inner}</a>` : `<div class="item">${inner}</div>`}</li>`;
    }).join('')}</ul>` : `<div class="empty">No students yet. Share code <b>${esc(c.code)}</b>.</div>`}`;
  }
});

/* ================================================================ review: Process View + Understanding Check */
const RV = {}; // unsaved decision drafts per submission id
let REVIEW_START = 0;
addRoute('teacher/review/:sid', {
  role: 'teacher', wide: true,
  crumbs: p => { const s = submissionById(p.sid), a = s && assignmentById(s.assignmentId); return tCrumb(classCrumb(a && classById(a.classId)), a ? `<a href="#/teacher/assign/${a.id}">${esc(a.title)}</a>` : '', 'Review'); },
  render(p) {
    const sub = submissionById(p.sid); if (!sub) return notFound('Submission');
    const a = assignmentById(sub.assignmentId); if (!a) return notFound('Assignment');
    const stu = studentById(sub.studentId) || { name: 'Student' }, c = classById(a.classId);
    const rv = RV[sub.id] = RV[sub.id] || { snap: -1, decision: '', score: sub.review.score, comment: sub.review.comment || '', fups: [], fupOwn: '', concern: '', evidence: [], showDetector: false };
    const pts = growthPoints(sub), snapI = rv.snap < 0 || rv.snap >= pts.length ? pts.length - 1 : rv.snap, snap = pts[snapI];
    const comps = pts.map(x => x.think ? { total: words(x.text), typed: words(x.text), source: 0, mine: 0, ai: 0, unlabeled: 0 } : composition(x.text, sub.pastes));
    const max = Math.max(1, ...comps.map(x => x.total));
    const isDraft = sub.status === 'draft';
    const asks = askAbout(sub, a), fups = suggestedFollowups(sub, a);
    const facts = ruleFacts(sub, a), passed = facts.filter(f => f[0] === 'ok').length;
    // Specific talking points first. Skip a general warning when a talking point already names the same paste.
    const pasteAsk = asks.some(x => /^(paste|aipaste):/.test(x.key));
    const looks = [...asks.map(x => ({ icon: 'circle-help', t: x.text })),
      ...facts.filter(([k, t]) => k === 'warn' && !(pasteAsk && /past/i.test(t))).map(([, t]) => ({ icon: 'circle-alert', t }))];
    const calm = !looks.length, aiLabel = sub.ai.none ? 'None' : sub.ai.tool ? esc(sub.ai.tool) : 'Not said';
    const used = new Set(comps.flatMap(k => ['typed', 'mine', 'source', 'unlabeled', 'ai'].filter(t => k[t])));
    if (pts.some(x => x.think)) used.add('mine');
    const LEGEND = [['typed', 'Typed'], ['mine', 'Own text / Think First'], ['source', 'Cited paste'], ['unlabeled', 'Unlabeled paste'], ['ai', 'AI paste']];
    return `
    <div class="pagehead"><div class="row"><span class="avatar" style="width:52px;height:52px;font-size:18px" aria-hidden="true">${esc(initials(stu.name))}</span>
      <div><p class="eyebrow" style="margin:0">${esc(a.title)}</p><h1>${esc(stu.name)}</h1></div></div>
      <div class="row">${statusChip(sub)}${isDraft ? '' : `<button class="btn coral sm jump-decide" data-act="scrollToEl" data-v="h-dc">${ic('arrow-down')} Decide</button>`}</div></div>
    <div class="chips">${sub.submittedAt ? `<span class="chip y">Submitted ${esc(fmtWhen(sub.submittedAt))}</span>` : ''}
      ${a.due && sub.submittedAt > new Date(a.due + 'T23:59:59').getTime() ? '<span class="chip r">Late</span>' : ''}<span class="chip">${ic(RULES[a.rule].icon)} ${RULES[a.rule].label}</span></div>
    ${isDraft ? `<div class="banner note" style="margin-bottom:16px">${ic('pencil')}<span>Still working. You can decide once they submit.</span></div>` : ''}
    <section class="card sumcard" aria-labelledby="h-sum">
      <div class="sum-top">${badge(calm ? 'circle-check' : 'eye', calm ? 'green' : 'yellow', 'lg')}
        <div><h2 id="h-sum">${calm ? 'Nothing unusual in how this was made' : `${plural(looks.length, 'thing')} worth a quick look`}</h2>
        <p class="sum-sub">${passed} of ${facts.length} checks passed · Facts only, never a “% AI” score.</p></div></div>
      <div class="sum-stats">
        <div>${ic('timer')}<b>${fmtDur(activeMs(sub))}</b><span>writing time</span></div>
        <div>${ic('file-text')}<b>${draftCount(sub)}</b><span>${draftCount(sub) === 1 ? 'draft' : 'drafts'}</span></div>
        <div>${ic('book-marked')}<b>${sub.sources.length}</b><span>${sub.sources.length === 1 ? 'source' : 'sources'}</span></div>
        <div>${ic('bot')}<b>${aiLabel}</b><span>AI use</span></div>
      </div>
      ${looks.length ? `<ul class="looks">${looks.map(l => `<li>${ic(l.icon)}<span>${esc(l.t)}</span></li>`).join('')}</ul>
        <p class="tiny muted" style="margin:6px 0 0">Talking points, not proof.</p>` : ''}
      <details class="more"><summary>All checks and details ${ic('chevron-down', 'chev')}</summary>
        <div class="more-in">
          ${facts.map(([k, t]) => `<div class="fact ${k}"><span class="dot" aria-hidden="true">${ic(k === 'ok' ? 'check' : k === 'warn' ? 'circle-alert' : 'info')}</span><span>${esc(t)}</span></div>`).join('')}
          <p class="small muted" style="margin:10px 0">${plural((sub.sessions || []).length, 'writing session')} · ${plural(sub.pastes.length, 'paste')} (${sub.pastes.filter(x => x.label).length} labeled)</p>
          <button class="btn ghost sm" data-act="rvDetector" data-v="${sub.id}">Compare with a detector (mock)</button>
        </div>
      </details>
    </section>
    <div class="cols">
    <div>
      <section class="card" aria-labelledby="h-gr">
        <div class="row between"><h2 id="h-gr" class="stephead"><span class="stepn">1</span>See how it was made</h2>${pts.length ? '<span class="tiny muted">Tap a bar to read that version</span>' : ''}</div>
        ${pts.length ? `
        <div class="bars" role="group" aria-label="Words at each saved version">${pts.map((x, i) => {
          const k = comps[i];
          return `<button class="bar" data-act="rvSnap" data-v="${sub.id}:${i}" aria-pressed="${i === snapI}" aria-label="${esc(x.label)}: ${k.total} words, ${k.source + k.mine + k.ai + k.unlabeled} pasted">
            <span class="n">${k.total}</span><span class="stk" style="height:${Math.max(4, k.total / max * 100)}%">${['typed', 'mine', 'source', 'unlabeled', 'ai'].filter(t => k[t]).map(t => `<span class="k-${x.think && t === 'typed' ? 'mine' : t}" style="flex:${k[t]};min-height:3px"></span>`).join('')}</span></button>`;
        }).join('')}</div>
        <div class="barlabels" aria-hidden="true">${pts.map(x => `<span>${esc(x.label)}</span>`).join('')}</div>
        <div class="legend">${LEGEND.filter(([k]) => used.has(k)).map(([k, l]) => `<span><i class="k-${k}"></i>${l}</span>`).join('')}</div>
        <div class="snap" tabindex="0" aria-label="${esc(snap.label)} text"><p class="tiny muted" style="margin:0 0 6px;white-space:normal"><b>${esc(snap.label)}</b> · ${esc(fmtWhen(snap.at))} · ${words(snap.text)} words</p>${snap.think ? esc(snap.text) : highlightHTML(snap.text, sub.pastes)}</div>`
        : '<div class="empty small">Nothing written yet.</div>'}
        ${timelineItems(sub).length ? `<details class="more"><summary>Timeline (${timelineItems(sub).length}) ${ic('chevron-down', 'chev')}</summary><ul class="tl" style="margin-top:12px">${timelineItems(sub).map(t => `<li class="${t.cls}"><time>${esc(fmtWhen(t.at))}</time>${t.html}</li>`).join('')}</ul></details>` : ''}
        <details class="more"><summary>Sources and AI note ${ic('chevron-down', 'chev')}</summary><div class="more-in">
        ${sub.sources.length ? sub.sources.map((s, i) => `<div class="fact info"><span class="dot" aria-hidden="true">${i + 1}</span><span>${esc(s.title)}${s.link ? `<br><a class="tiny" href="${esc(s.link)}" target="_blank" rel="noopener noreferrer">${esc(s.link)}</a>` : ''}</span></div>`).join('') : '<p class="small muted">No sources listed.</p>'}
        <hr class="divider">
        ${sub.ai.none ? '<p class="small"><b>No AI used</b> (student says)</p>' : (sub.ai.tool || sub.ai.purpose) ? `
          <dl class="small" style="margin:0">${[['Tool', sub.ai.tool], ['Used it for', sub.ai.purpose], ['Prompts', sub.ai.prompts], ['Kept or changed', sub.ai.changes]].filter(([, v]) => v).map(([k, v]) => `<dt><b>${k}</b></dt><dd style="margin:0 0 8px;white-space:pre-wrap">${esc(v)}</dd>`).join('')}</dl>` : '<p class="small muted">AI note not filled in yet.</p>'}
        </div></details>
      </section>
    </div>

    <div class="sticky">
      <section class="card" aria-labelledby="h-uc">
        <h2 id="h-uc" class="stephead"><span class="stepn">2</span>Check understanding</h2>
        ${sub.uc.questions.length ? `<p class="small muted">Questions made from ${esc(stu.name.split(' ')[0])}’s own work. Rate each answer.</p>
          ${sub.uc.questions.map((q, i) => `<div class="qa"><p class="q">${i + 1}. ${esc(q)}</p><p class="a">${esc(sub.uc.answers[i] || '(no answer yet)')}</p>
            <div class="seg" role="group" aria-label="Rate answer ${i + 1}">${[['clear', 'Understands'], ['partly', 'Partly'], ['no', 'Not yet']].map(([v, l]) => `<button data-act="rvRate" data-v="${sub.id}:${i}:${v}" aria-pressed="${sub.review.ratings[i] === v}">${l}</button>`).join('')}</div></div>`).join('')}`
          : '<p class="small muted">Not used on this task.</p>'}
        ${sub.review.followups.length ? `<h3 style="margin-top:12px">Follow-up questions</h3>${sub.review.followups.map((q, i) => `<div class="qa"><p class="q">${esc(q)}</p><p class="a">${esc(sub.review.followupAnswers[i] || '(waiting for an answer)')}</p></div>`).join('')}` : ''}
        ${sub.review.concern ? `<h3 style="margin-top:12px">Your concern</h3><p class="small" style="white-space:pre-wrap">${esc(sub.review.concern)}</p>
          ${sub.review.studentReply ? `<div class="qa"><p class="q">Student reply${sub.review.appeal ? ' · <span class="chip r">Appeal requested</span>' : ''}</p><p class="a">${esc(sub.review.studentReply)}</p></div>` : '<p class="tiny muted">No reply from the student yet.</p>'}` : ''}
      </section>

      ${isDraft ? '' : decisionCard(sub, a, rv, asks, fups)}
      ${sub.review.history.length ? `<section class="card flat"><h3>Decision history</h3><ul class="tl">${sub.review.history.map(h => `<li class="${h.decision === 'accept' ? 'g' : h.decision === 'concern' ? '' : 's'}"><time>${esc(fmtWhen(h.at))}</time>${esc({ accept: 'Accepted', followup: 'Follow-up sent', concern: 'Concern raised' }[h.decision])}${h.note ? ` · ${esc(h.note)}` : ''}</li>`).join('')}</ul></section>` : ''}
    </div>
    </div>`;
  },
  mount(p) {
    const sub = submissionById(p.sid); if (!sub) return;
    if (!REVIEW_START) REVIEW_START = Date.now();
    TIMER = { label: 'Review time', start: REVIEW_START - (sub.review.reviewMs || 0) };
    const form = $('form[data-form=decide]');
    if (form) form.addEventListener('input', () => {
      const rv = RV[sub.id], fd = new FormData(form);
      rv.score = String(fd.get('score') ?? rv.score); rv.comment = String(fd.get('comment') ?? rv.comment);
      rv.fups = fd.getAll('fups').map(String); rv.fupOwn = String(fd.get('fupOwn') ?? ''); rv.concern = String(fd.get('concern') ?? ''); rv.evidence = fd.getAll('evidence').map(String);
      const pct = $('#pctOut'); if (pct) pct.textContent = gradePreview(sub, a(sub), rv.score);
    });
    function a(s) { return assignmentById(s.assignmentId); }
  },
  leave(p, next) {
    const sub = submissionById(p.sid);
    if (sub && REVIEW_START && next !== ACTIVE?.path) { sub.review.reviewMs = (sub.review.reviewMs || 0) + (Date.now() - REVIEW_START); saveDB(); }
    REVIEW_START = 0; TIMER = null;
  }
});
function gradePreview(sub, a, score) {
  const comp = componentOf(a), pts = Number(a.points) || 1, n = Number(score);
  if (score === '' || isNaN(n)) return comp ? `Goes to ${comp.name} (${comp.weight}%)` : '';
  return `${Math.round(clamp(n, 0, pts) / pts * 100)}%${comp ? ` · goes to ${comp.name} (${comp.weight}%)` : ''}`;
}
function currentDecisionText(sub, a) {
  const r = sub.review;
  if (sub.status === 'accepted') return `Accepted · ${esc(r.score)}/${esc(a.points)}`;
  if (sub.status === 'followup') return 'Follow-up sent · waiting for the student';
  if (sub.status === 'answered') return 'Follow-up answered · ready for your decision';
  if (sub.status === 'concern') return 'Concern raised · waiting for the student';
  if (sub.status === 'replied') return `Student replied${r.appeal ? ' and asked to appeal' : ''} · ready for your decision`;
  return '';
}
function decisionCard(sub, a, rv, asks, fups) {
  const d = rv.decision, now = sub.review.history.length ? currentDecisionText(sub, a) : '';
  return `
  <form class="card" data-form="decide" data-sid="${sub.id}" aria-labelledby="h-dc" novalidate>
    <h2 id="h-dc" class="stephead"><span class="stepn">3</span>${now ? 'Decision' : 'Decide'}</h2>
    ${now ? `<div class="banner ${sub.status === 'accepted' ? 'ok' : NEEDS_TEACHER.includes(sub.status) ? 'note' : 'allowed'}" style="margin-bottom:12px">${ic(sub.status === 'accepted' ? 'circle-check' : 'info')}<span><b>Now:</b> ${now}${sub.status === 'accepted' ? '<br><span class="tiny">Pick an option below only if you want to change it.</span>' : ''}</span></div>` : ''}
    <div class="optgrid" role="radiogroup" aria-labelledby="h-dc">${[['accept', 'circle-check', 'Accept', 'green'], ['followup', 'message-circle', 'Follow up', 'blue'], ['concern', 'flag', 'Concern', 'red']]
      .map(([v, icn, l, tone]) => `<button type="button" class="opt" role="radio" aria-checked="${d === v}" data-act="rvDecision" data-v="${sub.id}:${v}" style="align-items:center">${badge(icn, tone, 'ico')}<b>${l}</b></button>`).join('')}</div>
    ${d === 'followup' ? '<p class="tiny muted" style="margin:8px 0 0">Grade waits for their answer.</p>' : d === 'concern' ? '<p class="tiny muted" style="margin:8px 0 0">They can reply or appeal.</p>' : ''}
    ${d === 'accept' ? `<div style="margin-top:12px">
      <label class="field">Score / ${esc(a.points)}<input type="number" name="score" min="0" max="${esc(a.points)}" step="0.5" inputmode="decimal" value="${esc(rv.score)}"></label>
      <p class="tiny muted" id="pctOut">${esc(gradePreview(sub, a, rv.score))}</p>
      <label class="field">Comment <span class="hint">Optional</span><textarea name="comment" rows="3" maxlength="1000">${esc(rv.comment)}</textarea></label></div>` : ''}
    ${d === 'followup' ? `<fieldset style="margin-top:12px"><legend>Questions to send</legend>
      ${fups.map((q, i) => `<label class="check"><input type="checkbox" name="fups" value="${esc(q)}" ${rv.fups.includes(q) ? 'checked' : ''}> ${esc(q)}</label>`).join('')}
      <label class="field" style="margin-top:8px">Or write your own<input type="text" name="fupOwn" maxlength="300" value="${esc(rv.fupOwn)}"></label></fieldset>` : ''}
    ${d === 'concern' ? `<fieldset style="margin-top:12px"><legend>Attach evidence</legend>
      ${asks.length ? asks.map(x => `<label class="check"><input type="checkbox" name="evidence" value="${esc(x.text)}" ${rv.evidence.includes(x.text) ? 'checked' : ''}> ${esc(x.text)}</label>`).join('') : '<p class="small muted">Nothing flagged. Describe what you saw.</p>'}
      <label class="field" style="margin-top:8px">Your concern<textarea name="concern" rows="4" maxlength="1500" placeholder="What you saw in the process, not a guess about AI.">${esc(rv.concern)}</textarea></label></fieldset>` : ''}
    <p class="err" id="dcErr" role="alert"></p>
    ${d ? '' : '<p class="next-hint" style="margin-top:12px">Choose Accept, Follow up, or Concern to continue.</p>'}
    <button class="btn coral lg block" style="margin-top:${d ? 12 : 8}px" ${d ? '' : 'disabled'}>${now ? 'Update decision' : 'Record decision'}</button>
  </form>`;
}
Object.assign(ACT, {
  rvSnap: v => { const [sid, i] = v.split(':'); RV[sid].snap = Number(i); refresh(); },
  rvRate: v => { const [sid, i, r] = v.split(':'); const sub = submissionById(sid); if (sub.review.ratings[i] === r) delete sub.review.ratings[i]; else sub.review.ratings[i] = r; touch(sub); saveDB(); refresh(); },
  rvDecision: v => { const [sid, d] = v.split(':'); RV[sid].decision = d; refresh(); },
  rvDetector: sid => openDialog(detectorHTML(submissionById(sid)), { wide: true })
});
FORM.decide = (fd, form) => {
  const sub = submissionById(form.dataset.sid), a = assignmentById(sub.assignmentId), rv = RV[sub.id], err = $('#dcErr');
  const now = Date.now(), elapsed = (sub.review.reviewMs || 0) + (REVIEW_START ? now - REVIEW_START : 0);
  let note = '';
  if (rv.decision === 'accept') {
    const n = Number(fd.get('score'));
    if (fd.get('score') === '' || isNaN(n) || n < 0 || n > Number(a.points)) { err.textContent = `Enter a score from 0 to ${a.points}.`; form.score.focus(); return; }
    Object.assign(sub.review, { decision: 'accept', score: String(n), comment: String(fd.get('comment') || '').trim() });
    sub.status = 'accepted'; note = `${n}/${a.points}`;
  } else if (rv.decision === 'followup') {
    const qs = fd.getAll('fups').map(String); const own = String(fd.get('fupOwn') || '').trim(); if (own) qs.push(own);
    if (!qs.length) { err.textContent = 'Pick or write at least one question.'; return; }
    Object.assign(sub.review, { decision: 'followup', followups: qs, followupAnswers: [] }); sub.status = 'followup'; note = plural(qs.length, 'question');
  } else if (rv.decision === 'concern') {
    const text = String(fd.get('concern') || '').trim(), ev = fd.getAll('evidence').map(String);
    if (words(text) < 5) { err.textContent = 'Explain your concern in at least one full sentence.'; form.concern.focus(); return; }
    Object.assign(sub.review, { decision: 'concern', concern: text, evidence: ev, studentReply: '', appeal: false }); sub.status = 'concern'; note = plural(ev.length, 'piece') + ' of evidence';
  } else return;
  sub.review.history.push({ at: now, decision: rv.decision, note, reviewMs: elapsed });
  if (!sub.review.firstDecisionMs) sub.review.firstDecisionMs = elapsed;
  sub.review.reviewMs = elapsed; REVIEW_START = now;
  touch(sub); saveDB(); delete RV[sub.id];
  openDialog(`<div class="center">${badge({ accept: 'circle-check', followup: 'message-circle', concern: 'flag' }[sub.review.decision], { accept: 'green', followup: 'blue', concern: 'red' }[sub.review.decision], 'big')}
    <h2>${esc({ accept: 'Accepted', followup: 'Follow-up sent', concern: 'Concern raised' }[sub.review.decision])}</h2>
    <p class="small muted">${esc(note)} · reviewed in <b>${fmtDur(elapsed)}</b></p></div>
    <div class="btnrow"><button class="btn ghost" data-act="closeDlg">Stay</button><button class="btn coral" data-act="nextReview" data-v="${a.id}">Next ${ic('arrow-right')}</button></div>`);
  refresh();
};
ACT.nextReview = aid => {
  closeDialog();
  const next = subsForAssignment(aid).find(s => NEEDS_TEACHER.includes(s.status)) || DB.submissions.find(s => NEEDS_TEACHER.includes(s.status));
  if (next) go(`teacher/review/${next.id}`); else { toast('All caught up. Nothing else to review.'); go(`teacher/assign/${aid}`); }
};

/** A clearly fictional "AI detector" report, for side-by-side comparison testing only. */
function detectorHTML(sub) {
  let h = 0; for (const ch of sub.text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const pct = 35 + (h % 55), sentences = (sub.text.match(/[^.!?\n]+[.!?]/g) || []).map(s => s.trim());
  const flagged = new Set(sentences.filter((_, i) => ((h >> (i % 24)) & 3) === 0).slice(0, 4));
  const comp = composition(sub.text, sub.pastes);
  return `<div class="det">
    <p class="eyebrow" style="color:#555">Mock report · fictional · for comparison testing only</p>
    <h2>AI Detection Report</h2>
    <div class="row" style="margin:6px 0 10px"><span class="gauge">${pct}%</span><span class="small"><b>${pct >= 60 ? 'Likely AI-generated' : 'Possibly AI-generated'}</b><br>Confidence: medium</span></div>
    <div class="snap" style="max-height:200px">${sentences.slice(0, 12).map(s => flagged.has(s) ? `<mark>${esc(s)}</mark>` : esc(s)).join(' ') || '(no text)'}</div>
    <p class="small" style="margin-top:10px">Highlighted sentences “resemble AI writing.” No reasons, drafts, or sources are shown.</p>
    <div class="card cream flat small" style="margin:10px 0"><b>The Process View for the same work:</b> ${comp.typed} of ${comp.total} words typed inside Muna across ${plural((sub.sessions || []).length, 'session')} (${fmtDur(activeMs(sub))} active), ${plural(draftCount(sub), 'saved draft')}, ${plural(sub.pastes.length, 'paste')} (${sub.pastes.filter(p => p.label).length} labeled), and ${plural(sub.uc.answers.filter(Boolean).length, 'Understanding Check answer')}.</div>
    <p class="tiny" style="color:#555">The score above is made up from the text, so testers can compare. It does not come from any real detector and means nothing.</p>
    <button class="btn block" data-act="closeDlg">Close</button></div>`;
}

/* ================================================================ host an Evidence Game round */
addRoute('teacher/game/:gid', {
  role: 'teacher', wide: true,
  crumbs: p => { const g = gameById(p.gid), c = g && classById(g.classId); return tCrumb(classCrumb(c), c ? `<a href="#/teacher/class/${c.id}/games">Evidence Games</a>` : ''); },
  render(p) {
    const g = gameById(p.gid); if (!g) return notFound('Game round');
    const sc = scenarioById(g.scenarioId), c = classById(g.classId), done = g.plays.filter(x => x.verdict), playing = g.plays.length - done.length;
    const dist = Object.fromEntries(Object.keys(VERDICTS).map(k => [k, done.filter(x => x.verdict === k).length]));
    const stepUse = STEP_KEYS.map(st => st === 'Govern' ? done.length : done.filter(pl => pl.opened.some(id => (sc.cards.find(cd => cd.id === id) || {}).step === st)).length);
    const avg = done.length ? Math.round(done.reduce((s, x) => s + scoreGamePlay(sc, x).total, 0) / done.length) : 0;
    const pct = n => done.length ? Math.round(n / done.length * 100) : 0;
    return `
    <div class="pagehead"><div><p class="eyebrow">Evidence Game · ${esc(c.name)}</p><h1>${esc(sc.title)}</h1>
      <p class="sub">${g.open ? '<span class="chip g"><i class="pulse" aria-hidden="true"></i>Live</span>' : '<span class="chip n">Closed</span>'} Started ${esc(fmtWhen(g.createdAt))}</p></div>
      <div class="row wrap"><button class="btn ghost sm" data-act="refreshGame">${ic('refresh-cw')} Refresh</button>
        ${g.open ? `<button class="btn sm" data-act="presentGame" data-v="${g.id}">${ic('maximize-2')} Show on board</button>` : ''}</div></div>
    <div class="gb-hero">
      <div class="gb-claim"><p class="eyebrow">The claim</p><p class="gb-text" lang="${esc(sc.claimLang)}">${esc(sc.claim)}</p>
        <p class="gb-en">${esc(sc.claimEn)}</p><p class="gb-from">${ic('forward')} ${esc(sc.from)}</p></div>
      ${g.open ? `<div class="gb-code"><span class="gb-code-h">Room code</span><span class="gb-digits" aria-label="Room code ${esc(g.code.split('').join(' '))}">${g.code.split('').map(d => `<b>${esc(d)}</b>`).join('')}</span>
        <span class="gb-code-s">Students open <b>Evidence Game</b> and type this code.</span></div>`
        : `<div class="gb-code closed">${badge('lock', 'gray', 'lg')}<span class="gb-code-s"><b>This round is closed.</b> Students can’t join or change answers.</span></div>`}
    </div>
    <div class="bigstats">
      ${bigStat(done.length, done.length === 1 ? 'student answered' : 'students answered', 'user-check', 'green')}
      ${bigStat(playing, 'still playing', 'gamepad-2', 'blue')}
      ${bigStat(done.length ? `${avg}<small>/100</small>` : '–', 'average points', 'zap', 'yellow')}
    </div>
    <div class="cols">
      <div>
        <section class="card" aria-labelledby="h-res"><h2 id="h-res">Class verdicts</h2>
          ${done.length ? Object.entries(VERDICTS).map(([k, v]) => `<div class="vrow v-${k}">${vIcon(k)}<span class="vrow-l"><b>${v.label}</b><span class="track"><span class="fill" style="width:${pct(dist[k])}%"></span></span></span><span class="vrow-n"><b>${dist[k]}</b><small>${pct(dist[k])}%</small></span></div>`).join('')
            : `<div class="empty small">${badge('clock', 'blue', 'big')}Waiting for the first verdict.${g.open ? ` Room code <b>${esc(g.code)}</b>.` : ''}</div>`}
        </section>
        <section class="card" aria-labelledby="h-steps"><h2 id="h-steps">T.A.N.O.N.G. steps used</h2>
          <p class="small muted">How many students opened a card that practices each step.</p>
          <ol class="steprows">${STEP_KEYS.map((st, i) => `<li><span class="coin sm" aria-hidden="true">${TANONG[i][0]}</span><span class="sr-name"><b>${st}</b><small>${esc(TANONG[i][2])}</small></span><span class="track"><span class="fill" style="width:${pct(stepUse[i])}%"></span></span><b class="sr-n">${stepUse[i]}</b></li>`).join('')}</ol>
        </section>
        <section class="card" aria-labelledby="h-pl"><h2 id="h-pl">Answers ${done.length ? `<span class="chip n">${done.length}</span>` : ''}</h2>
          ${done.length ? `<ul class="anslist">${done.map(pl => { const st = studentById(pl.studentId), best = sc.cards.find(x => x.id === pl.best); return `<li class="gans">
            <span class="avatar" aria-hidden="true">${esc(initials(st ? st.name : 'S'))}</span>
            <div class="grow"><div class="gans-top"><b>${esc(st ? st.name : 'Student')}</b><span class="vpill v-${pl.verdict}">${ic(VERDICTS[pl.verdict].icon)}${VERDICTS[pl.verdict].label}</span></div>
              <p class="gans-best">Strongest card: <b>${esc(best ? best.title : '–')}</b></p>
              ${pl.why ? `<p class="gans-why">“${esc(pl.why)}”</p>` : ''}</div>
            <span class="gans-pts"><b>${scoreGamePlay(sc, pl).total}</b><small>pts</small></span></li>`; }).join('')}</ul>`
          : `<div class="empty small">Answers appear here as students finish.</div>`}
        </section>
      </div>
      <div class="sticky">
        <details class="card keycard"><summary>${badge('key-round', 'yellow')}<span class="grow"><b>Answer key</b><small>Hidden so you can show this screen</small></span>${ic('chevron-down', 'chev')}</summary>
          <div class="key-in"><p class="key-v">${vIcon(sc.answer, 'sm')} <b>${VERDICTS[sc.answer].label}</b></p><p class="small">${esc(sc.explain)}</p>
          <p class="small" style="margin:0"><b>Strongest cards:</b> ${sc.best.map(id => esc(sc.cards.find(x => x.id === id).title)).join(', ')}</p></div></details>
        <section class="card cream discuss">${badge('message-circle', 'yellow')}<div><h2>Discuss together</h2><p class="small" style="margin:0">${esc(sc.discuss)}</p></div></section>
        ${g.open ? `<button class="btn danger block" data-act="closeGame" data-v="${g.id}">${ic('lock')} Close round</button>` : `<button class="btn ghost block" data-act="reopenGame" data-v="${g.id}">${ic('rotate-ccw')} Reopen round</button>`}
      </div>
    </div>`;
  }
});
ACT.presentGame = gid => {
  const g = gameById(gid), sc = scenarioById(g.scenarioId);
  openDialog(`<div class="present"><button class="iconbtn x" data-act="closeDlg" aria-label="Close">${ic('x')}</button>
    <img src="assets/muni.svg" alt="" class="present-muni"><p class="eyebrow">Evidence Game</p><h2>Is this true?</h2>
    <p class="present-claim" lang="${esc(sc.claimLang)}">${esc(sc.claim)}</p>
    <p class="present-how">Open <b>Evidence Game</b> in Muna and type the room code</p>
    <div class="gb-digits big" aria-label="Room code ${esc(g.code.split('').join(' '))}">${g.code.split('').map(d => `<b>${esc(d)}</b>`).join('')}</div></div>`, { wide: true });
};
Object.assign(ACT, {
  refreshGame: () => { loadDB(); refresh(); },
  closeGame: gid => { const g = gameById(gid); g.open = false; touch(g); saveDB(); refresh(); },
  reopenGame: gid => { const g = gameById(gid); g.open = true; if (DB.games.some(x => x !== g && x.open && x.code === g.code)) g.code = makeGameCode(); touch(g); saveDB(); refresh(); }
});
