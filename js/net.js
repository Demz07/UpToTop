(function (U) {
  'use strict';

  function gather(pc) {
    if (pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise(function (resolve) {
      let timer;
      function done() { clearTimeout(timer); pc.removeEventListener('icegatheringstatechange', changed); resolve(); }
      function changed() { if (pc.iceGatheringState === 'complete') done(); }
      pc.addEventListener('icegatheringstatechange', changed);
      timer = setTimeout(done, 12000);
      changed();
    });
  }

  U.Net = {
    ready: false, userId: null, playerName: '', lobby: null, roster: [],
    onRoster: null, onMessage: null, onClosed: null, onStatus: null,
    generation: 0, dialog: null, pendingId: null, other: null, nextId: 0, mesh: {},
    configured: function () { return !!window.RTCPeerConnection; },
    init: async function () {
      if (!this.configured()) { this.status('BROWSER DOES NOT SUPPORT WEBRTC', true); return false; }
      this.ready = true; this.playerName = this.getSavedName(); return true;
    },
    status: function (message, error) { if (this.onStatus) this.onStatus(message, !!error); },
    getSavedName: function () {
      let name = ''; try { name = localStorage.getItem('uptotop.name') || ''; } catch (e) {}
      return this.cleanName(name || 'RACER' + (Math.floor(Math.random() * 90) + 10));
    },
    cleanName: function (name) { return String(name || '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, 12).trim() || 'RACER'; },
    setName: function (name) {
      this.playerName = this.cleanName(name);
      try { localStorage.setItem('uptotop.name', this.playerName); } catch (e) {}
    },
    _iceServers: function () { return [{ urls: 'stun:stun.l.google.com:19302' }]; },
    player: function (id, name, character) {
      return { user_id: id, name: this.cleanName(name), character: U.CHARS.indexOf(character) >= 0 ? character : U.CHARS[0], is_host: id === 'host' };
    },
    me: function () { return this.player(this.userId, this.playerName, U.CHARS[U.Game.selectedIndex]); },
    code: function (description, assignedId) {
      return JSON.stringify({ app: 'uptotop', version: 2, player: this.me(), assignedId: assignedId, description: description });
    },
    parse: function (text, type) {
      if (!text || text.length > 250000) throw new Error('Paste a valid connection code.');
      let value; try { value = JSON.parse(text); } catch (e) { throw new Error('Invalid code. Copy the entire code and try again.'); }
      if (!value || value.app !== 'uptotop' || value.version !== 2 || !value.player ||
          !/^p[0-9]+$/.test(value.assignedId || '') || !value.description ||
          value.description.type !== type || typeof value.description.sdp !== 'string') {
        throw new Error('Wrong code. Check which code your friend sent.');
      }
      return value;
    },
    listLobbies: async function () { return []; },
    refreshRoster: async function () { return this.roster; },
    updateRoster: function (roster) {
      this.roster = roster;
      if (this.onRoster) this.onRoster(roster);
      U.RTC.ensureMesh(roster);
    },
    createRoom: function () {
      if (!this.configured()) { this.status('BROWSER DOES NOT SUPPORT WEBRTC', true); return false; }
      this.leaveLobby();
      this.userId = 'host';
      this.lobby = { host_id: 'host', code: 'DIRECT', status: 'lobby' };
      this.nextId = 0;
      this.updateRoster([this.me()]);
      return true;
    },
    openSetup: function (host) {
      if (!this.configured()) { this.status('BROWSER DOES NOT SUPPORT WEBRTC', true); return; }
      if (host && this.lobby && this.userId === 'host') {
        if (this.roster.length >= 6) { this.status('LOBBY FULL', true); return; }
      } else {
        this.leaveLobby();
        this.userId = host ? 'host' : null;
        this.lobby = { host_id: 'host', code: 'DIRECT', status: 'lobby' };
        this.roster = host ? [this.me()] : [];
        this.nextId = 0;
      }
      this.pendingId = host ? 'p' + (++this.nextId) : 'host';
      this.other = null;
      const token = ++this.generation;
      const modal = document.getElementById('connect-dialog'); this.dialog = modal; modal.hidden = false;
      const title = document.getElementById('connect-title');
      const instruction = document.getElementById('connect-instruction');
      const output = document.getElementById('connect-output');
      const input = document.getElementById('connect-input');
      const action = document.getElementById('connect-action');
      const copy = document.getElementById('connect-copy');
      const message = document.getElementById('connect-status');
      const cancel = document.getElementById('connect-cancel');
      const self = this, id = this.pendingId;
      const valid = function () { return self.generation === token && self.dialog === modal; };
      const report = function (err) { if (valid()) { message.textContent = err.message || 'Connection failed. Please try again.'; action.disabled = false; } };
      output.value = ''; input.value = ''; message.textContent = '';
      output.hidden = !host; copy.hidden = !host; copy.disabled = true; action.disabled = host; action.hidden = false;
      const titleArt = document.getElementById('connect-title-art');
      if (titleArt) {
        titleArt.src = host ? 'assets/connect-invite.png' : 'assets/connect-join.png';
        titleArt.alt = host ? 'Invite a player' : 'Join a game';
      } else title.textContent = host ? 'Invite a player' : 'Join a game';
      const outputLabel = document.getElementById('connect-output-label');
      if (outputLabel) outputLabel.hidden = !host;
      instruction.textContent = host ? '1. Send this offer to one player. 2. Paste their answer below and connect.' : '1. Paste the host’s offer below. 2. Create an answer and send it back to the host.';
      const actionLabel = host ? 'Connect' : 'Create answer';
      // Keep the real buttons accessible while drawing the exact game pills.
      if (U.TextInput && document.getElementById('connect-action-art')) {
        action.setAttribute('aria-label', actionLabel);
        if (!this._connectButtonDraws) {
          this._connectButtonDraws = [
            U.TextInput.setupButton(document.getElementById('connect-close'), 'connect-close-art', 'Danger', 'Close'),
            U.TextInput.setupButton(copy, 'connect-copy-art', 'Mint', 'COPY CODE'),
            U.TextInput.setupButton(action, 'connect-action-art', 'Gold', function () { return action.getAttribute('aria-label').toUpperCase(); }),
            U.TextInput.setupButton(cancel, 'connect-cancel-art', 'Secondary', 'CANCEL')
          ];
        }
        this._connectButtonDraws.forEach(function (draw) { if (draw) draw(); });
      } else action.textContent = actionLabel;
      const closeButton = document.getElementById('connect-close');
      cancel.onclick = function () {
        if (host && self.roster.length) {
          self.generation++; U.RTC.closePeer(id); self.pendingId = null; self.dialog.hidden = true; self.dialog = null;
          U.Game.state = 'MP_LOBBY'; self.updateRoster(self.roster);
        } else self.leaveLobby();
      };
      if (closeButton) closeButton.onclick = cancel.onclick;
      if (!this._connectEscapeBound && modal.addEventListener) {
        modal.addEventListener('keydown', function (event) {
          if (event.key === 'Escape' && !modal.hidden) {
            event.preventDefault(); event.stopPropagation();
            if (cancel.onclick) cancel.onclick();
          }
        });
        this._connectEscapeBound = true;
      }
      copy.onclick = async function () {
        output.focus(); output.select();
        try { await navigator.clipboard.writeText(output.value); message.textContent = 'Copied! Send this entire code to your friend.'; }
        catch (e) { message.textContent = 'Select and copy the entire code above.'; }
      };
      action.onclick = async function () {
        action.disabled = true;
        try {
          const remote = self.parse(input.value.trim(), host ? 'answer' : 'offer');
          if (host && (remote.assignedId !== id || remote.player.user_id !== id)) throw new Error('This answer belongs to a different invitation.');
          if (!host && remote.player.user_id !== 'host') throw new Error('This is not a host offer.');
          const peer = U.RTC.peers[id];
          if (!peer) throw new Error('Connection closed. Start again.');
          if (!host) self.userId = remote.assignedId;
          self.other = self.player(id, remote.player.name, remote.player.character);
          await peer.pc.setRemoteDescription(remote.description);
          if (!valid()) return;
          if (!host) {
            await peer.pc.setLocalDescription(await peer.pc.createAnswer()); message.textContent = 'Preparing answer...';
            await gather(peer.pc); if (!valid()) return;
            output.value = self.code(peer.pc.localDescription, self.userId);
            output.hidden = false; if (outputLabel) outputLabel.hidden = false; copy.hidden = false; copy.disabled = false;
            message.textContent = 'Send the answer to the host. Waiting for connection...'; action.hidden = true;
          } else message.textContent = 'Connecting... Keep this window open.';
        } catch (err) { report(err); }
      };
      try {
        const peer = U.RTC.create(id, host);
        if (host) {
          message.textContent = 'Preparing offer...';
          (async function () {
            await peer.pc.setLocalDescription(await peer.pc.createOffer()); await gather(peer.pc);
            if (!valid()) return;
            output.value = self.code(peer.pc.localDescription, id); copy.disabled = false; action.disabled = false;
            message.textContent = 'Send this offer to your friend.';
          })().catch(report);
        }
      } catch (err) { report(err); }
    },
    connected: function (id) {
      if (!this.lobby) return;
      if (id === this.pendingId && this.other) {
        if (this.userId === 'host') {
          this.updateRoster(this.roster.concat([this.other]));
          this.sendRoster();
        } else this.updateRoster([this.other, this.me()]);
        if (this.dialog) this.dialog.hidden = true;
        this.dialog = null; this.pendingId = null; this.other = null;
        U.Game.state = 'MP_LOBBY'; U.Game.fade = 0.35;
        this.status('CONNECTED'); if (U.UI) U.UI.showToast('PLAYER CONNECTED');
      }
      this.reportMesh();
    },
    sendRoster: function () {
      if (this.userId !== 'host') return;
      this.mesh = {};
      for (let i = 0; i < this.roster.length; i++) {
        const id = this.roster[i].user_id;
        if (id !== 'host') U.RTC.sendTo(id, 'roster', this.roster);
      }
    },
    sendSignal: function (to, data) { U.RTC.sendTo('host', 'signal', { to: to, data: data }); },
    reportMesh: function () {
      if (this.userId === 'host' || !this.lobby) return;
      const ids = Object.keys(U.RTC.peers).filter(function (id) {
        const ch = U.RTC.peers[id].control; return ch && ch.readyState === 'open';
      });
      U.RTC.sendTo('host', 'mesh-ready', ids);
    },
    connectionFailed: function () {
      if (this.dialog) document.getElementById('connect-status').textContent = 'Connection failed. Try again or use a different network.';
      this.status('PLAYER CONNECTION FAILED', true);
    },
    disconnected: function (id) {
      if (!this.lobby) return;
      if (id === this.pendingId && this.dialog) { this.connectionFailed(); return; }
      if (this.userId === 'host') {
        if (!this.roster.some(function (p) { return p.user_id === id; })) return;
        U.RTC.closePeer(id);
        this.updateRoster(this.roster.filter(function (p) { return p.user_id !== id; }));
        this.sendRoster();
        if (U.UI) U.UI.showToast('PLAYER LEFT');
      } else if (id === 'host') { if (this.onClosed) this.onClosed(); }
      else { U.RTC.closePeer(id); this.reportMesh(); this.status('PLAYER CONNECTION LOST', true); }
    },
    receive: function (from, type, data) {
      if (!this.lobby) return;
      if (type === 'signal' && this.userId === 'host') {
        if (data && data.to && this.roster.some(function (p) { return p.user_id === from; }) &&
            this.roster.some(function (p) { return p.user_id === data.to; })) U.RTC.sendTo(data.to, 'signal', { from: from, data: data.data });
        return;
      }
      if (type === 'signal' && from === 'host' && data && data.from) { U.RTC.handleSignal(data.from, data.data); return; }
      if (type === 'roster' && from === 'host' && Array.isArray(data)) { this.updateRoster(data); return; }
      if (type === 'mesh-ready' && this.userId === 'host' && Array.isArray(data)) { this.mesh[from] = data; return; }
      if (type === 'closed' && from === 'host') { if (this.onClosed) this.onClosed(); return; }
      if (type === 'leave') { this.disconnected(from); return; }
      if (this.onMessage) this.onMessage(type, data, from);
    },
    broadcast: function (type, data) { return Promise.resolve(U.RTC.send(type, data)); },
    startLobby: async function (seed) {
      if (!this.lobby || this.userId !== 'host' || this.roster.length < 2) throw new Error('Connect another player first');
      const ids = this.roster.map(function (p) { return p.user_id; });
      for (const id of ids) {
        if (id === 'host') continue;
        const ch = U.RTC.peers[id] && U.RTC.peers[id].control;
        if (!ch || ch.readyState !== 'open' || !this.mesh[id] ||
            ids.some(other => other !== id && this.mesh[id].indexOf(other) < 0)) throw new Error('Players still connecting');
      }
      const payload = { seed: seed, startAt: Date.now() + 3200, roster: this.roster, hostId: 'host' };
      if (!(await this.broadcast('start', payload))) throw new Error('Player disconnected');
      return payload;
    },
    leaveLobby: function () {
      this.generation++;
      if (this.lobby) U.RTC.send(this.userId === 'host' ? 'closed' : 'leave', {});
      if (this.dialog) this.dialog.hidden = true;
      this.dialog = null; this.lobby = null; this.roster = []; this.other = null; this.pendingId = null; this.mesh = {};
      U.RTC.close();
      if (this.onRoster) this.onRoster([]);
      return Promise.resolve();
    }
  };
})(window.UTT = window.UTT || {});
