// Installed instead of the browser transport, never as a fallback for it.
export const desktop = true;

export async function request(command) {
  const reply = await window.__TAURI__.core.invoke('panel', { message: JSON.stringify(command) });
  return JSON.parse(reply);
}
