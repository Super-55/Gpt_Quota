export async function getDesktopWindows(app) {
  const first = await app.firstWindow();
  await first.getByTestId('app-ready').waitFor();
  const startsCompact = new URL(first.url()).searchParams.has('compact');
  const opened = app.waitForEvent('window');
  await first.evaluate(compact => compact ? window.quota.openMain() : window.quota.openCompact(), startsCompact);
  const second = await opened;
  await second.getByTestId('app-ready').waitFor();
  return startsCompact ? { main: second, compact: first } : { main: first, compact: second };
}
