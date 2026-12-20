import { GM_KEYS, PUBLIC_BEARER } from "../constants"
import { Logger } from "../util/logger"
import { dismissSidebarNotice, getLanguage, getLocalizedString, isLoggedIn, isSidebarNoticeDismissed } from "../util/util"
import CloseSvg from "@icon/2022/close.svg"
import CheckSvg from "@icon/2022/check.svg"
import MoreHoriz from "@icon/2022/more-horiz.svg"
import { Settings } from "../util/settings"
import { keepAlive } from "./keep-alive"


const _logger = new Logger("new-ui", "sidebar")

/** The left navigation rail of the new web app. */
const RAIL = "[data-app-frame-nav]"

/**
 * The account menu button at the bottom of the rail (account switcher, add account, logout).
 * The "more" button uses the same slot, the account one is the one with the avatar.
 */
const ACCOUNT_MENU_TRIGGER = `${RAIL} button[data-slot=xds-menu-trigger]:has(img)`

/** Graphql query that still answers with the classic `legacy` user object. */
const USER_BY_SCREEN_NAME = "https://x.com/i/api/graphql/jMaTS-_Ea8vh9rpKggJbCQ/UserByScreenName"

interface NewUiUserInfo {
    screenName: string
    name: string
    avatarUrl: string
    bannerUrl: string
    tweets: number
    following: number
    followers: number
}


/**
 * Entry function for the left sidebar (dashboard profile card) of the new web app.
 */
export function initializeNewUiSidebar(): void {
    if (!isLoggedIn())
        return

    const sidebar = document.createElement("div")
    sidebar.className = "gt2-left-sidebar"
    sidebar.innerHTML = /*html*/`
        <div class="gt2-left-sidebar-inner">
            ${getUpdateNoticeHtml()}
            <div class="gt2-dashboard-profile"></div>
            <div class="gt2-left-trends" hidden></div>
        </div>`
    const profile = sidebar.querySelector<HTMLElement>(".gt2-dashboard-profile")
    addTrendsClickHandler(sidebar.querySelector(".gt2-left-trends"))
    sidebar.querySelector(".gt2-update-notice .gt2-sidebar-notice-close")?.addEventListener("click", event => {
        const notice = (event.currentTarget as HTMLElement).closest<HTMLElement>(".gt2-update-notice")
        dismissSidebarNotice(notice.dataset.noticeId)
        notice.remove()
    })

    // render the cached info right away, then refresh it once
    const cached = GM_getValue(GM_KEYS.NEW_UI_USER_INFO, null) as NewUiUserInfo
    if (cached)
        renderProfileCard(profile, cached)

    let requested = false

    keepAlive(() => {
        // the grid that holds the rail and the content column
        const grid = document.querySelector("[data-app-frame] > div")
        if (grid && sidebar.parentElement != grid) {
            grid.prepend(sidebar)
            _logger.debug("added left sidebar")
        }

        if (Settings.get("leftTrends") && !Settings.get("hideTrends"))
            mirrorTrends(sidebar.querySelector(".gt2-left-trends"))

        if (!requested) {
            const screenName = getOwnScreenName()
            if (screenName) {
                requested = true
                requestUserInfo(screenName, info => {
                    GM_setValue(GM_KEYS.NEW_UI_USER_INFO, info)
                    renderProfileCard(profile, info)
                })
            }
        }
    })
}


/**
 * Gets the screen name of the current user from the profile link of the rail.
 */
