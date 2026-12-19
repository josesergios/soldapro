// Lock screen (for all users when access.json has an ownerHash) and owner-only "Gerir acessos" screen.
import { t, esc, $, prefs, setPref } from '../core.js';
import * as access from '../access.js';

const LOCK_REASON = {
  no_code: () => t('Introduza o código de acesso para abrir o SoldaPro.', 'Enter your access code to open SoldaPro.'),
  invalid: () => t('Código inválido. Confirme com o proprietário.', 'Invalid code. Check with the owner.'),
  revoked: () => t('Este código de acesso foi encerrado pelo proprietário.', 'This access code was revoked by the owner.'),
  expired: (days) => t(`Passaram mais de ${days} dias sem validar. Ligue a internet e toque em "Tentar novamente".`, `More than ${days} days offline. Connect to the internet and tap "Try again".`),
};

export function lockScreen(el, { reason = 'no_code', offlineDays = 30, onUnlock }) {
  const msg = (LOCK_REASON[reason] || LOCK_REASON.no_code)(offlineDays);
  const warn = reason === 'revoked' || reason === 'expired' || reason === 'invalid';
  el.innerHTML = `
    <section class="card lock-card">
      <div class="lock-brand"><span class="lock-bolt">⚡</span><h2>SoldaPro</h2></div>
      <p class="${warn ? 'warn' : 'muted'}" id="lock-msg" role="status">${esc(msg)}</p>
      <form id="lock-form">
        <label class="field">${t('Código de acesso', 'Access code')}
          <input type="text" name="code" required maxlength="64" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="EX.: CARLOS-4821">
        </label>
        <button class="btn" id="lock-go">${t('Entrar', 'Unlock')}</button>
      </form>
      ${reason === 'expired' ? `<button type="button" class="btn secondary" id="lock-retry">${t('Tentar novamente (validar online)', 'Try again (check online)')}</button>` : ''}
    </section>`;

  const say = (text, ok = false) => {
    const m = $('#lock-msg', el);
    m.className = ok ? 'done' : 'warn';
    m.textContent = text;
  };

  $('#lock-form', el).addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const btn = $('#lock-go', el);
    const code = ev.target.elements.code.value;
    btn.disabled = true;
    say(t('A verificar…', 'Checking…'), true);
    const res = await access.loginWithCode(code);
    btn.disabled = false;
    if (res.ok) return onUnlock();
    if (res.reason === 'offline') say(t('Sem internet para validar o código. Ligue a internet e tente de novo.', 'Offline. Connect to the internet and try again.'));
    else say(t('Código inválido. Confirme e tente novamente.', 'Invalid code. Check and try again.'));
  });

  $('#lock-retry', el)?.addEventListener('click', async (ev) => {
    ev.currentTarget.disabled = true;
    say(t('A validar…', 'Validating…'), true);
    const decision = await access.checkAccess();
    if (decision.status === 'ok' || decision.status === 'open') return onUnlock();
    ev.currentTarget.disabled = false;
    say(decision.reason === 'revoked'
      ? LOCK_REASON.revoked()
      : t('Ainda sem ligação. Confirme a internet e tente novamente.', 'Still offline. Check your connection and try again.'));
  });
}

// ---- Owner-only "Gerir acessos" screen ----------------------------------------------------------
let remoteCache = null; // { policy, sha }
let lastInvite = null;  // { name, code, url }
let flash = null;       // [text, ok]

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  const ta = Object.assign(document.createElement('textarea'), { value: text, readOnly: true });
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.append(ta);
  ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  return ok;
}

const ghError = (err) => {
  const m = String(err?.message || err);
  if (m === 'auth') return t('Token do GitHub sem permissão ou expirado. Confirme o token.', 'GitHub token has no permission or expired. Check the token.');
  if (m === 'conflict') return t('A lista mudou noutro aparelho. Toque em "Atualizar lista" e tente de novo.', 'The list changed elsewhere. Tap "Refresh list" and try again.');
  if (/fetch|network|load/i.test(m)) return t('Sem ligação ao GitHub. Verifique a internet.', 'Cannot reach GitHub. Check your connection.');
  return m;
};

