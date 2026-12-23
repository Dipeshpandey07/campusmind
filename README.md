<img src="docs/banner.svg" width="100%" alt="CampusMind. College AI that keeps records private.">

# CampusMind

**[Try the live demo](https://dipesh-campusmind.onrender.com/)** (the first load can take about a minute)

A small college ERP with an AI assistant. Students ask about their own records, and teachers get grading suggestions that they approve or change.

## Features

- **Roles:** students see only their own data, teachers grade, and admins view records.
- **Grounded answers:** the server looks up the relevant records and notices first, then asks Gemini to answer only from those.
- **Private by design:** a student's question never loads another student's record, whatever they type.
- **Grading help:** the model suggests marks and feedback from a rubric. Nothing is saved until a teacher approves it.

**Stack:** React, Vite, Node.js, Express, MongoDB, Gemini API, Zod

## Run it

Requires Node.js 22.9 or later.

```bash
cd server
npm install
cp .env.example .env     # add your GEMINI_API_KEY
npm run dev
```

In a second terminal:

```bash
cd client
npm install
npm run dev
```

Open the address Vite prints. Without `MONGODB_URI`, the server uses fictional sample data in memory. Demo accounts are `asha`, `vikram`, `meera` (teacher) and `admin`, all `@campus.example` with the password `demo1234`.

Run the tests with `npm test` inside `server`.

## Deploy

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/Dipeshpandey07/campusmind)

The Docker image holds the website and the API, so it runs as one service. Render asks for your Gemini API key. Free services sleep when idle, so the first visit can take about a minute.

## Limits

- The demo accounts are public and hold fictional data. Remove them before using real records.
- Without MongoDB, saved grades reset when the server restarts.
- All visitors share a limit of 10 AI requests a minute and 200 a day.
- Record fields the assistant needs, including names and marks, are sent to the Gemini API.
