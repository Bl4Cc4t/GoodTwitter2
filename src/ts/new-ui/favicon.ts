import { Logger } from "../util/logger"
import { Settings } from "../util/settings"
import { keepAlive } from "./keep-alive"
import BirdSvg from "@icon/vendor/twitter-bird.svg"


const _logger = new Logger("new-ui", "favicon")


/**
 * Replaces the X favicon with the Twitter bird.
 * @option birdIcon
 */
export function initializeNewUiFavicon(): void {
    if (!Settings.get("birdIcon"))
        return

    const svg = BirdSvg
        .replace(/\s+class="[^"]*"/, "")
        .replace("<svg", `<svg fill="#1da1f2"`)
    const link = document.createElement("link")
    link.rel = "icon"
    link.type = "image/svg+xml"
    link.className = "gt2-favicon"
    link.href = `data:image/svg+xml,${encodeURIComponent(svg)}`

    // browsers use the last icon link, so keep ours at the end of <head>
    keepAlive(() => {
        const head = document.head
        if (!head)
            return
        const icons = head.querySelectorAll("link[rel~=icon]")
        if (icons[icons.length - 1] != link) {
            head.append(link)
            _logger.debug("set favicon to the twitter bird")
        }
    })
}
