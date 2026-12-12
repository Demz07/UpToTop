(function (U) {
  'use strict';

  U.TextInput = {
    el: null, dialog: null, active: false, onDone: null, onCancel: null,
    _charset: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ',
    init: function () {
      if (this.el) return true;
      if (typeof document === 'undefined') return false;
      this.el = document.getElementById('text-input');
      this.dialog = document.getElementById('name-dialog');
      const form = document.getElementById('name-form');
      const cancel = document.getElementById('name-cancel');
      const close = document.getElementById('name-close');
      if (!this.el || !this.dialog || !form || !cancel || !close) { this.el = null; return false; }
      const self = this;
      this.el.addEventListener('input', function () {
        const value = self.el.value.toUpperCase();
        let out = '';
        for (let i = 0; i < value.length; i++) {
          if (self._charset.indexOf(value.charAt(i)) !== -1) out += value.charAt(i);
        }
        self.el.value = out.slice(0, self.el.maxLength || 16);
      });
      form.addEventListener('submit', function (e) { e.preventDefault(); e.stopPropagation(); self.finish(); });
      form.addEventListener('keydown', function (e) {
        e.stopPropagation();
        if (e.key === 'Escape') { e.preventDefault(); self.cancel(); }
      });
      cancel.addEventListener('click', function () { self.cancel(); });
      close.addEventListener('click', function () { self.cancel(); });
      return true;
    },
    open: function (opts) {
      opts = opts || {};
      if (!this.init()) return false;
      this._charset = opts.charset || 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ';
      this.onDone = opts.onDone || null; this.onCancel = opts.onCancel || null;
      this.el.maxLength = opts.maxLength || 16;
      this.el.placeholder = opts.placeholder || '';
      this.el.value = String(opts.value || '').toUpperCase().slice(0, this.el.maxLength);
      this.dialog.hidden = false; this.active = true;
      // Focus synchronously in the tap/click gesture for mobile keyboards.
      this.el.focus();
      try { this.el.setSelectionRange(this.el.value.length, this.el.value.length); } catch (e) {}
      return true;
    },
    value: function () { return this.el ? this.el.value.trim() : ''; },
    finish: function () {
      if (!this.active) return;
      const value = this.value(), fn = this.onDone;
      this.close(); if (fn) fn(value);
    },
    cancel: function () {
      if (!this.active) return;
      const fn = this.onCancel;
      this.close(); if (fn) fn();
    },
    close: function () {
      this.active = false; this.onDone = null; this.onCancel = null;
      if (this.dialog) this.dialog.hidden = true;
      if (this.el) this.el.blur();
    }
  };
})(window.UTT = window.UTT || {});
