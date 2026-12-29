export const APP_VERSION = "0.1.1";
export const GITHUB_REPO = "Stevaz014/Donizetti-Studio";

export interface UpdateCheckResult {
  status: "available" | "up-to-date" | "no-releases" | "error";
  currentVersion: string;
  latestVersion?: string;
  releaseUrl?: string;
  dmgUrl?: string;
  notes?: string;
  message: string;
}

function normalizeVersion(v: string): number[] {
  return v
    .trim()
    .replace(/^v/i, "")
    .split("-")[0]
    .split(".")
    .map((n) => parseInt(n, 10) || 0);
}

export function isNewerVersion(latest: string, current: string): boolean {
  const a = normalizeVersion(latest);
  const b = normalizeVersion(current);
  const len = Math.max(a.length, b.length);

  for (let i = 0; i < len; i++) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    if (va > vb) return true;
    if (va < vb) return false;
  }
  return false;
}

export async function checkForUpdates(): Promise<UpdateCheckResult> {
  try {
    const response = await fetch(
      `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`,
      {
        headers: {
          Accept: "application/vnd.github+json",
        },
      },
    );

    if (response.status === 404) {
      return {
        status: "no-releases",
        currentVersion: APP_VERSION,
        message: `Nessuna release ancora pubblicata su ${GITHUB_REPO}. Sei alla v${APP_VERSION}.`,
      };
    }

    if (!response.ok) {
      return {
        status: "error",
        currentVersion: APP_VERSION,
        message: `Impossibile contattare GitHub (HTTP ${response.status}).`,
      };
    }

    const data = (await response.json()) as {
      tag_name?: string;
      html_url?: string;
      body?: string;
      assets?: Array<{ name?: string; browser_download_url?: string }>;
    };

    const latestTag = data.tag_name ?? "";
    if (!latestTag) {
      return {
        status: "no-releases",
        currentVersion: APP_VERSION,
        message: "Nessun tag di versione trovato nella release.",
      };
    }

    const dmgAsset = data.assets?.find((a) =>
      a.name?.toLowerCase().endsWith(".dmg"),
    );

    if (isNewerVersion(latestTag, APP_VERSION)) {
      return {
        status: "available",
        currentVersion: APP_VERSION,
        latestVersion: latestTag,
        releaseUrl: data.html_url,
        dmgUrl: dmgAsset?.browser_download_url,
        notes: data.body,
        message: `Nuova versione disponibile: ${latestTag} (attuale: v${APP_VERSION})`,
      };
    }

    return {
      status: "up-to-date",
      currentVersion: APP_VERSION,
      latestVersion: latestTag,
      releaseUrl: data.html_url,
      message: `Donizetti Studio è aggiornato (v${APP_VERSION}).`,
    };
  } catch (err) {
    return {
      status: "error",
      currentVersion: APP_VERSION,
      message: `Errore controllo aggiornamenti: ${String(err)}`,
    };
  }
}
