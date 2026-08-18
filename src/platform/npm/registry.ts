import { z } from "zod";

const downloadSchema = z.object({ downloads: z.number().int().nonnegative(), package: z.string() });
const registrySchema = z.object({ name: z.string(), "dist-tags": z.record(z.string(), z.string()).optional() });

export async function verifiedMonthlyDownloads(packageName: string): Promise<number | null> {
  const encoded = encodeURIComponent(packageName);
  const registryResponse = await fetch(`https://registry.npmjs.org/${encoded}`, { signal: AbortSignal.timeout(10_000) });
  if (registryResponse.status === 404) return null;
  if (!registryResponse.ok) return null;
  const registry = registrySchema.safeParse(await registryResponse.json().catch(() => null));
  if (!registry.success || registry.data.name !== packageName) return null;

  const downloadResponse = await fetch(`https://api.npmjs.org/downloads/point/last-month/${encoded}`, { signal: AbortSignal.timeout(10_000) });
  if (!downloadResponse.ok) return null;
  const downloads = downloadSchema.safeParse(await downloadResponse.json().catch(() => null));
  return downloads.success && downloads.data.package === packageName ? downloads.data.downloads : null;
}