export async function manageAccess(el, db, args, rerender) {
  if (!access.isOwner()) {
    el.innerHTML = `<section class="card"><p class="warn">${t('Acesso restrito ao proprietário.', 'Owner access only.')}</p></section>`;
    return;
  }

  const state = access.accessState();
  const [msgText, msgOk] = flash || [];
  flash = null;
  const setFlash = (text, ok = true) => { flash = [text, ok]; rerender(); };

  const token = prefs.ghToken || '';
  if (token && !remoteCache && navigator.onLine) {
    try { remoteCache = await access.readRemoteAccess(token); } catch { /* shown below on action */ }
  }
  const livePolicy = remoteCache?.policy || await access.fetchPolicy() || { offlineDays: prefs.accessDays || 30, ownerHash: '', guests: [] };
  const guests = livePolicy.guests || [];
  const lockActive = !!livePolicy.ownerHash;

  const inviteCard = lastInvite ? `
    <section class="card invite-ready">
      <h2>✔ ${t('Convite pronto para', 'Invite ready for')} ${esc(lastInvite.name)}</h2>
      <p class="muted">${t('O colega só precisa abrir o link no WhatsApp — o código entra sozinho.', 'Your colleague just taps the link on WhatsApp — the code fills in automatically.')}</p>
      <p class="mono-box">${esc(lastInvite.url)}</p>
      <p>${t('Código', 'Code')}: <b>${esc(lastInvite.code)}</b></p>
      <div class="row">
        <button type="button" class="btn" id="copy-link">${t('Copiar link de convite', 'Copy invite link')}</button>
        <button type="button" class="btn secondary" id="share-wa">${t('Partilhar', 'Share')}</button>
      </div>
      <div class="row">
        <button type="button" class="btn secondary" id="copy-code">${t('Copiar só o código', 'Copy code only')}</button>
        <button type="button" class="btn secondary" id="dismiss-invite">${t('Fechar', 'Dismiss')}</button>
      </div>
      <p id="copy-status" class="done" role="status" hidden></p>
    </section>` : '';

  const ghCard = token
    ? `<section class="card">
        <h2>${t('Ligação ao GitHub', 'GitHub connection')}</h2>
        <p class="ok-line">✔ ${t('Ligado a josesergios/soldapro (o token fica só neste aparelho).', 'Connected to josesergios/soldapro (token stays only on this device).')}</p>
        <div class="row">
          <button type="button" class="btn secondary" id="gh-refresh">${t('Atualizar lista', 'Refresh list')}</button>
          <button type="button" class="btn secondary" id="gh-off">${t('Desligar token', 'Disconnect token')}</button>
        </div>
      </section>`
    : `<section class="card">
        <h2>${t('Ligar ao GitHub (para gerir pelo telemóvel)', 'Connect GitHub (to manage from your phone)')}</h2>
        <p class="muted">${t('Crie um Fine-grained token no GitHub apenas para o repositório soldapro com permissão Contents: Read and write. O token fica guardado só neste aparelho.', 'Create a GitHub fine-grained token for the soldapro repo with Contents: Read and write. The token stays only on this device.')}</p>
        <form id="gh-form">
          <label class="field">${t('Token do GitHub', 'GitHub token')}
            <input type="password" name="token" required maxlength="300" autocomplete="off" spellcheck="false" placeholder="github_pat_…">
          </label>
          <div class="row">
            <button type="button" class="btn secondary" id="gh-show" aria-pressed="false">${t('Mostrar token', 'Show token')}</button>
            <button class="btn">${t('Ligar', 'Connect')}</button>
          </div>
        </form>
      </section>`;

  const guestList = guests.length
    ? guests.map((g) => `<div class="row guest-row">
        <div><strong>${esc(g.name)}</strong><small>${t('Criado em', 'Created')}: ${esc(g.createdAt || '—')}</small></div>
        <button type="button" class="btn secondary" data-revoke="${esc(g.id)}" ${token ? '' : 'disabled'}>${t('Revogar', 'Revoke')}</button>
      </div>`).join('')
    : `<p class="muted">${t('Ainda não há colegas com código ativo.', 'No active guest codes yet.')}</p>`;

  el.innerHTML = `
    <p id="acc-msg" class="${msgOk ? 'done' : 'warn'}" role="status" ${msgText ? '' : 'hidden'}>${esc(msgText || '')}</p>
    ${!lockActive ? `<section class="card"><p class="warn">⚠️ ${t('O bloqueio ainda não está ativo: defina o seu código de dono no computador com "node tools/configurar-acesso.mjs" e publique.', 'Lock is not active yet: set your owner code on your computer with "node tools/configurar-acesso.mjs" and publish.')}</p></section>` : ''}
    ${inviteCard}
    <section class="card">
      <h2>+ ${t('Novo convite', 'New invite')}</h2>
      <p class="muted">${t(`Cada colega recebe um link próprio com ${livePolicy.offlineDays || 30} dias de uso offline entre validações.`, `Each colleague gets a personal link with ${livePolicy.offlineDays || 30} days of offline use between checks.`)}</p>
      <form id="new-guest">
        <label class="field">${t('Nome do colega', 'Colleague name')}
          <input type="text" name="name" required maxlength="60" autocomplete="off" placeholder="${t('Ex.: Carlos', 'e.g. Carlos')}">
        </label>
        <button class="btn" id="btn-create" ${token ? '' : 'disabled'}>${t('Gerar link de convite', 'Generate invite link')}</button>
      </form>
      ${!token ? `<p class="muted">${t('Ligue o token do GitHub abaixo para criar e revogar direto do telemóvel.', 'Connect your GitHub token below to create and revoke directly from your phone.')}</p>` : ''}
    </section>
    <section class="card">
      <h2>${t('Colegas com acesso', 'Colleagues with access')} (${guests.length})</h2>
      ${guestList}
    </section>
    ${ghCard}
    <section class="card">
      <h2>${t('O meu acesso', 'My access')}</h2>
      <p>${state.status === 'open'
        ? t('Bloqueio ainda não ativado neste site.', 'Lock not yet enabled on this site.')
        : t('Modo proprietário ativo — nunca expira offline.', 'Owner mode active — never expires offline.')}</p>
      <p class="muted">${t('Link fixo do app', 'Fixed app link')}: <b>https://josesergios.github.io/soldapro/</b></p>
      <div class="row">
        <button type="button" class="btn secondary" id="copy-base">${t('Copiar link do app', 'Copy app link')}</button>
        ${lockActive ? `<button type="button" class="btn secondary" id="lock-now">${t('Sair deste aparelho', 'Lock this device')}</button>` : ''}
      </div>
    </section>`;

  const say = (text, ok = false) => {
    const m = $('#acc-msg', el);
    m.hidden = !text;
    m.className = ok ? 'done' : 'warn';
    m.textContent = text;
  };

  $('#copy-link', el)?.addEventListener('click', async () => {
    await copyText(lastInvite.url);
    const s = $('#copy-status', el);
    s.hidden = false;
    s.textContent = t('✔ Link de convite copiado!', '✔ Invite link copied!');
  });
  $('#copy-code', el)?.addEventListener('click', async () => {
    await copyText(lastInvite.code);
    const s = $('#copy-status', el);
    s.hidden = false;
    s.textContent = t('✔ Código copiado!', '✔ Code copied!');
  });
  $('#share-wa', el)?.addEventListener('click', async () => {
    const text = t(`Abre o SoldaPro por este link (o acesso entra sozinho): ${lastInvite.url}`, `Open SoldaPro with this link (access unlocks automatically): ${lastInvite.url}`);
    if (navigator.share) {
      try { await navigator.share({ title: 'SoldaPro', text, url: lastInvite.url }); return; } catch { /* cancelled */ }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  });
  $('#dismiss-invite', el)?.addEventListener('click', () => { lastInvite = null; rerender(); });

  $('#copy-base', el)?.addEventListener('click', async () => {
    await copyText('https://josesergios.github.io/soldapro/');
    say(t('✔ Link do app copiado!', '✔ App link copied!'), true);
  });

  $('#lock-now', el)?.addEventListener('click', () => {
    if (!confirm(t('Sair e pedir o código de acesso neste aparelho?', 'Lock and require the access code on this device?'))) return;
    access.logout();
    location.reload();
  });

  $('#gh-show', el)?.addEventListener('click', (ev) => {
    const field = $('#gh-form', el).elements.token;
    const show = field.type === 'password';
    field.type = show ? 'text' : 'password';
    ev.currentTarget.setAttribute('aria-pressed', String(show));
    ev.currentTarget.textContent = show ? t('Esconder token', 'Hide token') : t('Mostrar token', 'Show token');
  });

  $('#gh-form', el)?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const raw = ev.target.elements.token.value.trim();
    if (!raw) return;
    say(t('A testar o token no GitHub…', 'Testing token on GitHub…'), true);
    try {
      remoteCache = await access.readRemoteAccess(raw);
      setPref('ghToken', raw);
      setFlash(t('✔ Ligado ao GitHub. Já pode criar e revogar convites por aqui.', '✔ Connected to GitHub. You can now create and revoke invites here.'), true);
    } catch (err) {
      say(ghError(err));
    }
  });

  $('#gh-refresh', el)?.addEventListener('click', async () => {
    say(t('A atualizar…', 'Refreshing…'), true);
    try {
      remoteCache = await access.readRemoteAccess(token);
      setFlash(t('✔ Lista atualizada.', '✔ List refreshed.'), true);
    } catch (err) {
      say(ghError(err));
    }
  });

  $('#gh-off', el)?.addEventListener('click', () => {
    if (!confirm(t('Esquecer o token do GitHub neste aparelho?', 'Forget the GitHub token on this device?'))) return;
    setPref('ghToken', '');
    remoteCache = null;
    setFlash(t('Token desligado deste aparelho.', 'Token disconnected from this device.'), true);
  });

  $('#new-guest', el)?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (!token) return;
    const name = ev.target.elements.name.value.trim();
    if (!name) return;
    const btn = $('#btn-create', el);
    btn.disabled = true;
    say(t('A guardar no GitHub…', 'Saving to GitHub…'), true);
    try {
      const current = await access.readRemoteAccess(token);
      const code = access.generateInviteCode(name);
      const hash = await access.hashCode(code);
      const id = `g-${Date.now().toString(36)}`;
      const next = {
        ...current.policy,
        offlineDays: current.policy.offlineDays || 30,
        guests: [...(current.policy.guests || []), { id, name, hash, createdAt: new Date().toISOString().slice(0, 10) }],
      };
      const saved = await access.writeRemoteAccess(token, next, current.sha, `Adiciona acesso: ${name}`);
      remoteCache = { policy: next, sha: saved.sha };
      lastInvite = { name, code, url: access.inviteUrl(code) };
      setFlash(t('✔ Convite guardado! Aguarde ~1 min para ficar ativo no site e partilhe o link abaixo.', '✔ Invite saved! Wait ~1 min for the site to update, then share the link below.'), true);
    } catch (err) {
      btn.disabled = false;
      say(ghError(err));
    }
  });

  el.querySelectorAll('[data-revoke]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.revoke;
      const target = guests.find((g) => g.id === id);
      if (!target || !confirm(t(`Revogar o acesso de ${target.name}?`, `Revoke access for ${target.name}?`))) return;
      btn.disabled = true;
      say(t('A revogar no GitHub…', 'Revoking on GitHub…'), true);
      try {
        const current = await access.readRemoteAccess(token);
        const next = { ...current.policy, guests: (current.policy.guests || []).filter((g) => g.id !== id) };
        const saved = await access.writeRemoteAccess(token, next, current.sha, `Revoga acesso: ${target.name}`);
        remoteCache = { policy: next, sha: saved.sha };
        setFlash(t(`✔ Acesso de ${target.name} revogado. Demora ~1 min a aplicar.`, `✔ Access for ${target.name} revoked. Takes ~1 min to apply.`), true);
      } catch (err) {
        btn.disabled = false;
        say(ghError(err));
      }
    });
  });
}
