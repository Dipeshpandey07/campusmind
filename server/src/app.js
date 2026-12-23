import { createHash, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import express from "express";
import { z } from "zod";
import { lookUpContext } from "./context.js";
import { createLimiter } from "./limits.js";
import { checkPassword } from "./passwords.js";
import { gradingPrompt, questionPrompt } from "./prompts.js";

const CLIENT_DIR = fileURLToPath(new URL("../../client/dist", import.meta.url));
const SESSION_MS = 8 * 60 * 60 * 1000;

const LoginBody = z.object({ email: z.string().trim().toLowerCase().max(200), password: z.string().min(1).max(200) });
const AskBody = z.object({ question: z.string().trim().min(3).max(500) });
const gradeBody = (maxMarks) => z.object({ marks: z.number().min(0).max(maxMarks), feedback: z.string().trim().min(1).max(2000) });

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const hashToken = (token) => createHash("sha256").update(token).digest("hex");
const publicUser = ({ id, name, role }) => ({ id, name, role });

function parse(schema, body) {
  const result = schema.safeParse(body);
  if (!result.success) throw new HttpError(400, "Check the values you entered and try again.");
  return result.data;
}

export function createApp({ store, llm }) {
  const app = express();
  const allowModelCall = createLimiter({ perMinute: 10, perDay: 200 });
  const allowLogin = createLimiter({ perMinute: 30, perDay: 2000 });
  app.use(express.json({ limit: "50kb" }));

  async function signedIn(req, _res, next) {
    const token = req.get("authorization")?.replace(/^Bearer /, "");
    const session = token && (await store.findSession(hashToken(token)));
    const user = session && session.expiresAt > new Date() && (await store.findUser(session.userId));
    if (!user) throw new HttpError(401, "Please sign in.");
    req.user = user;
    req.tokenHash = session.tokenHash;
    next();
  }

  const allow = (...roles) => (req, _res, next) => {
    if (!roles.includes(req.user.role)) throw new HttpError(403, "You do not have access to this.");
    next();
  };

  async function askModel(action) {
    if (!llm) throw new HttpError(503, "The assistant is off. Add GEMINI_API_KEY to turn it on.");
    if (!allowModelCall()) throw new HttpError(429, "The demo is busy. Wait a minute and try again.");
    try {
      return await action();
    } catch (error) {
      console.error("Model request failed:", error);
      throw new HttpError(502, "The assistant is unavailable. Try again shortly.");
    }
  }

  async function findSubmission(id) {
    const submission = await store.findSubmission(id);
    if (!submission) throw new HttpError(404, "Submission not found.");
    return submission;
  }

  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

  app.post("/api/login", async (req, res) => {
    if (!allowLogin()) throw new HttpError(429, "Too many sign-ins. Wait a minute and try again.");
    const { email, password } = parse(LoginBody, req.body);
    const user = await store.findUserByEmail(email);
    if (!user || !checkPassword(password, user.password)) throw new HttpError(401, "Wrong email or password.");
    const token = randomBytes(32).toString("hex");
    await store.saveSession({ tokenHash: hashToken(token), userId: user.id, expiresAt: new Date(Date.now() + SESSION_MS) });
    res.json({ token, user: publicUser(user) });
  });

  app.post("/api/logout", signedIn, async (req, res) => {
    await store.deleteSession(req.tokenHash);
    res.json({ ok: true });
  });

  app.get("/api/overview", signedIn, async (req, res) => {
    const isStudent = req.user.role === "student";
    const students = isStudent ? [req.user] : await store.listStudents();
    const names = Object.fromEntries(students.map(({ id, name }) => [id, name]));
    const records = await Promise.all(students.map(({ id }) => store.findRecord(id)));
    const submissions = await store.listSubmissions(isStudent ? req.user.id : undefined);
    res.json({
      notices: await store.listNotices(),
      records: records.filter(Boolean).map((record) => ({ ...record, name: names[record.studentId] })),
      submissions: submissions.map((item) => ({ ...item, name: names[item.studentId] })),
    });
  });

  app.post("/api/ask", signedIn, async (req, res) => {
    const { question } = parse(AskBody, req.body);
    const context = await lookUpContext(store, req.user, question);
    res.json({ answer: await askModel(() => llm.answer(questionPrompt(req.user, question, context))) });
  });

  app.post("/api/submissions/:id/suggestion", signedIn, allow("teacher"), async (req, res) => {
    const submission = await findSubmission(req.params.id);
    // A mark outside the allowed range is treated as a failed response.
    res.json(await askModel(async () => gradeBody(submission.maxMarks).parse(await llm.suggestGrade(gradingPrompt(submission)))));
  });

  app.put("/api/submissions/:id/grade", signedIn, allow("teacher"), async (req, res) => {
    const submission = await findSubmission(req.params.id);
    const grade = { ...parse(gradeBody(submission.maxMarks), req.body), gradedBy: req.user.id };
    await store.saveGrade(submission.id, grade);
    res.json(grade);
  });

  // In the Docker image, the built website is served from the same address as the API.
  if (existsSync(CLIENT_DIR)) app.use(express.static(CLIENT_DIR));

  app.use((_req, _res, next) => next(new HttpError(404, "Not found.")));

  app.use((error, _req, res, _next) => {
    const known = error instanceof HttpError || (error.status >= 400 && error.status < 500);
    if (!known) console.error(error);
    res.status(known ? error.status : 500).json({ error: error instanceof HttpError ? error.message : known ? "Invalid request." : "Something went wrong." });
  });

  return app;
}
