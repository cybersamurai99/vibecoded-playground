"use strict";

/**
 * Calculator app.
 *
 *  - four-function: + − × ÷, digits 0–9, decimal point, equals, clear (C)
 *  - the expression is kept as a string (e.g. "12+3.5×2"); equals evaluates
 *    it with × ÷ taking precedence over + −, left-to-right within each level
 *  - divide-by-zero (or any non-finite result) shows "Error" and recovers
 *    on the next key press — the app never crashes
 *  - when this window is focused, the keyboard works: digits, . + - * / ,
 *    Enter/= (equals), Escape or c (clear), Backspace (delete last char)
 */
const CalculatorApp = (() => {
  const OPS = {
    "+": (a, b) => a + b,
    "-": (a, b) => a - b,
    "×": (a, b) => a * b,
    "÷": (a, b) => a / b
  };
  const OP_CHARS = ["+", "-", "×", "÷"];
  const MAX_EXPR_LEN = 24;

  function mount(win) {
    let expr = "";            // expression being built, e.g. "12+3.5×2"
    let error = false;        // true after a failed evaluation
    let justEvaluated = false; // next digit starts a fresh number

    const display = document.createElement("div");
    display.className = "calc-display";
    display.setAttribute("role", "status");
    display.setAttribute("aria-label", "Calculator display");

    const grid = document.createElement("div");
    grid.className = "calc-grid";

    win.contentEl.append(display, grid);

    /* ---------- state helpers ---------- */

    function render() {
      display.textContent = error ? "Error" : expr || "0";
      display.classList.toggle("error", error);
    }

    function clear() {
      expr = "";
      error = false;
      justEvaluated = false;
      render();
    }

    /** Portion of the expression after the last operator. */
    function currentSegment() {
      let idx = -1;
      for (const op of OP_CHARS) idx = Math.max(idx, expr.lastIndexOf(op));
      return expr.slice(idx + 1);
    }

    /** Start fresh before accepting new digit/decimal input. */
    function prepareForInput() {
      if (error) clear();
      else if (justEvaluated) {
        expr = "";
        justEvaluated = false;
      }
    }

    /* ---------- input actions ---------- */

    function inputDigit(digit) {
      prepareForInput();
      if (expr.length >= MAX_EXPR_LEN) return;
      expr += digit;
      render();
    }

    function inputDecimal() {
      prepareForInput();
      const segment = currentSegment();
      if (segment.includes(".")) return; // one dot per number
      expr += segment === "" ? "0." : ".";
      render();
    }

    function inputOperator(op) {
      if (error) clear();
      justEvaluated = false;
      if (expr === "") return; // no leading operator
      let last = expr[expr.length - 1];
      if (last === ".") {
        expr = expr.slice(0, -1); // "5." + "+" becomes "5+", not "5.+"
        last = expr[expr.length - 1];
      }
      if (last !== undefined && OP_CHARS.includes(last)) {
        expr = expr.slice(0, -1) + op; // replace a trailing operator
      } else {
        expr += op;
      }
      render();
    }

    function backspace() {
      if (error) {
        clear();
        return;
      }
      justEvaluated = false;
      expr = expr.slice(0, -1);
      render();
    }

    function equals() {
      if (error) {
        clear();
        return;
      }
      if (expr === "") return;
      const result = evaluate(expr);
      // ÷ by zero yields Infinity/NaN here; any non-finite result is an error.
      if (!Number.isFinite(result)) {
        error = true;
      } else {
        expr = formatNumber(result);
        justEvaluated = true;
      }
      render();
    }

    /* ---------- expression evaluation ---------- */

    /**
     * Split an expression into alternating number/operator tokens.
     * Returns null when the expression is malformed (e.g. "5+", "1 2",
     * trailing or doubled operators).
     */
    function tokenize(expression) {
      const normalized = expression.endsWith(".")
        ? expression.slice(0, -1) // tolerate "5." meaning 5
        : expression;
      const parts = normalized.match(/\d+(?:\.\d+)?|\.\d+|[+\-×÷]/g);
      if (!parts || parts.join("") !== normalized) return null;
      if (!/^[0-9.]/.test(normalized) || !/[0-9]$/.test(normalized)) return null;

      const isOp = (t) => OP_CHARS.includes(t);
      for (let i = 0; i < parts.length; i++) {
        if (i % 2 === 0 && isOp(parts[i])) return null; // numbers go even
        if (i % 2 === 1 && !isOp(parts[i])) return null; // operators go odd
      }
      return parts;
    }

    /** Evaluate a tokenized expression; NaN for malformed input. */
    function evaluate(expression) {
      const tokens = tokenize(expression);
      if (!tokens) return NaN;

      const numbers = [];
      const ops = [];
      tokens.forEach((t, i) => {
        if (i % 2 === 0) numbers.push(Number(t));
        else ops.push(t); // keep operators as strings
      });

      // Pass 1: resolve × and ÷ left-to-right.
      const reducedNums = [numbers[0]];
      const reducedOps = [];
      for (let i = 0; i < ops.length; i++) {
        if (ops[i] === "×" || ops[i] === "÷") {
          const result = OPS[ops[i]](reducedNums[reducedNums.length - 1], numbers[i + 1]);
          reducedNums[reducedNums.length - 1] = result;
        } else {
          reducedOps.push(ops[i]);
          reducedNums.push(numbers[i + 1]);
        }
      }

      // Pass 2: resolve + and − left-to-right.
      let result = reducedNums[0];
      for (let i = 0; i < reducedOps.length; i++) {
        result = OPS[reducedOps[i]](result, reducedNums[i + 1]);
      }
      return result;
    }

    /** Trim floating-point noise: 0.1+0.2 → "0.3" instead of 0.3000…04. */
    function formatNumber(n) {
      if (Number.isInteger(n)) return String(n);
      return String(Number(n.toPrecision(12)));
    }

    /* ---------- buttons ---------- */

    function makeKey(label, cls, onClick) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "calc-key " + cls;
      btn.textContent = label;
      btn.addEventListener("click", onClick);
      return btn;
    }

    // Layout (4 columns × 5 rows, "=" spans rows 3–4, "0" spans 2 columns):
    //   C  ÷  ×  −
    //   7  8  9  +
    //   4  5  6  =
    //   1  2  3  =
    //   0  0  .  (0 spans cols 1–2)
    grid.append(
      makeKey("C", "clear ck-c", clear),
      makeKey("÷", "op ck-div", () => inputOperator("÷")),
      makeKey("×", "op ck-mul", () => inputOperator("×")),
      makeKey("−", "op ck-sub", () => inputOperator("-")),
      makeKey("7", "ck-7", () => inputDigit("7")),
      makeKey("8", "ck-8", () => inputDigit("8")),
      makeKey("9", "ck-9", () => inputDigit("9")),
      makeKey("+", "op ck-add", () => inputOperator("+")),
      makeKey("4", "ck-4", () => inputDigit("4")),
      makeKey("5", "ck-5", () => inputDigit("5")),
      makeKey("6", "ck-6", () => inputDigit("6")),
      makeKey("=", "equals ck-equals", equals),
      makeKey("1", "ck-1", () => inputDigit("1")),
      makeKey("2", "ck-2", () => inputDigit("2")),
      makeKey("3", "ck-3", () => inputDigit("3")),
      makeKey("0", "ck-0", () => inputDigit("0")),
      makeKey(".", "ck-decimal", inputDecimal)
    );

    /* ---------- keyboard (only while this window is focused) ---------- */

    win.keyHandler = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      const k = e.key;
      if (k >= "0" && k <= "9") {
        inputDigit(k);
        return true;
      }
      if (k === ".") {
        inputDecimal();
        return true;
      }
      if (k === "+" || k === "-") {
        inputOperator(k);
        return true;
      }
      if (k === "*") {
        inputOperator("×");
        return true;
      }
      if (k === "/") {
        inputOperator("÷");
        return true;
      }
      if (k === "Enter" || k === "=") {
        equals();
        return true;
      }
      if (k === "Escape" || k === "c" || k === "C") {
        clear();
        return true;
      }
      if (k === "Backspace") {
        backspace();
        return true;
      }
      return false;
    };

    render();
  }

  return { mount };
})();
