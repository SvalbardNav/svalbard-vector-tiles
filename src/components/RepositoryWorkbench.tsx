import { useState } from 'react';
import { Check, Copy, Download, FileCode2, FolderGit2, Terminal } from 'lucide-react';
import type { RepoConfig, RepoFile, StyleConfig } from '../types/svalbard';
import { downloadRepoZip, downloadSingleFile } from '../utils/repoGenerator';

interface RepositoryWorkbenchProps {
  files: RepoFile[];
  repoConfig: RepoConfig;
  styleConfig: StyleConfig;
}

export function RepositoryWorkbench({
  files,
  repoConfig,
  styleConfig,
}: RepositoryWorkbenchProps) {
  const [selectedPath, setSelectedPath] = useState<string>(files[0]?.path ?? '');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isZipping, setIsZipping] = useState<boolean>(false);

  const activeFile = files.find((f) => f.path === selectedPath) ?? files[0];
  const owner = repoConfig.githubOwner.trim() || 'your-username';
  const repoName = repoConfig.repoName.trim() || 'svalbard-vector-tiles';

  const gitPushSnippet = `unzip ${repoName}.zip && cd ${repoName}
git init
git branch -M main
git add .
git commit -m "Add Svalbard PMTiles GitHub Actions workflow and MapLibre style"
git remote add origin https://github.com/${owner}/${repoName}.git
git push -u origin main`;

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Fallback ignored if clipboard permissions are restricted
    }
  };

  const handleDownloadAll = async () => {
    setIsZipping(true);
    try {
      await downloadRepoZip(repoConfig, styleConfig);
    } finally {
      setIsZipping(false);
    }
  };

  const lines = activeFile ? activeFile.content.split('\n') : [];

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50 overflow-y-auto">
      {/* Top Summary Strip */}
      <div className="bg-white border-b border-slate-200 px-6 py-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
              <FolderGit2 className="w-4 h-4 text-blue-700 shrink-0" />
              <span>
                {owner}/{repoName}
              </span>
              <span aria-hidden="true">·</span>
              <span>{files.length} files</span>
              <span aria-hidden="true">·</span>
              <span>Release {repoConfig.releaseTag || 'v1.0.0'}</span>
            </div>
            <h1 className="text-xl font-semibold text-slate-900 mt-1">
              Complete GitHub Repository Package
            </h1>
            <p className="text-sm text-slate-600 mt-1 max-w-2xl">
              Every file below is synchronized with your repository settings, zoom levels (z
              {repoConfig.minZoom}–z{repoConfig.maxZoom}), and MapLibre Course-Up style. Download
              the archive and push directly to your existing repository.
            </p>
          </div>

          <button
            type="button"
            onClick={handleDownloadAll}
            disabled={isZipping}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            <span>{isZipping ? 'Packaging Archive…' : `Download ${repoName}.zip`}</span>
          </button>
        </div>

        {/* Push to GitHub Terminal Commands */}
        <div className="mt-5 border border-slate-200 rounded-lg bg-slate-900 text-slate-100 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2 border-b border-slate-800 bg-slate-950/60">
            <div className="flex items-center gap-2 text-xs text-slate-300 font-mono">
              <Terminal className="w-3.5 h-3.5 text-sky-400" />
              <span>Push to your existing GitHub repository</span>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('git-push', gitPushSnippet)}
              className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              {copiedKey === 'git-push' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Commands</span>
                </>
              )}
            </button>
          </div>
          <pre className="p-4 text-xs font-mono leading-relaxed overflow-x-auto text-slate-200">
            {gitPushSnippet}
          </pre>
        </div>
      </div>

      {/* Split File Tree + Code Viewer */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-[520px]">
        {/* File Tree */}
        <aside className="lg:col-span-4 xl:col-span-3 border-b lg:border-b-0 lg:border-r border-slate-200 bg-white p-4">
          <h2 className="text-xs font-semibold text-slate-500 tracking-wide mb-3 px-2">
            Repository Files
          </h2>
          <div className="space-y-1">
            {files.map((file) => {
              const isSelected = activeFile?.path === file.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors flex items-start gap-2.5 cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50 text-blue-900'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <FileCode2
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      isSelected ? 'text-blue-700' : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-mono font-medium truncate">{file.path}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                      {file.description}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Active File Code Inspector */}
        <div className="lg:col-span-8 xl:col-span-9 flex flex-col min-w-0 bg-white">
          {activeFile && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-slate-200 bg-slate-50">
                <div className="min-w-0">
                  <div className="text-xs font-mono font-semibold text-slate-900 truncate">
                    {activeFile.path}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {lines.length} lines · {activeFile.language}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopy(activeFile.path, activeFile.content)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {copiedKey === activeFile.path ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy File</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadSingleFile(activeFile)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-auto bg-slate-950 text-slate-100 p-4">
                <pre className="text-xs font-mono leading-relaxed tabular-nums">
                  {lines.map((line, index) => (
                    <div key={index} className="flex hover:bg-slate-900/70 px-1 rounded">
                      <span className="w-10 shrink-0 select-none text-right pr-4 text-slate-600">
                        {index + 1}
                      </span>
                      <span className="whitespace-pre text-slate-100">{line || ' '}</span>
                    </div>
                  ))}
                </pre>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
