(function (U) {
  'use strict';

  U.TextInput = {
    el: null,
    active: false,
    onDone: null,
    onCancel: null,
    _charset: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ',

    init: function () {
      if (this.el) return !!this.el;
      if (typeof document === 'undefined') return false;
      this.el = document.getElementById('text-input');
      if (!this.el) return false;
      const self = this;
      this.el.addEventListener('input', function () {
        let v = self.el.value.toUpperCase();
        const out = [];
        for (let i = 0; i < v.length; i++) {
          if (self._charset.indexOf(v.charAt(i)) !== -1) out.push(v.charAt(i));
        }
        v = out.join('').slice(0, self.el.maxLength || 16);
        if (self.el.value !== v) self.el.value = v;
      });
      this.el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          self.finish();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          self.cancel();
        }
      });
      return true;
    },

    open: function (opts) {
      opts = opts || {};
      if (!this.init()) return false;
      this._charset = opts.charset || 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ';
      this.onDone = opts.onDone || null;
      this.onCancel = opts.onCancel || null;
      this.el.maxLength = opts.maxLength || 16;
      this.el.placeholder = opts.placeholder || '';
      this.el.value = String(opts.value || '').toUpperCase().slice(0, this.el.maxLength);
      this.el.classList.add('active');
      this.active = true;
      const self = this;
      setTimeout(function () {
        if (!self.active || !self.el) return;
        self.el.focus();
        self.el.setSelectionRange(self.el.value.length, self.el.value.length);
      }, 0);
      return true;
    },

    value: function () {
      return this.el ? this.el.value.trim() : '';
    },

    finish: function () {
      if (!this.active) return;
      const v = this.value();
      const fn = this.onDone;
      this.close();
      if (fn) fn(v);
    },

    cancel: function () {
      if (!this.active) return;
      const fn = this.onCancel;
      this.close();
      if (fn) fn();
    },

    close: function () {
      this.active = false;
      this.onDone = null;
      this.onCancel = null;
      if (!this.el) return;
      this.el.classList.remove('active');
      this.el.blur();
    }
  };

})(window.UTT = window.UTT || {});
