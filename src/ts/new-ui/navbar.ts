import { Logger } from "../util/logger"
import { getLocalizedString, isLoggedIn } from "../util/util"
import { onNewUiLocationChange } from "./location"
import { keepAlive } from "./keep-alive"
import HomeSvg from "@icon/2022/home.svg"
import NotificationsSvg from "@icon/2022/notifications.svg"
import ChatBubbleSvg from "@icon/2022/chat-bubble.svg"
import SearchSvg from "@icon/2022/search.svg"
import BirdSvg from "@icon/vendor/twitter-bird.svg"


const _logger = new Logger("new-ui", "navbar")

/** The left navigation rail of the new web app. */
const RAIL = "[data-app-frame-nav]"

interface NavbarItem {
    /** pathname of the target, also used to find the matching rail link */
    href: string
    icon: string
    label: string
}


/**
 * Entry function for the navbar of the new web app.
 */
export function initializeNewUiNavbar(): void {
    const loggedIn = isLoggedIn()

    const items: NavbarItem[] = loggedIn
        ? [
            { href: "/home", icon: HomeSvg, label: getLocalizedString("navHome") },
            { href: "/notifications", icon: NotificationsSvg, label: getLocalizedString("navNotifications") },
            { href: "/i/chat", icon: ChatBubbleSvg, label: getLocalizedString("navMessages") }
        ]
        : [
            { href: "/explore", icon: SearchSvg, label: getLocalizedString("navExplore") }
        ]

    const template = document.createElement("template")
    template.innerHTML = /*html*/`
            <nav class="gt2-nav">
                <div class="gt2-nav-left">
                    ${items.map(i => /*html*/`
                    <a class="gt2-nav-item" href="${i.href}" data-gt2-href="${i.href}">
                        ${i.icon}
                        <span class="gt2-nav-label">${i.label}</span>
                        <span class="gt2-nav-badge"></span>
                    </a>`).join("")}
                </div>
                <div class="gt2-nav-center">
                    <a class="gt2-nav-bird" href="${loggedIn ? "/home" : "/"}" data-gt2-href="/home">${BirdSvg}</a>
                </div>
                <div class="gt2-nav-right">
                    <form class="gt2-search" role="search">
                        ${SearchSvg}
                        <input type="search" autocomplete="off" spellcheck="false" />
                    </form>
                    ${loggedIn ? /*html*/`
                    <button type="button" class="gt2-nav-account" aria-haspopup="menu"><img alt="" /></button>
                    <a class="gt2-nav-compose" href="/compose/post" data-gt2-href="/compose/post">${getLocalizedString("composeNewTweet")}</a>
                    ` : ""}
                </div>
            </nav>`.trim()
    const nav = template.content.firstElementChild as HTMLElement

    // route clicks through the original links so that the app navigates without a reload
    nav.querySelectorAll<HTMLAnchorElement>("a[data-gt2-href]").forEach(a => {
        a.addEventListener("click", event => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.button != 0)
                return
            const original = findRailLink(a.dataset.gt2Href)
            if (original) {
                event.preventDefault()
                original.click()
            }
        })
    })

    addSearchHandler(nav.querySelector(".gt2-search"))
    if (loggedIn)
        addAccountMenu(nav.querySelector(".gt2-nav-account"))

    onNewUiLocationChange(pathname => highlightLocation(nav, pathname))

    // insert the navbar, and again whenever the app renders the document from scratch
    keepAlive(() => {
        // appended to the end of <body> (it is position: fixed), so that it does not
        // get in the way of the hydration of the app's own markup
        if (!nav.isConnected && document.body) {
            document.body.append(nav)
            _logger.debug("added navbar")
        }
        // keep badges and avatar in sync with the rail
        syncWithRail(nav)
    })
}


/**
 * Finds a link of the left rail by pathname.
 * @param href the pathname
 */
function findRailLink(href: string): HTMLAnchorElement {
    return document.querySelector<HTMLAnchorElement>(`${RAIL} a[href="${href}"]`)
        ?? document.querySelector<HTMLAnchorElement>(`${RAIL} a[href^="${href}?"]`)
}


/**
 * Copies notification counts and the avatar from the left rail.
 * @param nav the navbar
 */
function syncWithRail(nav: HTMLElement): void {
    nav.querySelectorAll<HTMLAnchorElement>(".gt2-nav-left a[data-gt2-href]").forEach(a => {
        const original = findRailLink(a.dataset.gt2Href)
        const badge = a.querySelector(".gt2-nav-badge")
        const count = original ? getBadgeCount(original) : ""
        if (badge.textContent != count)
            badge.textContent = count
    })

    const avatar = document.querySelector<HTMLImageElement>(`${RAIL} button[data-slot=xds-menu-trigger] img`)
    const img = nav.querySelector<HTMLImageElement>(".gt2-nav-account img")
    if (avatar && img && img.src != avatar.src)
        img.src = avatar.src
}