function getOwnScreenName(): string {
    const icon = document.querySelector(`${RAIL} nav a [data-icon="icon-person"], ${RAIL} nav a [data-icon="icon-person-fill"]`)
    const href = icon?.closest("a")?.getAttribute("href")
    return href ? href.split("?")[0].replace(/^\//, "") : null
}


/**
 * Requests information about a user.
 * @param screenName the screen name
 * @param callback called with the user info
 */
function requestUserInfo(screenName: string, callback: (info: NewUiUserInfo) => void): void {
    const csrf = document.cookie.match(/ct0=([^;]+)/)?.[1]
    if (!csrf) {
        _logger.error("no csrf token found")
        return
    }

    const variables = encodeURIComponent(JSON.stringify({ screen_name: screenName, withHighlightedLabel: true }))
    GM_xmlhttpRequest({
        method: "GET",
        url: `${USER_BY_SCREEN_NAME}?variables=${variables}`,
        headers: {
            authorization: `Bearer ${PUBLIC_BEARER}`,
            "x-csrf-token": csrf,
            "x-twitter-active-user": "yes",
            "x-twitter-auth-type": "OAuth2Session",
            "x-twitter-client-language": getLanguage()
        },
        onload: res => {
            if (res.status != 200) {
                _logger.error(`user request failed with status ${res.status}`)
                return
            }
            try {
                const json = JSON.parse(res.responseText)
                // the old query id answers with data.user.legacy, newer ones with data.user.result.legacy
                const user = json?.data?.user?.result ?? json?.data?.user
                const legacy = user?.legacy
                if (!legacy) {
                    _logger.error("unexpected user response", json)
                    return
                }
                callback({
                    screenName: legacy.screen_name,
                    name: legacy.name,
                    avatarUrl: (legacy.profile_image_url_https ?? "").replace("_normal", "_bigger"),
                    bannerUrl: legacy.profile_banner_url ?? "",
                    tweets: legacy.statuses_count,
                    following: legacy.friends_count,
                    followers: legacy.followers_count
                })
            } catch (e) {
                _logger.error(e)
            }
        }
    })
}


/**
 * Renders the profile card.
 * @param sidebar the profile card element
 * @param info the user info
 */
function renderProfileCard(sidebar: HTMLElement, info: NewUiUserInfo): void {
    const href = `/${info.screenName}`
    sidebar.innerHTML = /*html*/`
            <a class="gt2-banner" href="${href}"></a>
            <div class="gt2-dashboard-profile-body">
                <a class="gt2-avatar" href="${href}"><img alt="" /></a>
                <div class="gt2-user">
                    <a class="gt2-name" href="${href}"></a>
                    <a class="gt2-screenname" href="${href}"></a>
                </div>
                <button type="button" class="gt2-toggle-acc-switcher-dropdown" aria-haspopup="menu">${MoreHoriz}</button>
                <div class="gt2-stats">
                    <a href="${href}"><span class="gt2-stats-label">${getLocalizedString("statsTweets")}</span><span class="gt2-stats-value" data-key="tweets"></span></a>
                    <a href="${href}/following"><span class="gt2-stats-label">${getLocalizedString("statsFollowing")}</span><span class="gt2-stats-value" data-key="following"></span></a>
                    <a href="${href}/followers"><span class="gt2-stats-label">${getLocalizedString("statsFollowers")}</span><span class="gt2-stats-value" data-key="followers"></span></a>
                </div>
            </div>`

    // user controlled values are set as text / properties, never as markup
    const banner = sidebar.querySelector<HTMLElement>(".gt2-banner")
    if (info.bannerUrl)
        banner.style.backgroundImage = `url("${encodeURI(info.bannerUrl)}/600x200")`
    sidebar.querySelector("img").src = info.avatarUrl
    sidebar.querySelector(".gt2-name").textContent = info.name
    sidebar.querySelector(".gt2-screenname").textContent = `@${info.screenName}`

    const format = new Intl.NumberFormat(getLanguage())
    sidebar.querySelectorAll<HTMLElement>(".gt2-stats-value").forEach(e => {
        const value = info[e.dataset.key as "tweets" | "following" | "followers"]
        e.textContent = typeof value == "number" ? format.format(value) : ""
    })

    const accSwitcher = sidebar.querySelector<HTMLElement>(".gt2-toggle-acc-switcher-dropdown")
    const triggerLabel = document.querySelector(ACCOUNT_MENU_TRIGGER)?.getAttribute("aria-label")
    if (triggerLabel)
        accSwitcher.setAttribute("aria-label", triggerLabel)
    accSwitcher.addEventListener("click", () => openAccountMenu(accSwitcher))

    // navigate inside the app where the rail has a matching link
    sidebar.querySelectorAll<HTMLAnchorElement>("a").forEach(a => {
        a.addEventListener("click", event => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.button != 0)
                return
            const original = document.querySelector<HTMLElement>(`${RAIL} a[href="${a.getAttribute("href")}"]`)
            if (original) {
                event.preventDefault()
                original.click()
            }
        })
    })
}


/**
 * Opens the account menu of the (hidden) rail and places it below the given button.
 * The menu holds the account switcher, so it has to stay reachable without the rail.
 * @param button the "..." button of the profile card
 */
