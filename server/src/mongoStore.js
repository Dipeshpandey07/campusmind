import { MongoClient } from "mongodb";

const noId = { projection: { _id: 0 } };

export async function createMongoStore(uri, seed) {
  const client = await new MongoClient(uri).connect();
  const db = client.db("campusmind");
  const [users, records, notices, submissions, sessions] = ["users", "records", "notices", "submissions", "sessions"].map((name) =>
    db.collection(name),
  );

  await Promise.all([
    users.createIndex({ email: 1 }, { unique: true }),
    records.createIndex({ studentId: 1 }, { unique: true }),
    submissions.createIndex({ studentId: 1 }),
    sessions.createIndex({ tokenHash: 1 }, { unique: true }),
    sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ]);

  if ((await users.countDocuments()) === 0) {
    await Promise.all([
      users.insertMany(seed.users),
      records.insertMany(seed.records),
      notices.insertMany(seed.notices),
      submissions.insertMany(seed.submissions),
    ]);
  }

  return {
    findUserByEmail: (email) => users.findOne({ email }, noId),
    findUser: (id) => users.findOne({ id }, noId),
    listStudents: () => users.find({ role: "student" }, noId).toArray(),
    findRecord: (studentId) => records.findOne({ studentId }, noId),
    listNotices: () => notices.find({}, noId).toArray(),
    listSubmissions: (studentId) => submissions.find(studentId ? { studentId } : {}, noId).toArray(),
    findSubmission: (id) => submissions.findOne({ id }, noId),
    saveGrade: (id, grade) => submissions.updateOne({ id }, { $set: { grade } }),
    saveSession: (session) => sessions.insertOne({ ...session }),
    findSession: (tokenHash) => sessions.findOne({ tokenHash }, noId),
    deleteSession: (tokenHash) => sessions.deleteOne({ tokenHash }),
  };
}
