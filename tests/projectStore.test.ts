import "fake-indexeddb/auto";
import { equal, rejects, deepEqual } from "node:assert/strict";
import { test } from "node:test";
import { createInitialProject } from "../src/data/presets";
import {
  deleteProject, listProjects, migrateLegacyProjects, restoreProject, saveProject,
} from "../src/services/projectStore";

test("media survives a new IndexedDB connection, and a failed save keeps the prior project", async () => {
  const original = { ...createInitialProject(), id: "media-round-trip" };
  const created: string[] = [];
  const toUrl = (value: string, type: string) => {
    const url = URL.createObjectURL(new Blob([value], { type }));
    created.push(url);
    return url;
  };
  try {
    original.scenes = [
      { ...original.scenes[0], src: toUrl("image-payload", "image/png"), mediaType: "image" },
      { ...original.scenes[0], id: "extra", src: toUrl("video-payload", "video/mp4"), mediaType: "video" },
    ];
    original.customMusicUrl = toUrl("music-payload", "audio/wav");
    original.voiceoverAudioUrl = "data:audio/wav;base64,dm9pY2UtcGF5bG9hZA==";
    await saveProject(original);
    created.splice(0).forEach((url) => URL.revokeObjectURL(url));
    await rejects(saveProject(original));
    const reopened = await restoreProject(original.id);
    const allUrls = [
      ...reopened.scenes.map((scene) => scene.src),
      reopened.customMusicUrl!,
      reopened.voiceoverAudioUrl!,
    ];
    created.push(...allUrls);
    deepEqual(await Promise.all(allUrls.map(async (url) => (await fetch(url)).text())),
      ["image-payload", "video-payload", "music-payload", "voice-payload"]);
    equal(reopened.scenes[1].mediaType, "video");
    equal((await listProjects()).find((p) => p.id === original.id)?.scenes[0].src, "stored:scene-0");
    await deleteProject(original.id);
    await rejects(restoreProject(original.id));
  } finally {
    created.forEach((url) => URL.revokeObjectURL(url));
  }
});

test("legacy metadata migrates without replacing newer saved data", async () => {
  const legacy = { ...createInitialProject(), id: "migrate", title: "Eski proje" };
  await migrateLegacyProjects([legacy]);
  equal((await restoreProject(legacy.id)).title, "Eski proje");
  await saveProject({ ...legacy, title: "Yeni başlık" });
  await migrateLegacyProjects([legacy]);
  equal((await restoreProject(legacy.id)).title, "Yeni başlık");
  await deleteProject(legacy.id);
});
