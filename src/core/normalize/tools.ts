type ToolCategory =
  'shell' | 'edit' | 'read' | 'search' | 'web' | 'task' | 'mcp' | 'other';

const categories = new Map<string, ToolCategory>([
  ['bash', 'shell'],
  ['shell', 'shell'],
  ['shell_command', 'shell'],
  ['exec_command', 'shell'],
  ['run_shell_command', 'shell'],
  ['write_stdin', 'shell'],
  ['edit', 'edit'],
  ['write', 'edit'],
  ['multiedit', 'edit'],
  ['notebookedit', 'edit'],
  ['apply_patch', 'edit'],
  ['replace', 'edit'],
  ['write_file', 'edit'],
  ['read', 'read'],
  ['read_file', 'read'],
  ['read_many_files', 'read'],
  ['list_directory', 'read'],
  ['glob', 'search'],
  ['grep', 'search'],
  ['glob_files', 'search'],
  ['grep_search', 'search'],
  ['websearch', 'web'],
  ['webfetch', 'web'],
  ['web_search', 'web'],
  ['web_search_call', 'web'],
  ['google_web_search', 'web'],
  ['web_fetch', 'web'],
  ['agent', 'task'],
  ['task', 'task'],
  ['spawn_agent', 'task'],
  ['skill', 'task'],
]);

export function normalizeTool(name: string): ToolCategory {
  const key = name.trim().toLowerCase();
  if (
    key.startsWith('mcp__') ||
    key === 'list_mcp_resources' ||
    key === 'read_mcp_resource'
  ) {
    return 'mcp';
  }
  return categories.get(key) ?? 'other';
}
