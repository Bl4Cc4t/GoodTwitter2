import { addChatAppStyle } from "../util/chat"
import { keepAlive } from "./keep-alive"


/**
 * Fits the chat (DM) app below the navbar.
 */
export function initializeNewUiMessages(): void {
    keepAlive(() => {
        if (document.documentElement.dataset.gt2Page != "messages")
            return

        document.querySelectorAll<HTMLElement>("[data-app-frame] main div[class*='h-(--x-page-height)']")
            .forEach(host => addChatAppStyle(host))
    })
}
