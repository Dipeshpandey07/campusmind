import { hashPassword } from "./passwords.js";

/** Fictional sample data. Every account uses the password "demo1234". */
export function sampleData() {
  const user = (id, name, role) => ({ id, name, role, email: `${id}@campus.example`, password: hashPassword("demo1234") });
  return {
    users: [
      user("asha", "Asha Rao", "student"),
      user("vikram", "Vikram Shah", "student"),
      user("meera", "Meera Iyer", "teacher"),
      user("admin", "Campus Office", "admin"),
    ],
    records: [
      { studentId: "asha", semester: 5, attendance: { DBMS: 82, "Operating Systems": 71 }, marks: { DBMS: 78, "Operating Systems": 64 }, feeDue: 0 },
      { studentId: "vikram", semester: 5, attendance: { DBMS: 68, "Operating Systems": 90 }, marks: { DBMS: 55, "Operating Systems": 81 }, feeDue: 12000 },
    ],
    notices: [
      { id: "n1", title: "Exam attendance rule", body: "Students need at least 75% attendance in a subject to sit its final exam." },
      { id: "n2", title: "Fee deadline", body: "Semester fees are due on the 15th. Late payments are handled by the accounts office." },
      { id: "n3", title: "Library hours", body: "The library is open from 9 am to 8 pm, Monday to Saturday." },
    ],
    submissions: [
      {
        id: "s1",
        studentId: "asha",
        subject: "DBMS",
        question: "Explain database normalisation and why it is used.",
        rubric: "4 marks for a correct definition, 4 for explaining 1NF to 3NF, 2 for a benefit.",
        maxMarks: 10,
        answer: "Normalisation organises tables to reduce duplicate data. 1NF has atomic values, 2NF removes partial dependency and 3NF removes transitive dependency. It prevents update errors.",
        grade: null,
      },
      {
        id: "s2",
        studentId: "vikram",
        subject: "DBMS",
        question: "Explain database normalisation and why it is used.",
        rubric: "4 marks for a correct definition, 4 for explaining 1NF to 3NF, 2 for a benefit.",
        maxMarks: 10,
        answer: "Normalisation means splitting tables so data is not repeated.",
        grade: null,
      },
    ],
  };
}
