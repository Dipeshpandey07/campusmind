import { useEffect, useState } from "react";
import { api } from "./api.js";

function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(action) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}

const ErrorText = ({ children }) => children && <p role="alert">{children}</p>;

function Login({ onLogin }) {
  const { busy, error, run } = useAction();
  function submit(event) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    run(async () => onLogin(await api("POST", "/login", { body })));
  }
  return (
    <main className="narrow">
      <h1>CampusMind</h1>
      <p>College records, questions and grading in one place.</p>
      <form onSubmit={submit}>
        <label>Email<input name="email" type="email" defaultValue="asha@campus.example" required /></label>
        <label>Password<input name="password" type="password" required /></label>
        <button disabled={busy}>Sign in</button>
        <ErrorText>{error}</ErrorText>
      </form>
      <p className="note">Demo accounts: asha, meera (teacher) or admin @campus.example, password demo1234.</p>
    </main>
  );
}

function Assistant({ token }) {
  const [turns, setTurns] = useState([]);
  const { busy, error, run } = useAction();
  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const question = new FormData(form).get("question").trim();
    run(async () => {
      const { answer } = await api("POST", "/ask", { token, body: { question } });
      setTurns((all) => [...all, { question, answer }]);
      form.reset();
    });
  }
  return (
    <section>
      <h2>Ask CampusMind</h2>
      {turns.map((turn, index) => (
        <div key={index} className="turn"><strong>{turn.question}</strong><p>{turn.answer}</p></div>
      ))}
      <form onSubmit={submit}>
        <label>Question<input name="question" minLength={3} maxLength={500} placeholder="Can I sit the OS exam?" required /></label>
        <button disabled={busy}>{busy ? "Checking records..." : "Ask"}</button>
      </form>
      <ErrorText>{error}</ErrorText>
    </section>
  );
}

function Records({ records }) {
  return (
    <section>
      <h2>Academic records</h2>
      <div className="scroll">
        <table>
          <thead><tr><th>Student</th><th>Subject</th><th>Attendance</th><th>Marks</th><th>Fee due</th></tr></thead>
          <tbody>
            {records.flatMap((record) =>
              Object.keys(record.marks).map((subject) => (
                <tr key={record.studentId + subject}>
                  <td>{record.name}</td>
                  <td>{subject}</td>
                  <td>{record.attendance[subject]}%</td>
                  <td>{record.marks[subject]}</td>
                  <td>₹{record.feeDue.toLocaleString("en-IN")}</td>
                </tr>
              )),
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Submission({ item, token, canGrade, onSaved }) {
  const [draft, setDraft] = useState({ marks: item.grade?.marks ?? "", feedback: item.grade?.feedback ?? "" });
  const { busy, error, run } = useAction();
  const path = `/submissions/${item.id}`;
  const suggest = () => run(async () => setDraft(await api("POST", `${path}/suggestion`, { token })));
  function save(event) {
    event.preventDefault();
    run(async () => {
      await api("PUT", `${path}/grade`, { token, body: { ...draft, marks: Number(draft.marks) } });
      await onSaved();
    });
  }
  return (
    <article>
      <h3>{item.name}, {item.subject}</h3>
      <p><strong>{item.question}</strong></p>
      <p>{item.answer}</p>
      <p className="note">{item.grade ? `Graded: ${item.grade.marks} of ${item.maxMarks}. ${item.grade.feedback}` : "Not graded yet"}</p>
      {canGrade && (
        <form onSubmit={save}>
          <label>Marks out of {item.maxMarks}
            <input type="number" min="0" max={item.maxMarks} step="0.5" required value={draft.marks} onChange={(event) => setDraft({ ...draft, marks: event.target.value })} />
          </label>
          <label>Feedback
            <textarea rows="3" maxLength={2000} required value={draft.feedback} onChange={(event) => setDraft({ ...draft, feedback: event.target.value })} />
          </label>
          <div className="row">
            <button type="button" className="quiet" disabled={busy} onClick={suggest}>Suggest a grade</button>
            <button disabled={busy}>Approve and save</button>
          </div>
        </form>
      )}
      <ErrorText>{error}</ErrorText>
    </article>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [data, setData] = useState(null);
  const { error, run } = useAction();
  const token = session?.token;
  const load = async () => setData(await api("GET", "/overview", { token }));

  useEffect(() => {
    if (token) run(load);
  }, [token]);

  if (!session) return <Login onLogin={setSession} />;

  function signOut() {
    api("POST", "/logout", { token }).catch(() => {});
    setSession(null);
    setData(null);
  }

  return (
    <main>
      <header>
        <div><h1>CampusMind</h1><p>{session.user.name}, {session.user.role}</p></div>
        <button className="quiet" onClick={signOut}>Sign out</button>
      </header>
      <ErrorText>{error}</ErrorText>
      <Assistant token={token} />
      {data && (
        <>
          <Records records={data.records} />
          <section>
            <h2>Assignments</h2>
            {data.submissions.map((item) => (
              <Submission key={item.id} item={item} token={token} canGrade={session.user.role === "teacher"} onSaved={load} />
            ))}
          </section>
          <section>
            <h2>Notices</h2>
            {data.notices.map((notice) => <p key={notice.id}><strong>{notice.title}.</strong> {notice.body}</p>)}
          </section>
        </>
      )}
    </main>
  );
}
