import test from "node:test";
import assert from "node:assert/strict";
import { ConnectionMachine } from "../src/index.js";

test("walks the full connection lifecycle", () => {
  const machine = new ConnectionMachine();
  assert.equal(machine.state, "disconnected");

  machine.send("connect");
  assert.equal(machine.state, "connecting");
  machine.send("ready");
  assert.equal(machine.state, "connected");
  machine.send("disconnect");
  assert.equal(machine.state, "disconnecting");
  machine.send("done");
  assert.equal(machine.state, "disconnected");
});

test("rejects events that are invalid for the current state", () => {
  const machine = new ConnectionMachine();
  const result = machine.send("ready");
  assert.deepEqual(result, { changed: false, state: "disconnected", previous: "disconnected" });
  assert.equal(machine.can("connect"), true);
  assert.equal(machine.can("ready"), false);
});

test("failures land in error and can be retried or reset", () => {
  const machine = new ConnectionMachine("connecting");
  machine.send("fail");
  assert.equal(machine.state, "error");
  machine.send("connect");
  assert.equal(machine.state, "connecting");
  machine.send("fail");
  machine.send("reset");
  assert.equal(machine.state, "disconnected");
});

test("subscribers see transitions until unsubscribed", () => {
  const machine = new ConnectionMachine();
  const seen = [];
  const unsubscribe = machine.subscribe((state, detail) => seen.push([state, detail.event, detail.previous]));
  machine.send("connect");
  machine.send("ready");
  unsubscribe();
  machine.send("disconnect");
  assert.deepEqual(seen, [
    ["connecting", "connect", "disconnected"],
    ["connected", "ready", "connecting"],
  ]);
});

test("snapshot reports derived flags", () => {
  const machine = new ConnectionMachine();
  assert.deepEqual(machine.snapshot(), { state: "disconnected", isBusy: false, isUp: false });
  machine.send("connect");
  assert.deepEqual(machine.snapshot(), { state: "connecting", isBusy: true, isUp: false });
  machine.send("ready");
  assert.deepEqual(machine.snapshot(), { state: "connected", isBusy: false, isUp: true });
});

test("rejects an unknown initial state", () => {
  assert.throws(() => new ConnectionMachine(/** @type {any} */ ("tunneling")), /unknown state/);
});
