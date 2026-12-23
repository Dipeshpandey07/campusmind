const MAX_STUDENTS = 5;

/**
 * Collects the facts the assistant may use. A student only ever gets their own
 * record; staff get the records of students they name in the question.
 */
export async function lookUpContext(store, user, question) {
  const notices = await store.listNotices();
  let students = [user];
  if (user.role !== "student") {
    const words = new Set(question.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
    const named = ({ name }) => name.toLowerCase().split(" ").some((part) => words.has(part));
    students = (await store.listStudents()).filter(named).slice(0, MAX_STUDENTS);
  }
  const records = await Promise.all(
    students.map(async ({ id, name }) => {
      const record = await store.findRecord(id);
      return record && { name, ...record };
    }),
  );
  return { notices: notices.map(({ title, body }) => ({ title, body })), records: records.filter(Boolean) };
}
