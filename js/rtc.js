(function (U) {
  'use strict';

  U.RTC = {
    peers: {},
    selfId: null,
    micStream: null,
    onState: null,
    onControl: null,
    onPeer: null,
    onVoice: null,

    ensureMesh: function (roster) {
      if (typeof window === 'undefined' || !window.RTCPeerConnection) return;
      this.selfId = U.Net.userId;
      if (!this.selfId) return;
      const ids = [];
      for (let i = 0; i < (roster || []).length; i++) {
        const id = roster[i].user_id;
        if (id && id !== this.selfId) ids.push(id);
      }
      const seen = {};
      for (let i = 0; i < ids.length; i++) seen[ids[i]] = true;
      for (const id in this.peers) {
        if (!seen[id]) this.closePeer(id);
      }
      for (let i = 0; i < ids.length; i++) {
        if (!this.peers[ids[i]]) this._createPeer(ids[i]);
      }
    },

    _createPeer: function (id) {
      const self = this;
      const pc = new RTCPeerConnection({ iceServers: U.Net._iceServers() });
      const peer = {
        id: id,
        pc: pc,
        polite: this.selfId > id,
        makingOffer: false,
        ignoreOffer: false,
        isSettingRemoteAnswerPending: false,
        pendingCandidates: [],
        control: null,
        stateCh: null,
        audio: null
      };
      this.peers[id] = peer;

      try {
        peer.audio = pc.addTransceiver('audio', { direction: 'sendrecv' });
        if (this.micStream) {
          const track = this.micStream.getAudioTracks()[0];
          if (track) peer.audio.sender.replaceTrack(track).catch(function () {});
        }
      } catch (e) {
        peer.audio = null;
      }

      if (this.selfId < id) {
        peer.control = pc.createDataChannel('control', { ordered: true });
        peer.stateCh = pc.createDataChannel('state', { ordered: false, maxRetransmits: 0 });
        this._wireChannel(peer, peer.control, false);
        this._wireChannel(peer, peer.stateCh, true);
      }

      pc.ondatachannel = function (ev) {
        if (ev.channel.label === 'control') {
          peer.control = ev.channel;
          self._wireChannel(peer, ev.channel, false);
        } else if (ev.channel.label === 'state') {
          peer.stateCh = ev.channel;
          self._wireChannel(peer, ev.channel, true);
        }
      };

      pc.onnegotiationneeded = async function () {
        try {
          peer.makingOffer = true;
          await pc.setLocalDescription();
          self._signal(id, { description: pc.localDescription });
        } catch (e) {
        } finally {
          peer.makingOffer = false;
        }
      };

      pc.onicecandidate = function (ev) {
        if (ev.candidate) self._signal(id, { candidate: ev.candidate });
      };

      pc.ontrack = function (ev) {
        const stream = (ev.streams && ev.streams[0]) ? ev.streams[0] : new MediaStream([ev.track]);
        if (U.Voice) U.Voice.attach(id, stream);
        if (self.onVoice) self.onVoice(id, stream);
      };

      pc.onconnectionstatechange = function () {
        if (self.onPeer) self.onPeer(id, pc.connectionState);
        if (pc.connectionState === 'failed') {
          try { pc.restartIce(); } catch (e) {}
        }
      };

      return peer;
    },

    _wireChannel: function (peer, ch, isState) {
      const self = this;
      ch.onopen = function () {
        if (self.onPeer) self.onPeer(peer.id, 'open');
      };
      ch.onclose = function () {
        if (self.onPeer) self.onPeer(peer.id, 'closed');
      };
      ch.onmessage = function (ev) {
        let msg = null;
        try { msg = JSON.parse(ev.data); } catch (e) { return; }
        if (isState) {
          if (self.onState) self.onState(peer.id, msg);
        } else if (self.onControl) {
          self.onControl(peer.id, msg);
        }
      };
    },

    _signal: function (to, data) {
      if (U.Net) U.Net.sendSignal(to, data);
    },

    handleSignal: async function (from, data) {
      if (!data) return;
      if (!this.selfId && U.Net) this.selfId = U.Net.userId;
      let peer = this.peers[from];
      if (!peer) peer = this._createPeer(from);
      const pc = peer.pc;
      try {
        if (data.description) {
          const desc = data.description;
          const readyForOffer = !peer.makingOffer && (pc.signalingState === 'stable' || peer.isSettingRemoteAnswerPending);
          const offerCollision = desc.type === 'offer' && !readyForOffer;
          peer.ignoreOffer = !peer.polite && offerCollision;
          if (peer.ignoreOffer) return;
          peer.isSettingRemoteAnswerPending = desc.type === 'answer';
          await pc.setRemoteDescription(desc);
          peer.isSettingRemoteAnswerPending = false;
          while (peer.pendingCandidates.length) {
            const c = peer.pendingCandidates.shift();
            try { await pc.addIceCandidate(c); } catch (e) {}
          }
          if (desc.type === 'offer') {
            await pc.setLocalDescription();
            this._signal(from, { description: pc.localDescription });
          }
        } else if (data.candidate) {
          if (!pc.remoteDescription || !pc.remoteDescription.type) {
            peer.pendingCandidates.push(data.candidate);
            return;
          }
          try { await pc.addIceCandidate(data.candidate); } catch (e) {}
        }
      } catch (e) {
      }
    },

    setMicStream: function (stream) {
      this.micStream = stream || null;
      const track = stream ? stream.getAudioTracks()[0] : null;
      for (const id in this.peers) {
        const peer = this.peers[id];
        if (!peer.audio) continue;
        try { peer.audio.sender.replaceTrack(track || null); } catch (e) {}
      }
    },

    send: function (type, data) {
      const msg = JSON.stringify({ type: type, data: data });
      for (const id in this.peers) {
        const ch = this.peers[id].control;
        if (ch && ch.readyState === 'open') {
          try { ch.send(msg); } catch (e) {}
        }
      }
    },

    sendState: function (data) {
      const msg = JSON.stringify(data);
      for (const id in this.peers) {
        const ch = this.peers[id].stateCh;
        if (ch && ch.readyState === 'open') {
          try { ch.send(msg); } catch (e) {}
        }
      }
    },

    closePeer: function (id) {
      const peer = this.peers[id];
      if (!peer) return;
      try { peer.pc.close(); } catch (e) {}
      delete this.peers[id];
      if (U.Voice) U.Voice.detach(id);
      if (this.onPeer) this.onPeer(id, 'closed');
    },

    close: function () {
      for (const id in this.peers) this.closePeer(id);
      this.peers = {};
      this.selfId = null;
      this.micStream = null;
    }
  };

})(window.UTT = window.UTT || {});
