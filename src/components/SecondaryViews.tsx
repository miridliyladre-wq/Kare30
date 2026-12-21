import React from "react";
import { ArrowUpRight, Film, Play, Trash2 } from "lucide-react";
import { STUDIO_TEMPLATES } from "../data/presets";
import { getTotalDuration, VideoProject } from "../types/studio";

interface TemplatesViewProps {
  onSelectTemplate: (templateId: string) => void;
}

export const TemplatesView: React.FC<TemplatesViewProps> = ({
  onSelectTemplate,
}) => {
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 py-5 flex flex-col gap-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-xl font-bold tracking-tight text-white">
            Hazır Sinematik Şablonlar
          </h1>
          <p className="text-xs text-zinc-400">
            Tek tıkla stüdyoya aktarın · Maks 30 sn
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {STUDIO_TEMPLATES.map((tpl) => {
            const cover = tpl.project.scenes[0]?.src;
            return (
              <article
                key={tpl.id}
                className="group rounded-2xl border border-zinc-800 bg-[#121215] overflow-hidden flex flex-col"
              >
                <div className="relative h-64 w-full overflow-hidden bg-zinc-900">
                  {cover && (
                    <img
                      src={cover}
                      alt={tpl.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3">
                    <p className="text-[11px] font-mono tabular-nums text-zinc-300">
                      {tpl.durationLabel} · {tpl.project.scenes.length} sahne
                    </p>
                    <h2 className="mt-0.5 text-sm font-bold text-white leading-snug">
                      {tpl.name}
                    </h2>
                  </div>
                </div>

                <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                  <p className="text-xs text-zinc-400 leading-relaxed line-clamp-2">
                    {tpl.subtitle}
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectTemplate(tpl.id)}
                    className="w-full h-8 rounded-lg bg-zinc-100 hover:bg-white text-xs font-semibold text-zinc-950 inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    Stüdyoda Aç
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface ProjectsViewProps {
  projects: VideoProject[];
  currentProjectId: string;
  onLoadProject: (proj: VideoProject) => void;
  onDeleteProject: (id: string) => void;
  onCreateNew: () => void;
}

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  projects,
  currentProjectId,
  onLoadProject,
  onDeleteProject,
  onCreateNew,
}) => {
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 py-5">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">
              Kayıtlı Projelerim
            </h1>
            <p className="mt-0.5 text-xs text-zinc-400">
              Cihazınızda saklanan 30 saniyelik video taslaklarınız.
            </p>
          </div>
          <button
            type="button"
            onClick={onCreateNew}
            className="h-9 px-3.5 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
          >
            Yeni Proje Başlat
          </button>
        </div>

        {projects.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-[#121215] p-10 text-center">
            <Film className="w-7 h-7 text-zinc-500 mx-auto mb-2.5" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Henüz kayıtlı projeniz yok
            </h2>
            <p className="mt-1 text-xs text-zinc-400 max-w-md mx-auto">
              Stüdyoda oluşturduğunuz videoları Kaydet düğmesiyle burada saklayabilirsiniz.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((proj) => {
              const total = getTotalDuration(proj.scenes);
              const isCurrent = proj.id === currentProjectId;
              return (
                <article
                  key={proj.id}
                  className="rounded-2xl border border-zinc-800 bg-[#121215] p-3.5 flex flex-col justify-between gap-3"
                >
                  <div className="flex gap-3 items-start">
                    <div className="w-14 h-20 rounded-lg overflow-hidden bg-zinc-900 border border-zinc-800 shrink-0">
                      {proj.scenes[0]?.mediaType === "image" && proj.scenes[0].src && !proj.scenes[0].src.startsWith("stored:") && (
                        <img
                          src={proj.scenes[0].src}
                          alt={proj.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-sm font-semibold text-white truncate">
                        {proj.title}
                      </h2>
                      <p className="mt-1 text-xs text-zinc-400 font-mono tabular-nums">
                        {total.toFixed(1)} sn · {proj.aspectRatio} ·{" "}
                        {proj.scenes.length} sahne
                      </p>
                      <p className="mt-1 text-[11px] text-zinc-500">
                        {new Date(proj.updatedAt).toLocaleDateString("tr-TR", {
                          day: "numeric",
                          month: "long",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        {isCurrent ? " · Açık" : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-zinc-800/80">
                    <button
                      type="button"
                      onClick={() => onLoadProject(proj)}
                      className="h-8 px-3 rounded-lg bg-zinc-100 hover:bg-white text-xs font-semibold text-zinc-950 transition-colors whitespace-nowrap shrink-0"
                    >
                      Stüdyoda Düzenle
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProject(proj.id)}
                      aria-label="Projeyi sil"
                      className="h-8 px-2 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-zinc-900 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
