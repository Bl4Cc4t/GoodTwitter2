import { Logger } from "../util/logger"


const _logger = new Logger("new-ui", "keep-alive")

const _tasks: (() => void)[] = []
let _scheduled = false
let _observer: MutationObserver = null


/**
 * Registers a task that restores something the app may have removed.
 *
 * The new web app is server rendered and hydrated afterwards. When hydration
 * does not match, the app renders the whole document again, which removes
 * classes on <html>, injected stylesheets and injected elements. Every task
 * runs once right away and again (batched) after any change to the document,
 * so it has to be cheap and idempotent.
 * @param task the task
 */
export function keepAlive(task: () => void): void {
    _tasks.push(task)
    runTask(task)

    if (!_observer) {
        _observer = new MutationObserver(schedule)
        _observer.observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] })
    }
}


function schedule(): void {
    if (_scheduled)
        return
    _scheduled = true
    queueMicrotask(() => {
        _scheduled = false
        _tasks.forEach(runTask)
    })
}


function runTask(task: () => void): void {
    try {
        task()
    } catch (e) {
        _logger.error(e)
    }
}
