import { test } from "node:test";
import assert from "node:assert/strict";
import { Basic, C64_DIALECT, S800_DIALECT, type BasicHost } from "./basic.ts";
import { straightQuotes } from "./quotes.ts";
import { shiftedBusKey } from "../components/hw/keyboards.ts";

function host() {
  const lines: string[] = [];
  let cur = "";
  let clears = 0;
  const pokes: [number, number][] = [];
  const h: BasicHost & { text: () => string; clears: () => number; pokes: [number, number][] } = {
    print: (s, nl = true) => { cur += s; if (nl) { lines.push(cur); cur = ""; } },
    clear: () => { lines.length = 0; cur = ""; clears++; },
    poke: (a, v) => { pokes.push([a, v]); },
    chr: (c) => (c === 147 ? "\x0c" : c === 205 ? "╲" : c === 206 ? "╱" : String.fromCharCode(c)),
    text: () => [...lines, cur].join("\n"),
    clears: () => clears,
    pokes,
  };
  return h;
}

function run(b: Basic, cap = 20000) {
  let n = 0;
  while (b.running && !b.waiting && n < cap) { b.step(40); n += 40; }
  return n;
}

test("hello loop prints and can be broken", () => {
  const h = host();
  const b = new Basic(h, C64_DIALECT);
  assert.equal(b.enter('10 PRINT "HELLO"'), "stored");
  assert.equal(b.enter("20 GOTO 10"), "stored");
  assert.equal(b.start(), true);
  assert.equal(b.step(6), true);
  assert.match(h.text(), /HELLO/);
  const helloCount = h.text().split("HELLO").length - 1;
  assert.ok(helloCount >= 1 && helloCount <= 6);
  const line = b.lastLine;
  b.stop();
  assert.equal(b.running, false);
  assert.ok(line === 10 || line === 20);
  h.print(`BREAK IN ${line}`);
  assert.match(h.text(), /BREAK IN (10|20)/);
});

test("time-sliced FOR does not finish a long loop in one step", () => {
  const h = host();
  const b = new Basic(h, C64_DIALECT);
  b.enter("10 FOR I=1 TO 1000");
  b.enter("20 NEXT I");
  b.start();
  assert.equal(b.step(10), true);
  const i = b.vars.get("I");
  assert.equal(typeof i, "number");
  assert.ok((i as number) < 1000);
});

test("FOR/NEXT prints 1 to 3", () => {
  const h = host();
  const b = new Basic(h, C64_DIALECT);
  b.enter("10 FOR I=1 TO 3");
  b.enter("20 PRINT I");
  b.enter("30 NEXT I");
  b.start();
  run(b);
  assert.match(h.text(), / 1 /);
  assert.match(h.text(), / 2 /);
  assert.match(h.text(), / 3 /);
  assert.equal(b.running, false);
});

test("FOR/NEXT STEP -1", () => {
  const h = host();
  const b = new Basic(h, C64_DIALECT);
  b.enter("10 FOR I=3 TO 1 STEP -1");
  b.enter("20 PRINT I;");
  b.enter("30 NEXT");
  b.start();
  run(b);
  assert.match(h.text(), / 3  2  1 /);
});

test("INPUT reads a string and a number", () => {
  const h = host();
  const b = new Basic(h, C64_DIALECT);
  b.enter('10 INPUT "NAME"; A$');
  b.enter("20 PRINT A$");
  b.enter("30 INPUT N");
  b.enter("40 PRINT N * 2");
  b.start();
  assert.equal(b.step(5), false);
  assert.equal(b.waiting, true);
  assert.match(h.text(), /NAME\? $/);
  assert.equal(b.supplyInput("PHIL"), "ok");
  assert.equal(b.step(5), false);
  assert.match(h.text(), /PHIL/);
  assert.equal(b.supplyInput("X"), "redo");
  assert.match(h.text(), /REDO FROM START/);
  assert.equal(b.supplyInput("21"), "ok");
  run(b);
  assert.match(h.text(), / 42 /);
});

