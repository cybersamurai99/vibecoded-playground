/**
 * calculator.js — basic four-function calculator (+ − × ÷).
 * Immediate-execution model: each "=" evaluates the pending expression.
 * Divide-by-zero shows "Error" and recovers on the next digit or C.
 */
const CalculatorApp = (() => {
  /** Returns null only for divide-by-zero; Infinity/NaN handled by caller. */
  function compute(a, b, op) {
    switch (op) {
      case '+': return a + b;
      case '-': return a - b;
      case '*': return a * b;
      case '/':
        if (b === 0) return null;
        return a / b;
    }
    return null;
  }

  /** Trim float noise (e.g. 0.1 + 0.2 -> "0.3"). */
  function format(n) {
    return String(parseFloat(n.toPrecision(12)));
  }

  const BUTTONS = [
    { label: 'C', cls: 'clear', action: 'clear' }, // spans 3 columns
    { label: '÷', cls: 'op', op: '/' },
    { label: '7', digit: '7' }, { label: '8', digit: '8' }, { label: '9', digit: '9' },
    { label: '×', cls: 'op', op: '*' },
    { label: '4', digit: '4' }, { label: '5', digit: '5' }, { label: '6', digit: '6' },
    { label: '−', cls: 'op', op: '-' },
    { label: '1', digit: '1' }, { label: '2', digit: '2' }, { label: '3', digit: '3' },
    { label: '+', cls: 'op', op: '+' },
    { label: '0', cls: 'zero', digit: '0' }, // spans 2 columns
    { label: '.', digit: '.' },
    { label: '=', cls: 'equals', action: 'equals' },
  ];

  /** Build the app into a window's content area. Returns an app hook object. */
  function create(contentEl) {
    // State: acc = pending left operand, op = pending operator, cur = number being typed.
    const state = { acc: null, op: null, cur: '0', error: false, fresh: true, awaiting: false };

    const root = document.createElement('div');
    root.className = 'calc';

    const displayEl = document.createElement('div');
    displayEl.className = 'calc-display';
    displayEl.textContent = '0';
    displayEl.setAttribute('aria-label', 'Calculator display');

    const grid = document.createElement('div');
    grid.className = 'calc-grid';
    for (const spec of BUTTONS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'calc-btn' + (spec.cls ? ' ' + spec.cls : '');
      btn.textContent = spec.label;
      if (spec.digit !== undefined) btn.dataset.digit = spec.digit;
      else if (spec.op) btn.dataset.op = spec.op;
      else btn.dataset.action = spec.action;
      grid.appendChild(btn);
    }

    root.append(displayEl, grid);
    contentEl.appendChild(root);

    function render() {
      displayEl.textContent = state.error ? 'Error' : state.cur;
      displayEl.classList.toggle('long', !state.error && state.cur.length > 12);
    }

    function hardReset() {
      state.acc = null;
      state.op = null;
      state.cur = '0';
      state.error = false;
      state.fresh = true;
      state.awaiting = false;
      render();
    }

    function showError() {
      state.error = true;
      state.acc = null;
      state.op = null;
      state.cur = '0';
      state.fresh = false;
      state.awaiting = false;
      render();
    }

    function inputDigit(d) {
      if (state.error) hardReset(); // any digit after Error starts fresh
      if (state.fresh) {
        state.acc = null;
        state.op = null;
        state.cur = '0';
        state.fresh = false;
      } else if (state.awaiting) {
        state.cur = '0'; // start the right-hand operand
        state.awaiting = false;
      }

      if (d === '.') {
        if (!state.cur.includes('.')) state.cur += '.';
      } else {
        state.cur = state.cur === '0' ? d : state.cur + d;
      }
      render();
    }

    function inputOp(op) {
      if (state.error) return; // must clear or type a digit first
      const val = parseFloat(state.cur);
      if (state.op !== null && state.acc !== null) {
        const r = compute(state.acc, val, state.op); // evaluate pending step
        if (r === null || !Number.isFinite(r)) return showError();
        state.acc = r;
      } else {
        state.acc = val;
      }
      state.op = op;
      state.awaiting = true;
      render();
    }

    function equals() {
      if (state.error) return;
      const b = parseFloat(state.cur);
      let r;
      if (state.op !== null && state.acc !== null) {
        r = compute(state.acc, b, state.op);
      } else {
        r = b; // no pending operator: just normalize the display
      }
      if (r === null || !Number.isFinite(r)) return showError();
      state.cur = format(r);
      state.acc = null;
      state.op = null;
      state.fresh = true;
      state.awaiting = false;
      render();
    }

    // One delegated listener for the whole keypad.
    grid.addEventListener('click', (e) => {
      const btn = e.target.closest('.calc-btn');
      if (!btn) return;
      btn.blur(); // keep Enter/Space from re-triggering a focused button
      if (btn.dataset.digit !== undefined) inputDigit(btn.dataset.digit);
      else if (btn.dataset.op) inputOp(btn.dataset.op);
      else if (btn.dataset.action === 'clear') hardReset();
      else if (btn.dataset.action === 'equals') equals();
    });

    return {
      /** Keyboard support — only called while this window is focused. */
      onKey(e) {
        const k = e.key;
        if (/^[0-9]$/.test(k)) { inputDigit(k); return true; }
        if (k === '.') { inputDigit('.'); return true; }
        if (k === '+') { inputOp('+'); return true; }
        if (k === '-') { inputOp('-'); return true; }
        if (k === '*') { inputOp('*'); return true; }
        if (k === '/') { inputOp('/'); return true; } // preventDefault stops Firefox quick-find
        if (k === 'Enter' || k === '=') { equals(); return true; }
        if (k === 'Escape') { hardReset(); return true; }
        return false;
      },
    };
  }

  return { create };
})();
