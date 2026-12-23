/** Sample data kept in memory. Has the same methods as mongoStore.js. */
export function createMemoryStore(data) {
  const sessions = new Map();
  return {
    findUserByEmail: async (email) => data.users.find((user) => user.email === email) ?? null,
    findUser: async (id) => data.users.find((user) => user.id === id) ?? null,
    listStudents: async () => data.users.filter((user) => user.role === "student"),
    findRecord: async (studentId) => data.records.find((record) => record.studentId === studentId) ?? null,
    listNotices: async () => data.notices,
    listSubmissions: async (studentId) => data.submissions.filter((item) => !studentId || item.studentId === studentId),
    findSubmission: async (id) => data.submissions.find((item) => item.id === id) ?? null,
    saveGrade: async (id, grade) => {
      data.submissions.find((item) => item.id === id).grade = grade;
    },
    saveSession: async (session) => void sessions.set(session.tokenHash, session),
    findSession: async (tokenHash) => sessions.get(tokenHash) ?? null,
    deleteSession: async (tokenHash) => void sessions.delete(tokenHash),
  };
}