test("IF/THEN line number and statement", () => {
  const h = host();
  const b = new Basic(h, C64_DIALECT);
  b.enter("10 A=1");
  b.enter('20 IF A=1 THEN PRINT "YES"');
  b.enter('30 IF A=0 THEN PRINT "NO"');
  b.enter("40 IF A=1 THEN 60");
  b.enter('50 PRINT "SKIP"');
  b.enter('60 IF A<>1 THEN PRINT "BAD"');
  b.enter('70 PRINT "DONE"');
  b.start();
  run(b);
  const t = h.text();
  assert.match(t, /YES/);
  assert.doesNotMatch(t, /NO/);
  assert.doesNotMatch(t, /SKIP/);
  assert.match(t, /DONE/);
});

test("IF false skips the rest of the line", () => {
  const h = host();
  const b = new Basic(h, C64_DIALECT);
  b.enter('10 A=0: IF A=1 THEN PRINT "Y": PRINT "Z"');
  b.enter('20 PRINT "OK"');
  b.start();
  run(b);
  assert.doesNotMatch(h.text(), /Y/);
  assert.doesNotMatch(h.text(), /Z/);
  assert.match(h.text(), /OK/);
});

test("string functions", () => {
  const h = host();
  const b = new Basic(h, C64_DIALECT);
  b.execDirect('PRINT LEFT$("HELLO",2)');
  b.execDirect('PRINT RIGHT$("HELLO",2)');
  b.execDirect('PRINT MID$("HELLO",2,3)');
  b.execDirect('PRINT LEN("AB")');
  b.execDirect('PRINT CHR$(65)');
  b.execDirect('PRINT STR$(12)');
  b.execDirect('PRINT VAL("  -3.5X")');
  b.execDirect('PRINT ASC("A")');
  const t = h.text();
  assert.match(t, /HE/);
  assert.match(t, /LO/);
  assert.match(t, /ELL/);
  assert.match(t, / 2 /);
  assert.match(t, /A/);
  assert.match(t, / 12/);
  assert.match(t, /-3\.5/);
  assert.match(t, / 65 /);
});

test("syntax error names the line", () => {
  const h = host();
  const b = new Basic(h, C64_DIALECT);
  b.enter("10 PRUNT 1");
  b.start();
  b.step(4);
  assert.match(h.text(), /\?SYNTAX {2}ERROR IN 10/);
  assert.equal(b.running, false);
});

