import { Logger } from "../util/logger"
import { renderSettings } from "../component/page-settings"
import { keepAlive } from "./keep-alive"
import { onNewUiLocationChange } from "./location"


const _logger = new Logger("new-ui", "settings")

const GT2_SETTINGS_PATH = "/settings/gt2"

/** whether the GT2 settings are selected in the settings dialog */
let _open = false


/**
 * Adds a "GoodTwitter2" entry to the settings dialog of the new web app and shows the
 * GT2 settings in the dialog's detail pane when it is selected.
 *
 * The app's router doesn't know /settings/gt2 (and follows history.pushState, showing
 * "page not found"), so the address stays at the current settings page and the panel is
 * drawn over the pane the router shows.
 */
export function initializeNewUiSettings(): void {
    keepAlive(addMenuEntry)
    keepAlive(() => {
        if (_open)
            showPanel()
    })

    // any navigation (another settings page, closing the dialog) closes the panel
    onNewUiLocationChange(() => closePanel())
}


/**
 * Gets the settings category list of the settings dialog.
 * @returns the list, or null if the dialog is not open
 */
function getCategoryList(): HTMLElement | null {
    return document.querySelector<HTMLElement>(`nav ul[role=list]:has(a[href="/settings/about"])`)
}


/**
 * Gets the detail pane (right side) of the settings dialog.
 * @returns the pane, or null if the dialog is not open
 */
function getDetailPane(): HTMLElement | null {
    const nav = document.querySelector(`nav:has(a[href="/settings/about"])`)
    // nav > wrapper (display: contents) > row; the pane is the last child of the row
    const pane = nav?.parentElement?.parentElement?.lastElementChild as HTMLElement
    return pane && !pane.contains(nav) ? pane : null
}


function addMenuEntry(): void {
    const list = getCategoryList()
    if (!list || list.querySelector(".gt2-new-ui-settings-entry"))
        return

    const template = list.querySelector(`a[href="/settings/about"]`)?.closest("li")
    if (!template)
        return

    // copy the look of an existing entry, without its icon
    const item = template.cloneNode(true) as HTMLElement
    const link = item.querySelector("a")
    link.classList.add("gt2-new-ui-settings-entry")
    link.setAttribute("href", GT2_SETTINGS_PATH)
    link.removeAttribute("aria-current")
    const labelSpan = Array.from(link.querySelectorAll("span")).find(e => e.children.length == 0 && e.textContent.trim().length > 0)
    if (labelSpan)
        labelSpan.textContent = "GoodTwitter2"
    link.querySelector("svg")?.remove()
    list.append(item)

    link.addEventListener("click", event => {
        event.preventDefault()
        _open = true
        showPanel()
    })

    // any other entry: the app navigates by itself, just close the panel
    list.addEventListener("click", event => {
        const target = event.target as Element
        if (!target.closest(".gt2-new-ui-settings-entry") && target.closest("a"))
            closePanel()
    })

    _logger.debug("added gt2 settings entry")
}


function showPanel(): void {
    const pane = getDetailPane()
    if (!pane)
        return

    // runs on every change of the document (keepAlive), so only write when needed:
    // writing an attribute, even with the same value, is a change and would loop
    if (!("gt2SettingsOpen" in document.documentElement.dataset))
        document.documentElement.dataset.gt2SettingsOpen = ""
    if (!pane.classList.contains("gt2-new-ui-settings-pane"))
        pane.classList.add("gt2-new-ui-settings-pane")
    if (pane.querySelector(".gt2-new-ui-settings-panel"))
        return

    const panel = document.createElement("div")
    panel.className = "gt2-new-ui-settings-panel"
    pane.append(panel)
    renderSettings(panel, "afterbegin")
    _logger.debug("showing gt2 settings")
}


function closePanel(): void {
    _open = false
    if ("gt2SettingsOpen" in document.documentElement.dataset)
        delete document.documentElement.dataset.gt2SettingsOpen
    document.querySelectorAll(".gt2-new-ui-settings-panel").forEach(e => e.remove())
    document.querySelectorAll(".gt2-new-ui-settings-pane").forEach(e => e.classList.remove("gt2-new-ui-settings-pane"))
    _logger.debug("closed gt2 settings")
}
