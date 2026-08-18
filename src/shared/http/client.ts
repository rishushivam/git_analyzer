import { REQUEST_TOKEN_COOKIE, REQUEST_TOKEN_HEADER } from "@/platform/auth/constants";

function cookieValue(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  return document.cookie
    .split("; ")
    .find((entry) => entry.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

export async function mutateJson<T>(url: string, body?: unknown, method = "POST"): Promise<T> {
  const requestToken = cookieValue(REQUEST_TOKEN_COOKIE);
  const requestBody = body === undefined ? {} : { body: JSON.stringify(body) };
  const response = await fetch(url, {
    method,
    headers: {
      "content-type": "application/json",
      ...(requestToken ? { [REQUEST_TOKEN_HEADER]: decodeURIComponent(requestToken) } : {})
    },
    ...requestBody
  });
  const payload = (await response.json()) as { message?: string } & T;
  if (!response.ok) throw new Error(payload.message || "RepoForge could not complete the request.");
  return payload;
}
