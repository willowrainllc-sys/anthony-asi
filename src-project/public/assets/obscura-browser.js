/* Anthony ASI — Obscura in-chat Browser card (own branding).
   Reference UX: globe icon, "Opening <host>", live preview, Open browser.
   Authorized/public/own only, robots obeyed, no stealth. Honest engine label:
   Obscura team host when OBSCURA_MCP_URL seated, else stripped reader. */
(function () {
  if (window.AnthonyObscura) return;
  var style = document.createElement('style');
  style.textContent = '.asi-obscura-card{position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;max-width:520px;margin:auto;background:#111827;color:#f9fafb;border:1px solid #374151;border-radius:18px;box-shadow:0 18px 50px rgba(0,0,0,.45);font:14px system-ui;overflow:hidden}.asi-obscura-head{display:flex;gap:10px;align-items:center;padding:12px 14px}.asi-obscura-globe{font-size:20px}.asi-obscura-title{font-weight:700}.asi-obscura-sub{opacity:.75;font-size:12px;word-break:break-all}.asi-obscura-preview{max-height:300px;overflow:auto;background:#fff;color:#111;padding:12px}.asi-obscura-preview img{width:100%;border-radius:10px}.asi-obscura-actions{display:flex;gap:8px;padding:12px}.asi-obscura-actions button,.asi-obscura-actions a{flex:1;text-align:center;background:#2563eb;color:#fff;border:0;border-radius:12px;padding:11px;text-decoration:none;font-weight:700;cursor:pointer}.asi-obscura-actions .ghost{background:#1f2937}';
  document.head.appendChild(style);
  function open(url, task) {
    var host = url; try { host = new URL(url).host; } catch (e) {}
    var card = document.createElement('section');
    card.className = 'asi-obscura-card'; card.setAttribute('role', 'region'); card.setAttribute('aria-label', 'Anthony ASI Browser powered by Obscura');
    card.innerHTML = '<div class="asi-obscura-head"><span class="asi-obscura-globe">🌐</span><div><div class="asi-obscura-title">Browser · Obscura</div><div class="asi-obscura-sub">Opening ' + host + (task ? ' — ' + task : '') + '</div></div></div><div class="asi-obscura-preview">Loading live preview…</div><div class="asi-obscura-actions"><a target="_blank" rel="noopener" href="' + url + '">Open browser</a><button class="ghost" type="button">Close</button></div>';
    document.body.appendChild(card);
    card.querySelector('button').onclick = function () { card.remove(); };
    fetch('/api/browse', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: url }) })
      .then(function (r) { return r.json(); }).then(function (d) {
        var p = card.querySelector('.asi-obscura-preview');
        if (!d.ok) { p.textContent = d.error || 'Could not open that page.'; return; }
        var engine = d.via === 'obscura' ? 'Obscura AI browser' : 'Obscura stripped reader (team host not seated)';
        p.innerHTML = (d.screenshot ? '<img alt="Live preview" src="' + d.screenshot + '">' : '') +
          '<strong></strong><div class="asi-obscura-sub"></div><p></p>';
        p.querySelector('strong').textContent = d.title || host;
        p.querySelector('.asi-obscura-sub').textContent = engine + ' · ' + d.url;
        p.querySelector('p').textContent = (d.text || '').slice(0, 600);
        card.querySelector('.asi-obscura-sub').textContent = 'Opened ' + host + ' · ' + engine;
      }).catch(function () { card.querySelector('.asi-obscura-preview').textContent = 'Browser preview failed.'; });
    return card;
  }
  window.AnthonyObscura = { open: open };
})();
