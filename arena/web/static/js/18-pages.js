  /* ---------------------------------------------------------------------- */
  /* Pages: Settings and Connectors open in the main area, not as dialogs   */
  /* (the approved design). The sidebar stays; any chat or New chat closes  */
  /* the page.                                                              */
  /* ---------------------------------------------------------------------- */
  let _pageClose = null;
  function showPage(id, title, node, onClose = null) {
    const host = els.pageHost || (els.pageHost = document.getElementById('pageHost'));
    if (!host) return;
    if (_pageClose) { const prev = _pageClose; _pageClose = null; prev(); }
    host.replaceChildren(node);
    host.hidden = false;
    els.app?.setAttribute('data-page', id);
    _pageClose = onClose;
    if (els.topbarTitle) els.topbarTitle.textContent = title;
    document.querySelectorAll('.sidebar-nav [data-action]').forEach((n) => {
      const on = (id === 'settings' && n.dataset.action === 'settings') || (id === 'connectors' && n.dataset.action === 'connectors-page');
      if (on) n.setAttribute('aria-current', 'page'); else n.removeAttribute('aria-current');
    });
    hydrateIcons(host);
  }

  function closePage() {
    const host = els.pageHost || document.getElementById('pageHost');
    if (!host || host.hidden) return;
    host.hidden = true;
    host.replaceChildren();
    els.app?.removeAttribute('data-page');
    document.querySelectorAll('.sidebar-nav [aria-current]').forEach((n) => n.removeAttribute('aria-current'));
    if (_pageClose) { const fn = _pageClose; _pageClose = null; fn(); }
    updateTopbarTitle();
  }

  /* Plugins page: unified Claude-style Plugins catalog with All | Connectors | Skills tabs. */
  const _connPage = { query: '', category: 'All', kind: 'all', tab: 'all' };
  let _skillsList = [];
  let _skillsLoaded = false;

  async function loadSkillsList({ silent = true } = {}) {
    if (state.demo || state.serverError || !API.getSkills) return _skillsList;
    try {
      const res = await API.getSkills();
      _skillsList = Array.isArray(res?.skills) ? res.skills : [];
      _skillsLoaded = true;
      state.skills = _skillsList;
      if (els.app?.dataset.page === 'connectors') renderConnectorsPage();
      if (typeof refreshContextBreakdown === 'function') void refreshContextBreakdown();
    } catch (err) {
      if (!silent) toast(errorMessage(err), 'error', 'Skills');
    }
    return _skillsList;
  }

  function openImportSkillModal() {
    const nameIn = el('input', { class: 'a-input', type: 'text', placeholder: 'Display name (optional — reads from frontmatter)' });
    const pathIn = el('input', { class: 'a-input', type: 'text', placeholder: 'Or paste a local SKILL.md / folder path on this PC…' });
    const bodyIn = el('textarea', { class: 'a-input mono', rows: 9, placeholder: '---\nname: my-skill\ndescription: What this skill does\n---\n\n# Instructions\n...' });
    mountModal({
      title: 'Install Agent Skill (SKILL.md)',
      subtitle: 'Works with both arena.ai (auto-chunked for long skills) and local/BYOK models',
      size: 'medium',
      content: el('div', { class: 'skill-import-form' },
        el('div', { class: 'a-row', style: { marginBottom: '10px' } },
          el('button', {
            class: 'a-btn a-btn--sm a-btn--primary', type: 'button',
            onclick: async () => {
              try {
                const res = await API.pickSkillFile();
                if (res && res.ok) {
                  closeModal();
                  toast(`Installed skill "${res.skill?.name || 'Skill'}". Use /${res.skill?.slug} in chat.`, 'success', 'Skills');
                  await loadSkillsList({ silent: true });
                } else if (res && !res.cancelled) {
                  toast(res.error || 'Could not import SKILL.md.', 'error', 'Skills');
                }
              } catch (err) { toast(errorMessage(err), 'error', 'Skills'); }
            }
          }, iconEl('folder'), el('span', { text: 'Choose SKILL.md file on PC…' }))),
        el('label', { class: 'skill-field-label', text: 'Skill name (optional)' }),
        nameIn,
        el('label', { class: 'skill-field-label', text: 'Folder or SKILL.md path on PC' }),
        pathIn,
        el('label', { class: 'skill-field-label', text: 'Or paste SKILL.md markdown directly' }),
        bodyIn),
      actions: [
        { label: 'Cancel', variant: 'quiet' },
        {
          label: 'Install skill', variant: 'primary',
          onClick: async () => {
            const res = await API.importSkill({
              name: nameIn.value.trim(),
              path: pathIn.value.trim(),
              content: bodyIn.value
            });
            if (!res?.ok) throw new Error(res?.error || 'Could not install skill.');
            toast(`Installed "${res.skill?.name}". Type /${res.skill?.slug} in any chat to use it.`, 'success', 'Skills');
            await loadSkillsList({ silent: true });
          }
        }
      ]
    });
  }

  function openSkillDetailModal(skill) {
    const renameIn = el('input', { class: 'a-input', type: 'text', value: skill.title || skill.name || skill.slug });
    const pre = el('pre', { class: 'skill-preview-pre mono', text: 'Loading SKILL.md…' });
    mountModal({
      title: skill.title || skill.name || skill.slug,
      subtitle: `/${skill.slug} · ${skill.lines || 0} lines · ~${Math.round((skill.tokens_est || 0) / 100) / 10}K tokens${(skill.chars || 0) > 10000 ? ' (auto-chunked on Arena)' : ''}`,
      size: 'medium',
      content: el('div', { class: 'skill-detail-wrap' },
        el('div', { class: 'a-row', style: { gap: '8px', marginBottom: '10px' } },
          renameIn,
          el('button', {
            class: 'a-btn a-btn--sm', type: 'button',
            onclick: async () => {
              const nm = renameIn.value.trim();
              if (!nm) return;
              const r = await API.updateSkill(skill.slug, { name: nm });
              if (r?.ok) { toast('Skill renamed.', 'success', 'Skills'); await loadSkillsList({ silent: true }); }
            }
          }, el('span', { text: 'Rename' })),
          el('button', {
            class: 'a-btn a-btn--sm a-btn--primary', type: 'button',
            onclick: () => {
              closeModal();
              closePage();
              if (els.prompt) {
                els.prompt.value = `/${skill.slug} `;
                autoSizePrompt();
                updateComposerState();
                els.prompt.focus();
              }
            }
          }, el('span', { text: `Use /${skill.slug}` }))),
        pre),
      actions: [
        {
          label: 'Delete', variant: 'danger',
          onClick: async () => {
            const r = await API.deleteSkill(skill.slug);
            if (!r?.ok) throw new Error(r?.error || 'Could not delete skill.');
            toast(`Removed skill "${skill.name}".`, 'info', 'Skills');
            await loadSkillsList({ silent: true });
          }
        },
        { label: 'Close', variant: 'quiet' }
      ]
    });
    if (API.getSkill) {
      void API.getSkill(skill.slug).then((r) => {
        if (pre.isConnected) pre.textContent = (r?.skill?.content || '').slice(0, 30000) || '(Empty)';
      }).catch(() => { if (pre.isConnected) pre.textContent = 'Could not load SKILL.md preview.'; });
    }
  }

  function renderSkillsSection(page, query) {
    const q = String(query || '').trim().toLowerCase();
    const list = (_skillsList || []).filter((s) =>
      !q || `${s.name} ${s.slug} ${s.description} ${s.category}`.toLowerCase().includes(q));

    const drop = el('div', { class: 'skill-dropzone', tabindex: 0 },
      iconEl('download'),
      el('div', { class: 'skill-drop-copy' },
        el('strong', { text: 'Drop a SKILL.md file here, or click to import' }),
        el('span', { text: 'Invoke any enabled skill with /skill-name in Arena.ai, Local GGUF, or BYOK chats. Huge 10,000-line skills auto-chunk to fit context.' })),
      el('button', { class: 'a-btn a-btn--sm a-btn--primary', type: 'button', onclick: (e) => { e.stopPropagation(); openImportSkillModal(); } },
        iconEl('plus'), el('span', { text: 'Install skill' })));
    drop.addEventListener('click', () => openImportSkillModal());
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('is-drag'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('is-drag'));
    drop.addEventListener('drop', async (e) => {
      e.preventDefault();
      drop.classList.remove('is-drag');
      const file = e.dataTransfer?.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const res = await API.importSkill({ content: text, filename: file.name });
        if (res?.ok) {
          toast(`Installed skill "${res.skill?.name}" (/${res.skill?.slug}).`, 'success', 'Skills');
          await loadSkillsList({ silent: true });
        } else {
          toast(res?.error || 'Could not install dropped file.', 'error', 'Skills');
        }
      } catch (err) { toast(errorMessage(err), 'error', 'Skills'); }
    });
    page.appendChild(drop);

    page.appendChild(el('p', { class: 'a-group__label', text: `Skills · ${list.length}` }));
    const grid = el('div', { class: 'a-conns conn-section' });
    if (!list.length) {
      grid.appendChild(el('p', { class: 'conn-note', text: _skillsLoaded ? 'No matching skills. Click "Install skill" or drop a SKILL.md file above.' : 'Loading installed skills…' }));
    }
    list.forEach((sk) => {
      const sw = connSwitch(`Toggle ${sk.name}`, Boolean(sk.enabled), async (on) => {
        try {
          await API.updateSkill(sk.slug, { enabled: on });
          await loadSkillsList({ silent: true });
        } catch (err) { toast(errorMessage(err), 'error', 'Skills'); }
      });
      const sizeNote = `${sk.lines || 0} lines · /${sk.slug}${(sk.chars || 0) > 10000 ? ' · auto-chunked' : ''}`;
      const card = connCard(
        iconEl('spark'),
        sk.title || sk.name,
        sw,
        `${sk.description || ''}`,
        { onOpen: () => openSkillDetailModal(sk), title: `Inspect, rename or use /${sk.slug}` }
      );
      card.appendChild(el('span', { class: 'conn-tag' + (sk.enabled ? ' is-found' : ''), text: `${sk.builtin ? 'Built-in' : 'By you'} · ${sizeNote}` }));
      grid.appendChild(card);
    });
    page.appendChild(grid);
  }

  /* Not every hosted server needs an account: some are open, some take an API
     key, some want your own OAuth app. Saying "sign in" on all of them made the
     catalogue look unusable. */
  function remoteAuthLabel(preset) {
    switch (String(preset?.auth || 'oauth')) {
      case 'open': return 'Hosted · no account';
      case 'key': return 'Hosted · API key';
      case 'client': return 'Hosted · your OAuth app';
      default: return 'Hosted · sign in';
    }
  }

  /* ---------------------------------------------------------------------- */
  /* MCP Registry search                                                    */
  /* ---------------------------------------------------------------------- */
  // registry.modelcontextprotocol.io is the public catalogue behind the app's
  // hand-checked list: tens of thousands of entries, one record per version.
  // The server does the parsing (arena/mcp_registry.py); this only draws it.
  function registryRowBadges(server) {
    const badges = [];
    if (Array.isArray(server?.remotes) && server.remotes.length) badges.push('Hosted');
    (server?.packages || []).forEach((pkg) => {
      const label = pkg.registry === 'npm' ? 'npx' : pkg.registry === 'pypi' ? 'uvx' : pkg.registry === 'oci' ? 'Docker' : pkg.registry;
      if (!badges.includes(label)) badges.push(label);
    });
    if (!badges.length && Array.isArray(server?.unsupported) && server.unsupported.includes('mcpb')) badges.push('.mcpb only');
    return badges;
  }

  function registryResultCard(server, onAdd) {
    const badges = registryRowBadges(server);
    const card = el('div', { class: 'mcp-row registry-row', role: 'listitem' },
      el('span', { class: 'mcp-initial', text: (String(server.title || server.name || '?')[0] || '?').toUpperCase() }),
      el('span', { class: 'registry-copy' },
        el('span', { class: 'mcp-name', text: server.title || server.name }),
        el('span', { class: 'registry-id', text: server.name }),
        server.description ? el('span', { class: 'mcp-desc registry-desc', text: server.description }) : null),
      el('span', { class: 'registry-badges' },
        ...badges.map((label) => el('span', { class: 'mcp-type', text: label })),
        server.version ? el('span', { class: 'registry-version', text: `v${server.version}` }) : null),
      server.addable
        ? el('button', { class: 'button button-small', type: 'button', onclick: () => onAdd(server) }, el('span', { text: 'Add' }))
        : el('span', { class: 'mcp-status is-off', text: 'cannot run here' }));
    return card;
  }

  function openRegistryAddDialog(server, onDone) {
    const envItems = ((server.packages || [])[0]?.env || []).filter((item) => item.required);
    const hosted = Array.isArray(server.remotes) && server.remotes.length > 0;
    const nameIn = el('input', { class: 'a-input', type: 'text', value: (server.name || '').split('/').pop() });
    const envInputs = new Map();
    const envWrap = el('div', { class: 'registry-env' });
    envItems.forEach((item) => {
      const input = el('input', { class: 'a-input', type: item.secret ? 'password' : 'text', placeholder: item.description || item.name });
      envInputs.set(item.name, input);
      envWrap.append(el('label', { class: 'skill-field-label', text: `${item.name}${item.required ? ' (required)' : ''}` }), input);
    });
    let mode = hosted ? 'proxy' : 'package';
    const modeWrap = el('div', { class: 'a-seg', role: 'radiogroup', 'aria-label': 'How to connect' });
    const paintMode = () => {
      modeWrap.replaceChildren(...(hosted
        ? [['proxy', 'Sign in (mcp-remote)'], ['direct', 'Direct HTTP']]
        : [['package', 'Run on this PC']]).map(([id, text]) => el('button', {
          class: 'a-seg__item', type: 'button', role: 'radio', 'aria-checked': String(id === mode), text,
          onclick: () => { mode = id; paintMode(); }
        })));
    };
    paintMode();
    mountModal({
      title: `Add ${server.title || server.name}`,
      subtitle: server.name,
      size: 'medium',
      content: el('div', {},
        server.description ? el('p', { class: 'modal-copy', text: server.description }) : null,
        el('label', { class: 'skill-field-label', text: 'Name in your connector list' }),
        nameIn,
        el('label', { class: 'skill-field-label', text: hosted ? 'How should it connect?' : 'This runs on this computer' }),
        modeWrap,
        hosted ? el('p', { class: 'modal-note', text: 'Sign in through your browser is the safer default: it also works for servers that ask for an account. Direct HTTP sends no credentials.' }) : null,
        envItems.length ? el('div', {}, el('label', { class: 'skill-field-label', text: 'This server asks for values' }), envWrap) : null,
        el('p', { class: 'modal-note', text: 'Taken from the official MCP Registry. The app writes it to mcp.json exactly like a hand-added server.' })),
      actions: [
        { label: 'Cancel', variant: 'quiet' },
        { label: 'Add server', variant: 'primary', onClick: async () => {
          const env = {};
          envInputs.forEach((input, key) => { if (input.value.trim()) env[key] = input.value.trim(); });
          const result = await API.addMcpRegistryServer({ server, mode, env, name: nameIn.value.trim() });
          if (!result?.ok) throw new Error(result?.error || 'Could not add the server.');
          toast(result.started ? `Added “${result.name}” and connected it.` : `Added “${result.name}”.`, 'success', 'MCP Registry');
          closeModal();
          await loadConnectors({ reload: true, silent: true });
          if (typeof renderConnectorsPanel === 'function') renderConnectorsPanel();
          if (onDone) onDone(result);
        } }
      ]
    });
  }

  function openRegistrySearchModal({ query = '' } = {}) {
    const input = el('input', { class: 'a-input', type: 'search', value: query,
      placeholder: 'Search the MCP Registry — e.g. postgres, notion, kubernetes', 'aria-label': 'Search the MCP Registry' });
    const status = el('p', { class: 'modal-note', text: 'Searches server names in the official registry. First search can take a while.' });
    const list = el('div', { class: 'mcp-table registry-list', role: 'list' });
    let cursor = '';
    let busy = false;
    const more = el('button', { class: 'button button-small button-quiet', type: 'button', hidden: true,
      onclick: () => void run(false) }, el('span', { text: 'Load more' }));

    async function run(fresh) {
      if (busy) return;
      const text = input.value.trim();
      busy = true;
      status.textContent = text ? `Searching “${text}”…` : 'Loading the newest servers…';
      more.hidden = true;
      if (fresh) { list.replaceChildren(); cursor = ''; }
      try {
        const res = await API.searchMcpRegistry(text, { cursor });
        const servers = Array.isArray(res?.servers) ? res.servers : [];
        if (fresh && !servers.length) {
          list.append(el('p', { class: 'modal-note', text: res?.error || 'Nothing matched. Try a broader word.' }));
        }
        servers.forEach((server) => list.append(registryResultCard(server, (picked) => {
          openRegistryAddDialog(picked, () => { closeModal(); openConnectorsPage('connectors'); });
        })));
        cursor = String(res?.next_cursor || '');
        more.hidden = !cursor;
        status.textContent = res?.error
          ? String(res.error)
          : `${servers.length} server${servers.length === 1 ? '' : 's'}${text ? ` matching “${text}”` : ''}${cursor ? ' · more available' : ''}.`;
      } catch (error) {
        status.textContent = errorMessage(error);
      } finally {
        busy = false;
      }
    }

    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { event.preventDefault(); void run(true); }
    });
    mountModal({
      title: 'MCP Registry',
      subtitle: 'The official catalogue behind the app’s own list',
      size: 'large',
      content: el('div', {},
        el('div', { class: 'a-row', style: { gap: '8px' } }, input,
          el('button', { class: 'button button-small', type: 'button', onclick: () => void run(true) },
            iconEl('search'), el('span', { text: 'Search' }))),
        status,
        list,
        el('div', { class: 'a-row', style: { marginTop: '8px' } }, more)),
      actions: [{ label: 'Close', variant: 'quiet' }]
    });
    void run(true);
  }

  function connCard(logo, name, control, desc, { onOpen = null, title = '' } = {}) {
    const card = el('div', { class: 'a-conn', title },
      el('span', { class: 'a-conn__icon' }, logo),
      el('span', { class: 'a-conn__name', text: name }),
      control || el('span'),
      el('span', { class: 'a-conn__desc', text: desc }));
    if (onOpen) {
      card.classList.add('is-clickable');
      card.addEventListener('click', (event) => { if (!event.target.closest('button, input, label')) onOpen(); });
    }
    return card;
  }
  function connSwitch(label, checked, onChange, disabled = false) {
    const input = el('input', { class: 'a-switch', type: 'checkbox', role: 'switch', 'aria-label': label, checked, disabled });
    input.addEventListener('change', () => onChange(input.checked));
    return input;
  }
  function connButton(text, onClick, primary = false) {
    return el('button', { class: `a-btn a-btn--sm${primary ? ' a-btn--primary' : ''}`, type: 'button', onclick: onClick }, el('span', { text }));
  }
  function dsSeg(label, options, value, onPick) {
    return el('div', { class: 'a-seg', role: 'radiogroup', 'aria-label': label },
      ...options.map(([id, text]) => el('button', {
        class: 'a-seg__item', type: 'button', role: 'radio', 'aria-checked': String(id === value), text,
        onclick: () => onPick(id)
      })));
  }

  function renderConnectorsPage() {
    const page = el('div', { class: 'a-settings__page conn-page' });
    const search = el('input', { class: 'a-input', type: 'search', placeholder: 'Filter your plugins, connectors & skills…', 'aria-label': 'Filter plugins', value: _connPage.query });
    search.addEventListener('input', () => {
      _connPage.query = search.value;
      renderConnectorsPage();
      const again = document.querySelector('.conn-page .plugins-top-search input');
      again?.focus();
      again?.setSelectionRange(search.value.length, search.value.length);
    });

    page.appendChild(el('div', { class: 'page-head' },
      el('div', {},
        el('h1', { class: 'a-settings__title', text: 'Plugins' }),
        el('p', { class: 'a-settings__lede', text: 'Connectors, local MCP servers, and installable SKILL.md workflows — all in one place for Arena.ai and local/BYOK models.' })),
      el('div', { class: 'a-row' },
        el('button', { class: 'a-btn a-btn--sm', type: 'button', 'data-tip': 'Search the official MCP Registry and add what it finds',
          onclick: () => openRegistrySearchModal() },
          iconEl('search'), el('span', { text: 'Search registry' })),
        el('button', { class: 'a-btn a-btn--sm', type: 'button', onclick: () => openImportSkillModal() },
          iconEl('spark'), el('span', { text: 'Install skill' })),
        el('button', { class: 'a-btn a-btn--sm', type: 'button', 'data-tip': 'Open mcp.json in your editor', onclick: () => void openConnectorConfig() },
          iconEl('file-text'), el('span', { text: 'Edit mcp.json' })),
        el('button', { class: 'a-btn a-btn--sm a-btn--primary', type: 'button', 'data-tip': 'Add a server by command, URL or JSON', onclick: () => openCliConnectorModal() },
          iconEl('plus'), el('span', { text: 'Add server' })))));

    page.appendChild(el('div', { class: 'plugins-filter-bar' },
      el('div', { class: 'a-input-icon plugins-top-search' }, iconEl('search'), search),
      dsSeg('Plugin type', [['all', 'All'], ['connectors', 'Connectors'], ['skills', 'Skills']], _connPage.tab, (id) => {
        _connPage.tab = id;
        renderConnectorsPage();
      })));

    if (_connPage.tab === 'all' || _connPage.tab === 'skills') {
      renderSkillsSection(page, _connPage.query);
    }

    if (_connPage.tab === 'all' || _connPage.tab === 'connectors') {
      if (!ownMode()) {
        const arena = arenaConnectorsList();
        page.appendChild(el('p', { class: 'a-group__label', text: `Arena connectors · ${arena.length}` }));
        const grid = el('div', { class: 'a-conns conn-section' });
        if (!state.authenticated) grid.appendChild(el('p', { class: 'conn-note', text: 'Sign in to arena.ai to use Gmail, Drive, GitHub and the other Arena connectors.' }));
        arena.forEach((item) => {
          const connected = Boolean(item.connected || item.auth_status === 'connected');
          const control = state.arenaConnectorBusy.has(item.slug) ? el('span', { class: 'mini-spinner' })
            : connected ? connSwitch(`Use ${item.name} in Agent Mode`, !state.arenaConnectorsOff.has(item.slug), (on) => setArenaConnectorEnabled(item, on))
              : connButton('Connect', () => void connectArenaConnectorFlow(item));
          grid.appendChild(connCard(connectorLogoNode(item), item.name, control,
            item.description || (connected ? 'Connected to your arena.ai account' : 'Not connected')));
        });
        page.appendChild(grid);
      }

      const servers = connectorServersList();
      page.appendChild(el('p', { class: 'a-group__label', text: 'Local MCP servers · On this computer' }));
      const mine = el('div', { class: 'a-conns conn-section' });
      if (!servers.length) mine.appendChild(el('p', { class: 'conn-note', text: 'No MCP servers yet. Add one from the catalogue below.' }));
      servers.forEach((server) => {
        const name = String(server.name || server.id || '');
        const tools = Array.isArray(server.tools) ? server.tools.length : 0;
        const connected = Boolean(server.running || server.status === 'connected');
        const failed = server.status === 'error' || Boolean(server.error);
        const desc = !server.enabled ? 'Off' : failed ? `Failed: ${String(server.error || 'could not start').slice(0, 90)}`
          : connected ? `Connected · ${tools} tool${tools === 1 ? '' : 's'}` : 'Starts when a chat needs it';
        const control = state.connectorBusy.has(name) ? el('span', { class: 'mini-spinner' })
          : connSwitch(`Turn ${name} ${server.enabled ? 'off' : 'on'}`, Boolean(server.enabled),
            (on) => void runConnectorAction(name, () => API.setConnectorEnabled(name, on)));
        const card = connCard(connectorLogoNode(server), server.title || name, control, desc, { onOpen: () => openConnectorDetails(server), title: `Open ${name}` });
        if (failed) card.classList.add('is-error');
        mine.appendChild(card);
      });
      page.appendChild(mine);

      const all = connectorPresetsList();
      const cats = ['All', ...new Set(all.map((p) => p.category || 'Developer'))];
      const q = _connPage.query.trim().toLowerCase();
      const shown = all
        .filter((p) => (_connPage.category === 'All' || (p.category || 'Developer') === _connPage.category)
          && (_connPage.kind === 'all'
            || (_connPage.kind === 'remote' ? p.kind === 'remote' : false)
            || (_connPage.kind === 'open' ? (p.kind === 'remote' && p.auth === 'open') : false)
            || (_connPage.kind === 'local' ? p.kind !== 'remote' : false))
          && (!q || `${p.name} ${p.vendor} ${p.description} ${p.category}`.toLowerCase().includes(q)))
        .sort((a, b) => Number(Boolean(a.installed)) - Number(Boolean(b.installed))
          || Number(Boolean(b.found)) - Number(Boolean(a.found)) || presetMissing(a).length - presetMissing(b).length);
      page.appendChild(el('div', { class: 'conn-catalogue-head' },
        el('p', { class: 'a-group__label' },
          el('span', { text: 'MCP Catalogue ' }),
          el('span', { class: 'conn-count', text: `· ${all.length}` }),
          el('span', { class: 'conn-count', text: `· ${all.filter((p) => p.kind === 'remote' && p.auth === 'open').length} hosted with no account` })),
        el('div', { class: 'a-row conn-filters' },
          dsSeg('Where it runs', [['all', 'All'], ['local', 'On this PC'], ['remote', 'Hosted'], ['open', 'No sign-in']], _connPage.kind, (id) => { _connPage.kind = id; renderConnectorsPage(); }))));
      page.appendChild(el('div', { class: 'conn-cats' },
        dsSeg('Category', cats.map((c) => [c, c]), _connPage.category, (id) => { _connPage.category = id; renderConnectorsPage(); })));
      const catalogue = el('div', { class: 'a-conns' });
      if (!all.length) catalogue.appendChild(el('p', { class: 'conn-note', text: state.connectorsLoading ? 'Loading the catalogue…' : (state.connectorsError || 'The catalogue did not load.') }));
      shown.forEach((preset) => {
        const missing = presetMissing(preset);
        const control = preset.installed ? el('span', { class: 'conn-added', text: 'Added' }) : connButton('Add', () => openPresetConnectorModal(preset));
        const where = preset.kind === 'remote' ? remoteAuthLabel(preset) : preset.found ? 'Found on this PC'
          : missing.length ? `Needs ${missing.map((k) => connectorRuntimes()[k]?.label || k).join(', ')}` : '';
        const card = connCard(connectorLogoNode(preset), preset.name, control, preset.description || '', { title: preset.vendor || '' });
        if (where) card.appendChild(el('span', { class: `conn-tag${preset.found ? ' is-found' : missing.length && preset.kind !== 'remote' ? ' is-warn' : ''}`, text: where }));
        catalogue.appendChild(card);
      });
      page.appendChild(catalogue);
    }

    const host = els.pageHost || document.getElementById('pageHost');
    if (els.app?.dataset.page === 'connectors' && host) { host.replaceChildren(page); hydrateIcons(host); }
    return page;
  }

  function openConnectorsPage(tab = null) {
    if (tab && ['all', 'connectors', 'skills'].includes(tab)) _connPage.tab = tab;
    showPage('connectors', 'Plugins', renderConnectorsPage());
    try { void loadSkillsList({ silent: true }); } catch { /* shown on the page */ }
    try { void loadConnectors({ silent: true }); } catch { /* shown on the page */ }
    if (!ownMode() && state.authenticated) { try { void loadArenaConnectors({ silent: true }); } catch { /* shown on the page */ } }
  }
