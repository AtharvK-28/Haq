// Runs once when the server starts. Starts the Telegram reminder check (only if the bot token is set).
// The import sits inside the NEXT_RUNTIME check so the edge build leaves the Node-only code out.
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { startReminders } = await import('./lib/store/telegramReminders');
    startReminders();
  }
}
