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
      this.setupButton(close, 'name-close-art', 'Danger', 'Close');
      this.setupButton(document.getElementById('name-save'), 'name-save-art', 'Gold', 'SAVE');
      this.setupButton(cancel, 'name-cancel-art', 'Secondary', 'CANCEL');
      return true;
    },
    // Draw the exact canvas buttons used throughout the game while retaining
    // real HTML buttons for keyboard, screen reader and mobile interactions.
    setupButton: function (button, canvasId, variant, label) {
      const canvas = document.getElementById(canvasId);
      if (!button || !canvas || !canvas.getContext) return;
      const self = this;
      let hovered = false, pressed = false;
      function draw() {
        if (!U.UI || !U.Assets) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = false;
        const previous = U.UI.ctx;
        U.UI.ctx = ctx;
        try {
          // Leave room around the sprite so the same subtle menu glow is not clipped.
          const down = U.UI.pixelButton(3, 3, canvas.width - 6, canvas.height - 6, variant, pressed, hovered);
          const text = typeof label === 'function' ? label() : label;
          if (text === 'Close') U.UI.center('UI/Icons/Close', 19, 19 + down, 24, 24);
          else U.UI.text(text, 86, 14 + down, 2, 'center');
        } finally { U.UI.ctx = previous; }
      }
      button.addEventListener('pointerenter', function (event) { if (event.pointerType !== 'touch') { hovered = true; draw(); } });
      button.addEventListener('pointerleave', function () { hovered = false; pressed = false; draw(); });
      button.addEventListener('pointerdown', function () { pressed = true; draw(); });
      button.addEventListener('pointerup', function () { pressed = false; draw(); });
      button.addEventListener('pointercancel', function () { pressed = false; hovered = false; draw(); });
      button.addEventListener('focus', function () { hovered = true; draw(); });
      button.addEventListener('blur', function () { hovered = false; pressed = false; draw(); });
      button.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { pressed = true; draw(); } });
      button.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') { pressed = false; draw(); } });
      if (!self._buttonDraws) self._buttonDraws = [];
      self._buttonDraws.push(draw);
      return draw;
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
      (this._buttonDraws || []).forEach(function (draw) { draw(); });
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
