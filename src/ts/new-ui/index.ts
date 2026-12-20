import { Logger } from "../util/logger"
import { Settings } from "../util/settings"
import { initializeNewUiNavbar } from "./navbar"
import { initializeNewUiLocation } from "./location"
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
    document.documentElement.classList.add("gt2-new-ui")

    Settings.setAllInDom()

    GM_addStyle(newUiCss).classList.add("gt2-style")
    _logger.debug("added stylesheet")

    initializeNewUiLocation()
    initializeNewUiNavbar()
}
