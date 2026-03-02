import { invoke } from "@tauri-apps/api/core";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";

export async function copyAndPaste(text: string): Promise<void> {
  // Write text to clipboard
  await writeText(text);

  // Small delay for clipboard to settle
  await new Promise((resolve) => setTimeout(resolve, 50));

  // Simulate paste keystroke
  await invoke("auto_paste");
}
