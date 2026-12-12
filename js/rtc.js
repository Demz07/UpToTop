(function (U) {
  'use strict';

  U.RTC = {
    peers: {}, micStream: null, onState: null, onControl: null, onPeer: null, onVoice: null,

    // Existing guests use the host connection to exchange signaling messages.
    ensureMesh: function (roster) {
      if (!U.Net.lobby || U.Net.userId === 'host') return;
      const ids = (roster || []).map(function (p) { return p.user_id; });
      const self = this;
      Object.keys(this.peers).forEach(function (id) {
        if (id !== 'host' && ids.indexOf(id) < 0) self.closePeer(id);
      });
      ids.forEach(function (id) {
        if (id === 'host' || id === U.Net.userId || self.peers[id]) return;
        if (U.Net.userId < id) {
          const peer = self.create(id, true);
          self.offer(peer).catch(function () { U.Net.connectionFailed(id); });
        }
      });
      U.Net.reportMesh();
    },

    create: function (id, initiator) {
      if (this.peers[id]) return this.peers[id];
      const self = this;
      const pc = new RTCPeerConnection({ iceServers: U.Net._iceServers() });
      const peer = { id: id, pc: pc, control: null, state: null, audio: null, pending: [], disconnectTimer: null };
      this.peers[id] = peer;
      peer.audio = pc.addTransceiver('audio', { direction: 'sendrecv' });
      if (this.micStream) {
        const track = this.micStream.getAudioTracks()[0];
        if (track) peer.audio.sender.replaceTrack(track).catch(function () {});
      }
      if (initiator) {
        this.wire(peer, pc.createDataChannel('control', { ordered: true }), false);
        this.wire(peer, pc.createDataChannel('state', { ordered: false, maxRetransmits: 0 }), true);
      }
      pc.ondatachannel = function (event) {
        if (event.channel.label === 'control') self.wire(peer, event.channel, false);
        if (event.channel.label === 'state') self.wire(peer, event.channel, true);
      };
      pc.onicecandidate = function (event) {
        if (event.candidate && (U.Room || (id !== 'host' && U.Net.userId !== 'host'))) U.Net.sendSignal(id, { candidate: event.candidate });
      };
      pc.ontrack = function (event) {
        const stream = event.streams[0] || new MediaStream([event.track]);
        if (U.Voice) U.Voice.attach(id, stream);
        if (self.onVoice) self.onVoice(id, stream);
      };
      pc.onconnectionstatechange = function () {
        if (self.peers[id] !== peer) return;
        if (self.onPeer) self.onPeer(id, pc.connectionState);
        if (pc.connectionState === 'connected' && peer.disconnectTimer) {
          clearTimeout(peer.disconnectTimer); peer.disconnectTimer = null;
        }
        if (pc.connectionState === 'disconnected' && !peer.disconnectTimer) {
          peer.disconnectTimer = setTimeout(function () {
            if (self.peers[id] === peer && pc.connectionState === 'disconnected') U.Net.disconnected(id);
          }, 10000);
        }
        if (pc.connectionState === 'failed') { U.Net.connectionFailed(id); U.Net.disconnected(id); }
      };
      return peer;
    },

    offer: async function (peer) {
      await peer.pc.setLocalDescription(await peer.pc.createOffer());
      U.Net.sendSignal(peer.id, { description: peer.pc.localDescription });
    },
    handleSignal: async function (id, data) {
      if (!data || !id || id === U.Net.userId || (id === 'host' && !U.Room)) return;
      let peer = this.peers[id];
      if (!peer && data.description && data.description.type === 'offer') peer = this.create(id, false);
      // ICE may arrive before the offer; retain it until the offer is received.
      if (!peer) { peer = this.create(id, false); }
      const pc = peer.pc;
      try {
        if (data.description) {
          await pc.setRemoteDescription(data.description);
          if (data.description.type === 'offer' && pc.getTransceivers) {
            // Answer on the audio transceiver created for the remote offer. A
            // separately pre-created transceiver may not be associated with it.
            const audio = pc.getTransceivers().find(function (t) { return t.mid !== null && t.receiver && t.receiver.track && t.receiver.track.kind === 'audio'; });
            if (audio) {
              audio.direction = 'sendrecv';
              peer.audio = audio;
              const track = U.RTC.micStream && U.RTC.micStream.getAudioTracks()[0];
              if (track) await audio.sender.replaceTrack(track);
            }
          }
          while (peer.pending.length) await pc.addIceCandidate(peer.pending.shift());
          if (data.description.type === 'offer') {
            await pc.setLocalDescription(await pc.createAnswer());
            U.Net.sendSignal(id, { description: pc.localDescription });
          }
        } else if (data.candidate) {
          if (!pc.remoteDescription) peer.pending.push(data.candidate);
          else await pc.addIceCandidate(data.candidate);
        }
      } catch (e) { U.Net.connectionFailed(id); }
    },
    wire: function (peer, channel, state) {
      const self = this;
      if (state) peer.state = channel; else peer.control = channel;
      channel.onopen = function () { if (!state && self.peers[peer.id] === peer) U.Net.connected(peer.id); };
      channel.onclose = function () { if (!state && self.peers[peer.id] === peer) U.Net.disconnected(peer.id); };
      channel.onmessage = function (event) {
        let msg;
        try { msg = JSON.parse(event.data); } catch (e) { return; }
        if (state) { if (self.onState) self.onState(peer.id, msg); }
        else if (msg && msg.type) U.Net.receive(peer.id, msg.type, msg.data);
      };
    },
    setMicStream: function (stream) {
      this.micStream = stream || null;
      const track = stream ? stream.getAudioTracks()[0] : null;
      Object.keys(this.peers).forEach(function (id) {
        const peer = U.RTC.peers[id];
        peer.audio.sender.replaceTrack(track || null).catch(function () { if (U.UI) U.UI.showToast('MIC CONNECTION FAILED'); });
      });
    },
    sendTo: function (id, type, data) {
      const peer = this.peers[id]; const ch = peer && peer.control;
      if (!ch || ch.readyState !== 'open') return false;
      try { ch.send(JSON.stringify({ type: type, data: data })); return true; } catch (e) { return false; }
    },
    send: function (type, data) {
      const ids = Object.keys(this.peers); let ok = true;
      for (let i = 0; i < ids.length; i++) if (!this.sendTo(ids[i], type, data)) ok = false;
      return ok && ids.length > 0;
    },
    sendState: function (data) {
      const msg = JSON.stringify(data);
      Object.keys(this.peers).forEach(function (id) {
        const ch = U.RTC.peers[id].state;
        if (ch && ch.readyState === 'open') { try { ch.send(msg); } catch (e) {} }
      });
    },
    closePeer: function (id) {
      const peer = this.peers[id]; if (!peer) return;
      delete this.peers[id];
      if (peer.disconnectTimer) clearTimeout(peer.disconnectTimer);
      try { peer.pc.close(); } catch (e) {}
      if (U.Voice) U.Voice.detach(id);
    },
    close: function () {
      const self = this;
      Object.keys(this.peers).forEach(function (id) { self.closePeer(id); });
      this.micStream = null;
    }
  };
})(window.UTT = window.UTT || {});