/**
 * Reads the unread count of a rail link.
 * @param link the rail link
 * @returns the count, or an empty string
 */
function getBadgeCount(link: HTMLElement): string {
    for (const e of Array.from(link.querySelectorAll("span, div"))) {
        if (e.children.length == 0 && /^\d+\+?$/.test(e.textContent.trim()))
            return e.textContent.trim()
    }
    return ""
}


/**
 * Highlights the current location in the navbar.
 * @param nav the navbar
 * @param pathname the current pathname
 */
function highlightLocation(nav: HTMLElement, pathname: string): void {
    nav.querySelectorAll<HTMLAnchorElement>(".gt2-nav-left a[data-gt2-href]").forEach(a => {
        const href = a.dataset.gt2Href
        a.classList.toggle("active", pathname == href || pathname.startsWith(`${href}/`))
    })
}


/**
 * Handles the navbar search.
 *
 * The query is handed to the search box of the app so that it navigates without a reload.
 * @param form the search form
 */
function addSearchHandler(form: HTMLFormElement): void {
    const input = form.querySelector("input")
    // like the classic UI, use the placeholder of the app's own search box ("Search" in the user's language)
    input.placeholder = getLocalizedString("navSearch")
    keepAlive(() => {
        const placeholder = document.querySelector<HTMLInputElement>("aside input[type=text][placeholder]")?.placeholder
        if (placeholder && input.placeholder != placeholder)
            input.placeholder = placeholder
    })

    form.addEventListener("submit", event => {
        event.preventDefault()
        const query = input.value.trim()
        if (query.length == 0)
            return

        const appInput = document.querySelector<HTMLInputElement>(`aside input[type=text], main input[type=search]`)
        if (appInput) {
            // set the value through the native setter so that React notices it
            const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set
            setter.call(appInput, query)
            appInput.dispatchEvent(new Event("input", { bubbles: true }))
            appInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true }))

            // fall back to a full navigation if the app did not react
            setTimeout(() => {
                if (!location.pathname.startsWith("/search"))
                    location.assign(getSearchUrl(query))
            }, 800)
        } else {
            location.assign(getSearchUrl(query))
        }
        input.blur()
    })
}


/**
 * Gets the url of a search.
 * @param query the search query
 */
function getSearchUrl(query: string): string {
    return `/search?q=${encodeURIComponent(query)}&src=typed_query`
}


/**
 * Adds the account dropdown menu.
 * @param button the avatar button
 */
function addAccountMenu(button: HTMLButtonElement): void {
    button.insertAdjacentHTML("afterend", /*html*/`<div class="gt2-nav-dropdown" role="menu" hidden></div>`)
    const menu = button.nextElementSibling as HTMLElement

    const close = () => {
        menu.hidden = true
        document.removeEventListener("click", outsideClick, true)
    }
    const outsideClick = (event: MouseEvent) => {
        if (!menu.contains(event.target as Node) && !button.contains(event.target as Node))
            close()
    }

    button.addEventListener("click", () => {
        if (!menu.hidden) {
            close()
            return
        }
        fillAccountMenu(menu)
        menu.hidden = false
        document.addEventListener("click", outsideClick, true)
    })

    menu.addEventListener("click", event => {
        const item = (event.target as HTMLElement).closest<HTMLAnchorElement>("a")
        if (!item)
            return
        close()
        const original = item.dataset.gt2Href && findRailLink(item.dataset.gt2Href)
        if (original && !(event.ctrlKey || event.metaKey || event.shiftKey)) {
            event.preventDefault()
            original.click()
        }
    })
}


/**
 * Fills the account dropdown with the rail links that are not in the navbar.
 * @param menu the dropdown element
 */
function fillAccountMenu(menu: HTMLElement): void {
    const inNavbar = ["/home", "/notifications", "/i/chat"]
    const links = Array.from(document.querySelectorAll<HTMLAnchorElement>(`${RAIL} nav a[href]`))
        .map(a => ({
            href: a.getAttribute("href").split("?")[0],
            label: a.getAttribute("aria-label") || a.textContent.trim()
        }))
        .filter(l => !inNavbar.includes(l.href) && l.label.length > 0)

    menu.innerHTML = [
        ...links.map(l => /*html*/`<a role="menuitem" href="${l.href}" data-gt2-href="${l.href}"></a>`),
        `<hr />`,
        /*html*/`<a role="menuitem" href="/settings" class="gt2-nav-dropdown-settings"></a>`,
        /*html*/`<a role="menuitem" href="/logout" class="gt2-nav-dropdown-logout"></a>`
    ].join("")

    // set labels as text to avoid injecting markup
    const anchors = Array.from(menu.querySelectorAll<HTMLAnchorElement>("a[data-gt2-href]"))
    anchors.forEach((a, i) => a.textContent = links[i].label)
    menu.querySelector(".gt2-nav-dropdown-settings").textContent = getLocalizedString("navSettings")
    menu.querySelector(".gt2-nav-dropdown-logout").textContent = getLocalizedString("navLogout")
}
