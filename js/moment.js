// The moments: the role the visitor picks, each law's clock from the visitor's own date, and every output line opening
// onto its signed record, checked here. The check repeats tallyward/kel/core.py (canonical JSON, the statement digest,
// the Ed25519 signing message); a test pins it to the Python verifier's digest. Sends nothing anywhere.
(() => {
  const box = document.querySelector(".moments");
  if (!box) return;
  const enc = new TextEncoder(), subtle = crypto.subtle;
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
  const canon = v => Array.isArray(v) ? "[" + v.map(canon).join(",") + "]"
    : v && typeof v === "object" ? "{" + Object.keys(v).sort().map(k => JSON.stringify(k) + ":" + canon(v[k])).join(",") + "}"
    : JSON.stringify(v);
  const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const raw = enc.encode(document.getElementById("m-bundle").textContent);
  const doc = JSON.parse(document.getElementById("m-bundle").textContent), st = doc.statement;
  const short = h => h.slice(0, 8) + "…" + h.slice(-8);

  // 1. the role picker: shown only with this script, and only the visitor's pick changes the moment
  const pick = box.querySelector(".m-roles");
  if (pick) pick.hidden = false;
  pick?.addEventListener("click", e => {
    const b = e.target.closest("button[data-pick]");
    if (!b) return;
    for (const x of pick.querySelectorAll("button")) x.setAttribute("aria-pressed", String(x === b));
    for (const s of box.querySelectorAll(".moment")) s.hidden = s.dataset.role !== b.dataset.pick;
  });

  // 2. the clock: days from the visitor's today to the law's date
  const today = new Date(); today.setHours(0, 0, 0, 0);
  for (const t of box.querySelectorAll(".m-clock")) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t.getAttribute("datetime"));
    if (!m) continue;
    const days = Math.round((new Date(+m[1], m[2] - 1, +m[3]) - today) / 864e5);
    const on = new Date(+m[1], m[2] - 1, +m[3]).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" });
    t.textContent = `${t.dataset.short}: ` + (days > 1 ? `${days} days.` : days === 1 ? "tomorrow." : days === 0 ? "today." : `${t.dataset.after} ${on}.`);
  }

  // 3. the check, once: the file's hash against the report's, the statement digest, the Ed25519 signature
  const check = (async () => {
    const out = { file: hex(await subtle.digest("SHA-256", raw)) };
    const payload = enc.encode(canon(st));
    out.digest = hex(await subtle.digest("SHA-256", payload));
    const sig = doc.signatures.find(s => s.alg === "Ed25519" && s.kid === box.dataset.kid);
    const msg = enc.encode(["keelhold-evidence-link/v" + st.kel_version, "statement", "Ed25519", box.dataset.kid, hex(await subtle.digest("SHA-512", payload))].join("\n"));
    try {
      const key = await subtle.importKey("raw", unb64u(box.dataset.pub), { name: "Ed25519" }, false, ["verify"]);
      out.sig = !!sig && await subtle.verify({ name: "Ed25519" }, key, unb64u(sig.sig), msg);
    } catch { out.sig = null; }   // this browser has no Ed25519 yet
    out.ok = out.file === box.dataset.sha && out.sig === true;
    return out;
  })();
  check.then(r => {
    box.dataset.checked = JSON.stringify({ ok: r.ok, sig: r.sig });   // the eight checks on the home page light their sealed lines from this
    document.dispatchEvent(new CustomEvent("kel-checked", { detail: { ok: r.ok, sig: r.sig } }));
    for (const s of box.querySelectorAll(".m-verify span")) {
      if (r.sig === null) continue;   // keep the report's own result; the offline command still works
      if (r.ok) s.firstChild.textContent = "Signature checked in your browser just now: valid.";
      else { s.firstChild.textContent = "Checked in your browser: this copy does not match its signature."; s.parentElement.className = "bad m-verify"; s.querySelector("svg")?.remove(); }
    }
  });

  // 4. depth: each output line opens its signed record and what was checked
  const recs = Object.fromEntries(st.records.map(r => [r.control_id, r]));
  const exp = st.expires_at.slice(0, 10), expired = new Date(st.expires_at) < new Date();
  let n = 0;
  for (const span of box.querySelectorAll("span[data-rec]")) {
    const sec = span.closest(".moment"), panel = sec.querySelector(".m-depth");
    panel.id ||= "m-depth-" + sec.dataset.role;
    const b = el("button", "m-line", span.textContent);
    b.type = "button"; b.setAttribute("aria-expanded", "false"); b.setAttribute("aria-controls", panel.id); b.id = "m-line-" + ++n;
    span.replaceChildren(b);
    b.addEventListener("click", async () => {
      const open = b.getAttribute("aria-expanded") === "true";
      for (const x of sec.querySelectorAll(".m-line")) x.setAttribute("aria-expanded", "false");
      if (open) { panel.hidden = true; return; }
      b.setAttribute("aria-expanded", "true");
      const rec = recs[span.dataset.rec], r = await check;
      const inBundle = st.records.some(x => canon(x) === canon(rec));
      const head = el("p", "m-rec");
      head.append("Record ", el("code", "", rec.record_id), ` is one of ${st.records.length} in the signed bundle `, el("code", "", st.bundle_id), ".");
      const pre = el("pre", "", JSON.stringify(rec, null, 2)); pre.tabIndex = 0;
      const list = el("ul", "m-checks"), row = (ok, text) => list.append(el("li", ok === true ? "ok" : ok === false ? "bad" : "", text));
      row(r.file === box.dataset.sha, `Bundle file SHA-256 ${short(r.file)}${r.file === box.dataset.sha ? ", the value the report prints" : ", which is NOT the value the report prints"}.`);
      row(true, `Statement digest ${short(r.digest)}, worked out here.`);
      row(inBundle, inBundle ? "This record is inside the signed statement." : "This record is not inside the signed statement.");
      row(r.sig, r.sig === null ? "Ed25519 signature: this browser cannot check it yet. The offline command below does."
        : r.sig ? `Ed25519 signature by ${box.dataset.kid} verifies, checked in your browser.` : "Ed25519 signature does NOT verify.");
      row(undefined, "ML-DSA-65 signature: browsers cannot check it yet. The offline command below does.");
      row(!expired, expired ? `The bundle expired on ${exp}. Its signature still checks; its period of validity has passed.` : `Valid until ${exp}.`);
      const cmd = el("p", "m-cmd");
      cmd.append("Offline: the bundle is inside the sample report. Save it, then run the free verifier: ", el("code", "",`python -m tallyward.kel.core ${st.bundle_id}.kel.json --trust kel-public-keys.json`));
      panel.replaceChildren(head, pre, list, cmd);
      panel.setAttribute("aria-labelledby", b.id);
      panel.hidden = false;
    });
  }
})();
