// The booking form: open times from our own Worker, shown in the visitor's time zone. It changes only #book,
// which the page seal knows as one of its own moving parts. Nothing is sent until "Book the call" is pressed.
(() => {
  const API = '/book', root = document.getElementById('book'); if (!root) return;
  const $ = s => root.querySelector(s), form = $('#book-form'), days = $('#book-days'), times = $('#book-times'), out = $('#book-out'), off = $('#book-off');
  const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const dayF = new Intl.DateTimeFormat(undefined, {weekday: 'short', day: 'numeric', month: 'short'}), timeF = new Intl.DateTimeFormat(undefined, {hour: 'numeric', minute: '2-digit'});
  const fullF = new Intl.DateTimeFormat(undefined, {weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZoneName: 'short'});
  const radio = (name, value, text, on) => { const i = el('input', {type: 'radio', name, value, required: true}); i.addEventListener('change', on); return el('label', {}, i, ' ' + text); };
  const when = s => fullF.format(s).replace(/ (?=\d|[AP]M)/g, '\u00a0');   // keep "December 24" and "9:00 AM" unbroken
  const code = id => String(id).replace(/(.{4})(?=.)/g, '$1 ');
  let held = false;   // true while the visitor is looking at a call they already have
  const say = (text, bad) => { out.replaceChildren(el('p', {className: bad ? 'bad' : ''}, text)); };

  function draw(slots) {
    const by = new Map(); for (const s of slots) { const k = dayF.format(s); by.set(k, [...(by.get(k) || []), s]); }
    form.hidden = held || by.size === 0; off.hidden = held || by.size > 0; times.replaceChildren();
    days.replaceChildren(...[...by].map(([k, list]) => radio('day', k, k, () =>
      times.replaceChildren(...list.map(s => radio('slot', s, timeF.format(s), () => say(when(s))))))));
    $('#book-zone').textContent = 'Times are shown in your own time zone: ' + (Intl.DateTimeFormat().resolvedOptions().timeZone || 'local time').replace(/_/g, ' ') + '.';
  }
  const load = () => fetch(API + '/slots').then(r => r.ok ? r.json() : Promise.reject()).then(j => draw(j.slots)).catch(() => { form.hidden = true; off.hidden = false; });
  load();

  // the buyer's private link (?call=<id>.<token>, from their calendar file): show the call, let them cancel it and pick another
  const mine = /^[0-9a-f]{12}\.[0-9a-f]{32}$/.exec(new URLSearchParams(location.search).get('call') || '');
  if (mine) fetch(API + '/call/' + mine[0]).then(r => r.ok ? r.json() : Promise.reject()).then(j => {
    held = true; form.hidden = off.hidden = root.querySelector('.ch-head p').hidden = true;
    const cancel = el('button', {type: 'button', className: 'btn'}, 'Cancel this call');
    cancel.addEventListener('click', async () => {
      cancel.disabled = true;
      const r = await fetch(API + '/call/' + mine[0], {method: 'DELETE'}).catch(() => null);
      if (!r || r.status !== 204) { cancel.disabled = false; return say('The call could not be canceled just now. Try again, or write to us at the address below.', true); }
      history.replaceState(null, '', location.pathname + '#book'); held = false; root.querySelector('.ch-head p').hidden = false; say('Canceled. That time is open again.'); load();
    });
    out.replaceChildren(el('p', {}, 'Your call: ' + when(j.slot)), el('p', {}, 'To move it, cancel here and pick another time.'),
      el('p', {className: 'acts'}, cancel, ...(j.meet ? [el('a', {className: 'lnk', href: j.meet}, 'Join the call')] : [])));
  }).catch(() => say('This link no longer points to a call: it was canceled, or its time has passed.'));

  const file = (name, type, text, label, cls) => el('a', {className: cls, download: name, href: URL.createObjectURL(new Blob([text], {type}))}, label);
  // back from Checkout (?paid=<session>): our Worker asks Stripe whether the money arrived, then the run sheet opens
  const paid = /^cs_(?:test|live)_[A-Za-z0-9]{10,200}$/.exec(new URLSearchParams(location.search).get('paid') || ''), run = document.getElementById('run');
  if (paid && run) fetch(API + '/paid/' + paid[0]).then(r => r.ok ? r.json() : Promise.reject()).then(j => {
    const note = run.querySelector('#run-out'); run.hidden = false;
    if (j.state !== 'paid') { run.querySelector('#run-steps').hidden = true; note.replaceChildren(el('p', {}, 'Your bank transfer has started. This page opens the run sheet the day the money lands. Keep this address: it is your way back.')); }
    else note.replaceChildren(el('p', {className: 'booked'}, (j.test ? 'Test payment. ' : '') + 'Paid and verified: ' + j.offer + '.'),
      el('p', {className: 'acts'}, file('invictra-receipt.json', 'application/json', JSON.stringify({receipt: j.receipt, signature: j.sig, key: j.key}, null, 1), 'Keep the signed receipt', 'btn')),
      ...(j.licence ? [licence()] : []));
    if (j.licence) run.querySelector('#run-steps').hidden = true;
    run.scrollIntoView();
  }).catch(() => {});
  // the console licence: the organization's name is the only thing sent; the domain comes from the address that paid
  function licence() {
    const f = el('form', {className: 'verify book'}), out = el('div', {tabIndex: -1}), name = el('input', {type: 'text', id: 'lic-org', required: true, minLength: 2, maxLength: 120, autocomplete: 'organization'});
    f.append(el('div', {}, el('h3', {}, 'Your console license'), el('p', {}, 'Write your organization\'s name as it should appear on every sheet the console makes. The first name given is the name for the whole year.')),
      el('div', {}, el('label', {htmlFor: 'lic-org'}, 'Organization'), name, el('p', {className: 'acts'}, el('button', {className: 'btn', type: 'submit'}, 'Issue the license'))), out);
    f.addEventListener('submit', async e => {
      e.preventDefault(); const tell = t => out.replaceChildren(el('p', {}, t));
      try {
        const r = await fetch(API + '/licence', {method: 'POST', body: JSON.stringify({paid: paid[0], org: name.value})}), j = r.status === 200 || r.status === 409 ? await r.json() : {};
        if (r.status === 200) out.replaceChildren(el('p', {className: 'booked'}, 'Issued to ' + JSON.parse(j.licence).issued_to + ', until ' + JSON.parse(j.licence).until + '.'),
          ...(JSON.parse(j.licence).full_from ? [el('p', {className: 'small'}, 'This first license covers the 30-day refund period. Keep this page\'s link and come back from ' + JSON.parse(j.licence).full_from + ' for the license that runs the full year.')] : []),
          el('p', {className: 'acts'}, file('tallyward-licence.json', 'application/json', JSON.stringify({licence: j.licence, signature: j.signature}, null, 1), 'Keep the license', 'btn')),
          el('p', {className: 'small quiet'}, 'Save it as tallyward-licence.json in the folder you run the console from. It works offline, and only on inventories of your organization.'));
        else tell(j.error === 'org' ? 'This payment is already licensed to ' + j.org + ', and to no other name.' : j.error === 'domain' ? 'The license is tied to the domain of the address that paid, and that was a personal address. Write to us at the address below and we will issue it by hand.'
          : j.error === 'refunded' ? 'This payment was refunded or disputed, so it carries no license.' : j.error === 'nocharge' ? 'This checkout took no payment, so it carries no license. Write to us at the address below.' : 'It was not issued. Nothing was kept. Try again, or write to us at the address below.');
      } catch { tell('It was not issued. Nothing was kept. Try again, or write to us at the address below.'); }
      out.focus();
    });
    return f;
  }
  // the countersignature: both files are hashed here; only the organization's name and the two fingerprints are sent
  const issue = document.getElementById('issue'), sha = async f => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await f.arrayBuffer()))].map(x => x.toString(16).padStart(2, '0')).join('');
  if (paid && issue) issue.addEventListener('submit', async e => {
    e.preventDefault();
    const o = issue.querySelector('#issue-out'), tell = t => o.replaceChildren(el('p', {}, t)), bom = issue.querySelector('#is-bom').files[0], rep = issue.querySelector('#is-rep').files[0];
    if (!bom || !rep) return;
    try {
      let org = ''; try { org = JSON.parse(await bom.text()).org; } catch {}
      if (typeof org !== 'string' || org.trim().length < 2) return tell('That first file is not a Tallyward inventory with an organization name. Scan with --org "Your company" and choose scan/aibom.json.');
      const r = await fetch(API + '/seal', {method: 'POST', body: JSON.stringify({paid: paid[0], org, inventory: await sha(bom), report: await sha(rep)})}), j = r.status === 200 || r.status === 409 ? await r.json() : {};
      if (r.status === 200) o.replaceChildren(el('p', {className: 'booked'}, 'Issued to ' + JSON.parse(j.seal).issued_to + '.'),
        el('p', {className: 'acts'}, file('invictra-countersignature.json', 'application/json', JSON.stringify({seal: j.seal, signature: j.sig, key: j.key}, null, 1), 'Keep the countersignature', 'btn')),
        el('p', {className: 'small quiet'}, 'Hand it over with the report. Your reviewer saves our public key from ' + API + '/key as invictra-key.json, then runs: tallyward seal-check scan scan/readiness-report.html invictra-countersignature.json --key invictra-key.json'));
      else tell(j.error === 'org' ? 'This payment already signs for ' + j.org + ', and for no other name. If that name is wrong, write to us at the address below.' : j.error === 'limit' && j.monthly ? 'This plan has signed its twelve scans for now. Twelve more open when the next monthly payment is through. Keep this page\'s link: it is your way back.' : j.error === 'limit' ? 'This payment has signed its twelve scans. Write to us at the address below.'
        : j.error === 'stale' ? 'This scan was first signed more than ninety days ago, so it is stale. Run the exports again, scan them, and choose the new files.' : j.error === 'lapsed' ? 'This plan is not active, so it signs nothing. If a payment is due, try again once it is through, or write to us at the address below.' : j.error === 'over' ? 'The ninety days have passed. Write to us at the address below.' : j.error === 'refunded' ? 'This payment was refunded or disputed, so it signs nothing. Write to us at the address below if that is a mistake.' : j.error === 'nocharge' ? 'This checkout took no payment, so it signs nothing. Write to us at the address below.' : 'It was not signed. Nothing was kept. Try again, or write to us at the address below.');
    } catch { tell('It was not signed. Nothing was kept. Try again, or write to us at the address below.'); }
    o.focus();
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const f = new FormData(form), body = {slot: Number(f.get('slot'))}; for (const k of ['name', 'email', 'org', 'asker', 'deadline', 'note', 'hp']) body[k] = f.get(k) || '';
    const btn = form.querySelector('[type=submit]'); btn.disabled = true;
    try {
      const r = await fetch(API, {method: 'POST', body: JSON.stringify(body)}), j = r.status === 201 || r.status === 409 ? await r.json() : {};
      if (r.status === 201) {
        form.hidden = true; root.querySelector('.ch-head p').hidden = true;
        out.replaceChildren(el('p', {className: 'booked'}, 'Booked: ' + when(body.slot)),
          el('p', {}, `Booking ${code(j.id)}. ` + (j.meet ? 'The call link is in the calendar file, with a private link to move or cancel the call yourself at any time before it starts.'
            : `The Evidence Office writes to ${body.email} with the call link within one business day. The calendar file holds a private link to move or cancel the call yourself.`)),
          el('p', {className: 'acts'}, file('invictra-call.ics', 'text/calendar', j.ics || '', 'Add it to your calendar', 'btn'), ...(j.meet ? [el('a', {className: 'lnk', href: j.meet}, 'The call link')] : []), ...(j.manage ? [el('a', {className: 'lnk', href: j.manage}, 'Move or cancel')] : []),
            file('invictra-call-receipt.json', 'application/json', JSON.stringify({receipt: j.receipt, signature: j.sig, key: j.key}, null, 1), 'Keep the signed receipt', 'lnk')));
        out.focus();
      } else if (j.error === 'one') say('This address already has a call booked. To move it, write to us at the address below.', true);
      else if (j.error === 'taken') { say('That time was taken a moment ago. Please pick another.', true); await load(); }
      else say('The booking did not go through. Nothing was kept. Try again, or write to us at the address below.', true);
    } catch { say('The booking did not go through. Nothing was kept. Try again, or write to us at the address below.', true); }
    btn.disabled = false;
  });
})();
