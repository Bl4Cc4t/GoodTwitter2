import { Logger } from "../util/logger"
import { keepAlive } from "./keep-alive"


const _logger = new Logger("new-ui", "location")

type LocationListener = (pathname: string) => void

const _listeners: LocationListener[] = []
const OVERLAY_PAGE_TYPES = ["compose", "settings"]
let _lastPathname: string = null


/**
 * Registers a callback that runs on every client side navigation (and once right away).
 * @param listener the callback
 */
export function onNewUiLocationChange(listener: LocationListener): void {
    _listeners.push(listener)
    if (_lastPathname != null)
        listener(_lastPathname)
}


/**
 * Watches for client side navigations.
 *
 * The userscript runs in an isolated world, so overriding `history.pushState`
 * does not catch the page's own navigations. Instead the title and the url
 * are observed.
 */
export function initializeNewUiLocation(): void {
    const check = () => {
        if (location.pathname == _lastPathname)
            return
        _lastPathname = location.pathname
        _logger.info(`location change: ${location.pathname} (${getPageType(location.pathname)})`)
        _listeners.forEach(l => l(location.pathname))
    }

    // the page type lives on <html>, which the app may render again
    // dialogs such as compose or settings open over the previous page, so that page keeps its type
    let pageType: string = null
    keepAlive(() => {
        const type = getPageType(location.pathname)
        if (!OVERLAY_PAGE_TYPES.includes(type) || pageType == null)
            pageType = type
        if (document.documentElement.dataset.gt2Page != pageType)
            document.documentElement.dataset.gt2Page = pageType
    })

    window.addEventListener("popstate", check)
    keepAlive(check)
    setInterval(check, 500)
    check()
}


/**
 * Gets a rough page type from a pathname.
 * @param pathname the pathname
 * @returns the page type
 */
function getPageType(pathname: string): string {
    const parts = pathname.split("/").filter(p => p.length > 0)
    if (parts.length == 0)
        return "root"

    switch (parts[0]) {
        case "home": return "home"
        case "explore": return "explore"
        case "search": return "search"
        case "notifications": return "notifications"
        case "messages": return "messages"
        case "settings": return "settings"
        case "compose": return "compose"
        case "i":
            if (parts[1] == "chat") return "messages"
            if (parts[1] == "bookmarks") return "bookmarks"
            if (parts[1] == "lists") return "lists"
            return "other"
    }

    if (parts[1] == "status")
        return "tweet"
    if (parts.length == 1 || ["with_replies", "media", "likes", "highlights", "articles"].includes(parts[1]))
        return "profile"
    return "other"
}
