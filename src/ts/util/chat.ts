import { Logger } from "./logger"


const _logger = new Logger("chat")

// the chat (DM) app renders into a shadow root, so the page stylesheet does not reach it.
// it sizes itself with the viewport height, which does not leave room for the navbar,
// so its heights are made relative to the (already shortened) host instead.
const SHADOW_CSS = `
.h-dvh, .h-screen, .h-svh { height: 100% !important; }
.min-h-dvh, .min-h-screen, .min-h-svh { min-height: 100% !important; }
.max-h-dvh, .max-h-screen, .max-h-svh { max-height: 100% !important; }
[class*="h-[calc(100dvh"] { height: calc(100% - var(--dm-bottom-inset, 0px)) !important; }
@media (min-width: 768px) {
    .md\\:h-dvh, .md\\:h-screen { height: 100% !important; }
}`


/**
 * Adds the height fixes to the shadow root of the chat app.
 * @param host the element holding the shadow root
 * @returns false if the shadow root does not exist (yet)
 */
export function addChatAppStyle(host: HTMLElement): boolean {
    const root = host.shadowRoot
    if (!root)
        return false
    if (root.querySelector("style.gt2-shadow-style"))
        return true

    const style = document.createElement("style")
    style.className = "gt2-shadow-style"
    style.textContent = SHADOW_CSS
    root.append(style)
    _logger.debug("added style to the chat app")
    return true
}
