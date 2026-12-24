/**
 * 클립보드에 복사하고 성공 여부를 반환한다.
 * Clipboard API가 막힌 브라우저(인앱 브라우저 등)에서는 execCommand로 한 번 더 시도한다.
 */
export async function writeClipboardText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const previousFocus = document.activeElement as HTMLElement | null;
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    try {
      area.select();
      return document.execCommand("copy");
    } catch {
      return false;
    } finally {
      area.remove();
      previousFocus?.focus();
    }
  }
}
