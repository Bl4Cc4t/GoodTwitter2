import { Logger } from "../util/logger"
import { Settings } from "../util/settings"
import { initializeNewUiNavbar } from "./navbar"
import { initializeNewUiSidebar } from "./sidebar"
import { initializeNewUiFavicon } from "./favicon"
import { initializeNewUiLocation } from "./location"
import { initializeNewUiMessages } from "./messages"
import { initializeNewUiSettings } from "./settings"
import { initializeNewUiColors } from "./colors"
import { keepAlive } from "./keep-alive"
import newUiCss from "../../style/new-ui/main.scss"


const _logger = new Logger("new-ui")


/**
 * Checks whether the page uses the new x.com web app (rolled out since late 2025).
 *
 * The new app is server rendered and marks the root element with
 * `data-app-version`. It no longer has `#react-root`, `#layers` or most
 * `data-testid` attributes, so the classic code paths do not apply to it.
 */
export function isNewUi(): boolean {
    return document.documentElement.hasAttribute("data-app-version")
        || document.querySelector("[data-app-frame]") != null
}


/**
 * Entry function for the new x.com web app.
 */
export function initializeNewUi(): void {
    _logger.info("new x.com web app detected")
    const style = GM_addStyle(newUiCss)
    style.classList.add("gt2-style")
    _logger.debug("added stylesheet")

    // the app may render the document again after hydration, so restore our changes
    keepAlive(() => {
        if (!document.documentElement.classList.contains("gt2-new-ui"))
            document.documentElement.classList.add("gt2-new-ui")
        if (!style.isConnected) {
            (document.head ?? document.documentElement).append(style)
            _logger.debug("restored stylesheet")
        }
    })
    keepAlive(() => {
        if (document.body && !document.body.classList.contains("gt2-settings")) {
            Settings.setAllInDom()
            document.body.classList.add("gt2-settings")
        }
    })

    initializeNewUiColors()
    initializeNewUiLocation()
    initializeNewUiNavbar()
    initializeNewUiSidebar()
    initializeNewUiFavicon()
    initializeNewUiMessages()
    initializeNewUiSettings()
}
