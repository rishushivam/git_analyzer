import { z } from "zod";

const environmentSchema = z.object({
  DATABASE_URL: z.url().refine((value) => value.startsWith("postgresql://") || value.startsWith("postgres://"), {
    message: "DATABASE_URL must use PostgreSQL"
  }),
  APP_ORIGIN: z.url().default("http://127.0.0.1:3000"),
  GITHUB_TOKEN: z.string().trim().optional(),
  REPOFORGE_DATA_DIR: z.string().trim().optional()
});

export type Environment = z.infer<typeof environmentSchema>;

let cachedEnvironment: Environment | undefined;

export function getEnvironment(): Environment {
  if (cachedEnvironment) return cachedEnvironment;
  const parsed = environmentSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid RepoForge environment: ${z.prettifyError(parsed.error)}`);
  }
  cachedEnvironment = parsed.data;
  return cachedEnvironment;
}

export function resetEnvironmentForTests(): void {
  cachedEnvironment = undefined;
}

