export function buildCloneUrl(repoUrl: string, token?: string): string {
  const m = repoUrl.match(/github\.com[/:]([^/]+)\/([^/.]+?)(?:\.git)?(?:[/?#]|$)/);
  if (!m) throw new Error(`Unrecognised GitHub URL: ${repoUrl}`);
  const [, owner, repo] = m;
  return token
    ? `https://x-access-token:${token}@github.com/${owner}/${repo}.git`
    : `https://github.com/${owner}/${repo}.git`;
}