test("undefined statement and out of data", () => {
  const h = host();
  const b = new Basic(h, C64_DIALECT);
  b.enter("10 GOTO 99");
  b.start();
  b.step(4);
  assert.match(h.text(), /\?UNDEF'D STATEMENT {2}ERROR IN 10/);

  const h2 = host();
  const b2 = new Basic(h2, C64_DIALECT);
  b2.enter("10 READ A");
  b2.start();
  b2.step(4);
  assert.match(h2.text(), /\?OUT OF DATA {2}ERROR IN 10/);
});

test("DATA/READ/RESTORE, colon lines, CLR, LIST range, delete", () => {
  const h = host();
  const b = new Basic(h, C64_DIALECT);
  b.enter("30 DATA 2");
  b.enter('10 DATA 1,"HI"');
  b.enter("20 READ A,B$: PRINT A;B$");
  b.enter("40 RESTORE: READ C: PRINT C");
  assert.equal(b.enter("30"), "stored");
  b.enter("15 REM ignore: PRINT \"NO\"");
  b.start();
  run(b);
  assert.match(h.text(), / 1 HI/);
  assert.match(h.text(), / 1 /);
  assert.doesNotMatch(h.text(), /NO/);
  b.execDirect("A=5");
  b.execDirect("CLR");
  assert.equal(b.vars.get("A") ?? 0, 0);
  h.print("---");
  b.list("10-20");
  assert.match(h.text(), /10 DATA/);
  assert.match(h.text(), /20 READ/);
  assert.doesNotMatch(h.text().split("---")[1] ?? "", /40 RESTORE/);
});

test("direct mode, assignment, POKE, CHR$ clear, curly quotes", () => {
  const h = host();
  const b = new Basic(h, C64_DIALECT);
  b.execDirect('LET A$="HI": PRINT A$');
  b.execDirect("POKE 53280,1");
  assert.deepEqual(h.pokes, [[53280, 1]]);
  b.execDirect("PRINT CHR$(147)");
  assert.equal(h.clears(), 1);
  b.execDirect("PRINT \u201CHELLO\u201D");
  assert.match(h.text(), /HELLO/);
});

test("operators and math functions", () => {
  const h = host();
  const b = new Basic(h, C64_DIALECT);
  b.execDirect("PRINT 2+3*4");
  b.execDirect("PRINT 2^3");
  b.execDirect("PRINT SQR(9)");
  b.execDirect("PRINT INT(3.9)");
  b.execDirect("PRINT ABS(-4)");
  b.execDirect("PRINT (1=1) AND (2=2)");
  b.execDirect("PRINT NOT 0");
  const t = h.text();
  assert.match(t, / 14 /);
  assert.match(t, / 8 /);
  assert.match(t, / 3 /);
  assert.match(t, / 4 /);
  assert.match(t, /-1 /);
});

test("lines stay sorted and a bare number deletes", () => {
  const h = host();
  const b = new Basic(h, C64_DIALECT);
  b.enter('30 PRINT "C"');
  b.enter('10 PRINT "A"');
  b.enter('20 PRINT "B"');
  b.enter("20");
  b.list();
  const t = h.text();
  const i10 = t.indexOf("10 ");
  const i30 = t.indexOf("30 ");
  assert.ok(i10 >= 0 && i30 > i10);
  assert.doesNotMatch(t, /^20 /m);
});

test("GOSUB/RETURN and the S800 dialect still run", () => {
  const h = host();
  const b = new Basic(h, C64_DIALECT);
  b.enter("10 GOSUB 100");
  b.enter('20 PRINT "BACK"');
  b.enter("30 END");
  b.enter('100 PRINT "SUB"');
  b.enter("110 RETURN");
  b.start();
  run(b);
  const sub = h.text().indexOf("SUB");
  const back = h.text().indexOf("BACK");
  assert.ok(sub >= 0 && back > sub);

  const h2 = host();
  const b2 = new Basic(h2, S800_DIALECT);
  b2.execDirect('PRINT "HELLO"');
  b2.enter("10 FOR I=1 TO 2: PRINT I: NEXT I");
  b2.enter("20 NOPE");
  b2.start();
  run(b2);
  assert.match(h2.text(), /HELLO/);
  assert.match(h2.text(), /1/);
  assert.match(h2.text(), /ERROR- {2}17 AT LINE 20/);
});

test("Shift+2 is a quote on the C64 keyboard and Shift+' on the PC", () => {
  assert.equal(shiftedBusKey("c64", "2", true, true), '"');
  assert.equal(shiftedBusKey("c64", "2", false, true), "2");
  assert.equal(shiftedBusKey("c64", "a", false, true), "A");
  assert.equal(shiftedBusKey("c64", "\"", false, true), '"');
  assert.equal(shiftedBusKey("c64", "ArrowDown", true, true), "ArrowUp");
  assert.equal(shiftedBusKey("c64", "ArrowRight", true, true), "ArrowLeft");
  assert.equal(shiftedBusKey("modelm", "'", true, false), '"');
  assert.equal(shiftedBusKey("modelm", "2", false, false), "2");
  assert.equal(shiftedBusKey("s800", "2", true, true), '"');
  assert.equal(straightQuotes("\u201C\u201D\u2018\u2019"), "\"\"''");
});
