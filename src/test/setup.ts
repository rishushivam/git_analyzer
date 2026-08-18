import "@testing-library/jest-dom/vitest";

process.env.DATABASE_URL ||= "postgresql://repoforge:repoforge_local@127.0.0.1:54329/repoforge?schema=public";
process.env.APP_ORIGIN ||= "http://127.0.0.1:3000";
