import type { VideoProject } from "../types/studio";

const DB_NAME = "kare30_studio";
const STORE = "projects";
export const LEGACY_PROJECTS_KEY = "kare30_saved_projects_v1";

type StoredProject = {
  id: string;
  project: VideoProject;
  media: Record<string, Blob>;
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transact<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = operation(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error ?? request.error ?? new Error("Proje işlemi tamamlanamadı."));
    });
  } finally {
    db.close();
  }
}

export async function listProjects(): Promise<VideoProject[]> {
  const rows = await transact<StoredProject[]>("readonly", (s) => s.getAll());
  return rows.map(({ project }) => project).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function migrateLegacyProjects(projects: VideoProject[]): Promise<void> {
  if (!projects.length) return;
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      for (const project of projects) {
        if (!project?.id || !Array.isArray(project.scenes)) continue;
        const existing = store.get(project.id);
        existing.onsuccess = () => {
          if (!existing.result) store.put({ id: project.id, project, media: {} } satisfies StoredProject);
        };
      }
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
    // Only remove the old index after the transaction really commits.
    try { localStorage.removeItem(LEGACY_PROJECTS_KEY); } catch { /* storage disabled */ }
  } finally {
    db.close();
  }
}

export async function saveProject(project: VideoProject): Promise<VideoProject> {
  const media: Record<string, Blob> = {};
  const cached = new Map<string, Promise<Blob>>();
  async function persist(url: string | undefined, key: string): Promise<string | undefined> {
    if (!url || !/^(blob:|data:)/.test(url)) {
      if (url?.startsWith("stored:")) throw new Error("Önce projeyi yeniden açın.");
      return url;
    }
    if (!cached.has(url)) {
      cached.set(url, fetch(url).then((response) => {
        if (!response.ok) throw new Error("Bir medya dosyası okunamadı.");
        return response.blob();
      }));
    }
    media[key] = await cached.get(url)!;
    if (!media[key].size) throw new Error("Boş bir medya dosyası kaydedilemedi.");
    return `stored:${key}`;
  }
  const [scenes, customMusicUrl, voiceoverAudioUrl] = await Promise.all([
    Promise.all(project.scenes.map(async (scene, i) => ({
      ...scene,
      src: (await persist(scene.src, `scene-${i}`))!,
    }))),
    persist(project.customMusicUrl, "music"),
    persist(project.voiceoverAudioUrl, "voiceover"),
  ]);
  const snapshot = { ...project, scenes, customMusicUrl, voiceoverAudioUrl, updatedAt: Date.now() };
  await transact("readwrite", (s) =>
    s.put({ id: project.id, project: snapshot, media } satisfies StoredProject));
  return snapshot;
}

export async function restoreProject(id: string): Promise<VideoProject> {
  const row = await transact<StoredProject | undefined>("readonly", (s) => s.get(id));
  if (!row) throw new Error("Proje bu cihazda bulunamadı.");
  const urls: string[] = [];
  function restore(url?: string): string | undefined {
    if (!url?.startsWith("stored:")) return url;
    const blob = row!.media[url.slice(7)];
    if (!blob) throw new Error("Projenin medya dosyalarından biri eksik.");
    const generated = URL.createObjectURL(blob);
    urls.push(generated);
    return generated;
  }
  try {
    const project = row.project;
    return {
      ...project,
      scenes: project.scenes.map((scene) => ({ ...scene, src: restore(scene.src)! })),
      customMusicUrl: restore(project.customMusicUrl),
      voiceoverAudioUrl: restore(project.voiceoverAudioUrl),
    };
  } catch (error) {
    urls.forEach((url) => URL.revokeObjectURL(url));
    throw error;
  }
}

export async function deleteProject(id: string): Promise<void> {
  await transact("readwrite", (s) => s.delete(id));
}