function openAccountMenu(button: HTMLElement): void {
    const trigger = document.querySelector<HTMLElement>(ACCOUNT_MENU_TRIGGER)
    if (!trigger) {
        _logger.error("couldn't find the account menu of the rail")
        return
    }

    trigger.click()

    // the menu is positioned next to the hidden rail, move it below our button
    const place = (menu: HTMLElement) => {
        // the positioner is the closest ancestor with an inline position
        let popover = menu
        while (popover.parentElement && popover.parentElement != document.body && !popover.style.position)
            popover = popover.parentElement
        if (!popover.style.position)
            popover = menu

        let container = popover.offsetParent as HTMLElement ?? document.documentElement
        if (container == document.body && getComputedStyle(document.body).position == "static")
            container = document.documentElement

        const rect = button.getBoundingClientRect()
        const containerRect = container.getBoundingClientRect()
        popover.dataset.gt2AccSwitcher = ""
        popover.style.setProperty("--gt2-acc-switcher-left", `${Math.max(8, rect.right - popover.offsetWidth) - containerRect.left}px`)
        popover.style.setProperty("--gt2-acc-switcher-top", `${rect.bottom + 4 - containerRect.top}px`)
    }

    // the menu is labelled by its trigger
    const started = Date.now()
    const waitForMenu = () => {
        const menu = Array.from(document.querySelectorAll<HTMLElement>(`[role=menu][aria-labelledby="${trigger.id}"]`))
            .find(m => !m.hidden && m.offsetWidth > 0)
        if (menu)
            place(menu)
        else if (Date.now() - started < 3000)
            requestAnimationFrame(waitForMenu)
    }
    requestAnimationFrame(waitForMenu)
}


/**
 * Gets the trends section of the right sidebar.
 */
function getTrendsSection(): HTMLElement {
    return document.querySelector<HTMLElement>(`aside .sticky > section:has(a[href^="/explore"])`)
}


let _lastTrendsText: string = null

/**
 * Shows a copy of the trends in the left sidebar.
 *
 * Moving the section would break the app as soon as it renders the right
 * sidebar again, so the original stays in place (hidden by css) and a copy is
 * shown instead. Clicks on the copy are forwarded to the original.
 * @param container the container in the left sidebar
 */
function mirrorTrends(container: HTMLElement): void {
    const original = getTrendsSection()
    if (!original) {
        container.hidden = true
        return
    }

    const text = original.textContent
    if (text == _lastTrendsText && container.childElementCount > 0)
        return
    _lastTrendsText = text

    const copy = original.cloneNode(true) as HTMLElement
    copy.querySelectorAll("button").forEach(b => b.remove())
    container.replaceChildren(copy)
    container.hidden = false
    _logger.debug("updated trends in left sidebar")
}


/**
 * Forwards clicks on the trends copy to the original links.
 */
function addTrendsClickHandler(container: HTMLElement): void {
    // trend rows are not links but elements with data-href, handled by the app
    const selector = "a[href], [data-href]"

    container.addEventListener("click", event => {
        const target = (event.target as HTMLElement).closest<HTMLElement>(selector)
        if (!target || !container.contains(target))
            return

        const href = target.getAttribute("href") ?? target.dataset.href
        const newTab = event.ctrlKey || event.metaKey || event.shiftKey || event.button != 0
        event.preventDefault()
        event.stopPropagation()

        if (newTab) {
            window.open(href, "_blank")
            return
        }

        const index = Array.from(container.querySelectorAll(selector)).indexOf(target)
        const original = getTrendsSection()?.querySelectorAll<HTMLElement>(selector)[index]
        if (original && (original.getAttribute("href") ?? original.dataset.href) == href)
            original.click()
        else
            location.assign(href)
    })
}


/**
 * Gets the HTML of the update notice of the current version (shown until dismissed).
 * @option updateNotifications
 */
function getUpdateNoticeHtml(): string {
    const version = GM_info.script.version
    const key = `gt2-update-${version}`
    if (!Settings.get("updateNotifications") || isSidebarNoticeDismissed(key))
        return ""

    // the version comes from our own script header
    return /*html*/`
        <div class="gt2-update-notice" data-notice-id="${key}">
            <div class="gt2-sidebar-notice-header">
                <span>GoodTwitter2</span>
                <button type="button" class="gt2-sidebar-notice-close">${CloseSvg}</button>
            </div>
            <div class="gt2-sidebar-notice-content">
                ${CheckSvg}
                <span>${getLocalizedString("updatedInfo").replace("$version$", `v${version}`)}<br />
                <a href="https://github.com/Bl4Cc4t/GoodTwitter2/releases" target="_blank" rel="noopener">${getLocalizedString("updatedInfoChangelog")}</a></span>
            </div>
        </div>`
}
