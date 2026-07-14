import anchorPositioningPolyfill from '@oddbird/css-anchor-positioning/dist/css-anchor-positioning-fn.js'

let anchorPositioningPolyfillTimer = null
let anchorPositioningPolyfillElements = new Set()

function appendInlineStyle(element, declarations) {
    const currentStyle = element.getAttribute('style') || ''
    const separator = currentStyle.trim() && !currentStyle.trim().endsWith(';') ? '; ' : ' '
    element.setAttribute('style', `${currentStyle}${separator}${declarations}`.trim())
}

function queueAnchorPositioningPolyfill(elements) {
    if ('anchorName' in document.documentElement.style) {
        return
    }

    elements.forEach(element => anchorPositioningPolyfillElements.add(element))
    if (anchorPositioningPolyfillTimer) {
        window.clearTimeout(anchorPositioningPolyfillTimer)
    }

    anchorPositioningPolyfillTimer = window.setTimeout(() => {
        const elementsToPolyfill = Array.from(anchorPositioningPolyfillElements)
        anchorPositioningPolyfillElements = new Set()
        anchorPositioningPolyfillTimer = null

        anchorPositioningPolyfill({
            elements: elementsToPolyfill,
            excludeInlineStyles: true,
            roots: [document]
        }).catch(error => {
            console.warn('NB image annotation anchor positioning polyfill failed', error)
        })
    }, 0)
}

export function createImageAnnotationOverlay(htmlNode, anchorName, redrawHighlights) {
    const originalStyle = htmlNode.getAttribute('style')
    const originalDraggable = htmlNode.getAttribute('draggable')
    htmlNode.draggable = true
    appendInlineStyle(htmlNode, `anchor-name: ${anchorName};`)

    let overlay = document.createElement('div')
    overlay.classList.add('image-annotation-overlay')
    overlay.nbImageAnnotationTarget = htmlNode
    appendInlineStyle(overlay, [
        'position: fixed',
        `position-anchor: ${anchorName}`,
        'top: anchor(top)',
        'left: anchor(left)',
        'width: anchor-size(width)',
        'height: anchor-size(height)',
        'z-index: 1',
        'pointer-events: none'
    ].join('; ') + ';')

    let svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.nbImageAnnotationTarget = htmlNode
    svg.style.display = 'block'
    svg.style.width = '100%'
    svg.style.height = '100%'
    overlay.appendChild(svg)

    const syncOverlay = (redraw = true) => {
        const rect = htmlNode.getBoundingClientRect()
        svg.setAttribute('width', rect.width || htmlNode.clientWidth)
        svg.setAttribute('height', rect.height || htmlNode.clientHeight)

        if (redraw) {
            redrawHighlights()
        }
    }

    const insertionTarget = htmlNode.closest('a') || htmlNode
    insertionTarget.parentNode.insertBefore(overlay, insertionTarget.nextSibling)
    syncOverlay()
    queueAnchorPositioningPolyfill([htmlNode, overlay])

    htmlNode.addEventListener('load', syncOverlay)
    window.addEventListener('resize', syncOverlay)

    let resizeObserver = null
    if (window.ResizeObserver) {
        resizeObserver = new ResizeObserver(syncOverlay)
        resizeObserver.observe(htmlNode)
    }

    const cleanup = () => {
        htmlNode.removeEventListener('load', syncOverlay)
        window.removeEventListener('resize', syncOverlay)
        if (resizeObserver) {
            resizeObserver.disconnect()
        }
        anchorPositioningPolyfillElements.delete(htmlNode)
        anchorPositioningPolyfillElements.delete(overlay)
        delete overlay.nbImageAnnotationTarget
        delete svg.nbImageAnnotationTarget
        if (originalStyle === null) {
            htmlNode.removeAttribute('style')
        } else {
            htmlNode.setAttribute('style', originalStyle)
        }
        if (originalDraggable === null) {
            htmlNode.removeAttribute('draggable')
        } else {
            htmlNode.setAttribute('draggable', originalDraggable)
        }
        if (overlay.parentNode) {
            overlay.parentNode.removeChild(overlay)
        }
    }

    return { svg, overlay, cleanup }
}
