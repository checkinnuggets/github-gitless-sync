import { base64ToArrayBuffer } from "obsidian";

const TEXT_EXTENSIONS = [
  ".css",
  ".md",
  ".json",
  ".txt",
  ".csv",
  ".js",
  ".log",
] as const;

/**
 * Decodes a base64 encoded string, this properly
 * handles emojis and other non ASCII chars.
 *
 * @param s base64 encoded string
 * @returns Decoded string
 */
export function decodeBase64String(s: string): string {
  const buffer = base64ToArrayBuffer(s);
  const decoder = new TextDecoder();
  return decoder.decode(buffer);
}

/**
 * Copies the provided text to the system clipboard.
 * Uses the modern Clipboard API with a fallback to older APIs.
 *
 * @param text The string to be copied to clipboard
 * @returns A promise that resolves when the text has been copied
 */
export async function copyToClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (err) {
    // Fallback for devices like iOS that don't support Clipboard API
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "absolute";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);

    textarea.select();
    document.execCommand("copy");
    document.body.removeChild(textarea);
  }
}

/**
 * Checks if a file path has one of the predefined text extensions.
 * This is a best guess at best.
 *
 * @param filePath The path of the file to check
 * @returns True if the file has a text extension, false otherwise
 */
export function hasTextExtension(filePath: string) {
  for (const extension of TEXT_EXTENSIONS) {
    if (filePath.endsWith(extension)) {
      return true;
    }
  }
  return false;
}

/**
 * Checks if a path is hidden, meaning the file or any folder in its path
 * starts with a dot (e.g. .DS_Store or .trash/note.md).
 * The config dir is not considered hidden even though it starts with a dot.
 *
 * Obsidian doesn't send events for hidden files, so we can't track them
 * reliably and must never sync them.
 *
 * @param filePath The path of the file or folder to check
 * @param configDir The vault config dir, usually .obsidian
 * @returns True if the path is hidden, false otherwise
 */
export function isHiddenPath(filePath: string, configDir: string) {
  const parts = filePath.split("/");
  if (parts[0] === configDir) {
    parts.shift();
  }
  return parts.some((part) => part.startsWith("."));
}

/**
 * Checks if a path can exist on every platform Obsidian runs on.
 * Windows is the most restrictive, so a path is portable only if no file
 * or folder name in it:
 * - contains < > : " | ? * \ or control characters
 * - ends with a space or a dot
 * - is a reserved device name like CON, NUL or COM1, with or without an extension
 *
 * @param filePath The path of the file to check
 * @returns True if the path is portable, false otherwise
 */
export function isPortablePath(filePath: string) {
  return filePath.split("/").every((part) => {
    if (part === "") {
      return false;
    }
    if (/[<>:"|?*\\\x00-\x1f]/.test(part)) {
      return false;
    }
    if (part.endsWith(" ") || part.endsWith(".")) {
      return false;
    }
    if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i.test(part)) {
      return false;
    }
    return true;
  });
}

/**
 * Retries an async function until its return value satisfies a condition or max retries is reached.
 * Uses exponential backoff between retry attempts.
 *
 * @param fn - The async function to execute and potentially retry
 * @param condition - Function that evaluates if the result is acceptable
 * @param maxRetries - Maximum number of retry attempts (default: 5)
 * @param initialDelay - Initial delay in ms before first retry (default: 1000)
 * @param backoffFactor - Multiplicative factor for delay between retries (default: 2)
 * @returns The result of the function execution
 */
export async function retryUntil<T>(
  fn: () => Promise<T>,
  condition: (result: T) => boolean,
  maxRetries: number = 5,
  initialDelay: number = 1000,
  backoffFactor: number = 2,
): Promise<T> {
  let retries = 0;
  let delay = initialDelay;

  while (true) {
    const result = await fn();

    if (condition(result) || retries >= maxRetries) {
      return result;
    }

    retries++;
    await new Promise((resolve) => setTimeout(resolve, delay));
    delay *= backoffFactor;
  }
}
