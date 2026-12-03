export function adminGoogleMapConfig(options: {
  backend: string;
  cookie?: string;
  fetcher?: typeof fetch;
}): Promise<{
  status: number;
  body: { browserKey?: string; mapId?: string; error?: string };
}>;
