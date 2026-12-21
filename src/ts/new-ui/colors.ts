import { Logger } from "../util/logger"
import { Settings } from "../util/settings"
import { keepAlive } from "./keep-alive"


const _logger = new Logger("new-ui", "colors")


/**
 * Uses the accent color chosen in the X display settings (and the custom
 * color option of GT2) for the GT2 elements.
 *
 * The new web app sets the accent with `data-accent` on <html> and exposes it
 * as the CSS variable `--x-fg-brand`. GT2 styles use `--color-raw-accent`
 * ("r, g, b"), so the value is copied over whenever it changes.
 * @option colorOverride
 */
export function initializeNewUiColors(): void {
    // @option colorOverride (also restores it when <html> is rendered again)
    keepAlive(() => {
        if (!Settings.get("colorOverride"))
            return
        const colorOverride = Settings.get("colorOverrideValue")
        const root = document.documentElement
        if (root.style.getPropertyValue("--color-raw-accent-override") != colorOverride) {
            root.style.setProperty("--color-raw-accent-override", colorOverride)
            _logger.debug(`set --color-raw-accent-override to "${colorOverride}"`)
        }
    })

    // X accent color
    let observedRoot: HTMLElement = null
    const observer = new MutationObserver(updateAccentColor)
    keepAlive(() => {
        updateAccentColor()
        // the accent can be changed in the display settings without a reload
        if (observedRoot != document.documentElement) {
            observedRoot = document.documentElement
            observer.disconnect()
            observer.observe(observedRoot, { attributes: true, attributeFilter: ["data-accent", "data-theme"] })
        }
    })
}


/** `--x-blue-500` */
const X_DEFAULT_BLUE = "29, 155, 240"

let _context: CanvasRenderingContext2D = null


/**
 * Copies the current X accent color to `--color-raw-accent-normal`.
 * Does nothing when the value did not change, since writing to the document
 * would trigger the keep-alive tasks again (so no probe element either).
 */
function updateAccentColor(): void {
    const root = document.documentElement
    const brand = getComputedStyle(root).getPropertyValue("--x-fg-brand").trim()
    if (!brand)
        return

    // let a canvas normalize the color (hex, rgb() or color-mix()) to "#rrggbb" or "rgba(...)"
    _context ??= document.createElement("canvas").getContext("2d")
    _context.fillStyle = "#000"
    _context.fillStyle = brand
    const color = String(_context.fillStyle)

    let rgb: number[]
    const hex = color.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i)
    const fn = color.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/)
    if (hex)
        rgb = hex.slice(1).map(v => parseInt(v, 16))
    else if (fn)
        rgb = fn.slice(1).map(v => Math.round(parseFloat(v)))
    else {
        _logger.warn(`couldn't parse the accent color "${brand}"`)
        return
    }

    // X's default blue: keep the classic GT2 blue (same as the old UI)
    const raw = rgb.join(", ")
    if (raw == X_DEFAULT_BLUE) {
        if (root.style.getPropertyValue("--color-raw-accent-normal")) {
            root.style.removeProperty("--color-raw-accent-normal")
            _logger.debug("reset --color-raw-accent-normal")
        }
    } else if (root.style.getPropertyValue("--color-raw-accent-normal") != raw) {
        root.style.setProperty("--color-raw-accent-normal", raw)
        _logger.debug(`set --color-raw-accent-normal to "${raw}"`)
    }
}
