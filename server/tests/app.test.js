import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { createApp } from "../src/app.js";
import { createLimiter } from "../src/limits.js";
import { createMemoryStore } from "../src/memoryStore.js";
import { sampleData } from "../src/seed.js";

let server;
let base;
let sent;
let suggestion;

const llm = {
  answer: async (messages) => {
    sent = messages;
    return "Sample answer";
  },
  suggestGrade: async () => suggestion,
};

before(async () => {
  server = createApp({ store: createMemoryStore(sampleData()), llm }).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://localhost:${server.address().port}`;
});
after(() => server.close());
beforeEach(() => {
  suggestion = { marks: 8, feedback: "Clear definition." };
});

async function call(method, path, { token, body } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, data: await response.json() };
}

const signIn = async (id) =>
  (await call("POST", "/api/login", { body: { email: `${id}@campus.example`, password: "demo1234" } })).data.token;

test("rejects a wrong password", async () => {
  const { status } = await call("POST", "/api/login", { body: { email: "asha@campus.example", password: "nope" } });
  assert.equal(status, 401);
});

test("login never returns the password hash", async () => {
  const { data } = await call("POST", "/api/login", { body: { email: "asha@campus.example", password: "demo1234" } });
  assert.deepEqual(data.user, { id: "asha", name: "Asha Rao", role: "student" });
});

test("requires sign-in, and logout ends the session", async () => {
  assert.equal((await call("GET", "/api/overview")).status, 401);
  const token = await signIn("asha");
  assert.equal((await call("GET", "/api/overview", { token })).status, 200);
  await call("POST", "/api/logout", { token });
  assert.equal((await call("GET", "/api/overview", { token })).status, 401);
});

test("students see only their own records and submissions", async () => {
  const { data } = await call("GET", "/api/overview", { token: await signIn("asha") });
  assert.deepEqual(data.records.map((item) => item.studentId), ["asha"]);
  assert.deepEqual(data.submissions.map((item) => item.studentId), ["asha"]);
});

test("a student cannot pull another student's record through the assistant", async () => {
  await call("POST", "/api/ask", { token: await signIn("asha"), body: { question: "What are Vikram Shah's marks?" } });
  const { records } = JSON.parse(sent.prompt);
  assert.deepEqual(records.map((item) => item.name), ["Asha Rao"]);
});

test("staff questions load only the students they name", async () => {
  await call("POST", "/api/ask", { token: await signIn("meera"), body: { question: "How is Vikram's attendance?" } });
  assert.deepEqual(JSON.parse(sent.prompt).records.map((item) => item.name), ["Vikram Shah"]);
});

test("only teachers can grade", async () => {
  const body = { marks: 10, feedback: "Great" };
  for (const id of ["asha", "admin"]) {
    assert.equal((await call("PUT", "/api/submissions/s1/grade", { token: await signIn(id), body })).status, 403);
  }
});

test("a suggestion is not saved until the teacher approves it", async () => {
  const token = await signIn("meera");
  const gradeOf = async () => (await call("GET", "/api/overview", { token })).data.submissions[0].grade;
  const { data } = await call("POST", "/api/submissions/s1/suggestion", { token });
  assert.equal(data.marks, 8);
  assert.equal(await gradeOf(), null);
  await call("PUT", "/api/submissions/s1/grade", { token, body: { marks: 7, feedback: "Good" } });
  assert.deepEqual(await gradeOf(), { marks: 7, feedback: "Good", gradedBy: "meera" });
});

test("marks above the maximum are refused from the model and the teacher", async () => {
  const token = await signIn("meera");
  suggestion = { marks: 50, feedback: "Too high" };
  assert.equal((await call("POST", "/api/submissions/s1/suggestion", { token })).status, 502);
  assert.equal((await call("PUT", "/api/submissions/s1/grade", { token, body: suggestion })).status, 400);
});

test("the limiter resets after a minute but keeps the daily cap", () => {
  let time = 0;
  const allow = createLimiter({ perMinute: 2, perDay: 3 }, () => time);
  assert.deepEqual([allow(), allow(), allow()], [true, true, false]);
  time = 61_000;
  assert.deepEqual([allow(), allow()], [true, false]);
});
