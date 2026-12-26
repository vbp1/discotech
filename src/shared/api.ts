// Contract between the main process and the renderer. Paths use forward slashes: Linux paths
// for projects inside a WSL distro ("/home/x"), drive paths for Windows-folder projects ("C:/x").

export type Project = {
  id: string
  name: string
  /** null for a Windows folder: the app opens it natively, without going through WSL. */
  distro: string | null
  /** The project root: "/home/x" in a distro, "C:/work" on a Windows drive. */
  rootPath: string
}

export type GitWorktree = {
  path: string
  branch: string | null
  head: string
  locked: boolean
  prunable: boolean
}

export type GitChangedFile = { path: string; previousPath: string | null; code: string }

export type GitFileDiff =
  | { kind: 'text'; original: string; modified: string }
  | { kind: 'binary' }
  | { kind: 'too-large'; limit: number }
  | { kind: 'unsupported' }

export type GitProjectStatus = {
  worktrees: GitWorktree[]
  status: { path: string; branch: string | null; head: string; added: number; deleted: number } | null
  changedFiles: GitChangedFile[] | null
}

export type DirEntry = {
  name: string
  path: string
  isDir: boolean
  isSymlink: boolean
  /** Why a symlink cannot be followed (target missing, no permission); null otherwise. */
  linkError: string | null
}

/** realPath is the resolved Linux path when the requested path goes through a symlink. */
export type FileContent = { realPath: string | null } & (
  | { kind: 'text'; text: string; size: number; mtimeMs: number }
  | { kind: 'binary'; size: number }
  | { kind: 'too-large'; size: number; limit: number }
  /** Nothing is at the path: the file was deleted or moved away. */
  | { kind: 'missing' }
)

export type WriteResult =
  | { status: 'saved'; mtimeMs: number }
  /** The file changed on disk since it was read; nothing was written. */
  | { status: 'conflict'; diskMtimeMs: number }

export type FsEventType = 'create' | 'delete' | 'modify' | 'move'

export type FsEvent = {
  projectId: string
  type: FsEventType
  path: string
  isDir: boolean
}

export type WatchStatus =
  | { projectId: string; state: 'running' }
  | { projectId: string; state: 'failed'; message: string }

export type NameSearchResult = { paths: string[]; total: number; limit: number }

export type ContentMatch = { path: string; line: number; text: string }

export type ContentSearchResult = { matches: ContentMatch[]; total: number; limit: number }

export type DiscotechApi = {
  listProjects(): Promise<Project[]>
  addProject(): Promise<Project | null>
  removeProject(id: string): Promise<void>
  getGitProjectStatus(projectId: string, worktreePath: string | null, includeChangedFiles: boolean): Promise<GitProjectStatus | null>
  readGitFileDiff(projectId: string, worktreePath: string, file: GitChangedFile): Promise<GitFileDiff>
  removeGitWorktree(projectId: string, worktree: GitWorktree): Promise<void>
  listDir(project: Project, projectPath: string): Promise<DirEntry[]>
  readFile(project: Project, projectPath: string): Promise<FileContent>
  /** Writes text; expectedMtimeMs null skips the on-disk change check (explicit overwrite). */
  writeFile(project: Project, projectPath: string, text: string, expectedMtimeMs: number | null): Promise<WriteResult>
  /** Closes the window although tabs have unsaved edits; the user has confirmed it. */
  closeWindowDiscarding(): Promise<void>
  /** Creates a file that is not on disk, with any missing folders; a conflict when something is already there. */
  createFile(project: Project, projectPath: string, text: string): Promise<WriteResult>
  /**
   * Moves or copies the whole group into toDir. A taken name comes back as "exists" with nothing
   * changed, unless overwrite: then a file is replaced and a folder merged. A copy into its own
   * folder gets a free "name copy" name. The group is checked up front; the completed part is
   * reported if the file system fails halfway.
   */
  transferPaths(project: Project, paths: string[], toDir: string, mode: TransferMode, overwrite: boolean): Promise<TransferPathsResult>
  createDir(project: Project, parent: string, name: string): Promise<string>
  /** The project and tabs open when the app last ran; empty on a first launch. */
  getSession(): Promise<SessionState>
  /** Replaces the stored session. */
  setSession(state: SessionState): Promise<void>
  /** Deletes a file or folder for good. */
  deletePath(project: Project, projectPath: string): Promise<void>
  watchProject(project: Project): Promise<void>
  /** The files open in the project's tabs: their changes are reported even in folders the tree does not watch. */
  watchOpenFiles(project: Project, paths: string[]): Promise<void>
  /**
   * Asks for a new name in the save dialog and writes the text there; null when the user cancels.
   * The dialog itself asks before replacing a taken name.
   */
  saveFileAs(project: Project, projectPath: string, text: string): Promise<string | null>
  searchNames(project: Project, query: string): Promise<NameSearchResult>
  searchContent(project: Project, query: string): Promise<ContentSearchResult>
  /** Text the HTML preview shows for a file instead of its disk content; null forgets it. */
  setPreviewDraft(distro: string | null, projectPath: string, text: string | null): Promise<void>
  /**
   * Reads Claude, Codex, Z.ai and Kimi logins from the distro's home and asks the services for usage.
   * Providers named in disabled are not asked at all and are missing from the report.
   */
  getUsage(distro: string, disabled: UsageProviderId[]): Promise<UsageReport>
  onFsEvent(listener: (event: FsEvent) => void): () => void
  onWatchStatus(listener: (status: WatchStatus) => void): () => void
}

/** An open tab; at most one per project is unpinned (the preview tab). */
export type SessionTab = {
  path: string
  pinned: boolean
  /** The text a tab holds for a file no longer at its path. */
  orphanText?: string
}

/** What was open when the app last ran. */
export type SessionState = {
  activeProjectId: string | null
  projects: Record<string, { tabs: SessionTab[]; active: string | null }>
}

export type PathMove = { from: string; to: string }
export type TransferPathsResult =
  | { status: 'exists'; conflicts: { to: string; isDir: boolean }[] }
  | { status: 'done'; moves: PathMove[] }
  | { status: 'failed'; moves: PathMove[]; error: string }

export type TransferMode = 'move' | 'copy'

export type UsageWindow = {
  /** Human label: "5 часов", "Неделя", "Неделя · Fable". */
  label: string
  usedPercent: number
  /** Epoch ms; null when the service did not say. */
  resetsAt: number | null
}

export type ProviderUsage =
  | { status: 'ok'; plan: string | null; windows: UsageWindow[]; source: string; fetchedAt: number }
  | { status: 'error'; message: string; source: string; fetchedAt: number }

/** A limit check the status bar runs; the user turns checks off in the widget's context menu. */
export type UsageProviderId = 'claude' | 'codex' | 'zai' | 'kimi'

export type UsageReport = { claude?: ProviderUsage; codex?: ProviderUsage; zai?: ProviderUsage; kimi?: ProviderUsage }
