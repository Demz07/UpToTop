(function (U) {
  'use strict';

  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  U.Net = {
    client: null,
    ready: false,
    busy: false,
    userId: null,
    playerName: '',
    lobby: null,
    roster: [],
    channel: null,
    onRoster: null,
    onMessage: null,
    onClosed: null,
    onStatus: null,
    _initPromise: null,
    _heartbeat: null,
    _unsub: null,

    configured: function () {
      const c = U.NET_CONFIG || {};
      return !!(c.supabaseUrl && c.supabaseAnonKey && window.supabase);
    },

    init: function () {
      if (this.ready) return Promise.resolve(true);
      if (this._initPromise) return this._initPromise;
      const self = this;
      this._initPromise = (async function () {
        if (!self.configured()) {
          self._status('Supabase is not configured', true);
          return false;
        }
        try {
          self.client = window.supabase.createClient(
            U.NET_CONFIG.supabaseUrl,
            U.NET_CONFIG.supabaseAnonKey,
            { auth: { persistSession: true, autoRefreshToken: true } }
          );
          let session = null;
          const got = await self.client.auth.getSession();
          if (got && got.data) session = got.data.session;
          if (!session) {
            const signed = await self.client.auth.signInAnonymously();
            if (signed.error) throw signed.error;
            session = signed.data.session;
          }
          if (!session || !session.user) throw new Error('No anonymous session');
          self.userId = session.user.id;
          self.ready = true;
          self.playerName = self.getSavedName();
          self._status('Online');
          return true;
        } catch (err) {
          self.ready = false;
          self._status(err && err.message ? err.message : 'Online setup failed', true);
          return false;
        }
      })();
      return this._initPromise;
    },

    _status: function (msg, error) {
      if (this.onStatus) this.onStatus(msg, !!error);
    },

    getSavedName: function () {
      let name = '';
      try { name = localStorage.getItem('uptotop.name') || ''; } catch (e) {}
      if (!name) name = 'RACER' + String(Math.floor(Math.random() * 90) + 10);
      return this.cleanName(name);
    },

    cleanName: function (name) {
      let out = String(name || '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, 12).trim();
      if (!out) out = 'RACER' + String(Math.floor(Math.random() * 90) + 10);
      return out;
    },

    setName: function (name) {
      this.playerName = this.cleanName(name);
      try { localStorage.setItem('uptotop.name', this.playerName); } catch (e) {}
      return this.playerName;
    },

    _code: function () {
      let out = '';
      for (let i = 0; i < 5; i++) out += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
      return out;
    },

    _iceServers: function () {
      const out = [{ urls: 'stun:stun.l.google.com:19302' }];
      const c = U.NET_CONFIG || {};
      if (c.turnUrls && c.turnUrls.length) {
        out.push({
          urls: c.turnUrls,
          username: c.turnUsername || '',
          credential: c.turnCredential || ''
        });
      }
      return out;
    },

    listLobbies: async function () {
      if (!(await this.init())) return [];
      const since = new Date(Date.now() - 120000).toISOString();
      const res = await this.client
        .from('lobbies')
        .select('id,code,host_name,status,max_players,player_count,updated_at')
        .eq('status', 'lobby')
        .gt('updated_at', since)
        .order('updated_at', { ascending: false })
        .limit(10);
      if (res.error) throw res.error;
      return res.data || [];
    },

    createLobby: async function () {
      if (!(await this.init())) throw new Error('Online setup required');
      if (this.busy) throw new Error('Please wait');
      this.busy = true;
      try {
        let lobby = null;
        for (let attempt = 0; attempt < 6 && !lobby; attempt++) {
          const code = this._code();
          const ins = await this.client.from('lobbies').insert({
            code: code,
            host_id: this.userId,
            host_name: this.playerName,
            status: 'lobby',
            max_players: (U.NET_CONFIG && U.NET_CONFIG.maxPlayers) || 6,
            player_count: 1
          }).select().single();
          if (!ins.error) lobby = ins.data;
          else if (ins.error.code !== '23505') throw ins.error;
        }
        if (!lobby) throw new Error('Could not create a lobby code');
        const me = await this.client.from('lobby_players').insert({
          lobby_id: lobby.id,
          user_id: this.userId,
          name: this.playerName,
          character: U.CHARS[U.Game.selectedIndex] || U.CHARS[0],
          is_host: true
        });
        if (me.error) {
          await this.client.from('lobbies').delete().eq('id', lobby.id);
          throw me.error;
        }
        this.lobby = lobby;
        try {
          await this._subscribe(lobby.id);
        } catch (err) {
          this.lobby = null;
          await this._unsubscribe();
          await this.client.from('lobbies').delete().eq('id', lobby.id);
          throw err;
        }
        await this.refreshRoster(true);
        this._status('Lobby created');
        return lobby;
      } finally {
        this.busy = false;
      }
    },

    joinLobby: async function (code) {
      if (!(await this.init())) throw new Error('Online setup required');
      if (this.busy) throw new Error('Please wait');
      this.busy = true;
      try {
        const clean = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
        if (clean.length < 5) throw new Error('Enter a 5 character code');
        const res = await this.client.from('lobbies').select('*').eq('code', clean).eq('status', 'lobby').maybeSingle();
        if (res.error) throw res.error;
        const lobby = res.data;
        if (!lobby) throw new Error('Lobby not found');
        const count = await this.client.from('lobby_players').select('*', { count: 'exact', head: true }).eq('lobby_id', lobby.id);
        if (count.error) throw count.error;
        if ((count.count || 0) >= (lobby.max_players || 6)) throw new Error('Lobby is full');
        const me = await this.client.from('lobby_players').upsert({
          lobby_id: lobby.id,
          user_id: this.userId,
          name: this.playerName,
          character: U.CHARS[U.Game.selectedIndex] || U.CHARS[0],
          is_host: lobby.host_id === this.userId ? true : false
        }, { onConflict: 'lobby_id,user_id' });
        if (me.error) throw me.error;
        this.lobby = lobby;
        try {
          await this._subscribe(lobby.id);
        } catch (err) {
          this.lobby = null;
          await this._unsubscribe();
          await this.client.from('lobby_players').delete().eq('lobby_id', lobby.id).eq('user_id', this.userId);
          throw err;
        }
        await this.refreshRoster(true);
        this.broadcast('join', {});
        this._status('Joined lobby');
        return lobby;
      } finally {
        this.busy = false;
      }
    },

    _subscribe: async function (lobbyId) {
      if (this.channel) await this._unsubscribe();
      const self = this;
      const ch = this.client.channel('lobby:' + lobbyId, {
        config: { broadcast: { self: false }, presence: { key: this.userId } }
      });
      this.channel = ch;
      ch.on('broadcast', { event: 'msg' }, function (msg) { self._handle(msg.payload); });
      ch.on('presence', { event: 'sync' }, function () {});
      await new Promise(function (resolve, reject) {
        let settled = false;
        const timer = setTimeout(function () {
          if (settled) return;
          settled = true;
          reject(new Error('Realtime connection timed out'));
        }, 10000);
        ch.subscribe(function (status) {
          if (settled) return;
          if (status === 'SUBSCRIBED') {
            settled = true;
            clearTimeout(timer);
            ch.track({ name: self.playerName, character: U.CHARS[U.Game.selectedIndex] || U.CHARS[0] }).catch(function () {});
            resolve();
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            settled = true;
            clearTimeout(timer);
            reject(new Error('Realtime connection failed'));
          }
        });
      });
      this._heartbeat = setInterval(function () { self.heartbeat(); }, 15000);
    },

    _unsubscribe: async function () {
      if (this._heartbeat) { clearInterval(this._heartbeat); this._heartbeat = null; }
      if (this.channel) {
        try { await this.channel.untrack(); } catch (e) {}
        try { await this.channel.unsubscribe(); } catch (e) {}
        try { await this.client.removeChannel(this.channel); } catch (e) {}
        this.channel = null;
      }
    },

    heartbeat: async function () {
      if (!this.ready || !this.lobby || !this.userId) return;
      try {
        await this.client.from('lobby_players').update({ last_seen: new Date().toISOString() }).eq('lobby_id', this.lobby.id).eq('user_id', this.userId);
        if (this.lobby.host_id === this.userId) {
          await this.client.from('lobbies').update({ updated_at: new Date().toISOString() }).eq('id', this.lobby.id);
        }
      } catch (e) {}
    },

    refreshRoster: async function (broadcast) {
      if (!this.lobby) return [];
      const res = await this.client.from('lobby_players')
        .select('lobby_id,user_id,name,character,is_host,joined_at')
        .eq('lobby_id', this.lobby.id)
        .order('joined_at', { ascending: true });
      if (res.error) throw res.error;
      this.roster = res.data || [];
      if (this.lobby.host_id === this.userId) {
        this.client.from('lobbies').update({
          player_count: this.roster.length,
          updated_at: new Date().toISOString()
        }).eq('id', this.lobby.id).then(function () {}).catch(function () {});
      }
      if (this.onRoster) this.onRoster(this.roster);
      if (broadcast && this.lobby.host_id === this.userId) this.broadcast('roster', this.roster);
      return this.roster;
    },

    broadcast: function (type, data, to) {
      if (!this.channel || !this.userId) return Promise.resolve();
      const payload = { type: type, from: this.userId, to: to || null, data: data };
      return this.channel.send({ type: 'broadcast', event: 'msg', payload: payload }).catch(function () {});
    },

    sendSignal: function (to, data) {
      this.broadcast('signal', data, to);
    },

    _handle: function (payload) {
      if (!payload || !payload.type || !payload.from) return;
      if (payload.to && payload.to !== this.userId) return;
      if (payload.type === 'signal') {
        if (U.RTC) U.RTC.handleSignal(payload.from, payload.data);
        return;
      }
      if (payload.type === 'join') {
        if (this.lobby && this.lobby.host_id === this.userId) this.refreshRoster(true).catch(function () {});
        return;
      }
      if (payload.type === 'roster') {
        this.roster = payload.data || [];
        if (this.onRoster) this.onRoster(this.roster);
        return;
      }
      if (payload.type === 'closed') {
        this._handleClosed();
        return;
      }
      if (this.onMessage) this.onMessage(payload.type, payload.data, payload.from);
    },

    startLobby: async function (seed) {
      if (!this.lobby || this.lobby.host_id !== this.userId) throw new Error('Only the host can start');
      if (this.roster.length < 1) throw new Error('No players in lobby');
      const startAt = Date.now() + 3200;
      const upd = await this.client.from('lobbies').update({
        status: 'starting',
        seed: seed,
        started_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }).eq('id', this.lobby.id);
      if (upd.error) throw upd.error;
      this.lobby.status = 'starting';
      this.lobby.seed = seed;
      await this.broadcast('start', { seed: seed, startAt: startAt, roster: this.roster, hostId: this.userId });
      return { seed: seed, startAt: startAt, roster: this.roster, hostId: this.userId };
    },

    leaveLobby: async function () {
      if (!this.lobby) {
        await this._unsubscribe();
        return;
      }
      const lobby = this.lobby;
      const host = lobby.host_id === this.userId;
      try {
        if (host) {
          await this.broadcast('closed', {});
          await this.client.from('lobbies').delete().eq('id', lobby.id);
        } else {
          await this.client.from('lobby_players').delete().eq('lobby_id', lobby.id).eq('user_id', this.userId);
          this.broadcast('leave', {});
        }
      } catch (e) {}
      await this._unsubscribe();
      this.lobby = null;
      this.roster = [];
      if (this.onRoster) this.onRoster([]);
    },

    _handleClosed: function () {
      this._unsubscribe();
      this.lobby = null;
      this.roster = [];
      if (this.onRoster) this.onRoster([]);
      if (this.onClosed) this.onClosed();
    }
  };

})(window.UTT = window.UTT || {});
