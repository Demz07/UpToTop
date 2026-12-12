/* Short room codes. PeerJS Cloud introduces browsers; gameplay remains WebRTC. */
(function (U) {
  'use strict';
  const net = U.Net;
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const PREFIX = 'uptotop-room-';
  const oldLeave = net.leaveLobby;
  const oldSignal = net.sendSignal;
  const oldFailure = net.connectionFailed;
  const oldStart = net.startLobby;
  const room = U.Room = { peer: null, links: {}, pending: {}, timer: null, options: null };

  function code() {
    const bytes = new Uint8Array(6);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    return Array.from(bytes, function (b) { return alphabet[b % alphabet.length]; }).join('');
  }
  function message(text) {
    const el = document.getElementById('connect-status');
    if (net.dialog && el) el.textContent = text;
    net.status(text.toUpperCase(), false);
  }
  function fail(text) {
    message(text);
    const action = document.getElementById('connect-action');
    if (net.dialog && action) action.disabled = false;
    if (!net.dialog) net.status(text.toUpperCase(), true);
  }
  function peerOptions() {
    return Object.assign({ config: { iceServers: net._iceServers() }, debug: 0 }, room.options || {});
  }
  function alive(token) { return token === net.generation && !!net.lobby; }
  function stopTimer() { if (room.timer) clearTimeout(room.timer); room.timer = null; }
  function send(link, data) { if (link && link.open) { try { link.send(data); return true; } catch (e) {} } return false; }

  net.createRoom = function () {
    if (!this.configured() || !window.Peer) { this.status('CONNECTION SERVICE UNAVAILABLE', true); return false; }
    this.leaveLobby();
    this.userId = 'host'; this.lobby = { host_id: 'host', code: '......', status: 'lobby' };
    this.nextId = 0; this.mesh = {}; this.updateRoster([this.me()]);
    const token = this.generation;
    const self = this;
    function register(attempt) {
      if (!alive(token)) return;
      const roomCode = code();
      let peer;
      try { peer = new window.Peer(PREFIX + roomCode, peerOptions()); }
      catch (e) { fail('Could not start room. Try again.'); return; }
      room.peer = peer;
      peer.on('open', function () {
        if (!alive(token) || room.peer !== peer) return;
        self.lobby.code = roomCode; self.status('SHARE THE ROOM CODE', false);
        if (self.dialog) {
          document.getElementById('connect-output').value = roomCode;
          document.getElementById('connect-copy').disabled = false;
          message('Share this code with your friends.');
        }
      });
      peer.on('connection', function (link) { accept(link, token); });
      peer.on('error', function (err) {
        if (!alive(token) || room.peer !== peer) return;
        if (err.type === 'unavailable-id' && attempt < 4) { peer.destroy(); register(attempt + 1); return; }
        fail('Room service unavailable. Leave and try again.');
      });
      peer.on('disconnected', function () { if (alive(token) && room.peer === peer) fail('Room service disconnected. Leave and try again.'); });
    }
    register(0);
    return true;
  };

  function accept(link, token) {
    let id = null;
    link.on('data', function (data) {
      if (!alive(token) || !data || typeof data !== 'object') return;
      if (!id && data.type === 'hello') {
        if (U.Game.state !== 'MP_LOBBY' || net.roster.length + Object.keys(room.pending).length >= 6) {
          send(link, { type: 'error', text: 'Room is full or already playing.' }); setTimeout(function () { link.close(); }, 300); return;
        }
        id = 'p' + (++net.nextId);
        room.links[id] = link;
        room.pending[id] = net.player(id, data.name, data.character);
        send(link, { type: 'welcome', id: id, player: net.me() });
        try { U.RTC.offer(U.RTC.create(id, true)).catch(function () { net.connectionFailed(id); }); }
        catch (e) { net.connectionFailed(id); }
      } else if (id && data.type === 'signal') U.RTC.handleSignal(id, data.data);
    });
    link.on('error', function () { if (id && alive(token) && room.pending[id]) { delete room.pending[id]; U.RTC.closePeer(id); } });
    link.on('close', function () {
      if (!id || !alive(token) || room.links[id] !== link) return;
      delete room.links[id];
      if (room.pending[id]) { delete room.pending[id]; U.RTC.closePeer(id); }
    });
  }

  function join(roomCode) {
    const modal = net.dialog;
    net.leaveLobby();
    net.dialog = modal; if (modal) modal.hidden = false;
    net.userId = null; net.lobby = { host_id: 'host', code: roomCode, status: 'lobby' };
    const token = net.generation;
    let peer;
    try { peer = new window.Peer(peerOptions()); } catch (e) { fail('Could not connect. Try again.'); return; }
    room.peer = peer;
    message('Connecting to room...');
    document.getElementById('connect-action').disabled = true;
    room.timer = setTimeout(function () { if (alive(token) && net.dialog) { fail('Connection timed out. Check the code and try again.'); peer.destroy(); } }, 20000);
    peer.on('open', function () {
      if (!alive(token)) return;
      const link = peer.connect(PREFIX + roomCode, { reliable: true });
      room.links.host = link;
      link.on('open', function () { send(link, { type: 'hello', name: net.playerName, character: U.CHARS[U.Game.selectedIndex] }); });
      link.on('data', function (data) {
        if (!alive(token) || !data || typeof data !== 'object') return;
        if (data.type === 'error') { stopTimer(); fail(data.text || 'Could not join room.'); peer.destroy(); }
        else if (data.type === 'welcome' && /^p[0-9]+$/.test(data.id || '')) {
          net.userId = data.id; net.pendingId = 'host'; net.other = net.player('host', data.player && data.player.name, data.player && data.player.character);
        } else if (data.type === 'signal' && net.userId) U.RTC.handleSignal('host', data.data);
      });
      link.on('error', function () { if (alive(token) && net.dialog) { stopTimer(); fail('Could not connect. Try again.'); } });
      link.on('close', function () { if (alive(token) && net.dialog) { stopTimer(); fail('Room unavailable. Check the code.'); } });
    });
    peer.on('error', function (err) {
      if (!alive(token)) return;
      stopTimer(); fail(err.type === 'peer-unavailable' ? 'Room not found. Check the code.' : 'Connection service unavailable. Try again.');
    });
  }

  net.openSetup = function (host) {
    if (!this.configured() || !window.Peer) { this.status('CONNECTION SERVICE UNAVAILABLE', true); return; }
    const modal = document.getElementById('connect-dialog'); this.dialog = modal; modal.hidden = false;
    const title = document.getElementById('connect-title-art'), instruction = document.getElementById('connect-instruction');
    const output = document.getElementById('connect-output'), input = document.getElementById('connect-input');
    const outputLabel = document.getElementById('connect-output-label'), inputLabel = document.querySelector('label[for="connect-input"]');
    const action = document.getElementById('connect-action'), copy = document.getElementById('connect-copy');
    const cancel = document.getElementById('connect-cancel'), close = document.getElementById('connect-close');
    const status = document.getElementById('connect-status');
    title.src = host ? 'assets/connect-invite.png' : 'assets/connect-join.png'; title.alt = host ? 'Invite a player' : 'Join a game';
    instruction.textContent = host ? 'Share this code with your friends.' : 'Enter the host’s six-character room code.';
    output.hidden = outputLabel.hidden = copy.hidden = !host;
    input.hidden = inputLabel.hidden = action.hidden = !!host;
    output.value = host && this.lobby ? this.lobby.code : ''; input.value = ''; status.textContent = '';
    copy.disabled = !host || !this.lobby || this.lobby.code === '......'; action.disabled = false;
    action.setAttribute('aria-label', 'Join');
    if (!this._roomButtonDraws) this._roomButtonDraws = [
      U.TextInput.setupButton(close, 'connect-close-art', 'Danger', 'Close'),
      U.TextInput.setupButton(copy, 'connect-copy-art', 'Mint', 'COPY CODE'),
      U.TextInput.setupButton(action, 'connect-action-art', 'Gold', 'JOIN'),
      U.TextInput.setupButton(cancel, 'connect-cancel-art', 'Secondary', 'CANCEL')
    ];
    this._roomButtonDraws.forEach(function (draw) { if (draw) draw(); });
    const self = this;
    cancel.onclick = function () { if (!host && self.lobby && self.userId !== 'host') self.leaveLobby(); else { modal.hidden = true; self.dialog = null; } };
    close.onclick = cancel.onclick;
    if (!this._roomEscapeBound) { modal.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.hidden) { e.preventDefault(); e.stopPropagation(); cancel.onclick(); } }); this._roomEscapeBound = true; }
    copy.onclick = async function () { output.focus(); output.select(); try { await navigator.clipboard.writeText(output.value); status.textContent = 'Copied!'; } catch (e) { status.textContent = 'Select and copy your room code.'; } };
    input.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); if (!action.disabled) action.onclick(); } };
    action.onclick = function () {
      const value = input.value.toUpperCase().trim();
      if (!/^[A-HJ-NP-Z2-9]{6}$/.test(value)) { status.textContent = 'Enter a valid six-character code.'; return; }
      // leaveLobby clears the old dialog; restore it for connection feedback.
      join(value); self.dialog = modal; modal.hidden = false;
    };
  };

  net.connected = function (id) {
    if (!this.lobby) return;
    if (this.userId === 'host' && room.pending[id]) {
      const player = room.pending[id]; delete room.pending[id];
      this.updateRoster(this.roster.concat([player])); this.sendRoster();
      if (U.UI) U.UI.showToast('PLAYER CONNECTED');
    } else if (id === 'host' && this.pendingId === 'host' && this.other) {
      stopTimer(); this.updateRoster([this.other, this.me()]);
      if (this.dialog) this.dialog.hidden = true;
      this.dialog = null; this.pendingId = null; this.other = null;
      U.Game.state = 'MP_LOBBY'; U.Game.fade = 0.35;
      this.status('CONNECTED'); if (U.UI) U.UI.showToast('PLAYER CONNECTED');
    }
    this.reportMesh();
  };
  net.startLobby = function (seed) {
    if (Object.keys(room.pending).length) return Promise.reject(new Error('Players still connecting'));
    return oldStart.call(this, seed);
  };
  net.connectionFailed = function (id) {
    if (this.userId === 'host' && room.pending[id]) {
      delete room.pending[id];
      U.RTC.closePeer(id);
      const link = room.links[id]; delete room.links[id];
      if (link) { try { link.close(); } catch (e) {} }
    } else if (id === 'host' && this.dialog) {
      stopTimer(); fail('Connection failed. Try again or use another network.');
    }
    return oldFailure.call(this, id);
  };
  net.sendSignal = function (to, data) {
    if (this.userId === 'host' || to === 'host') return send(room.links[to], { type: 'signal', data: JSON.parse(JSON.stringify(data)) });
    return oldSignal.call(this, to, data);
  };
  net.leaveLobby = function () {
    stopTimer();
    Object.keys(room.links).forEach(function (id) { try { room.links[id].close(); } catch (e) {} });
    room.links = {}; room.pending = {};
    if (room.peer) { const peer = room.peer; room.peer = null; try { peer.destroy(); } catch (e) {} }
    return oldLeave.call(this);
  };
})(window.UTT = window.UTT || {});
